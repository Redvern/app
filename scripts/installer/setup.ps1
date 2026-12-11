param([switch]$Preview, [string]$Screenshot, [string]$State = "welcome")

$ErrorActionPreference = "Stop"
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$node = Join-Path $dir "node.exe"
$launcher = Join-Path $dir "redvern.mjs"
$version = "1.0.0"
try {
  $version = (Get-Content (Join-Path $dir "redvern.json") -Raw | ConvertFrom-Json).version
} catch {}

function Open-Flackle {
  $installedDir = Join-Path $env:LOCALAPPDATA "Redvern\installed"
  $nodeExe = Join-Path $installedDir "node.exe"
  $scriptPath = Join-Path $installedDir "redvern.mjs"
  if (-not (Test-Path $nodeExe)) {
    $nodeExe = $node
    $scriptPath = $launcher
  }
  Start-Process -FilePath $nodeExe -ArgumentList "`"$scriptPath`" launch-hidden" -WindowStyle Hidden
}

function Invoke-Install {
  Get-Process -Name "flackle-desktop" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep -Milliseconds 1600
  $process = Start-Process -FilePath $node -ArgumentList "`"$launcher`" install --local `"$dir`"" -PassThru -Wait -WindowStyle Hidden
  if ($process.ExitCode -ne 0) {
    $process = Start-Process -FilePath $node -ArgumentList "`"$launcher`" repair --local `"$dir`"" -PassThru -Wait -WindowStyle Hidden
  }
  return $process.ExitCode
}

if ($env:REDVERN_SILENT) {
  $code = Invoke-Install
  if ($code -eq 0 -and $env:REDVERN_RELAUNCH) { Open-Flackle }
  exit $code
}

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$bg = [System.Drawing.Color]::FromArgb(15, 17, 22)
$card = [System.Drawing.Color]::FromArgb(25, 28, 35)
$text = [System.Drawing.Color]::FromArgb(244, 246, 248)
$soft = [System.Drawing.Color]::FromArgb(195, 201, 210)
$muted = [System.Drawing.Color]::FromArgb(143, 151, 163)
$accent = [System.Drawing.Color]::FromArgb(239, 82, 82)
$accentHover = [System.Drawing.Color]::FromArgb(255, 107, 107)
$line = [System.Drawing.Color]::FromArgb(42, 45, 54)
$danger = [System.Drawing.Color]::FromArgb(255, 92, 92)

function New-Label($value, $x, $y, $w, $h, $size, $bold, $color) {
  $label = New-Object System.Windows.Forms.Label
  $label.Text = $value
  $label.Location = New-Object System.Drawing.Point($x, $y)
  $label.Size = New-Object System.Drawing.Size($w, $h)
  $style = [System.Drawing.FontStyle]::Regular
  if ($bold) { $style = [System.Drawing.FontStyle]::Bold }
  $label.Font = New-Object System.Drawing.Font("Segoe UI", $size, $style)
  $label.ForeColor = $color
  $label.BackColor = [System.Drawing.Color]::Transparent
  return $label
}

function New-Button($value, $x, $y, $w, $primary) {
  $button = New-Object System.Windows.Forms.Button
  $button.Text = $value
  $button.Location = New-Object System.Drawing.Point($x, $y)
  $button.Size = New-Object System.Drawing.Size($w, 42)
  $button.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
  $button.FlatAppearance.BorderSize = 0
  $button.Cursor = [System.Windows.Forms.Cursors]::Hand
  $button.Font = New-Object System.Drawing.Font("Segoe UI", 9.5, [System.Drawing.FontStyle]::Bold)
  if ($primary) {
    $button.BackColor = $accent
    $button.ForeColor = [System.Drawing.Color]::White
    $button.FlatAppearance.MouseOverBackColor = $accentHover
  } else {
    $button.BackColor = $card
    $button.ForeColor = $text
    $button.FlatAppearance.MouseOverBackColor = [System.Drawing.Color]::FromArgb(38, 42, 51)
  }
  return $button
}

$form = New-Object System.Windows.Forms.Form
$form.Text = "Redvern Setup"
$form.ClientSize = New-Object System.Drawing.Size(540, 380)
$form.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen
$form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::FixedSingle
$form.MaximizeBox = $false
$form.BackColor = $bg
$form.ForeColor = $text
$form.Font = New-Object System.Drawing.Font("Segoe UI", 9)
$form.AutoScaleMode = [System.Windows.Forms.AutoScaleMode]::Font

$iconPath = Join-Path $dir "redvern.ico"
if (Test-Path $iconPath) {
  try {
    $form.Icon = New-Object System.Drawing.Icon -ArgumentList $iconPath
    $mark = New-Object System.Windows.Forms.PictureBox
    $mark.Location = New-Object System.Drawing.Point(26, 22)
    $mark.Size = New-Object System.Drawing.Size(44, 44)
    $mark.SizeMode = [System.Windows.Forms.PictureBoxSizeMode]::Zoom
    $mark.Image = $form.Icon.ToBitmap()
    $mark.BackColor = [System.Drawing.Color]::Transparent
    $form.Controls.Add($mark)
  } catch {}
}

