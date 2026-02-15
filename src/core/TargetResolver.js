'use strict';

var FuzzyMatch = require('../utils/FuzzyMatch');

function TargetResolver(sceneAdapter, options) {
  this.sceneAdapter = sceneAdapter;
  this.options = options || {};
  this.threshold = typeof this.options.threshold === 'number' ? this.options.threshold : 0.7;
}

TargetResolver.prototype.resolve = function resolve(target, relinkMap) {
  var map = relinkMap || {};
  var logicalId = target && target.logicalId;

  if (!logicalId) {
    return {
      found: false,
      reason: 'missing_logical_id',
      candidates: []
    };
  }

  var relinkedLayerId = map[logicalId];
  if (relinkedLayerId) {
    var relinkedLayer = this.sceneAdapter.findLayerById(relinkedLayerId);
    if (relinkedLayer) {
      return {
        found: true,
        source: 'relink',
        layerId: relinkedLayer.id,
        layer: relinkedLayer,
        score: 1,
        candidates: []
      };
    }
  }

  var candidates = this._buildCandidates(target);
  if (!candidates.length) {
    return {
      found: false,
      reason: 'no_candidates',
      candidates: []
    };
  }

  candidates.sort(function (a, b) {
    if (b.score === a.score) {
      return String(a.layer.name || '').localeCompare(String(b.layer.name || ''));
    }
    return b.score - a.score;
  });

  var best = candidates[0];
  if (best.score < this.threshold) {
    return {
      found: false,
      reason: 'below_threshold',
      candidates: candidates
    };
  }

  return {
    found: true,
    source: 'fuzzy',
    layerId: best.layer.id,
    layer: best.layer,
    score: best.score,
    candidates: candidates
  };
};

TargetResolver.prototype._buildCandidates = function _buildCandidates(target) {
  var hints = target && Array.isArray(target.nameHints) ? target.nameHints : [];
  var preferredType = target && target.preferredType ? String(target.preferredType).toLowerCase() : null;
  var layers = this.sceneAdapter.getLayers();
  var candidates = [];

  for (var i = 0; i < layers.length; i += 1) {
    var layer = layers[i];
    var typeScore = 0;
    if (preferredType && String(layer.type || '').toLowerCase() === preferredType) {
      typeScore = 0.2;
    }

    var bestNameScore = 0;
    if (!hints.length) {
      bestNameScore = 0.65;
    } else {
      for (var j = 0; j < hints.length; j += 1) {
        var hint = hints[j];
        var score = FuzzyMatch.similarityScore(hint, layer.name || '');
        var normalizedHint = FuzzyMatch.normalize(hint);
        var normalizedLayerName = FuzzyMatch.normalize(layer.name || '');

        // Strong signal for practical tutorial naming where hint appears as a token.
        if (normalizedHint && normalizedLayerName.indexOf(normalizedHint) !== -1) {
          score = Math.max(score, 0.85);
        }

        if (score > bestNameScore) {
          bestNameScore = score;
        }
      }
    }

    var finalScore = Math.min(1, bestNameScore + typeScore);
    candidates.push({
      layer: layer,
      score: finalScore
    });
  }

  return candidates;
};

TargetResolver.prototype.relink = function relink(logicalId, layerId, relinkMap) {
  var next = Object.assign({}, relinkMap || {});
  next[logicalId] = layerId;
  return next;
};

module.exports = TargetResolver;
