'use strict';

var Guard = require('../utils/Guard');
var ProgressStore = require('../persistence/ProgressStore');

function TutorialEngine(options) {
  var opts = options || {};
  this.adapter = opts.adapter;
  this.progressStore = opts.progressStore || new ProgressStore();
  this.logger = opts.logger;
  this.stepRunner = opts.stepRunner;

  this.tutorial = null;
  this.state = null;
  this.lastValidation = null;
  this.lastError = null;
}

TutorialEngine.prototype.loadTutorialObject = function loadTutorialObject(tutorial, sceneFingerprint) {
  try {
    this._validateTutorialShape(tutorial);
  } catch (error) {
    this.lastError = {
      code: 'E_JSON_SCHEMA_INVALID',
      message: 'Tutorial JSON is invalid.',
      cause: error.message,
      recovery: {
        primaryAction: 'Retry',
        detail: 'Fix tutorial schema errors and reload the file.'
      }
    };
    throw error;
  }

  this.tutorial = tutorial;

  var loaded = this.progressStore.load(tutorial.id, sceneFingerprint);
  this.state = Object.assign(
    ProgressStore.defaultState(tutorial.id, sceneFingerprint),
    loaded
  );

  this.state.tutorialId = tutorial.id;
  this.state.sceneFingerprint = sceneFingerprint;
  this.state.lastUpdatedAt = Guard.now();

  if (this.logger) {
    this.logger.log('tutorial_started', {
      tutorialId: tutorial.id,
      sceneFingerprint: sceneFingerprint
    });
  }

  this._persist();
  return this.state;
};

TutorialEngine.prototype._validateTutorialShape = function _validateTutorialShape(tutorial) {
  Guard.assert(tutorial && tutorial.id, 'E_JSON_SCHEMA_INVALID', 'Missing tutorial.id');
  Guard.assert(Array.isArray(tutorial.steps) && tutorial.steps.length > 0, 'E_JSON_SCHEMA_INVALID', 'Tutorial must include steps.');

  for (var i = 0; i < tutorial.steps.length; i += 1) {
    var step = tutorial.steps[i];
    Guard.assert(step.id, 'E_JSON_SCHEMA_INVALID', 'Step is missing id at index ' + i);
    Guard.assert(Array.isArray(step.checks), 'E_JSON_SCHEMA_INVALID', 'Step ' + step.id + ' is missing checks array.');
    Guard.assert(step.target && step.target.logicalId, 'E_JSON_SCHEMA_INVALID', 'Step ' + step.id + ' is missing target.logicalId');
  }
};

TutorialEngine.prototype.getCurrentStep = function getCurrentStep() {
  if (!this.tutorial || !this.state) {
    return null;
  }
  return this.tutorial.steps[this.state.currentStepIndex] || null;
};

TutorialEngine.prototype.getProgress = function getProgress() {
  if (!this.tutorial || !this.state) {
    return {
      total: 0,
      completed: 0,
      percent: 0
    };
  }

  var total = this.tutorial.steps.length;
  var completed = this.state.completedSteps.length;
  var percent = total ? Math.round((completed / total) * 100) : 0;
  return {
    total: total,
    completed: completed,
    percent: percent
  };
};

TutorialEngine.prototype.checkCurrentStep = function checkCurrentStep(runtimeContext) {
  var step = this.getCurrentStep();
  Guard.assert(step, 'E_TUTORIAL_LOAD_FAILED', 'No active step loaded.');

  var attempts = this.state.attemptsPerStep[step.id] || 0;
  this.state.attemptsPerStep[step.id] = attempts + 1;

  var run = this.stepRunner.runStep(step, this.state, runtimeContext || {});
  this.lastValidation = run.validation;

  if (run.validation.passed) {
    if (this.state.completedSteps.indexOf(step.id) === -1) {
      this.state.completedSteps.push(step.id);
    }
  }

  this._persist();

  return {
    step: step,
    resolution: run.resolution,
    validation: run.validation
  };
};

TutorialEngine.prototype.nextStep = function nextStep() {
  var step = this.getCurrentStep();
  if (!step) {
    return false;
  }

  var completed = this.state.completedSteps.indexOf(step.id) !== -1;
  if (!completed) {
    return false;
  }

  var next = Math.min(this.state.currentStepIndex + 1, this.tutorial.steps.length - 1);
  this.state.currentStepIndex = next;
  this._persist();

  if (this.isCompleted() && this.logger) {
    this.logger.log('tutorial_completed', {
      tutorialId: this.state.tutorialId,
      sceneFingerprint: this.state.sceneFingerprint
    });
  }

  return true;
};

TutorialEngine.prototype.isCompleted = function isCompleted() {
  if (!this.tutorial || !this.state) {
    return false;
  }
  return this.state.completedSteps.length >= this.tutorial.steps.length;
};

TutorialEngine.prototype.resetStep = function resetStep() {
  this.lastValidation = null;
  this._persist();
};

TutorialEngine.prototype.resetAll = function resetAll() {
  var tutorialId = this.state.tutorialId;
  var sceneFingerprint = this.state.sceneFingerprint;
  this.progressStore.reset(tutorialId, sceneFingerprint);
  this.state = ProgressStore.defaultState(tutorialId, sceneFingerprint);
  this._persist();
};

TutorialEngine.prototype.showHint = function showHint(index) {
  var step = this.getCurrentStep();
  if (!step || !Array.isArray(step.hints)) {
    return null;
  }

  var hintIndex = typeof index === 'number' ? index : 0;
  var hint = step.hints[hintIndex] || step.hints[0] || null;

  if (this.logger && hint) {
    this.logger.log('hint_opened', {
      tutorialId: this.state.tutorialId,
      stepId: step.id,
      hintIndex: hintIndex
    });
  }

  return hint;
};

TutorialEngine.prototype.focusCurrentTarget = function focusCurrentTarget() {
  var step = this.getCurrentStep();
  Guard.assert(step, 'E_TUTORIAL_LOAD_FAILED', 'No active step loaded.');
  return this.stepRunner.focusTarget(step, this.state);
};

TutorialEngine.prototype.applyAutoFixCurrentStep = function applyAutoFixCurrentStep() {
  var step = this.getCurrentStep();
  Guard.assert(step, 'E_TUTORIAL_LOAD_FAILED', 'No active step loaded.');

  var result = this.stepRunner.applyAutofix(step, this.state);
  if (result.relinkMap) {
    this.state.relinkMap = result.relinkMap;
  }
  this._persist();
  return result;
};

TutorialEngine.prototype.relinkTarget = function relinkTarget(logicalId, layerId) {
  this.state.relinkMap[logicalId] = layerId;
  this._persist();
};

TutorialEngine.prototype.abandon = function abandon(reason) {
  if (this.logger && this.state) {
    this.logger.log('tutorial_abandoned', {
      tutorialId: this.state.tutorialId,
      sceneFingerprint: this.state.sceneFingerprint,
      reason: reason || 'user_exit'
    });
  }
};

TutorialEngine.prototype._persist = function _persist() {
  if (!this.state) {
    return;
  }

  this.state.lastUpdatedAt = Guard.now();

  try {
    this.progressStore.save(this.state);
  } catch (error) {
    this.lastError = {
      code: 'E_PERSISTENCE_IO_FAILED',
      message: 'Progress could not be saved. Session continues in memory.',
      cause: error.message,
      recovery: {
        primaryAction: 'Reset',
        detail: 'Reset progress storage or check file permissions.'
      }
    };
  }
};

module.exports = TutorialEngine;