$form.Controls.Add((New-Label "Redvern Setup" 86 18 400 34 18 $true $text))
$form.Controls.Add((New-Label "Redvern $version for Flackle" 88 52 400 20 9.5 $false $muted))

$divider = New-Object System.Windows.Forms.Panel
$divider.Location = New-Object System.Drawing.Point(26, 84)
$divider.Size = New-Object System.Drawing.Size(488, 1)
$divider.BackColor = $line
$form.Controls.Add($divider)

$welcomePanel = New-Object System.Windows.Forms.Panel
$welcomePanel.Location = New-Object System.Drawing.Point(0, 96)
$welcomePanel.Size = New-Object System.Drawing.Size(540, 280)
$welcomePanel.BackColor = $bg
$form.Controls.Add($welcomePanel)
$welcomePanel.Controls.Add((New-Label "This installs Redvern into Flackle." 26 0 488 22 12 $true $text))
$welcomePanel.Controls.Add((New-Label "Flackle closes while the files are copied. Redvern then starts with Flackle every time you open it." 26 28 488 46 9.5 $false $soft))
$steps = New-Object System.Windows.Forms.Panel
$steps.Location = New-Object System.Drawing.Point(26, 96)
$steps.Size = New-Object System.Drawing.Size(488, 88)
$steps.BackColor = $card
$welcomePanel.Controls.Add($steps)
foreach ($row in @(@("1", "Closes Flackle for a moment", 10), @("2", "Copies Redvern into your user folder", 36), @("3", "Starts it with Flackle from now on", 62))) {
  $steps.Controls.Add((New-Label $row[0] 16 $row[2] 20 20 10 $true $accent))
  $steps.Controls.Add((New-Label $row[1] 44 ($row[2] + 1) 420 20 9.5 $false $soft))
}
$installButton = New-Button "Install" 26 206 150 $true
$welcomePanel.Controls.Add($installButton)
$cancelButton = New-Button "Cancel" 188 206 110 $false
$welcomePanel.Controls.Add($cancelButton)
$welcomePanel.Controls.Add((New-Label "Your settings, plugins and accounts stay where they are." 26 264 488 20 8.5 $false $muted))

$workPanel = New-Object System.Windows.Forms.Panel
$workPanel.Location = New-Object System.Drawing.Point(0, 96)
$workPanel.Size = New-Object System.Drawing.Size(540, 280)
$workPanel.BackColor = $bg
$workPanel.Visible = $false
$form.Controls.Add($workPanel)
$workStatus = New-Label "Closing Flackle" 26 0 488 24 13 $true $text
$workPanel.Controls.Add($workStatus)
$workSub = New-Label "Flackle must be closed to replace its files." 26 30 488 22 9 $false $soft
$workPanel.Controls.Add($workSub)
$track = New-Object System.Windows.Forms.Panel
$track.Location = New-Object System.Drawing.Point(26, 90)
$track.Size = New-Object System.Drawing.Size(488, 6)
$track.BackColor = [System.Drawing.Color]::FromArgb(35, 38, 46)
$workPanel.Controls.Add($track)
$fill = New-Object System.Windows.Forms.Panel
$fill.Location = New-Object System.Drawing.Point(0, 0)
$fill.Size = New-Object System.Drawing.Size(150, 6)
$fill.BackColor = $accent
$track.Controls.Add($fill)
$workPanel.Controls.Add((New-Label "This takes a few seconds. Do not close this window." 26 108 488 20 8.5 $false $muted))

$donePanel = New-Object System.Windows.Forms.Panel
$donePanel.Location = New-Object System.Drawing.Point(0, 96)
$donePanel.Size = New-Object System.Drawing.Size(540, 280)
$donePanel.BackColor = $bg
$donePanel.Visible = $false
$form.Controls.Add($donePanel)
$donePanel.Controls.Add((New-Label "Redvern is installed." 26 0 488 26 14 $true $text))
$donePanel.Controls.Add((New-Label "Open Flackle to use it. Redvern comes up with it from now on." 26 34 488 40 9.5 $false $soft))
$openButton = New-Button "Open Flackle" 26 206 150 $true
$donePanel.Controls.Add($openButton)
$closeButton = New-Button "Close" 188 206 110 $false
$donePanel.Controls.Add($closeButton)
$donePanel.Controls.Add((New-Label "Flackle stays closed until you open it." 26 268 488 20 8.5 $false $muted))

