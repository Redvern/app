Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
script = folder & "\redvern.mjs"
node = folder & "\node.exe"
If Not fso.FileExists(node) Then node = "node.exe"
If Not fso.FileExists(script) Then WScript.Quit 0
shell.CurrentDirectory = folder
shell.Run """" & node & """ """ & script & """ watch-hidden", 0, False
