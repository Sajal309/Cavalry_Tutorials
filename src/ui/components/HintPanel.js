'use strict';

function HintPanel() {}

HintPanel.prototype.render = function render(step, hintIndex) {
  if (!step || !Array.isArray(step.hints) || !step.hints.length) {
    return {
      visible: false,
      text: 'No hints available.'
    };
  }

  var idx = typeof hintIndex === 'number' ? hintIndex : 0;
  return {
    visible: true,
    text: step.hints[idx] || step.hints[0]
  };
};

module.exports = HintPanel;