$errorPanel = New-Object System.Windows.Forms.Panel
$errorPanel.Location = New-Object System.Drawing.Point(0, 96)
$errorPanel.Size = New-Object System.Drawing.Size(540, 280)
$errorPanel.BackColor = $bg
$errorPanel.Visible = $false
$form.Controls.Add($errorPanel)
$errorPanel.Controls.Add((New-Label "The install did not finish." 26 0 488 26 14 $true $danger))
$errorPanel.Controls.Add((New-Label "Close Flackle, then try again. If it still fails, restart the PC and run the setup again." 26 34 488 46 9.5 $false $soft))
$retryButton = New-Button "Try again" 26 206 130 $true
$errorPanel.Controls.Add($retryButton)
$errorCloseButton = New-Button "Close" 168 206 110 $false
$errorPanel.Controls.Add($errorCloseButton)

$script:busy = $false
$script:step = ""
$script:proc = $null

function Set-State($name) {
  $script:welcomePanel.Visible = $name -eq "welcome"
  $script:workPanel.Visible = $name -eq "work"
  $script:donePanel.Visible = $name -eq "done"
  $script:errorPanel.Visible = $name -eq "error"
  if ($name -eq "welcome") { $script:form.AcceptButton = $script:installButton }
  elseif ($name -eq "done") { $script:form.AcceptButton = $script:openButton }
  elseif ($name -eq "error") { $script:form.AcceptButton = $script:retryButton }
  else { $script:form.AcceptButton = $null }
}

$anim = New-Object System.Windows.Forms.Timer
$anim.Interval = 16
$script:animX = 0
$anim.Add_Tick({
  $script:animX += 7
  if ($script:animX -gt ($script:track.Width - $script:fill.Width)) { $script:animX = 0 }
  $script:fill.Left = $script:animX
})

$poll = New-Object System.Windows.Forms.Timer
$poll.Interval = 250
$poll.Add_Tick({
  if ($null -eq $script:proc) { return }
  if (-not $script:proc.HasExited) { return }
  $code = $script:proc.ExitCode
  $script:proc = $null
  $script:poll.Stop()
  if ($script:step -eq "install" -and $code -ne 0) {
    $script:step = "repair"
    $script:workStatus.Text = "Trying a repair install"
    $script:workSub.Text = "The first copy did not finish, so setup tries again."
    $script:proc = Start-Process -FilePath $script:node -ArgumentList "`"$script:launcher`" repair --local `"$script:dir`"" -PassThru -WindowStyle Hidden
    $script:poll.Start()
    return
  }
  if ($code -eq 0) {
    $script:anim.Stop()
    $script:busy = $false
    Set-State "done"
    if ($env:REDVERN_RELAUNCH) { Open-Flackle; $script:form.Close() }
  } else {
    $script:anim.Stop()
    $script:busy = $false
    Set-State "error"
  }
})

function Start-Copy {
  $script:workStatus.Text = "Copying the files"
  $script:workSub.Text = "Redvern is going into Flackle."
  $script:step = "install"
  $script:proc = Start-Process -FilePath $script:node -ArgumentList "`"$script:launcher`" install --local `"$script:dir`"" -PassThru -WindowStyle Hidden
  $script:poll.Start()
}

function Start-Install {
  $script:busy = $true
  Set-State "work"
  $script:workStatus.Text = "Closing Flackle"
  $script:workSub.Text = "Flackle must be closed to replace its files."
  $script:animX = 0
  $script:fill.Left = 0
  $script:anim.Start()
  Get-Process -Name "flackle-desktop" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  $script:delay = New-Object System.Windows.Forms.Timer
  $script:delay.Interval = 1600
  $script:delay.Add_Tick({
    $script:delay.Stop()
    $script:delay.Dispose()
    Start-Copy
  })
  $script:delay.Start()
}

$installButton.Add_Click({ Start-Install })
$cancelButton.Add_Click({ $form.Close() })
$closeButton.Add_Click({ $form.Close() })
$retryButton.Add_Click({ Start-Install })
$errorCloseButton.Add_Click({ $form.Close() })
$openButton.Add_Click({ Open-Flackle; $form.Close() })

$form.Add_FormClosing({
  param($sender, $event)
  if ($script:busy) {
    $event.Cancel = $true
  } else {
    $script:anim.Stop()
    $script:poll.Stop()
    if ($script:delay) { $script:delay.Stop() }
  }
})

Set-State $State

if ($Preview) {
  $form.StartPosition = [System.Windows.Forms.FormStartPosition]::Manual
  $form.Location = New-Object System.Drawing.Point(-4000, -4000)
  $form.Show()
  [System.Windows.Forms.Application]::DoEvents()
  if ($Screenshot) {
    $bitmap = New-Object System.Drawing.Bitmap($form.Width, $form.Height)
    $form.DrawToBitmap($bitmap, (New-Object System.Drawing.Rectangle(0, 0, $form.Width, $form.Height)))
    $bitmap.Save($Screenshot, [System.Drawing.Imaging.ImageFormat]::Png)
    $bitmap.Dispose()
  }
  $form.Close()
  return
}

[System.Windows.Forms.Application]::Run($form)
