'use strict';

var assert = require('assert');
var TargetResolver = require('../../src/core/TargetResolver');

function fakeAdapter(layers) {
  return {
    getLayers: function getLayers() {
      return layers;
    },
    findLayerById: function findLayerById(id) {
      for (var i = 0; i < layers.length; i += 1) {
        if (layers[i].id === id) {
          return layers[i];
        }
      }
      return null;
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

test('prefers relink map when valid', function () {
  var layers = [
    { id: '1', name: 'Dot', type: 'Circle' },
    { id: '2', name: 'Other', type: 'Circle' }
  ];

  var resolver = new TargetResolver(fakeAdapter(layers), { threshold: 0.7 });
  var target = {
    logicalId: 'dot',
    preferredType: 'Circle',
    nameHints: ['Dot']
  };

  var result = resolver.resolve(target, { dot: '2' });
  assert.strictEqual(result.found, true);
  assert.strictEqual(result.layerId, '2');
  assert.strictEqual(result.source, 'relink');
});

test('uses fuzzy + type preference when no relink exists', function () {
  var layers = [
    { id: '1', name: 'My Dot Layer', type: 'Circle' },
    { id: '2', name: 'Dot Candidate', type: 'Rectangle' }
  ];

  var resolver = new TargetResolver(fakeAdapter(layers), { threshold: 0.6 });
  var target = {
    logicalId: 'dot',
    preferredType: 'Circle',
    nameHints: ['Dot']
  };

  var result = resolver.resolve(target, {});
  assert.strictEqual(result.found, true);
  assert.strictEqual(result.layerId, '1');
  assert.strictEqual(result.source, 'fuzzy');
});

test('returns failure when no candidate reaches threshold', function () {
  var layers = [
    { id: '1', name: 'Camera', type: 'Camera' },
    { id: '2', name: 'Background', type: 'Rectangle' }
  ];

  var resolver = new TargetResolver(fakeAdapter(layers), { threshold: 0.95 });
  var target = {
    logicalId: 'dot',
    preferredType: 'Circle',
    nameHints: ['Dot']
  };

  var result = resolver.resolve(target, {});
  assert.strictEqual(result.found, false);
});
