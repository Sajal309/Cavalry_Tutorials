/*
 * Cavalry Tutor Panel bootstrap template.
 *
 * Windows-ready behavior:
 * - Place this file, CavalryTutorPanel.bundle.js, and bouncy_dot_v1.json
 *   in the same Cavalry Scripts folder.
 * - Run this bootstrap script from Cavalry.
 *
 * You still need to map TODO API methods in createHostApiBridge() if your
 * Cavalry scripting API names differ.
 */
(function () {
  'use strict';

  var CONFIG = {
    bundleFileName: 'CavalryTutorPanel.bundle.js',
    tutorialFileName: 'bouncy_dot_v1.json',
    progressFolderName: '.cavalry_tutor_panel',
    // Set one of: '', 'checkStep', 'nextStep', 'showHint', 'focusLayer', 'autoApply', 'resetStep', 'resetTutorial'
    // Useful when console runs in a different JS context and cannot access CavalryTutorDebug globals.
    debugAutoAction: ''
  };

  function fail(message) {
    throw new Error('[CavalryTutorPanel bootstrap] ' + message);
  }

  function log(message) {
    if (typeof console !== 'undefined' && console && typeof console.log === 'function') {
      console.log('[CavalryTutorPanel] ' + message);
    }
  }

  function normalizePath(p) {
    return String(p || '').replace(/\\/g, '/');
  }

  function dirname(filePath) {
    var p = normalizePath(filePath);
    var idx = p.lastIndexOf('/');
    if (idx <= 0) {
      return '.';
    }
    return p.slice(0, idx);
  }

  function joinPath(base, leaf) {
    var b = normalizePath(base).replace(/\/+$/, '');
    var l = normalizePath(leaf).replace(/^\/+/, '');
    if (!b) {
      return l;
    }
    return b + '/' + l;
  }

  function getRootGlobal() {
    if (typeof globalThis !== 'undefined') {
      return globalThis;
    }
    try {
      return Function('return this')();
    } catch (error) {
      return null;
    }
  }

  function getCavalryScriptLocationInfo() {
    var script = (typeof Cavalry !== 'undefined' && Cavalry && Cavalry.script) ? Cavalry.script : null;
    if (!script) {
      return null;
    }

    var directoryProps = [
      'directory',
      'dir',
      'scriptDirectory',
      'scriptDir',
      'bootstrapDirectory',
      'bootstrapDir'
    ];
    for (var i = 0; i < directoryProps.length; i += 1) {
      var candidateDir = script[directoryProps[i]];
      if (typeof candidateDir === 'string' && candidateDir) {
        return {
          path: normalizePath(candidateDir),
          isDir: true
        };
      }
    }

    var fileProps = [
      'currentFilePath',
      'filePath',
      'scriptFilePath',
      'currentScriptFilePath',
      'sourcePath',
      'path'
    ];
    for (var j = 0; j < fileProps.length; j += 1) {
      var candidatePath = script[fileProps[j]];
      if (typeof candidatePath === 'string' && candidatePath) {
        return {
          path: normalizePath(candidatePath),
          isDir: false
        };
      }
    }

    var getterNames = ['getFilePath', 'getPath', 'resolveFilePath'];
    for (var k = 0; k < getterNames.length; k += 1) {
      var getter = script[getterNames[k]];
      if (typeof getter === 'function') {
        var resolved = getter.call(script);
        if (typeof resolved === 'string' && resolved) {
          return {
            path: normalizePath(resolved),
            isDir: false
          };
        }
      }
    }

    return null;
  }

  function getBootstrapDir() {
    if (typeof CavalryTutorPanelBootstrapDir !== 'undefined') {
      var overrideDir = normalizePath(CavalryTutorPanelBootstrapDir).replace(/\/+$/, '');
      if (overrideDir) {
        return overrideDir;
      }
    }

    if (typeof $ !== 'undefined' && $ && $.fileName) {
      return dirname($.fileName);
    }

    var scriptInfo = getCavalryScriptLocationInfo();
    if (scriptInfo) {
      return scriptInfo.isDir ? scriptInfo.path : dirname(scriptInfo.path);
    }

    return null;
  }

  function uniqueNonEmpty(items) {
    var seen = {};
    var out = [];
    for (var i = 0; i < items.length; i += 1) {
      var raw = items[i];
      if (typeof raw !== 'string') {
        continue;
      }
      var value = normalizePath(raw).replace(/\/+$/, '');
      if (!value && value !== '.') {
        continue;
      }
      if (!seen[value]) {
        seen[value] = true;
        out.push(value);
      }
    }
    return out;
  }

  function collectPathLikeValues(objectValue, depth, output) {
    if (!objectValue || depth <= 0) {
      return;
    }
    var keys;
    try {
      keys = Object.keys(objectValue);
    } catch (error) {
      return;
    }
    for (var i = 0; i < keys.length; i += 1) {
      var key = keys[i];
      var value;
      try {
        value = objectValue[key];
      } catch (error2) {
        continue;
      }
      if (typeof value === 'string') {
        output.push(value);
        continue;
      }
      if (value && typeof value === 'object') {
        collectPathLikeValues(value, depth - 1, output);
      }
    }
  }

  function getCandidateBootstrapDirs() {
    var out = [];
    var detected = getBootstrapDir();
    if (detected) {
      out.push(detected);
    }
    if (typeof __dirname === 'string' && __dirname) {
      out.push(__dirname);
    }

    // This helps hosts that run scripts with cwd set to the Scripts folder.
    out.push('.');
    out.push('');

    var C = (typeof Cavalry !== 'undefined') ? Cavalry : null;
    if (C) {
      var values = [];
      collectPathLikeValues(C, 2, values);
      for (var i = 0; i < values.length; i += 1) {
        var v = normalizePath(values[i]);
        if (v && (v.indexOf('/Cavalry/Scripts') !== -1 || /\/Scripts$/i.test(v))) {
          out.push(v);
        }
      }
    }

    return uniqueNonEmpty(out);
  }

  function tryLoadBundle(path) {
    // Try common host script loaders.
    if (typeof include === 'function') {
      include(path);
      return;
    }
    if (typeof $ !== 'undefined' && $ && typeof $.evalFile === 'function') {
      $.evalFile(path);
      return;
    }

    if (typeof Cavalry !== 'undefined' && Cavalry && Cavalry.file) {
      if (typeof Cavalry.file.evalFile === 'function') {
        Cavalry.file.evalFile(path);
        return;
      }
      if (typeof Cavalry.file.evaluateFile === 'function') {
        Cavalry.file.evaluateFile(path);
        return;
      }
      if (typeof Cavalry.file.executeFile === 'function') {
        Cavalry.file.executeFile(path);
        return;
      }
      if (typeof Cavalry.file.readText === 'function') {
        // Last-resort fallback when only text file IO is available.
        (0, eval)(Cavalry.file.readText(path));
        return;
      }
    }

    // Generic fallback: reuse the text-reader strategy and eval source.
    // This supports runtimes that can read files but have no dedicated loader API.
    try {
      (0, eval)(readTextFile(path));
      return;
    } catch (error) {
      var details = error && error.message ? (' Last error: ' + error.message) : '';
      fail('No script loader found. Map tryLoadBundle() to Cavalry script-file loader API.' + details);
    }
  }

  function readTextFile(path) {
    var C = (typeof Cavalry !== 'undefined' && Cavalry) ? Cavalry : null;
    var fileApi = C && C.file ? C.file : null;
    var contents;

    if (fileApi && typeof fileApi.readText === 'function') {
      return fileApi.readText(path);
    }
    if (fileApi && typeof fileApi.readFile === 'function') {
      contents = fileApi.readFile(path, 'utf8');
      return (typeof contents === 'string') ? contents : String(contents);
    }
    if (fileApi && typeof fileApi.read === 'function') {
      contents = fileApi.read(path, 'utf8');
      return (typeof contents === 'string') ? contents : String(contents);
    }

    // ExtendScript fallback common in host scripting engines.
    if (typeof File !== 'undefined') {
      var file = new File(path);
      if (file.exists && file.open('r')) {
        contents = file.read();
        file.close();
        return contents;
      }
    }

    fail('No file-read API mapped. Implement readTextFile() for your Cavalry version.');
  }

  function loadTutorialObject(tutorialPath) {
    var raw = readTextFile(tutorialPath);
    try {
      return JSON.parse(raw);
    } catch (error) {
      fail('Tutorial JSON parse failed: ' + error.message);
    }
  }

  function getEmbeddedBundleSource() {
    if (typeof CavalryTutorPanelEmbeddedBundleSource === 'string' && CavalryTutorPanelEmbeddedBundleSource) {
      return CavalryTutorPanelEmbeddedBundleSource;
    }
    var root = getRootGlobal();
    var source = root && root.CavalryTutorPanelEmbeddedBundleSource;
    return (typeof source === 'string' && source) ? source : null;
  }

  function getTutorPanelGlobal() {
    if (typeof CavalryTutorPanel !== 'undefined') {
      return CavalryTutorPanel;
    }
    var root = getRootGlobal();
    if (root && root.CavalryTutorPanel) {
      return root.CavalryTutorPanel;
    }
    return null;
  }

  function tryLoadEmbeddedBundle() {
    var source = getEmbeddedBundleSource();
    if (!source || getTutorPanelGlobal()) {
      return false;
    }
    var promoteGlobal = [
      '',
      ';try {',
      '  var __ctpRoot = (typeof globalThis !== "undefined") ? globalThis : Function("return this")();',
      '  if (typeof CavalryTutorPanel !== "undefined") { __ctpRoot.CavalryTutorPanel = CavalryTutorPanel; }',
      '} catch (__ctpError) {}'
    ].join('\n');
    (0, eval)(source + promoteGlobal);
    return !!getTutorPanelGlobal();
  }

  function getEmbeddedTutorialObject() {
    if (typeof CavalryTutorPanelEmbeddedTutorial !== 'undefined' && CavalryTutorPanelEmbeddedTutorial) {
      if (typeof CavalryTutorPanelEmbeddedTutorial === 'object') {
        return CavalryTutorPanelEmbeddedTutorial;
      }
      if (typeof CavalryTutorPanelEmbeddedTutorial === 'string') {
        try {
          return JSON.parse(CavalryTutorPanelEmbeddedTutorial);
        } catch (inlineError) {
          fail('Embedded tutorial JSON parse failed: ' + inlineError.message);
        }
      }
    }

    var root = getRootGlobal();
    if (!root) {
      return null;
    }
    var tutorial = root.CavalryTutorPanelEmbeddedTutorial;
    if (tutorial && typeof tutorial === 'object') {
      return tutorial;
    }
    if (typeof tutorial === 'string' && tutorial) {
      try {
        return JSON.parse(tutorial);
      } catch (error) {
        fail('Embedded tutorial JSON parse failed: ' + error.message);
      }
    }
    return null;
  }

  function tryCall(fn, arg) {
    try {
      return {
        ok: true,
        value: fn(arg)
      };
    } catch (error) {
      return {
        ok: false,
        error: error
      };
    }
  }

  function pickBundlePath(candidateDirs) {
    var lastError = null;
    var i;
    if (tryLoadEmbeddedBundle()) {
      return {
        baseDir: '',
        bundlePath: '<embedded>'
      };
    }
    for (i = 0; i < candidateDirs.length; i += 1) {
      var dir = candidateDirs[i];
      var bundlePath = dir ? joinPath(dir, CONFIG.bundleFileName) : CONFIG.bundleFileName;
      if (getTutorPanelGlobal()) {
        return {
          baseDir: dir,
          bundlePath: bundlePath
        };
      }
      var bundleAttempt = tryCall(tryLoadBundle, bundlePath);
      if (bundleAttempt.ok && getTutorPanelGlobal()) {
        return {
          baseDir: dir,
          bundlePath: bundlePath
        };
      }
      if (!bundleAttempt.ok) {
        lastError = bundleAttempt.error;
      }
    }

    // Final hard fallback: bare filename in current host working directory.
    if (!getTutorPanelGlobal()) {
      var relativeAttempt = tryCall(tryLoadBundle, CONFIG.bundleFileName);
      if (relativeAttempt.ok && getTutorPanelGlobal()) {
        return {
          baseDir: '',
          bundlePath: CONFIG.bundleFileName
        };
      }
      if (!relativeAttempt.ok) {
        lastError = relativeAttempt.error;
      }
    }

    var details = lastError && lastError.message ? ' Last error: ' + lastError.message : '';
    fail('Bundle load failed from all candidate directories.' + details);
  }

  function pickTutorialPath(candidateDirs) {
    var lastError = null;
    var i;
    var embeddedTutorial = getEmbeddedTutorialObject();
    if (embeddedTutorial) {
      return {
        baseDir: '',
        tutorialPath: '<embedded>',
        tutorialObject: embeddedTutorial
      };
    }
    for (i = 0; i < candidateDirs.length; i += 1) {
      var dir = candidateDirs[i];
      var tutorialPath = dir ? joinPath(dir, CONFIG.tutorialFileName) : CONFIG.tutorialFileName;
      var tutorialAttempt = tryCall(loadTutorialObject, tutorialPath);
      if (tutorialAttempt.ok) {
        return {
          baseDir: dir,
          tutorialPath: tutorialPath,
          tutorialObject: tutorialAttempt.value
        };
      }
      lastError = tutorialAttempt.error;
    }

    var relativeAttempt = tryCall(loadTutorialObject, CONFIG.tutorialFileName);
    if (relativeAttempt.ok) {
      return {
        baseDir: '',
        tutorialPath: CONFIG.tutorialFileName,
        tutorialObject: relativeAttempt.value
      };
    }
    lastError = relativeAttempt.error;

    var details = lastError && lastError.message ? ' Last error: ' + lastError.message : '';
    fail('Tutorial JSON file not found/readable in candidate directories.' + details);
  }

  function createHostApiBridge() {
    // Best-effort host discovery to keep bootstrap running across API variants.
    var root = getRootGlobal();
    var base = (typeof Cavalry !== 'undefined' && Cavalry)
      ? Cavalry
      : (root && (root.Cavalry || root.cavalry || root.api || root.host || root.app)) || null;
    var targets = [];
    var loggedLayerApiHints = false;

    function pushTarget(objectValue, label) {
      var i;
      if (!objectValue || (typeof objectValue !== 'object' && typeof objectValue !== 'function')) {
        return;
      }
      for (i = 0; i < targets.length; i += 1) {
        if (targets[i].obj === objectValue) {
          return;
        }
      }
      targets.push({ obj: objectValue, label: label });
    }

    pushTarget(base, 'base');
    if (base) {
      pushTarget(base.scene, 'base.scene');
      pushTarget(base.layer, 'base.layer');
      pushTarget(base.layers, 'base.layers');
      pushTarget(base.document, 'base.document');
      pushTarget(base.project, 'base.project');
      pushTarget(base.app, 'base.app');
    }
    if (root) {
      pushTarget(root.api, 'root.api');
      pushTarget(root.scene, 'root.scene');
      pushTarget(root.layer, 'root.layer');
      pushTarget(root.layers, 'root.layers');
      pushTarget(root.app, 'root.app');
      pushTarget(root.host, 'root.host');
    }

    if (!targets.length) {
      log('Host API root not found. Boot continues with no-op host bridge.');
      pushTarget({}, 'noop');
    }

    function pickMethod(target, methodNames) {
      var i;
      for (i = 0; i < methodNames.length; i += 1) {
        var method = target && target[methodNames[i]];
        if (typeof method === 'function') {
          return method;
        }
      }
      return null;
    }

    function callAcross(methodNames, args, fallbackValue) {
      var i;
      for (i = 0; i < targets.length; i += 1) {
        var target = targets[i].obj;
        var fn = pickMethod(target, methodNames);
        if (!fn) {
          continue;
        }
        try {
          return fn.apply(target, args || []);
        } catch (error) {
          // keep trying other targets/methods
        }
      }
      return fallbackValue;
    }

    function callAcrossVariants(methodNames, argVariants, fallbackValue) {
      var i;
      var result;
      for (i = 0; i < argVariants.length; i += 1) {
        result = callAcross(methodNames, argVariants[i], undefined);
        if (typeof result !== 'undefined') {
          return result;
        }
      }
      return fallbackValue;
    }

    function toArray(value) {
      if (Array.isArray(value)) {
        return value;
      }
      if (!value || typeof value !== 'object') {
        return null;
      }
      if (Array.isArray(value.layers)) {
        return value.layers;
      }
      if (Array.isArray(value.items)) {
        return value.items;
      }
      if (Array.isArray(value.nodes)) {
        return value.nodes;
      }
      if (Array.isArray(value.data)) {
        return value.data;
      }
      return null;
    }

    function summarizeLayerApisOnce() {
      var i;
      var j;
      if (loggedLayerApiHints) {
        return;
      }
      loggedLayerApiHints = true;
      for (i = 0; i < targets.length; i += 1) {
        var target = targets[i].obj;
        var keys;
        try {
          keys = Object.keys(target);
        } catch (error) {
          keys = [];
        }
        var interesting = [];
        for (j = 0; j < keys.length; j += 1) {
          var key = keys[j];
          if (!/layer|scene|comp|node|object|item|attr/i.test(key)) {
            continue;
          }
          if (typeof target[key] === 'function') {
            interesting.push(key + '()');
          } else {
            interesting.push(key);
          }
          if (interesting.length >= 15) {
            break;
          }
        }
        if (interesting.length) {
          log('Host API hint [' + targets[i].label + ']: ' + interesting.join(', '));
        }
      }
    }

    function normalizeLayerFromAny(rawLayer, index) {
      if (rawLayer && typeof rawLayer === 'object') {
        var id = rawLayer.id || rawLayer.layerId || rawLayer.uuid || rawLayer.guid || rawLayer.name || ('layer_' + index);
        return {
          id: String(id),
          name: String(rawLayer.name || rawLayer.label || id),
          type: String(rawLayer.type || rawLayer.layerType || rawLayer.kind || ''),
          parentId: rawLayer.parentId || rawLayer.parent || rawLayer.parentLayerId || null,
          raw: rawLayer
        };
      }

      var layerId = String(rawLayer || ('layer_' + index));
      var name = callAcross(
        ['getNiceName', 'getLayerName', 'nameOf', 'getName', 'displayNameOf'],
        [layerId],
        layerId
      );
      var type = callAcross(['getLayerType', 'typeOf', 'getType', 'kindOf'], [layerId], '');
      var parentId = callAcross(['getParent', 'parentOf', 'getParentId'], [layerId], null);
      return {
        id: layerId,
        name: String(name || layerId),
        type: String(type || ''),
        parentId: parentId || null,
        raw: rawLayer
      };
    }

    return {
      getLayers: function () {
        var layers = callAcrossVariants(
          [
            'getLayers',
            'getAllSceneLayers',
            'getCompLayers',
            'getSceneLayers',
            'listLayers',
            'getAllLayers',
            'getObjects',
            'getAllObjects',
            'getNodes',
            'listNodes'
          ],
          [[], [false], [true]],
          null
        );
        layers = toArray(layers);
        if (!Array.isArray(layers)) {
          summarizeLayerApisOnce();
          return [];
        }

        var out = [];
        var i;
        for (i = 0; i < layers.length; i += 1) {
          out.push(normalizeLayerFromAny(layers[i], i));
        }
        if (!out.length) {
          summarizeLayerApisOnce();
        }
        return out;
      },
      getAttribute: function (layerId, attrPath) {
        var value = callAcrossVariants(
          ['getAttribute', 'getAttr', 'getValue', 'valueOf'],
          [[layerId, attrPath], [String(layerId) + '.' + String(attrPath)]],
          undefined
        );
        if (typeof value !== 'undefined') {
          return value;
        }
        return callAcross(['get'], [String(layerId) + '.' + String(attrPath)], undefined);
      },
      setAttribute: function (layerId, attrPath, value) {
        var result = callAcrossVariants(
          ['setAttribute', 'setAttr', 'setValue', 'setValueAtPath'],
          [[layerId, attrPath, value], [String(layerId) + '.' + String(attrPath), value]],
          undefined
        );
        if (typeof result !== 'undefined') {
          return result;
        }
        return callAcross(['set'], [String(layerId) + '.' + String(attrPath), value], false);
      },
      createLayer: function (type, options) {
        return callAcross(
          ['createLayer', 'addLayer', 'newLayer', 'create', 'addShapeLayer'],
          [type, options || {}],
          null
        );
      },
      connect: function (fromEndpoint, toEndpoint) {
        return callAcross(
          ['connect', 'link', 'connectNodes', 'connectPorts', 'createConnection'],
          [fromEndpoint, toEndpoint],
          false
        );
      },
      getConnections: function (layerId) {
        var connections = callAcross(
          ['getConnections', 'listConnections', 'connectionsOf', 'getNodeConnections'],
          [layerId],
          []
        );
        return Array.isArray(connections) ? connections : [];
      },
      getKeyframes: function (layerId, attrPath) {
        var keys = callAcrossVariants(
          ['getKeyframes', 'listKeyframes', 'getKeys', 'keyframesOf'],
          [[layerId, attrPath], [String(layerId) + '.' + String(attrPath)]],
          []
        );
        return Array.isArray(keys) ? keys : [];
      },
      selectLayer: function (layerId) {
        callAcross(
          ['selectLayer', 'select', 'setSelection', 'focusLayer', 'setActiveLayer'],
          [layerId],
          null
        );
      },
      renameLayer: function (layerId, name) {
        return callAcross(
          ['renameLayer', 'rename', 'setLayerName', 'setName'],
          [layerId, name],
          false
        );
      },
      getInterpolation: function (layerId, attrPath, frame) {
        return callAcrossVariants(
          ['getInterpolation', 'getEasing', 'getKeyInterpolation', 'interpolationOf'],
          [[layerId, attrPath, frame], [layerId, attrPath], [String(layerId) + '.' + String(attrPath), frame]],
          null
        );
      }
    };
  }

  function createHostUiBridge() {
    // IMPORTANT: your current runtime scaffold does not yet render native widgets.
    // This bridge receives render-state updates and can be connected to a real Script UI panel.
    return {
      update: function (view) {
        // TODO(Cavalry Script UI): bind `view` into real panel controls.
        // Temporary fallback for debugging:
        log('Step view updated: ' + (view && view.stepCard ? view.stepCard.title : 'n/a'));
      }
    };
  }

  function publishDebugHooks(debugHooks) {
    var published = [];
    var root = getRootGlobal();
    if (root) {
      try {
        root.CavalryTutorDebug = debugHooks;
        published.push('global.CavalryTutorDebug');
      } catch (error) {
        // ignore write failures
      }
    }

    if (typeof Cavalry !== 'undefined' && Cavalry) {
      try {
        Cavalry.CavalryTutorDebug = debugHooks;
        published.push('Cavalry.CavalryTutorDebug');
      } catch (error2) {
        // ignore write failures
      }
      if (Cavalry.script && typeof Cavalry.script === 'object') {
        try {
          Cavalry.script.CavalryTutorDebug = debugHooks;
          published.push('Cavalry.script.CavalryTutorDebug');
        } catch (error3) {
          // ignore write failures
        }
      }
    }

    try {
      var assigned = Function('dbg', 'try { CavalryTutorDebug = dbg; return true; } catch (e) { return false; }')(debugHooks);
      if (assigned) {
        published.push('CavalryTutorDebug');
      }
    } catch (error4) {
      // ignore eval assignment failures
    }

    if (!published.length) {
      log('Debug hooks could not be exported to console scope. Use CONFIG.debugAutoAction for in-script actions.');
      return;
    }
    log('Debug hooks available at: ' + published.join(', '));
  }

  function resolveConfiguredDebugAction() {
    if (typeof CavalryTutorPanelDebugAutoAction === 'string' && CavalryTutorPanelDebugAutoAction) {
      return CavalryTutorPanelDebugAutoAction;
    }
    return CONFIG.debugAutoAction || '';
  }

  function runConfiguredDebugAction(debugHooks) {
    var actionName = resolveConfiguredDebugAction();
    if (!actionName) {
      return;
    }
    if (!debugHooks || typeof debugHooks[actionName] !== 'function') {
      log('CONFIG.debugAutoAction ignored. Unknown action: ' + actionName);
      return;
    }
    var result;
    try {
      result = debugHooks[actionName]();
    } catch (error) {
      log('CONFIG.debugAutoAction failed for ' + actionName + ': ' + (error && error.message ? error.message : String(error)));
      return;
    }
    var resultText;
    try {
      resultText = JSON.stringify(result);
    } catch (error2) {
      resultText = String(result);
    }
    log('CONFIG.debugAutoAction executed: ' + actionName + ' -> ' + resultText);
  }

  var candidateDirs = getCandidateBootstrapDirs();
  var bundleSelection = pickBundlePath(candidateDirs);
  var panelGlobal = getTutorPanelGlobal();
  if (!panelGlobal) {
    fail('Bundle loaded but CavalryTutorPanel global not found.');
  }

  var tutorialSelection = pickTutorialPath(candidateDirs);
  var tutorialObject = tutorialSelection.tutorialObject;
  var baseDir = bundleSelection.baseDir || tutorialSelection.baseDir || '';
  var BUNDLE_PATH = bundleSelection.bundlePath;
  var TUTORIAL_PATH = tutorialSelection.tutorialPath;
  var PROGRESS_PATH = baseDir ? joinPath(baseDir, CONFIG.progressFolderName) : CONFIG.progressFolderName;
  var hostApi = createHostApiBridge();
  var hostUi = createHostUiBridge();

  var app = panelGlobal.boot({
    hostApi: hostApi,
    hostUi: hostUi,
    tutorialObject: tutorialObject,
    progressPath: PROGRESS_PATH
  });

  // Optional debug hooks to drive flow while wiring real panel buttons.
  var debugHooks = {
    app: app,
    checkStep: function () { return app.panelUi.onCheckStep({}); },
    nextStep: function () { return app.panelUi.onNextStep(); },
    showHint: function () { return app.panelUi.onShowHint(); },
    focusLayer: function () { return app.panelUi.onFocusLayer(); },
    autoApply: function () { return app.panelUi.onAutoApply(); },
    resetStep: function () { return app.panelUi.onResetStep(); },
    resetTutorial: function () { return app.panelUi.onResetTutorial(); }
  };
  publishDebugHooks(debugHooks);
  runConfiguredDebugAction(debugHooks);

  log('Bootstrap complete. Tutorial loaded: ' + tutorialObject.id + ' from ' + TUTORIAL_PATH);
})();
