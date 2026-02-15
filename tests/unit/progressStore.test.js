'use strict';

var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');

var ProgressStore = require('../../src/persistence/ProgressStore');

function test(name, fn) {
  try {
    fn();
    console.log('PASS', name);
  } catch (error) {
    console.error('FAIL', name);
    throw error;
  }
}

test('save and load progress by tutorial + scene fingerprint', function () {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctp-progress-'));
  var store = new ProgressStore({ basePath: dir, io: fs });

  var state = {
    tutorialId: 'bouncy_dot_v1',
    sceneFingerprint: 'abc123',
    currentStepIndex: 2,
    completedSteps: ['step_1_create_dot', 'step_2_style_dot'],
    relinkMap: { dot: 'layer-11' },
    attemptsPerStep: { step_2_style_dot: 3 },
    startedAt: Date.now(),
    lastUpdatedAt: Date.now()
  };

  store.save(state);
  var loaded = store.load('bouncy_dot_v1', 'abc123');

  assert.strictEqual(loaded.currentStepIndex, 2);
  assert.strictEqual(loaded.completedSteps.length, 2);
  assert.strictEqual(loaded.relinkMap.dot, 'layer-11');
});

test('corrupt JSON is backed up and replaced with default state', function () {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctp-corrupt-'));
  var store = new ProgressStore({ basePath: dir, io: fs });

  var filePath = path.join(dir, 'tutorial__scene.json');
  fs.writeFileSync(filePath, '{ invalid json', 'utf8');

  // Create matching key by using same ids.
  var loaded = store.load('tutorial', 'scene');
  assert.strictEqual(loaded.currentStepIndex, 0);

  var files = fs.readdirSync(dir);
  var backupFound = files.some(function (name) {
    return name.indexOf('tutorial__scene.json.corrupt.') === 0;
  });

  assert.strictEqual(backupFound, true);
});

test('reset removes saved progress file', function () {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctp-reset-'));
  var store = new ProgressStore({ basePath: dir, io: fs });

  var state = {
    tutorialId: 't1',
    sceneFingerprint: 's1',
    currentStepIndex: 1,
    completedSteps: ['a'],
    relinkMap: {},
    attemptsPerStep: {},
    startedAt: Date.now(),
    lastUpdatedAt: Date.now()
  };

  store.save(state);
  store.reset('t1', 's1');

  var loaded = store.load('t1', 's1');
  assert.strictEqual(loaded.currentStepIndex, 0);
});
