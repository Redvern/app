Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
script = folder & "\jewckle.mjs"
node = folder & "\node.exe"
If Not fso.FileExists(node) Then node = "node.exe"
shell.CurrentDirectory = folder
shell.Run """" & node & """ """ & script & """ launch-hidden", 0, False
