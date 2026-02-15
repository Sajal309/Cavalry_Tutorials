'use strict';

var FuzzyMatch = require('../utils/FuzzyMatch');

function ValidationEngine(sceneAdapter, options) {
  this.sceneAdapter = sceneAdapter;
  this.options = options || {};
  this.defaultTolerance = typeof this.options.defaultTolerance === 'number' ? this.options.defaultTolerance : 0.001;
}

ValidationEngine.prototype.validateStep = function validateStep(step, resolvedTarget, context) {
  var checks = step && Array.isArray(step.checks) ? step.checks : [];
  var results = [];
  var hasBlockingFailure = false;

  for (var i = 0; i < checks.length; i += 1) {
    var check = checks[i];
    var result = this._runCheck(step, check, resolvedTarget, context || {});
    results.push(result);

    var required = check.required !== false;
    var blocking = required && !check.nonBlocking;
    if (!result.passed && blocking) {
      hasBlockingFailure = true;
    }
  }

  var passedCount = 0;
  for (var j = 0; j < results.length; j += 1) {
    if (results[j].passed) {
      passedCount += 1;
    }
  }

  return {
    stepId: step.id,
    passed: !hasBlockingFailure,
    summary: passedCount + '/' + results.length + ' checks passed',
    checks: results
  };
};

ValidationEngine.prototype._runCheck = function _runCheck(step, check, resolvedTarget, context) {
  var fn = this._checkHandlers()[check.type];
  if (!fn) {
    return this._result(check, false, 'Supported check type', 'Unknown type: ' + check.type, 'error', 'Update tutorial schema or engine.');
  }

  try {
    return fn.call(this, step, check, resolvedTarget, context);
  } catch (error) {
    return this._result(
      check,
      false,
      'Check executes without adapter errors',
      'Runtime error: ' + error.message,
      'error',
      'Retry, or use fallback if host API is unavailable.'
    );
  }
};

ValidationEngine.prototype._checkHandlers = function _checkHandlers() {
  return {
    layer_exists: this._checkLayerExists,
    layer_type_is: this._checkLayerType,
    name_matches: this._checkNameMatches,
    attr_range: this._checkAttrRange,
    attr_equals_tolerant: this._checkAttrEqualsTolerant,
    keyframe_exists: this._checkKeyframeExists,
    keyframe_value_tolerant: this._checkKeyframeValue,
    connection_exists: this._checkConnectionExists,
    manual_confirm: this._checkManualConfirm
  };
};

ValidationEngine.prototype._targetLayer = function _targetLayer(resolvedTarget) {
  return resolvedTarget && resolvedTarget.found ? resolvedTarget.layer : null;
};

ValidationEngine.prototype._result = function _result(check, passed, expected, actual, severity, suggestion) {
  return {
    checkId: check.id,
    passed: !!passed,
    expected: expected,
    actual: actual,
    severity: severity || check.severity || 'error',
    suggestion: suggestion || check.suggestion
  };
};

ValidationEngine.prototype._checkLayerExists = function _checkLayerExists(step, check, resolvedTarget) {
  var layer = this._targetLayer(resolvedTarget);
  return this._result(
    check,
    !!layer,
    'Layer for logical target ' + step.target.logicalId + ' exists',
    layer ? 'Layer found: ' + layer.name : 'No matching layer found',
    check.severity || 'error'
  );
};

ValidationEngine.prototype._checkLayerType = function _checkLayerType(step, check, resolvedTarget) {
  var layer = this._targetLayer(resolvedTarget);
  var expectedType = check.expectedType || step.target.preferredType;

  if (!layer) {
    return this._result(check, false, 'Layer type is ' + expectedType, 'Layer is missing', 'error');
  }

  var pass = String(layer.type || '').toLowerCase() === String(expectedType || '').toLowerCase();
  return this._result(check, pass, 'Layer type is ' + expectedType, 'Found type: ' + layer.type, 'error');
};

ValidationEngine.prototype._checkNameMatches = function _checkNameMatches(step, check, resolvedTarget) {
  var layer = this._targetLayer(resolvedTarget);
  if (!layer) {
    return this._result(check, false, 'Layer name matches expected hint', 'Layer is missing', 'error');
  }

  var names = check.allowedNames || step.target.nameHints || [];
  var best = null;
  for (var i = 0; i < names.length; i += 1) {
    var score = FuzzyMatch.similarityScore(layer.name || '', names[i]);
    if (!best || score > best.score) {
      best = { score: score, name: names[i] };
    }
  }

  var threshold = typeof check.threshold === 'number' ? check.threshold : 0.7;
  var passed = !!best && best.score >= threshold;

  return this._result(
    check,
    passed,
    'Name similar to one of [' + names.join(', ') + '] (threshold ' + threshold + ')',
    'Found name: ' + (layer.name || '') + ', best similarity ' + (best ? best.score.toFixed(2) : '0.00'),
    'error'
  );
};

