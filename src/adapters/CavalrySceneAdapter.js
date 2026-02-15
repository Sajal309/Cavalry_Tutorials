'use strict';

var Guard = require('../utils/Guard');
var FuzzyMatch = require('../utils/FuzzyMatch');

function CavalrySceneAdapter(hostApi, options) {
  this.host = hostApi || {};
  this.options = options || {};
  this.capabilities = {
    getLayers: typeof this.host.getLayers === 'function',
    getAttribute: typeof this.host.getAttribute === 'function',
    setAttribute: typeof this.host.setAttribute === 'function',
    createLayer: typeof this.host.createLayer === 'function',
    connect: typeof this.host.connect === 'function',
    getConnections: typeof this.host.getConnections === 'function',
    getKeyframes: typeof this.host.getKeyframes === 'function',
    selectLayer: typeof this.host.selectLayer === 'function',
    renameLayer: typeof this.host.renameLayer === 'function',
    easingInspection: typeof this.host.getInterpolation === 'function'
  };
}

CavalrySceneAdapter.prototype.isCapabilityAvailable = function isCapabilityAvailable(name) {
  return !!this.capabilities[name];
};

CavalrySceneAdapter.prototype.getLayers = function getLayers() {
  if (this.capabilities.getLayers) {
    return this.host.getLayers() || [];
  }

  var layerIds;
  if (typeof this.host.getAllSceneLayers === 'function') {
    layerIds = this.host.getAllSceneLayers();
  } else if (typeof this.host.getCompLayers === 'function') {
    layerIds = this.host.getCompLayers(false);
  } else {
    return [];
  }

  if (!Array.isArray(layerIds) || layerIds.length === 0) {
    return [];
  }

  var canGetName = typeof this.host.getNiceName === 'function';
  var canGetType = typeof this.host.getLayerType === 'function';
  var canGetParent = typeof this.host.getParent === 'function';
  var out = new Array(layerIds.length);

  for (var i = 0; i < layerIds.length; i += 1) {
    var layerId = layerIds[i];
    var fallbackType = '';
    var hashIndex = String(layerId).indexOf('#');
    if (hashIndex > 0) {
      fallbackType = String(layerId).slice(0, hashIndex);
    }

    out[i] = {
      id: layerId,
      name: canGetName ? this.host.getNiceName(layerId) : String(layerId),
      type: canGetType ? this.host.getLayerType(layerId) : fallbackType,
      parentId: canGetParent ? (this.host.getParent(layerId) || null) : null
    };
  }

  return out;
};

CavalrySceneAdapter.prototype.findLayerById = function findLayerById(id) {
  var layers = this.getLayers();
  for (var i = 0; i < layers.length; i += 1) {
    if (String(layers[i].id) === String(id)) {
      return layers[i];
    }
  }
  return null;
};

CavalrySceneAdapter.prototype.findLayersByNameFuzzy = function findLayersByNameFuzzy(name) {
  var layers = this.getLayers();
  var normalized = FuzzyMatch.normalize(name);
  var out = [];

  for (var i = 0; i < layers.length; i += 1) {
    var layer = layers[i];
    var score = FuzzyMatch.similarityScore(normalized, layer.name || '');
    if (score >= 0.65) {
      out.push({ layer: layer, score: score });
    }
  }

  out.sort(function (a, b) {
    return b.score - a.score;
  });

  return out;
};

CavalrySceneAdapter.prototype.findLayersByType = function findLayersByType(type) {
  var wanted = String(type || '').toLowerCase();
  var layers = this.getLayers();
  var out = [];
  for (var i = 0; i < layers.length; i += 1) {
    if (String(layers[i].type || '').toLowerCase() === wanted) {
      out.push(layers[i]);
    }
  }
  return out;
};

CavalrySceneAdapter.prototype.getAttribute = function getAttribute(layerId, attrPath) {
  if (this.capabilities.getAttribute) {
    return this.host.getAttribute(layerId, attrPath);
  }

  if (this._nativeHostAttributeAccessor === undefined) {
    if (typeof this.host.getAttr === 'function') {
      this._nativeHostAttributeAccessor = this.host.getAttr;
    } else if (typeof this.host.getValue === 'function') {
      this._nativeHostAttributeAccessor = this.host.getValue;
    } else if (typeof this.host.get === 'function') {
      this._nativeHostAttributeAccessor = this.host.get;
    } else {
      this._nativeHostAttributeAccessor = null;
    }
  }

  if (this._nativeHostAttributeAccessor) {
    try {
      var nativeValue = this._nativeHostAttributeAccessor.call(this.host, layerId, attrPath);
      if (nativeValue !== undefined) {
        return nativeValue;
      }

      if (attrPath !== undefined && attrPath !== null && attrPath !== '') {
        nativeValue = this._nativeHostAttributeAccessor.call(this.host, String(layerId) + '.' + String(attrPath));
        if (nativeValue !== undefined) {
          return nativeValue;
        }
      }
    } catch (error) {
      // Continue to compatibility fallbacks.
    }
  }

  var layer = this.findLayerById(layerId);
  if (!layer) {
    return undefined;
  }

  if (typeof layer.getAttr === 'function') {
    return layer.getAttr(attrPath);
  }
  if (typeof layer.getValue === 'function') {
    return layer.getValue(attrPath);
  }
  if (typeof layer.get === 'function') {
    return layer.get(attrPath);
  }

  return Guard.deepGet(layer, attrPath);
};

