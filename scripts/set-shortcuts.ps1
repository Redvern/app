$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$vbs = Join-Path $PSScriptRoot 'start-flackle.vbs'
$wscript = Join-Path $env:WINDIR 'System32\wscript.exe'
$icon = Join-Path $env:LOCALAPPDATA 'Flackle\flackle-desktop.exe'
if (-not (Test-Path $vbs)) { throw "Missing $vbs" }
$folders = @([Environment]::GetFolderPath('Desktop'), (Join-Path $env:USERPROFILE 'OneDrive\Desktop'), [Environment]::GetFolderPath('Programs'))
$shell = New-Object -ComObject WScript.Shell
$found = 0
foreach ($folder in $folders) {
    if (-not $folder -or -not (Test-Path $folder)) { continue }
    $plain = Join-Path $folder 'Flackle.lnk'
    $extra = Join-Path $folder 'Flackle (Vackle).lnk'
    if (Test-Path $extra) {
        if (Test-Path $plain) { Remove-Item $extra -Force } else { Move-Item $extra $plain }
    }
    if (-not (Test-Path $plain)) { continue }
    $shortcut = $shell.CreateShortcut($plain)
    $shortcut.TargetPath = $wscript
    $shortcut.Arguments = '"' + $vbs + '"'
    $shortcut.WorkingDirectory = $root
    if (Test-Path $icon) { $shortcut.IconLocation = "$icon,0" }
    $shortcut.Description = 'Flackle with Jewckle'
    $shortcut.Save()
    $found++
    Write-Output "Updated $plain"
}
if ($found -eq 0) { throw 'No Flackle shortcut found. Run dist\Vackle.exe install first.' }
