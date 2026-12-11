// Sets the taskbar icon of the open Flackle window.
//
// Redvern runs inside Flackle, so the window belongs to flackle-desktop.exe and
// its icon comes from that exe. WM_SETICON swaps the icon for this window only.
// The handles must stay loaded for as long as the window lives, so this helper
// stays in the background and exits when Flackle closes.
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;

internal static class Program
{
    private const uint WM_SETICON = 0x0080;
    private const uint IMAGE_ICON = 1;
    private const uint LR_LOADFROMFILE = 0x0010;
    private const uint LR_DEFAULTSIZE = 0x0040;
    private const int ICON_SMALL = 0;
    private const int ICON_BIG = 1;
    private const string ProcessName = "flackle-desktop";

    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr LoadImage(IntPtr instance, string name, uint type, int width, int height, uint load);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr SendMessage(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern bool IsWindow(IntPtr window);

    private static IntPtr big;
    private static IntPtr small;

    private static IntPtr FindWindow()
    {
        try
        {
            foreach (Process process in Process.GetProcessesByName(ProcessName))
            {
                try
                {
                    if (process.MainWindowHandle != IntPtr.Zero) return process.MainWindowHandle;
                }
                catch
                {
                    // A process can end between the list call and this read.
                }
            }
        }
        catch
        {
        }
        return IntPtr.Zero;
    }

    private static void Apply(IntPtr window)
    {
        if (big == IntPtr.Zero) return;
        SendMessage(window, WM_SETICON, (IntPtr)ICON_BIG, big);
        SendMessage(window, WM_SETICON, (IntPtr)ICON_SMALL, small != IntPtr.Zero ? small : big);
    }

    private static int Main(string[] args)
    {
        string pidFile = args.Length > 1 ? args[1] : null;
        try
        {
            if (args.Length < 1) return 2;
            // Load the sizes the shell asks for at 100% and 150% scaling, so the
            // taskbar and Alt+Tab both take a sharp entry from the .ico.
            big = LoadImage(IntPtr.Zero, args[0], IMAGE_ICON, 64, 64, LR_LOADFROMFILE);
            small = LoadImage(IntPtr.Zero, args[0], IMAGE_ICON, 32, 32, LR_LOADFROMFILE);
            if (big == IntPtr.Zero) return 3;

            IntPtr window = IntPtr.Zero;
            for (int waited = 0; waited < 20000 && window == IntPtr.Zero; waited += 250)
            {
                window = FindWindow();
                if (window == IntPtr.Zero) Thread.Sleep(250);
            }
            if (window == IntPtr.Zero) return 4;

            Apply(window);
            // Flackle can set its own icon just after the window shows up, so do it again.
            Thread.Sleep(1200);
            Apply(window);

            // Keep the icon handles alive, and pick the window up again if it is recreated.
            while (true)
            {
                Thread.Sleep(2000);
                if (IsWindow(window)) continue;
                window = FindWindow();
                if (window == IntPtr.Zero) return 0;
                Apply(window);
            }
        }
        finally
        {
            if (pidFile != null)
            {
                try { System.IO.File.Delete(pidFile); } catch { }
            }
        }
    }
}
