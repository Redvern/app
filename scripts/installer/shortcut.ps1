$ErrorActionPreference = 'Stop'
$data = Join-Path $env:LOCALAPPDATA 'Vackle'
$launcher = Join-Path $data 'installed\Vackle.exe'
$flackle = Join-Path $env:LOCALAPPDATA 'Flackle\flackle-desktop.exe'
if (-not (Test-Path $launcher)) { throw "Missing $launcher" }

$shell = New-Object -ComObject WScript.Shell
$folders = @([Environment]::GetFolderPath('Desktop'), (Join-Path $env:USERPROFILE 'OneDrive\Desktop'), [Environment]::GetFolderPath('Programs'))
if ($env:JEWCKLE_SHORTCUT_TEST) { $folders = @($env:JEWCKLE_SHORTCUT_TEST) }

$made = 0
foreach ($folder in $folders) {
    if (-not $folder -or -not (Test-Path $folder)) { continue }
    $link = Join-Path $folder 'Flackle.lnk'
    $shortcut = $shell.CreateShortcut($link)
    $shortcut.TargetPath = $launcher
    $shortcut.Arguments = 'launch-hidden'
    $shortcut.WorkingDirectory = $data
    if (Test-Path $flackle) { $shortcut.IconLocation = "$flackle,0" }
    $shortcut.Description = 'Flackle with Jewckle'
    $shortcut.Save()
    Write-Output "Updated $link"
    $made++
}
if ($made -eq 0) { throw 'No desktop folder found for the shortcut.' }
