'use strict';

function hashString(value) {
  var hash = 5381;
  for (var i = 0; i < value.length; i += 1) {
    hash = (hash << 5) + hash + value.charCodeAt(i);
    hash = hash & hash;
  }
  return String(hash >>> 0);
}

function stableLayerSignature(layer) {
  return JSON.stringify({
    name: layer && layer.name ? layer.name : '',
    type: layer && layer.type ? layer.type : '',
    parent: layer && layer.parentId ? layer.parentId : null
  });
}

function buildFromLayers(layers) {
  var list = Array.isArray(layers) ? layers.slice() : [];
  list.sort(function (a, b) {
    var aKey = (a.type || '') + '|' + (a.name || '');
    var bKey = (b.type || '') + '|' + (b.name || '');
    if (aKey < bKey) {
      return -1;
    }
    if (aKey > bKey) {
      return 1;
    }
    return 0;
  });

  var payload = [];
  for (var i = 0; i < list.length; i += 1) {
    payload.push(stableLayerSignature(list[i]));
  }

  return hashString(payload.join('||'));
}

function build(sceneAdapter) {
  var layers = [];
  if (sceneAdapter && typeof sceneAdapter.getLayers === 'function') {
    layers = sceneAdapter.getLayers();
  }
  return buildFromLayers(layers);
}

module.exports = {
  hashString: hashString,
  buildFromLayers: buildFromLayers,
  build: build
};