CavalrySceneAdapter.prototype.setAttribute = function setAttribute(layerId, attrPath, value) {
  if (!this.capabilities.setAttribute) {
    throw Guard.createError(
      'E_ADAPTER_API_UNAVAILABLE',
      'setAttribute API unavailable in this Cavalry adapter.',
      { method: 'setAttribute', layerId: layerId, attrPath: attrPath }
    );
  }

  return this.host.setAttribute(layerId, attrPath, value);
};

CavalrySceneAdapter.prototype.createLayer = function createLayer(type, options) {
  if (!this.capabilities.createLayer) {
    throw Guard.createError(
      'E_ADAPTER_API_UNAVAILABLE',
      'createLayer API unavailable in this Cavalry adapter.',
      { method: 'createLayer', type: type }
    );
  }

  return this.host.createLayer(type, options || {});
};

CavalrySceneAdapter.prototype.connect = function connect(fromEndpoint, toEndpoint) {
  if (!this.capabilities.connect) {
    throw Guard.createError(
      'E_ADAPTER_API_UNAVAILABLE',
      'connect API unavailable in this Cavalry adapter.',
      { method: 'connect', fromEndpoint: fromEndpoint, toEndpoint: toEndpoint }
    );
  }

  return this.host.connect(fromEndpoint, toEndpoint);
};

CavalrySceneAdapter.prototype.getConnections = function getConnections(layerId) {
  if (!this.capabilities.getConnections) {
    return [];
  }

  return this.host.getConnections(layerId) || [];
};

CavalrySceneAdapter.prototype.getKeyframes = function getKeyframes(layerId, attrPath) {
  if (!this.capabilities.getKeyframes) {
    throw Guard.createError(
      'E_ADAPTER_API_UNAVAILABLE',
      'getKeyframes API unavailable in this Cavalry adapter.',
      { method: 'getKeyframes', layerId: layerId, attrPath: attrPath }
    );
  }

  return this.host.getKeyframes(layerId, attrPath) || [];
};

CavalrySceneAdapter.prototype.selectLayer = function selectLayer(layerId) {
  if (!this.capabilities.selectLayer) {
    return false;
  }

  this.host.selectLayer(layerId);
  return true;
};

CavalrySceneAdapter.prototype.renameLayer = function renameLayer(layerId, name) {
  if (!this.capabilities.renameLayer) {
    throw Guard.createError(
      'E_ADAPTER_API_UNAVAILABLE',
      'renameLayer API unavailable in this Cavalry adapter.',
      { method: 'renameLayer', layerId: layerId, name: name }
    );
  }

  return this.host.renameLayer(layerId, name);
};

CavalrySceneAdapter.prototype.getInterpolation = function getInterpolation(layerId, attrPath, frame) {
  if (!this.capabilities.easingInspection) {
    return null;
  }

  var interpolation = this.host.getInterpolation(layerId, attrPath, frame);
  if (interpolation === null || interpolation === undefined) {
    return null;
  }

  if (typeof interpolation === 'string') {
    return {
      in: interpolation,
      out: interpolation,
      mode: interpolation
    };
  }

  if (Array.isArray(interpolation)) {
    var inFromArray = typeof interpolation[0] === 'string' ? interpolation[0] : null;
    var outFromArray = typeof interpolation[1] === 'string' ? interpolation[1] : inFromArray;
    if (!inFromArray && !outFromArray) {
      return null;
    }
    return {
      in: inFromArray,
      out: outFromArray,
      mode: null
    };
  }

  if (typeof interpolation !== 'object') {
    return null;
  }

  var inType = interpolation.in;
  if (typeof inType !== 'string') {
    inType = interpolation.inType;
  }
  if (typeof inType !== 'string') {
    inType = interpolation.easeIn;
  }
  if (typeof inType !== 'string') {
    inType = interpolation.inInterpolation;
  }

  var outType = interpolation.out;
  if (typeof outType !== 'string') {
    outType = interpolation.outType;
  }
  if (typeof outType !== 'string') {
    outType = interpolation.easeOut;
  }
  if (typeof outType !== 'string') {
    outType = interpolation.outInterpolation;
  }

  var mode = interpolation.mode;
  if (typeof mode !== 'string') {
    mode = interpolation.type;
  }
  if (typeof mode !== 'string') {
    mode = interpolation.interpolation;
  }

  if (typeof inType === 'string' || typeof outType === 'string' || typeof mode === 'string') {
    return {
      in: typeof inType === 'string' ? inType : null,
      out: typeof outType === 'string' ? outType : null,
      mode: typeof mode === 'string' ? mode : null
    };
  }

  return null;
};

module.exports = CavalrySceneAdapter;
