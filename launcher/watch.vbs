Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
script = folder & "\redvern.mjs"
node = folder & "\node.exe"
If Not fso.FileExists(node) Then node = "node.exe"
If Not fso.FileExists(script) Then WScript.Quit 0
' The host is already running, so there is nothing to do. This keeps the one
' minute task from starting a second process, and keeps the screen quiet.
pidFile = folder & "\..\watch.pid"
If fso.FileExists(pidFile) Then
  On Error Resume Next
  pid = Trim(fso.OpenTextFile(pidFile, 1).ReadAll)
  ' Stay quiet on a bad pid file: a script error here would show a dialog.
  If IsNumeric(pid) And Len(pid) < 10 Then
    Set wmi = GetObject("winmgmts:\\.\root\cimv2")
    Set running = wmi.ExecQuery("SELECT ProcessId FROM Win32_Process WHERE ProcessId=" & CLng(pid))
    If Err.Number = 0 Then
      If running.Count > 0 Then WScript.Quit 0
    End If
  End If
  On Error GoTo 0
End If
shell.CurrentDirectory = folder
shell.Run """" & node & """ """ & script & """ watch-hidden", 0, False
