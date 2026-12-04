import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { compileWindowsHelper } from "./native-helper-build.mjs";

test(
  "Windows proxy resolution keeps PAC bypass and HTTP and HTTPS proxy decisions",
  { skip: process.platform !== "win32" },
  async (t) => {
    const root = await mkdtemp(path.join(tmpdir(), "local-api-proxy-"));
    t.after(() => rm(root, { recursive: true, force: true }));
    const entry = path.join(root, "PacProbe.cs");
    await writeFile(
      entry,
      `using System;
using System.Runtime.InteropServices;

internal static class PacProbe
{
    private static void Main()
    {
        string target = Console.ReadLine();
        IntPtr pacUrl = Marshal.StringToHGlobalUni(Console.ReadLine());
        try
        {
            var options = new WindowsSystemProxy.ProxyOptions { Flags = 2, PacUrl = pacUrl };
            Console.WriteLine(WindowsSystemProxy.Resolve(target, options));
        }
        finally { Marshal.FreeHGlobal(pacUrl); }
    }
}
`,
    );
    const exe = path.join(root, "pac-probe.exe");
    compileWindowsHelper(
      exe,
      [
        fileURLToPath(new URL("./windows-system-proxy.cs", import.meta.url)),
        entry,
      ],
      ["/main:PacProbe"],
    );
    const server = http.createServer((_request, response) => {
      response.writeHead(200, {
        "content-type": "application/x-ns-proxy-autoconfig",
      });
      response.end(`function FindProxyForURL(url, host) {
        if (host === "http.example") return "PROXY 127.0.0.1:41001; DIRECT";
        if (host === "https.example") return "HTTPS 127.0.0.1:41002";
        return "DIRECT";
      }`);
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => {
      server.closeAllConnections();
      return new Promise((resolve) => server.close(resolve));
    });
    const pac = `http://127.0.0.1:${server.address().port}/local.pac`;
    for (const [target, expected] of [
      ["http://bypass.example/", "DIRECT"],
      ["http://http.example/", "PROXY 127.0.0.1:41001"],
      ["https://https.example/", "HTTPS 127.0.0.1:41002"],
    ]) {
      const decision = await new Promise((resolve, reject) => {
        const child = execFile(
          exe,
          { windowsHide: true, timeout: 12000 },
          (error, stdout) => (error ? reject(error) : resolve(stdout.trim())),
        );
        child.stdin.on("error", reject);
        child.stdin.end(target + "\n" + pac + "\n");
      });
      assert.equal(decision, expected);
    }
  },
);
