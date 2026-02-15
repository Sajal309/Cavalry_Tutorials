'use strict';

function StepCard() {}

StepCard.prototype.render = function render(step, opts) {
  var options = opts || {};
  return {
    title: step ? step.title : 'No Step Loaded',
    instruction: step ? step.instruction : 'Load a tutorial to begin.',
    referenceImage: step && step.referenceImage ? step.referenceImage : null,
    successMessage: step ? step.successMessage : null,
    controls: {
      canFocus: !!step,
      canCheck: !!step,
      canShowHint: !!step,
      canAutoApply: !!(step && step.autofix && step.autofix.enabled && options.allowAutoApply),
      canResetStep: !!step,
      canNextStep: !!options.canNextStep
    }
  };
};

module.exports = StepCard;
