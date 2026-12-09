param(
    [Parameter(Mandatory = $true)][ValidateSet('protect', 'unprotect')][string]$Mode,
    [Parameter(Mandatory = $true)][string]$Path
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$scope = [Security.Cryptography.DataProtectionScope]::CurrentUser

if ($Mode -eq 'protect') {
    $bytes = [IO.File]::ReadAllBytes($Path)
    $sealed = [Security.Cryptography.ProtectedData]::Protect($bytes, $null, $scope)
    [IO.File]::WriteAllText($Path, [Convert]::ToBase64String($sealed), [Text.Encoding]::ASCII)
} else {
    $text = [IO.File]::ReadAllText($Path).Trim()
    $sealed = [Convert]::FromBase64String($text)
    $bytes = [Security.Cryptography.ProtectedData]::Unprotect($sealed, $null, $scope)
    [Console]::Out.Write([Convert]::ToBase64String($bytes))
}
