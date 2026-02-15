# Windows Transfer and Run Guide

## Goal
Run Cavalry Tutor Panel on a Windows machine with Cavalry Pro with minimal setup.

## 1) Move project
Copy this repository to Windows (zip, git clone, or cloud sync).

## 2) Install dependencies
In PowerShell (inside repo):

```powershell
npm install
```

## 3) Build self-contained Cavalry package

```powershell
npm run package:cavalry
```

This creates:
- `dist/cavalry-package/CavalryTutorPanel.bundle.js`
- `dist/cavalry-package/CavalryTutorPanel.bootstrap.js`
- `dist/cavalry-package/bouncy_dot_v1.json`
- `dist/cavalry-package/README_RUN_FIRST.txt`

## 4) Copy into Cavalry Scripts folder
In Cavalry:
- `Scripts > Open Scripts Folder`
- Copy all files from `dist/cavalry-package` into that folder.

## 5) Run
From Cavalry Scripts menu, run:
- `CavalryTutorPanel.bootstrap.js`

If the bootstrap still reports it cannot detect the script directory, set the `CavalryTutorPanelBootstrapDir` global to the Scripts folder path before rerunning (for example, `CavalryTutorPanelBootstrapDir = 'C:/Users/<you>/Cavalry/Scripts'`). The bootstrap now also probes the most common `Cavalry.script.*` path properties when they exist.

## 6) If boot fails on API names
Open `CavalryTutorPanel.bootstrap.js` and map TODO methods under `createHostApiBridge()` to your Cavalry version.

## 7) Quick debug hooks
After boot, use these if your scripting console can evaluate globals:
- `CavalryTutorDebug.checkStep()`
- `CavalryTutorDebug.nextStep()`
- `CavalryTutorDebug.showHint()`
- `CavalryTutorDebug.focusLayer()`
- `CavalryTutorDebug.autoApply()`
- `CavalryTutorDebug.resetStep()`
- `CavalryTutorDebug.resetTutorial()`
