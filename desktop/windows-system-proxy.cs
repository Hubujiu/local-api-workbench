using System;
using System.ComponentModel;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

internal static class WindowsSystemProxy
{
    private const uint NoProxy = 1;
    private const uint Async = 0x10000000;
    private const uint AutoDetect = 1;
    private const uint ConfigUrl = 2;
    private const uint DetectDhcpAndDns = 3;
    private const uint AllowStatic = 0x200;
    private const uint AllowConnectionManager = 0x400;
    private const uint RequestError = 0x00200000;
    private const uint ResolutionComplete = 0x01000000;
    private const uint IoPending = 997;
    private const int FileNotFound = 2;
    private const int Http = 1;
    private const int Https = 2;
    private static readonly ManualResetEvent Finished = new ManualResetEvent(false);
    private static readonly StatusCallback Callback = OnStatus;
    private static uint resolutionError;

    [StructLayout(LayoutKind.Sequential)]
    private struct UserConfig
    {
        public int DetectAutomatically;
        public IntPtr PacUrl, Proxy, Bypass;
    }

    [StructLayout(LayoutKind.Sequential)]
    internal struct ProxyOptions
    {
        public uint Flags, AutoDetectFlags;
        public IntPtr PacUrl, Reserved;
        public uint ReservedFlags;
        public int AutoLogonIfChallenged;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct ProxyResult
    {
        public uint Count;
        public IntPtr Entries;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct ProxyEntry
    {
        public int IsProxy, IsBypass, Scheme;
        public IntPtr Host;
        public ushort Port;
    }

    private delegate void StatusCallback(
        IntPtr handle, UIntPtr context, uint status, IntPtr info, uint size);

    [DllImport("winhttp.dll", SetLastError = true)]
    private static extern bool WinHttpGetIEProxyConfigForCurrentUser(out UserConfig config);
    [DllImport("winhttp.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr WinHttpOpen(string agent, uint access, string proxy, string bypass, uint flags);
    [DllImport("winhttp.dll", SetLastError = true)]
    private static extern IntPtr WinHttpSetStatusCallback(
        IntPtr handle, StatusCallback callback, uint notifications, UIntPtr reserved);
    [DllImport("winhttp.dll")]
    private static extern uint WinHttpCreateProxyResolver(IntPtr session, out IntPtr resolver);
    [DllImport("winhttp.dll", CharSet = CharSet.Unicode)]
    private static extern uint WinHttpGetProxyForUrlEx(
        IntPtr resolver, string url, ref ProxyOptions options, UIntPtr context);
    [DllImport("winhttp.dll")]
    private static extern uint WinHttpGetProxyResult(IntPtr resolver, out ProxyResult result);
    [DllImport("winhttp.dll")]
    private static extern void WinHttpFreeProxyResult(ref ProxyResult result);
    [DllImport("winhttp.dll")]
    private static extern bool WinHttpCloseHandle(IntPtr handle);
    [DllImport("kernel32.dll")]
    private static extern IntPtr GlobalFree(IntPtr allocation);

    private static void OnStatus(IntPtr handle, UIntPtr context, uint status, IntPtr info, uint size)
    {
        if (status == RequestError)
            resolutionError = info != IntPtr.Zero && size >= IntPtr.Size + sizeof(uint)
                ? unchecked((uint)Marshal.ReadInt32(info, IntPtr.Size))
                : 31;
        Finished.Set();
    }

    private static void Check(uint error)
    {
        if (error != 0) throw new Win32Exception((int)error);
    }

    internal static string Resolve(string url, ProxyOptions options)
    {
        IntPtr session = WinHttpOpen("Local API Workbench", NoProxy, null, null, Async);
        if (session == IntPtr.Zero) throw new Win32Exception();
        IntPtr resolver = IntPtr.Zero;
        try
        {
            if (WinHttpSetStatusCallback(session, Callback, RequestError | ResolutionComplete, UIntPtr.Zero) == new IntPtr(-1))
                throw new Win32Exception();
            Check(WinHttpCreateProxyResolver(session, out resolver));
            uint status = WinHttpGetProxyForUrlEx(resolver, url, ref options, new UIntPtr(1u));
            if (status == IoPending)
            {
                if (!Finished.WaitOne(10000)) throw new TimeoutException();
                Check(resolutionError);
            }
            else Check(status);

            ProxyResult result;
            Check(WinHttpGetProxyResult(resolver, out result));
            try
            {
                if (result.Count == 0 || result.Entries == IntPtr.Zero)
                    throw new InvalidOperationException();
                // The HTTP transport follows the first decision, as for Electron.
                var entry = (ProxyEntry)Marshal.PtrToStructure(result.Entries, typeof(ProxyEntry));
                if (entry.IsProxy == 0) return "DIRECT";
                if (entry.Scheme != Http && entry.Scheme != Https) return "UNSUPPORTED";
                string host = Marshal.PtrToStringUni(entry.Host);
                if (String.IsNullOrEmpty(host) || entry.Port == 0) throw new InvalidOperationException();
                if (host.Contains(":") && !host.StartsWith("[")) host = "[" + host + "]";
                return (entry.Scheme == Https ? "HTTPS " : "PROXY ") + host + ":" +
                    entry.Port.ToString(CultureInfo.InvariantCulture);
            }
            finally { WinHttpFreeProxyResult(ref result); }
        }
        finally
        {
            if (resolver != IntPtr.Zero) WinHttpCloseHandle(resolver);
            WinHttpCloseHandle(session);
        }
    }

    private static string ResolveForCurrentUser(string url)
    {
        UserConfig config;
        if (!WinHttpGetIEProxyConfigForCurrentUser(out config))
        {
            int error = Marshal.GetLastWin32Error();
            if (error != FileNotFound) throw new Win32Exception(error);
            config = new UserConfig();
        }
        try
        {
            var options = new ProxyOptions { Flags = AllowStatic | AllowConnectionManager };
            if (config.PacUrl != IntPtr.Zero)
            {
                options.Flags |= ConfigUrl;
                options.PacUrl = config.PacUrl;
            }
            if (config.DetectAutomatically != 0)
            {
                options.Flags |= AutoDetect;
                options.AutoDetectFlags = DetectDhcpAndDns;
            }
            return Resolve(url, options);
        }
        finally
        {
            if (config.PacUrl != IntPtr.Zero) GlobalFree(config.PacUrl);
            if (config.Proxy != IntPtr.Zero) GlobalFree(config.Proxy);
            if (config.Bypass != IntPtr.Zero) GlobalFree(config.Bypass);
        }
    }

    private static int Main()
    {
        Console.InputEncoding = Encoding.UTF8;
        Console.OutputEncoding = new UTF8Encoding(false);
        string input = Console.ReadLine();
        Uri target;
        if (!Uri.TryCreate(input, UriKind.Absolute, out target) ||
            (target.Scheme != "http" && target.Scheme != "https")) return 2;
        try
        {
            Console.WriteLine(ResolveForCurrentUser(target.AbsoluteUri));
            return 0;
        }
        catch (Win32Exception error)
        {
            Console.Error.WriteLine("WinHTTP {0}", error.NativeErrorCode);
            return 1;
        }
        catch (TimeoutException) { return 3; }
        catch (InvalidOperationException) { return 1; }
    }
}
