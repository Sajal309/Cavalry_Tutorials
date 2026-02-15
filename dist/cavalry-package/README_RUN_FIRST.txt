Cavalry Tutor Panel - Windows Package

Files in this folder:
- CavalryTutorPanel.bundle.js
- CavalryTutorPanel.bootstrap.js
- bouncy_dot_v1.json

How to run on Windows with Cavalry Pro:
1) In Cavalry, open Scripts > Open Scripts Folder.
2) Copy all files from this folder into that Scripts folder.
3) Run CavalryTutorPanel.bootstrap.js from the Scripts menu.
4) If it fails on host API names, edit TODOs inside CavalryTutorPanel.bootstrap.js createHostApiBridge().

Note:
- bootstrap is self-contained (embedded bundle + tutorial) for hosts with limited file APIs.

Debug helpers after boot (if your scripting console supports globals):
- CavalryTutorDebug.checkStep()
- CavalryTutorDebug.nextStep()
- CavalryTutorDebug.showHint()
- CavalryTutorDebug.focusLayer()
- CavalryTutorDebug.autoApply()
- CavalryTutorDebug.resetStep()
- CavalryTutorDebug.resetTutorial()