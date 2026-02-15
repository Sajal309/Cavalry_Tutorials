'use strict';

function ValidationSummary() {}

ValidationSummary.prototype.render = function render(validation) {
  if (!validation) {
    return {
      heading: 'Validation',
      lines: ['Run Check Step to see results.']
    };
  }

  var lines = [];
  for (var i = 0; i < validation.checks.length; i += 1) {
    var check = validation.checks[i];
    var status = check.passed ? '[PASS]' : '[FAIL]';
    var line = status + ' ' + check.expected + ' | actual: ' + check.actual;
    if (!check.passed && check.suggestion) {
      line += ' | hint: ' + check.suggestion;
    }
    lines.push(line);
  }

  return {
    heading: validation.summary,
    lines: lines
  };
};

module.exports = ValidationSummary;
