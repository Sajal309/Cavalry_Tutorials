#!/usr/bin/env node
'use strict';

var fs = require('fs');
var path = require('path');

var TargetResolver = require('../src/core/TargetResolver');
var ValidationEngine = require('../src/core/ValidationEngine');
var StepRunner = require('../src/core/StepRunner');
var Guard = require('../src/utils/Guard');

function parseArgs(argv) {
  var args = {
    tutorial: null,
    scene: null,
    sceneDir: null,
    step: null,
    help: false
  };

  for (var i = 2; i < argv.length; i += 1) {
    var token = argv[i];
    if (token === '--help' || token === '-h') {
      args.help = true;
      continue;
    }
    if (token === '--tutorial') {
      args.tutorial = argv[i + 1];
      i += 1;
      continue;
    }
    if (token === '--scene') {
      args.scene = argv[i + 1];
      i += 1;
      continue;
    }
    if (token === '--scene-dir') {
      args.sceneDir = argv[i + 1];
      i += 1;
      continue;
    }
    if (token === '--step') {
      args.step = argv[i + 1];
      i += 1;
      continue;
    }
  }

  return args;
}

function printHelp() {
  console.log('Cavalry Tutor Panel Mock Runner');
  console.log('');
  console.log('Usage:');
  console.log('  node tools/mockRunner.js --tutorial <tutorial.json> --scene <scene.json>');
  console.log('  node tools/mockRunner.js --tutorial <tutorial.json> --scene-dir <dir>');
  console.log('  node tools/mockRunner.js --tutorial <tutorial.json> --scene-dir <dir> --step <step_id>');
  console.log('');
  console.log('Examples:');
  console.log('  node tools/mockRunner.js --tutorial tutorials/samples/bouncy_dot_v1.json --scene-dir mock-scenes/bouncy_dot_v1');
  console.log('  node tools/mockRunner.js --tutorial tutorials/samples/bouncy_dot_v1.json --scene mock-scenes/bouncy_dot_v1/step_3.json --step step_3_position_animation');
}

function readJSON(filePath) {
  var absolutePath = path.resolve(filePath);
  var raw = fs.readFileSync(absolutePath, 'utf8');
  return JSON.parse(raw);
}

function deepGet(obj, attrPath) {
  return Guard.deepGet(obj, attrPath, undefined);
}

function toNestedObject(attrPath, value) {
  var parts = String(attrPath || '').split('.');
  var root = {};
  var node = root;

  for (var i = 0; i < parts.length; i += 1) {
    var key = parts[i];
    if (i === parts.length - 1) {
      node[key] = value;
    } else {
      node[key] = {};
      node = node[key];
    }
  }

  return root;
}

function mergeObject(target, patch) {
  var keys = Object.keys(patch || {});
  for (var i = 0; i < keys.length; i += 1) {
    var key = keys[i];
    if (patch[key] && typeof patch[key] === 'object' && !Array.isArray(patch[key])) {
      if (!target[key] || typeof target[key] !== 'object' || Array.isArray(target[key])) {
        target[key] = {};
      }
      mergeObject(target[key], patch[key]);
      continue;
    }
    target[key] = patch[key];
  }
  return target;
}

function InMemorySceneAdapter(snapshot) {
  this.snapshot = snapshot || { layers: [], connections: [] };
}

InMemorySceneAdapter.prototype.getLayers = function getLayers() {
  return (this.snapshot.layers || []).map(function (layer) {
    return {
      id: String(layer.id),
      name: String(layer.name || ''),
      type: String(layer.type || ''),
      parentId: layer.parentId || null,
      attrs: layer.attrs || {},
      keyframes: layer.keyframes || {}
    };
  });
};

InMemorySceneAdapter.prototype.findLayerById = function findLayerById(id) {
  var layers = this.getLayers();
  for (var i = 0; i < layers.length; i += 1) {
    if (String(layers[i].id) === String(id)) {
      return layers[i];
    }
  }
  return null;
};

InMemorySceneAdapter.prototype.findLayersByNameFuzzy = function findLayersByNameFuzzy(name) {
  var target = String(name || '').toLowerCase();
  var layers = this.getLayers();
  return layers
    .filter(function (layer) {
      return String(layer.name || '').toLowerCase().indexOf(target) !== -1;
    })
    .map(function (layer) {
      return { layer: layer, score: 0.8 };
    });
};

InMemorySceneAdapter.prototype.findLayersByType = function findLayersByType(type) {
  var wanted = String(type || '').toLowerCase();
  return this.getLayers().filter(function (layer) {
    return String(layer.type || '').toLowerCase() === wanted;
  });
};

InMemorySceneAdapter.prototype.getAttribute = function getAttribute(layerId, attrPath) {
  var layer = this.findLayerById(layerId);
  if (!layer) {
    return undefined;
  }
  return deepGet(layer.attrs || {}, attrPath);
};

InMemorySceneAdapter.prototype.setAttribute = function setAttribute(layerId, attrPath, value) {
  var i;
  for (i = 0; i < (this.snapshot.layers || []).length; i += 1) {
    var layer = this.snapshot.layers[i];
    if (String(layer.id) === String(layerId)) {
      if (!layer.attrs || typeof layer.attrs !== 'object') {
        layer.attrs = {};
      }
      mergeObject(layer.attrs, toNestedObject(attrPath, value));
      return true;
    }
  }
  return false;
};

