Cavalry Tutor Panel - Windows Package

Files in this folder:
- CavalryTutorPanel.bundle.js
- CavalryTutorPanel.bootstrap.js
- CavalryTutorPanel.export-jsc.js
- bouncy_dot_v1.json

How to run on Windows with Cavalry Pro:
1) In Cavalry, open Scripts > Open Scripts Folder.
2) Copy all files from this folder into that Scripts folder.
3) Run CavalryTutorPanel.bootstrap.js from the Scripts menu.
4) If it fails on host API names, edit TODOs inside CavalryTutorPanel.bootstrap.js createHostApiBridge().

Optional encrypted output (.jsc for Starter/Basic users):
1) Open JavaScript Editor in Cavalry.
2) Load and run CavalryTutorPanel.export-jsc.js.
3) This encrypts every *.bootstrap.js entry script in this folder to *.bootstrap.jsc.
4) Distribute/run the generated .jsc entry script(s) from the Scripts menu for Starter compatibility.
5) If source files are not found, set CavalryTutorPanelExportDir to the scripts folder path and run again.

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