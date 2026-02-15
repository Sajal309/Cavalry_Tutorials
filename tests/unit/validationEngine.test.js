'use strict';

var assert = require('assert');
var ValidationEngine = require('../../src/core/ValidationEngine');

function createAdapter() {
  return {
    getAttribute: function getAttribute(layerId, path) {
      var attrs = {
        'layer-1': {
          'size.x': 120,
          'size.y': 121,
          'fill.enabled': true
        }
      };
      return attrs[layerId] ? attrs[layerId][path] : undefined;
    },
    getKeyframes: function getKeyframes(layerId, attrPath) {
      if (layerId !== 'layer-1') {
        return [];
      }
      if (attrPath === 'pos.x') {
        return [
          { frame: 0, value: -398 },
          { frame: 60, value: 402 }
        ];
      }
      if (attrPath === 'scale') {
        return [
          { frame: 0, value: 100 },
          { frame: 30, value: 124 },
          { frame: 60, value: 101 }
        ];
      }
      return [];
    },
    getConnections: function getConnections() {
      return [
        { from: 'layer-1.out', to: 'layer-2.in' }
      ];
    }
  };
}

function test(name, fn) {
  try {
    fn();
    console.log('PASS', name);
  } catch (error) {
    console.error('FAIL', name);
    throw error;
  }
}

test('validates attr_range and tolerant equality', function () {
  var engine = new ValidationEngine(createAdapter(), { defaultTolerance: 0.01 });
  var step = {
    id: 'step-style',
    target: { logicalId: 'dot', preferredType: 'Circle', nameHints: ['Dot'] },
    checks: [
      { id: 'r1', type: 'attr_range', attrPath: 'size.x', min: 118, max: 122 },
      { id: 'r2', type: 'attr_equals_tolerant', attrPath: 'fill.enabled', expected: true }
    ]
  };

  var result = engine.validateStep(step, {
    found: true,
    layer: { id: 'layer-1', name: 'Dot', type: 'Circle' }
  }, {});

  assert.strictEqual(result.passed, true);
  assert.strictEqual(result.checks.length, 2);
  assert.strictEqual(result.checks[0].passed, true);
  assert.strictEqual(result.checks[1].passed, true);
});

test('validates keyframe_value_tolerant and fails when out of range', function () {
  var engine = new ValidationEngine(createAdapter(), {});
  var step = {
    id: 'step-pos',
    target: { logicalId: 'dot', preferredType: 'Circle', nameHints: ['Dot'] },
    checks: [
      { id: 'k1', type: 'keyframe_value_tolerant', attrPath: 'pos.x', frame: 60, expected: 460, tolerance: 5 }
    ]
  };

  var result = engine.validateStep(step, {
    found: true,
    layer: { id: 'layer-1', name: 'Dot', type: 'Circle' }
  }, {});

  assert.strictEqual(result.passed, false);
  assert.strictEqual(result.checks[0].passed, false);
  assert.ok(result.checks[0].actual.indexOf('402') !== -1);
});

test('manual_confirm non-blocking can pass without explicit confirmation', function () {
  var engine = new ValidationEngine(createAdapter(), {});
  var step = {
    id: 'step-ease',
    target: { logicalId: 'dot', preferredType: 'Circle', nameHints: ['Dot'] },
    checks: [
      { id: 'm1', type: 'manual_confirm', nonBlocking: true, severity: 'warning', prompt: 'Confirm previewed easing' }
    ]
  };

  var result = engine.validateStep(step, {
    found: true,
    layer: { id: 'layer-1', name: 'Dot', type: 'Circle' }
  }, { manualConfirm: {} });

  assert.strictEqual(result.passed, true);
  assert.strictEqual(result.checks[0].severity, 'warning');
});

test('connection_exists supports explicit from/to matching', function () {
  var engine = new ValidationEngine(createAdapter(), {});
  var step = {
    id: 'step-conn',
    target: { logicalId: 'dot', preferredType: 'Circle', nameHints: ['Dot'] },
    checks: [
      { id: 'c1', type: 'connection_exists', from: 'layer-1.out', to: 'layer-2.in' }
    ]
  };

  var result = engine.validateStep(step, {
    found: true,
    layer: { id: 'layer-1', name: 'Dot', type: 'Circle' }
  }, {});

  assert.strictEqual(result.passed, true);
  assert.strictEqual(result.checks[0].passed, true);
});
