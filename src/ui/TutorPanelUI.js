'use strict';

var StepCard = require('./components/StepCard');
var ProgressBar = require('./components/ProgressBar');
var HintPanel = require('./components/HintPanel');
var ValidationSummary = require('./components/ValidationSummary');

function TutorPanelUI(options) {
  var opts = options || {};
  this.engine = opts.engine;
  this.logger = opts.logger;
  this.hostUi = opts.hostUi || null;

  this.stepCard = new StepCard();
  this.progressBar = new ProgressBar();
  this.hintPanel = new HintPanel();
  this.validationSummary = new ValidationSummary();

  this.hintIndex = 0;
  this.lastRender = null;
}

TutorPanelUI.prototype.mount = function mount() {
  var self = this;
  var host = this.hostUi;
  var actionMap = {
    checkStep: function checkStep(payload) {
      return self.onCheckStep(payload || {});
    },
    nextStep: function nextStep() {
      return self.onNextStep();
    },
    focusLayer: function focusLayer() {
      return self.onFocusLayer();
    },
    showHint: function showHint() {
      return self.onShowHint();
    },
    autoApply: function autoApply() {
      return self.onAutoApply();
    },
    resetStep: function resetStep() {
      return self.onResetStep();
    },
    resetTutorial: function resetTutorial() {
      return self.onResetTutorial();
    }
  };

  if (host && typeof host.createDockWidget === 'function') {
    host = host.createDockWidget({
      id: 'cavalryTutorPanel',
      title: 'Cavalry Tutor Panel',
      dockable: true
    }) || host;
  } else if (host && typeof host.createDockablePanel === 'function') {
    host = host.createDockablePanel({
      id: 'cavalryTutorPanel',
      title: 'Cavalry Tutor Panel'
    }) || host;
  } else if (host && typeof host.createPanel === 'function') {
    host = host.createPanel({
      id: 'cavalryTutorPanel',
      title: 'Cavalry Tutor Panel'
    }) || host;
  }

  if (host && typeof host.bindActions === 'function') {
    host.bindActions(actionMap);
  } else if (host && typeof host.registerActions === 'function') {
    host.registerActions(actionMap);
  } else if (host && typeof host.setCallbacks === 'function') {
    host.setCallbacks(actionMap);
  } else if (host && typeof host.setActionHandler === 'function') {
    Object.keys(actionMap).forEach(function eachAction(name) {
      host.setActionHandler(name, actionMap[name]);
    });
  } else if (host && typeof host.on === 'function') {
    Object.keys(actionMap).forEach(function eachAction(name) {
      host.on(name, actionMap[name]);
    });
  } else if (host && typeof host === 'object') {
    host.actions = actionMap;
  }

  this.hostUi = host;
  return this.render();
};

TutorPanelUI.prototype.render = function render() {
  var step = this.engine.getCurrentStep();
  var progress = this.engine.getProgress();
  var isStepCompleted = !!(step && this.engine.state.completedSteps.indexOf(step.id) !== -1);

  var view = {
    header: {
      title: this.engine.tutorial ? this.engine.tutorial.title : 'Cavalry Tutor Panel',
      stepCount: progress.total
    },
    progress: this.progressBar.render(progress),
    stepCard: this.stepCard.render(step, {
      allowAutoApply: !!(this.engine.tutorial && this.engine.tutorial.settings && this.engine.tutorial.settings.allowAutoApply),
      canNextStep: isStepCompleted
    }),
    hint: this.hintPanel.render(step, this.hintIndex),
    validation: this.validationSummary.render(this.engine.lastValidation),
    completion: this.engine.isCompleted()
      ? {
          title: 'Tutorial Completed',
          message: 'You finished all steps for this scene.'
        }
      : null,
    error: this.engine.lastError
  };

  this.lastRender = view;

  if (this.hostUi && typeof this.hostUi.update === 'function') {
    this.hostUi.update(view);
  }

  return view;
};

TutorPanelUI.prototype.onCheckStep = function onCheckStep(runtimeContext) {
  var result = this.engine.checkCurrentStep(runtimeContext || {});
  return {
    result: result,
    view: this.render()
  };
};

TutorPanelUI.prototype.onNextStep = function onNextStep() {
  this.engine.nextStep();
  this.hintIndex = 0;
  return this.render();
};

TutorPanelUI.prototype.onFocusLayer = function onFocusLayer() {
  var focus = this.engine.focusCurrentTarget();
  return {
    focus: focus,
    view: this.render()
  };
};

TutorPanelUI.prototype.onShowHint = function onShowHint() {
  var step = this.engine.getCurrentStep();
  if (step && Array.isArray(step.hints) && step.hints.length > 0) {
    this.hintIndex = (this.hintIndex + 1) % step.hints.length;
  }
  this.engine.showHint(this.hintIndex);
  return this.render();
};

TutorPanelUI.prototype.onAutoApply = function onAutoApply() {
  var result = this.engine.applyAutoFixCurrentStep();
  return {
    autofix: result,
    view: this.render()
  };
};

TutorPanelUI.prototype.onResetStep = function onResetStep() {
  this.engine.resetStep();
  return this.render();
};

TutorPanelUI.prototype.onResetTutorial = function onResetTutorial() {
  this.engine.resetAll();
  this.hintIndex = 0;
  return this.render();
};

module.exports = TutorPanelUI;
