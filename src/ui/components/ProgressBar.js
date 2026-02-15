'use strict';

function ProgressBar() {}

ProgressBar.prototype.render = function render(progress) {
  var pct = Math.max(0, Math.min(100, progress.percent || 0));
  var completed = progress.completed || 0;
  var total = progress.total || 0;

  return {
    text: 'Progress: ' + completed + '/' + total + ' (' + pct + '%)',
    percent: pct
  };
};

module.exports = ProgressBar;
