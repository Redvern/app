using System;
using System.Diagnostics;
using System.IO;

static class Setup
{
    [STAThread]
    static void Main()
    {
        string dir = AppDomain.CurrentDomain.BaseDirectory;
        string script = Path.Combine(dir, "setup.ps1");
        if (!File.Exists(script)) return;

        var info = new ProcessStartInfo
        {
            FileName = "powershell.exe",
            Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"" + script + "\"",
            UseShellExecute = false,
            CreateNoWindow = true,
            WorkingDirectory = dir
        };

        var process = Process.Start(info);
        if (process != null) process.WaitForExit();
    }
}
