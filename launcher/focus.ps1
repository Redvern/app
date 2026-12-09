$ErrorActionPreference = 'Stop'
$source = @'
using System;
using System.Runtime.InteropServices;
public static class WindowTools {
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr handle, int command);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr handle);
}
'@
Add-Type -TypeDefinition $source
$app = Get-Process -Name 'flackle-desktop' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if (-not $app) { exit 0 }
[WindowTools]::ShowWindow($app.MainWindowHandle, 9) | Out-Null
[WindowTools]::SetForegroundWindow($app.MainWindowHandle) | Out-Null