InMemorySceneAdapter.prototype.createLayer = function createLayer(type, options) {
  var nextId = 'layer_' + String((this.snapshot.layers || []).length + 1);
  var layer = {
    id: nextId,
    name: options && options.name ? String(options.name) : nextId,
    type: String(type || 'Layer'),
    attrs: {},
    keyframes: {}
  };

  if (!this.snapshot.layers) {
    this.snapshot.layers = [];
  }
  this.snapshot.layers.push(layer);
  return layer;
};

InMemorySceneAdapter.prototype.connect = function connect(fromEndpoint, toEndpoint) {
  if (!this.snapshot.connections) {
    this.snapshot.connections = [];
  }
  this.snapshot.connections.push({ from: fromEndpoint, to: toEndpoint });
  return true;
};

InMemorySceneAdapter.prototype.getConnections = function getConnections() {
  return (this.snapshot.connections || []).slice();
};

InMemorySceneAdapter.prototype.getKeyframes = function getKeyframes(layerId, attrPath) {
  var layer = this.findLayerById(layerId);
  if (!layer || !layer.keyframes) {
    return [];
  }
  return (layer.keyframes[attrPath] || []).slice();
};

InMemorySceneAdapter.prototype.selectLayer = function selectLayer() {
  return true;
};

InMemorySceneAdapter.prototype.renameLayer = function renameLayer(layerId, name) {
  var i;
  for (i = 0; i < (this.snapshot.layers || []).length; i += 1) {
    var layer = this.snapshot.layers[i];
    if (String(layer.id) === String(layerId)) {
      layer.name = String(name || '');
      return true;
    }
  }
  return false;
};

function resolveSceneFile(args, step, index) {
  if (args.scene) {
    return args.scene;
  }

  if (!args.sceneDir) {
    throw new Error('Provide --scene or --scene-dir');
  }

  var byIndex = path.join(args.sceneDir, 'step_' + String(index + 1) + '.json');
  if (fs.existsSync(byIndex)) {
    return byIndex;
  }

  var byId = path.join(args.sceneDir, step.id + '.json');
  if (fs.existsSync(byId)) {
    return byId;
  }

  throw new Error('No scene snapshot for step ' + step.id + '. Expected ' + byIndex + ' or ' + byId);
}

function printResult(step, result, sceneFile) {
  var icon = result.validation.passed ? 'PASS' : 'FAIL';
  console.log('');
  console.log('[' + icon + '] ' + step.id + ' - ' + step.title);
  console.log('Scene: ' + sceneFile);
  console.log('Summary: ' + result.validation.summary);

  for (var i = 0; i < result.validation.checks.length; i += 1) {
    var check = result.validation.checks[i];
    var checkIcon = check.passed ? '  + ' : '  - ';
    console.log(checkIcon + check.checkId + ' | expected: ' + check.expected + ' | actual: ' + check.actual);
    if (!check.passed && check.suggestion) {
      console.log('    suggestion: ' + check.suggestion);
    }
  }
}

function run() {
  var args = parseArgs(process.argv);
  if (args.help) {
    printHelp();
    return;
  }

  if (!args.tutorial) {
    printHelp();
    throw new Error('Missing --tutorial');
  }

  if (!args.scene && !args.sceneDir) {
    printHelp();
    throw new Error('Missing --scene or --scene-dir');
  }

  var tutorial = readJSON(args.tutorial);
  var steps = tutorial.steps || [];

  if (args.step) {
    steps = steps.filter(function (step) {
      return step.id === args.step;
    });
    if (!steps.length) {
      throw new Error('Step not found in tutorial: ' + args.step);
    }
  }

  var failed = 0;

  for (var i = 0; i < steps.length; i += 1) {
    var step = steps[i];
    var sceneFile = resolveSceneFile(args, step, i);
    var sceneSnapshot = readJSON(sceneFile);

    var adapter = new InMemorySceneAdapter(sceneSnapshot);
    var resolver = new TargetResolver(adapter, { threshold: 0.7 });
    var validator = new ValidationEngine(adapter, { defaultTolerance: 0.01 });
    var runner = new StepRunner({
      adapter: adapter,
      targetResolver: resolver,
      validationEngine: validator,
      logger: null
    });

    var appState = {
      tutorialId: tutorial.id,
      sceneFingerprint: 'mock-scene',
      currentStepIndex: i,
      completedSteps: [],
      relinkMap: sceneSnapshot.relinkMap || {},
      attemptsPerStep: {},
      startedAt: Date.now(),
      lastUpdatedAt: Date.now()
    };

    var result = runner.runStep(step, appState, {
      manualConfirm: sceneSnapshot.manualConfirm || {}
    });

    printResult(step, result, path.resolve(sceneFile));

    if (!result.validation.passed) {
      failed += 1;
    }
  }

  console.log('');
  if (failed === 0) {
    console.log('All selected steps passed.');
  } else {
    console.log('Failed steps: ' + failed);
    process.exitCode = 1;
  }
}

try {
  run();
} catch (error) {
  console.error('Error: ' + error.message);
  process.exitCode = 1;
}
