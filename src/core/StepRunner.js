'use strict';

function StepRunner(options) {
  var opts = options || {};
  this.adapter = opts.adapter;
  this.targetResolver = opts.targetResolver;
  this.validationEngine = opts.validationEngine;
  this.logger = opts.logger;
}

StepRunner.prototype.runStep = function runStep(step, appState, runtimeContext) {
  var resolution = this.targetResolver.resolve(step.target, appState.relinkMap || {});

  var result = this.validationEngine.validateStep(
    step,
    resolution,
    runtimeContext || {}
  );

  if (this.logger) {
    this.logger.log('step_checked', {
      tutorialId: appState.tutorialId,
      stepId: step.id,
      passed: result.passed
    });

    this.logger.log(result.passed ? 'step_passed' : 'step_failed', {
      tutorialId: appState.tutorialId,
      stepId: step.id,
      summary: result.summary
    });
  }

  return {
    resolution: resolution,
    validation: result
  };
};

StepRunner.prototype.applyAutofix = function applyAutofix(step, appState) {
  var autofix = step.autofix;
  if (!autofix || !autofix.enabled || !Array.isArray(autofix.actions)) {
    return {
      applied: false,
      details: ['Autofix not available for this step.']
    };
  }

  var details = [];
  var logicalToLayer = appState.relinkMap || {};

  for (var i = 0; i < autofix.actions.length; i += 1) {
    var action = autofix.actions[i];
    var targetLayerId;

    try {
      switch (action.type) {
        case 'create_layer': {
          var created = this.adapter.createLayer(action.layerType, action.options || {});
          if (action.name) {
            this.adapter.renameLayer(created.id, action.name);
          }
          if (action.assignToLogicalId) {
            logicalToLayer[action.assignToLogicalId] = created.id;
          }
          details.push('Created layer ' + created.id + ' (' + action.layerType + ')');
          break;
        }
        case 'set_attr': {
          targetLayerId = action.layerId || logicalToLayer[action.logicalId];
          if (!targetLayerId) {
            details.push('Skipped set_attr because layer target is unresolved.');
            break;
          }
          this.adapter.setAttribute(targetLayerId, action.attrPath, action.value);
          details.push('Set ' + action.attrPath + ' on layer ' + targetLayerId);
          break;
        }
        case 'rename_layer': {
          targetLayerId = action.layerId || logicalToLayer[action.logicalId];
          if (!targetLayerId) {
            details.push('Skipped rename_layer because layer target is unresolved.');
            break;
          }
          this.adapter.renameLayer(targetLayerId, action.name);
          details.push('Renamed layer ' + targetLayerId + ' to ' + action.name);
          break;
        }
        case 'connect': {
          this.adapter.connect(action.from, action.to);
          details.push('Created connection from ' + action.from + ' to ' + action.to);
          break;
        }
        case 'select_layer': {
          targetLayerId = action.layerId || logicalToLayer[action.logicalId];
          if (!targetLayerId) {
            details.push('Skipped select_layer because layer target is unresolved.');
            break;
          }
          this.adapter.selectLayer(targetLayerId);
          details.push('Selected layer ' + targetLayerId);
          break;
        }
        default:
          details.push('Skipped unknown autofix action type: ' + action.type);
      }
    } catch (error) {
      details.push('Autofix action failed (' + action.type + '): ' + error.message);
    }
  }

  if (this.logger) {
    this.logger.log('autofix_used', {
      tutorialId: appState.tutorialId,
      stepId: step.id,
      details: details
    });
  }

  return {
    applied: true,
    details: details,
    relinkMap: logicalToLayer
  };
};

StepRunner.prototype.focusTarget = function focusTarget(step, appState) {
  var resolution = this.targetResolver.resolve(step.target, appState.relinkMap || {});
  if (!resolution.found) {
    return {
      ok: false,
      message: 'Target not found for focus. Relink may be required.'
    };
  }

  var selected = this.adapter.selectLayer(resolution.layerId);
  return {
    ok: !!selected,
    message: selected ? 'Target focused.' : 'Selection API unavailable in this host version.'
  };
};

module.exports = StepRunner;
