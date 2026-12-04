using System;
using System.IO;
using System.Text;
using System.Windows.Forms;

internal static class WorkbenchFilePicker
{
    [STAThread]
    private static int Main(string[] args)
    {
        Application.EnableVisualStyles();
        string selected;
        if (args.Length == 1 && args[0] == "directory")
        {
            using (var picker = new FolderBrowserDialog())
            {
                if (picker.ShowDialog() != DialogResult.OK) return 0;
                selected = picker.SelectedPath;
            }
        }
        else if (args.Length == 2 && args[0] == "save")
        {
            using (var picker = new SaveFileDialog { FileName = args[1], OverwritePrompt = true })
            {
                if (picker.ShowDialog() != DialogResult.OK) return 0;
                selected = picker.FileName;
            }
        }
        else return 2;

        using (var result = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false)))
            result.WriteLine(selected);
        return 0;
    }
}
