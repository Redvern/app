Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
script = folder & "\jewckle.mjs"
node = folder & "\node.exe"
If Not fso.FileExists(node) Then node = "node.exe"
If Not fso.FileExists(script) Then
  MsgBox "Jewckle is not installed in this folder. Run the installer again.", 16, "Jewckle"
  WScript.Quit 1
End If
shell.CurrentDirectory = folder
shell.Run """" & node & """ """ & script & """ launch-hidden", 0, False
