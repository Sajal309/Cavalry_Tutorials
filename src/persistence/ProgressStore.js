'use strict';

var Guard = require('../utils/Guard');
var Path = require('../utils/Path');

function getCwdSafe() {
  if (typeof process !== 'undefined' && process && typeof process.cwd === 'function') {
    return process.cwd();
  }
  return '.';
}

function defaultState(tutorialId, sceneFingerprint) {
  var ts = Guard.now();
  return {
    tutorialId: tutorialId,
    sceneFingerprint: sceneFingerprint,
    currentStepIndex: 0,
    completedSteps: [],
    relinkMap: {},
    attemptsPerStep: {},
    startedAt: ts,
    lastUpdatedAt: ts
  };
}

function sanitizeKey(value) {
  return String(value || 'unknown').replace(/[^a-zA-Z0-9._-]/g, '_');
}

function ProgressStore(options) {
  var opts = options || {};
  this.basePath = opts.basePath || Path.join([getCwdSafe(), '.cavalry_tutor_panel']);
  this.io = opts.io || null;
  this.memory = {};

  if (this.io && typeof this.io.mkdirSync === 'function') {
    try {
      this.io.mkdirSync(this.basePath, { recursive: true });
    } catch (error) {
      // non-fatal in memory fallback mode
    }
  }
}

ProgressStore.prototype._buildKey = function _buildKey(tutorialId, sceneFingerprint) {
  return sanitizeKey(tutorialId) + '__' + sanitizeKey(sceneFingerprint);
};

ProgressStore.prototype._filePath = function _filePath(tutorialId, sceneFingerprint) {
  return Path.join([this.basePath, this._buildKey(tutorialId, sceneFingerprint) + '.json']);
};

ProgressStore.prototype.load = function load(tutorialId, sceneFingerprint) {
  var fallback = defaultState(tutorialId, sceneFingerprint);
  var key = this._buildKey(tutorialId, sceneFingerprint);

  if (!this.io || typeof this.io.readFileSync !== 'function') {
    return this.memory[key] || fallback;
  }

  var filePath = this._filePath(tutorialId, sceneFingerprint);

  try {
    if (!this.io.existsSync(filePath)) {
      return fallback;
    }

    var raw = this.io.readFileSync(filePath, 'utf8');
    var parsed = Guard.safeParseJSON(raw);

    if (!parsed.ok || !Guard.isObject(parsed.value)) {
      this._backupCorrupt(filePath, raw);
      return fallback;
    }

    return Object.assign({}, fallback, parsed.value, {
      tutorialId: tutorialId,
      sceneFingerprint: sceneFingerprint
    });
  } catch (error) {
    throw Guard.createError(
      'E_PERSISTENCE_IO_FAILED',
      'Failed to load tutorial progress.',
      { cause: error.message }
    );
  }
};

ProgressStore.prototype.save = function save(state) {
  Guard.assert(state && state.tutorialId, 'E_PERSISTENCE_IO_FAILED', 'Cannot save state without tutorialId.');
  Guard.assert(state && state.sceneFingerprint, 'E_PERSISTENCE_IO_FAILED', 'Cannot save state without sceneFingerprint.');

  var key = this._buildKey(state.tutorialId, state.sceneFingerprint);
  var payload = Object.assign({}, state, { lastUpdatedAt: Guard.now() });

  if (!this.io || typeof this.io.writeFileSync !== 'function') {
    this.memory[key] = payload;
    return;
  }

  try {
    var filePath = this._filePath(state.tutorialId, state.sceneFingerprint);
    this.io.mkdirSync(this.basePath, { recursive: true });
    this.io.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
  } catch (error) {
    throw Guard.createError(
      'E_PERSISTENCE_IO_FAILED',
      'Failed to persist tutorial progress.',
      { cause: error.message }
    );
  }
};

ProgressStore.prototype.reset = function reset(tutorialId, sceneFingerprint) {
  var key = this._buildKey(tutorialId, sceneFingerprint);
  delete this.memory[key];

  if (!this.io || typeof this.io.unlinkSync !== 'function') {
    return;
  }

  var filePath = this._filePath(tutorialId, sceneFingerprint);
  if (this.io.existsSync(filePath)) {
    this.io.unlinkSync(filePath);
  }
};

ProgressStore.prototype._backupCorrupt = function _backupCorrupt(filePath, raw) {
  if (!this.io || typeof this.io.writeFileSync !== 'function') {
    return;
  }

  try {
    var backupPath = filePath + '.corrupt.' + Guard.now();
    this.io.writeFileSync(backupPath, raw || '', 'utf8');
  } catch (error) {
    // Swallow backup errors; caller still gets reset behavior.
  }
};

ProgressStore.defaultState = defaultState;

module.exports = ProgressStore;