ValidationEngine.prototype._checkAttrRange = function _checkAttrRange(step, check, resolvedTarget) {
  var layer = this._targetLayer(resolvedTarget);
  if (!layer) {
    return this._result(check, false, 'Attribute in range', 'Layer is missing', 'error');
  }

  var value = this.sceneAdapter.getAttribute(layer.id, check.attrPath);
  var min = Number(check.min);
  var max = Number(check.max);
  var isNumeric = typeof value === 'number' && !Number.isNaN(value);
  var pass = isNumeric && value >= min && value <= max;

  return this._result(
    check,
    pass,
    check.attrPath + ' between ' + min + ' and ' + max,
    check.attrPath + ' = ' + value,
    'error'
  );
};

ValidationEngine.prototype._checkAttrEqualsTolerant = function _checkAttrEqualsTolerant(step, check, resolvedTarget) {
  var layer = this._targetLayer(resolvedTarget);
  if (!layer) {
    return this._result(check, false, 'Attribute equals expected', 'Layer is missing', 'error');
  }

  var expected = check.expected;
  var actual = this.sceneAdapter.getAttribute(layer.id, check.attrPath);
  var tolerance = typeof check.tolerance === 'number' ? check.tolerance : this.defaultTolerance;
  var pass;

  if (typeof expected === 'number' && typeof actual === 'number') {
    pass = Math.abs(actual - expected) <= tolerance;
  } else {
    pass = actual === expected;
  }

  return this._result(
    check,
    pass,
    check.attrPath + ' equals ' + expected + ' (tol ' + tolerance + ')',
    check.attrPath + ' = ' + actual,
    'error'
  );
};

ValidationEngine.prototype._checkKeyframeExists = function _checkKeyframeExists(step, check, resolvedTarget) {
  var layer = this._targetLayer(resolvedTarget);
  if (!layer) {
    return this._result(check, false, 'Keyframe exists', 'Layer is missing', 'error');
  }

  var keyframes = this.sceneAdapter.getKeyframes(layer.id, check.attrPath);
  var frame = Number(check.frame);
  var found = false;

  for (var i = 0; i < keyframes.length; i += 1) {
    if (Number(keyframes[i].frame) === frame) {
      found = true;
      break;
    }
  }

  return this._result(
    check,
    found,
    'Keyframe at frame ' + frame + ' for ' + check.attrPath,
    found ? 'Found keyframe' : 'No keyframe found',
    'error'
  );
};

ValidationEngine.prototype._checkKeyframeValue = function _checkKeyframeValue(step, check, resolvedTarget) {
  var layer = this._targetLayer(resolvedTarget);
  if (!layer) {
    return this._result(check, false, 'Keyframe value near expected', 'Layer is missing', 'error');
  }

  var keyframes = this.sceneAdapter.getKeyframes(layer.id, check.attrPath);
  var frame = Number(check.frame);
  var expected = Number(check.expected);
  var tolerance = typeof check.tolerance === 'number' ? check.tolerance : this.defaultTolerance;
  var actual = null;

  for (var i = 0; i < keyframes.length; i += 1) {
    if (Number(keyframes[i].frame) === frame) {
      actual = Number(keyframes[i].value);
      break;
    }
  }

  if (actual === null || Number.isNaN(actual)) {
    return this._result(
      check,
      false,
      'Keyframe at frame ' + frame + ' for ' + check.attrPath,
      'Keyframe missing at frame ' + frame,
      'error'
    );
  }

  var pass = Math.abs(actual - expected) <= tolerance;
  return this._result(
    check,
    pass,
    check.attrPath + ' at frame ' + frame + ' ~= ' + expected + ' (tol ' + tolerance + ')',
    'Found value ' + actual,
    'error'
  );
};

ValidationEngine.prototype._checkConnectionExists = function _checkConnectionExists(step, check, resolvedTarget) {
  var layer = this._targetLayer(resolvedTarget);
  var all = this.sceneAdapter.getConnections(check.layerId || (layer ? layer.id : undefined));
  var expectedFrom = check.from;
  var expectedTo = check.to;

  var found = false;
  for (var i = 0; i < all.length; i += 1) {
    var c = all[i];
    if (expectedFrom && c.from !== expectedFrom) {
      continue;
    }
    if (expectedTo && c.to !== expectedTo) {
      continue;
    }
    found = true;
    break;
  }

  return this._result(
    check,
    found,
    'Connection exists' + (expectedFrom ? ' from ' + expectedFrom : '') + (expectedTo ? ' to ' + expectedTo : ''),
    found ? 'Connection found' : 'No matching connection found',
    'error'
  );
};

ValidationEngine.prototype._checkManualConfirm = function _checkManualConfirm(step, check, resolvedTarget, context) {
  var confirmations = context.manualConfirm || {};
  var confirmed = !!confirmations[check.id];
  var nonBlocking = !!check.nonBlocking;
  var passed = confirmed || nonBlocking;

  return this._result(
    check,
    passed,
    check.prompt || 'Manual confirmation required',
    confirmed ? 'User confirmed' : (nonBlocking ? 'Capability fallback accepted (non-blocking)' : 'Not confirmed yet'),
    check.severity || (nonBlocking ? 'warning' : 'error'),
    check.suggestion
  );
};

module.exports = ValidationEngine;
