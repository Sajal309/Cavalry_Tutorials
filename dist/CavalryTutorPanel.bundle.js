"use strict";
var CavalryTutorPanel = (() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };

  // src/utils/Guard.js
  var require_Guard = __commonJS({
    "src/utils/Guard.js"(exports, module) {
      "use strict";
      function createError(code, message, meta) {
        var err = new Error(message);
        err.code = code;
        err.meta = meta || {};
        return err;
      }
      function assert(condition, code, message, meta) {
        if (!condition) {
          throw createError(code || "E_ASSERT", message || "Assertion failed", meta);
        }
      }
      function now() {
        return Date.now();
      }
      function clamp(value, min, max) {
        if (value < min) {
          return min;
        }
        if (value > max) {
          return max;
        }
        return value;
      }
      function isObject(value) {
        return value !== null && typeof value === "object" && !Array.isArray(value);
      }
      function deepGet(obj, path, fallback) {
        if (!obj || !path) {
          return fallback;
        }
        var parts = String(path).split(".");
        var node = obj;
        for (var i = 0; i < parts.length; i += 1) {
          var key = parts[i];
          if (node == null || !Object.prototype.hasOwnProperty.call(node, key)) {
            return fallback;
          }
          node = node[key];
        }
        return node;
      }
      function safeParseJSON(raw) {
        try {
          return {
            ok: true,
            value: JSON.parse(raw)
          };
        } catch (error) {
          return {
            ok: false,
            error
          };
        }
      }
      module.exports = {
        createError,
        assert,
        now,
        clamp,
        isObject,
        deepGet,
        safeParseJSON
      };
    }
  });

  // src/utils/FuzzyMatch.js
  var require_FuzzyMatch = __commonJS({
    "src/utils/FuzzyMatch.js"(exports, module) {
      "use strict";
      function normalize(input) {
        return String(input || "").toLowerCase().replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim();
      }
      function levenshtein(a, b) {
        var x = normalize(a);
        var y = normalize(b);
        var i;
        var j;
        if (x === y) {
          return 0;
        }
        if (!x.length) {
          return y.length;
        }
        if (!y.length) {
          return x.length;
        }
        var matrix = [];
        for (i = 0; i <= y.length; i += 1) {
          matrix[i] = [i];
        }
        for (j = 0; j <= x.length; j += 1) {
          matrix[0][j] = j;
        }
        for (i = 1; i <= y.length; i += 1) {
          for (j = 1; j <= x.length; j += 1) {
            if (y.charAt(i - 1) === x.charAt(j - 1)) {
              matrix[i][j] = matrix[i - 1][j - 1];
            } else {
              matrix[i][j] = Math.min(
                matrix[i - 1][j - 1] + 1,
                matrix[i][j - 1] + 1,
                matrix[i - 1][j] + 1
              );
            }
          }
        }
        return matrix[y.length][x.length];
      }
      function similarityScore(a, b) {
        var x = normalize(a);
        var y = normalize(b);
        if (!x && !y) {
          return 1;
        }
        var longest = Math.max(x.length, y.length);
        if (!longest) {
          return 1;
        }
        var distance = levenshtein(x, y);
        return 1 - distance / longest;
      }
      function bestFuzzyMatch(target, candidates, threshold) {
        var minScore = typeof threshold === "number" ? threshold : 0.65;
        var best = null;
        for (var i = 0; i < candidates.length; i += 1) {
          var candidate = candidates[i];
          var score = similarityScore(target, candidate.label || candidate.name || "");
          if (score < minScore) {
            continue;
          }
          if (!best || score > best.score) {
            best = {
              candidate,
              score
            };
          }
        }
        return best;
      }
      module.exports = {
        normalize,
        levenshtein,
        similarityScore,
        bestFuzzyMatch
      };
    }
  });

  // src/adapters/CavalrySceneAdapter.js
  var require_CavalrySceneAdapter = __commonJS({
    "src/adapters/CavalrySceneAdapter.js"(exports, module) {
      "use strict";
      var Guard = require_Guard();
      var FuzzyMatch = require_FuzzyMatch();
      function CavalrySceneAdapter(hostApi, options) {
        this.host = hostApi || {};
        this.options = options || {};
        this.capabilities = {
          getLayers: typeof this.host.getLayers === "function",
          getAttribute: typeof this.host.getAttribute === "function",
          setAttribute: typeof this.host.setAttribute === "function",
          createLayer: typeof this.host.createLayer === "function",
          connect: typeof this.host.connect === "function",
          getConnections: typeof this.host.getConnections === "function",
          getKeyframes: typeof this.host.getKeyframes === "function",
          selectLayer: typeof this.host.selectLayer === "function",
          renameLayer: typeof this.host.renameLayer === "function",
          easingInspection: typeof this.host.getInterpolation === "function"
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
        if (typeof this.host.getAllSceneLayers === "function") {
          layerIds = this.host.getAllSceneLayers();
        } else if (typeof this.host.getCompLayers === "function") {
          layerIds = this.host.getCompLayers(false);
        } else {
          return [];
        }
        if (!Array.isArray(layerIds) || layerIds.length === 0) {
          return [];
        }
        var canGetName = typeof this.host.getNiceName === "function";
        var canGetType = typeof this.host.getLayerType === "function";
        var canGetParent = typeof this.host.getParent === "function";
        var out = new Array(layerIds.length);
        for (var i = 0; i < layerIds.length; i += 1) {
          var layerId = layerIds[i];
          var fallbackType = "";
          var hashIndex = String(layerId).indexOf("#");
          if (hashIndex > 0) {
            fallbackType = String(layerId).slice(0, hashIndex);
          }
          out[i] = {
            id: layerId,
            name: canGetName ? this.host.getNiceName(layerId) : String(layerId),
            type: canGetType ? this.host.getLayerType(layerId) : fallbackType,
            parentId: canGetParent ? this.host.getParent(layerId) || null : null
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
          var score = FuzzyMatch.similarityScore(normalized, layer.name || "");
          if (score >= 0.65) {
            out.push({ layer, score });
          }
        }
        out.sort(function(a, b) {
          return b.score - a.score;
        });
        return out;
      };
      CavalrySceneAdapter.prototype.findLayersByType = function findLayersByType(type) {
        var wanted = String(type || "").toLowerCase();
        var layers = this.getLayers();
        var out = [];
        for (var i = 0; i < layers.length; i += 1) {
          if (String(layers[i].type || "").toLowerCase() === wanted) {
            out.push(layers[i]);
          }
        }
        return out;
      };
      CavalrySceneAdapter.prototype.getAttribute = function getAttribute(layerId, attrPath) {
        if (this.capabilities.getAttribute) {
          return this.host.getAttribute(layerId, attrPath);
        }
        if (this._nativeHostAttributeAccessor === void 0) {
          if (typeof this.host.getAttr === "function") {
            this._nativeHostAttributeAccessor = this.host.getAttr;
          } else if (typeof this.host.getValue === "function") {
            this._nativeHostAttributeAccessor = this.host.getValue;
          } else if (typeof this.host.get === "function") {
            this._nativeHostAttributeAccessor = this.host.get;
          } else {
            this._nativeHostAttributeAccessor = null;
          }
        }
        if (this._nativeHostAttributeAccessor) {
          try {
            var nativeValue = this._nativeHostAttributeAccessor.call(this.host, layerId, attrPath);
            if (nativeValue !== void 0) {
              return nativeValue;
            }
            if (attrPath !== void 0 && attrPath !== null && attrPath !== "") {
              nativeValue = this._nativeHostAttributeAccessor.call(this.host, String(layerId) + "." + String(attrPath));
              if (nativeValue !== void 0) {
                return nativeValue;
              }
            }
          } catch (error) {
          }
        }
        var layer = this.findLayerById(layerId);
        if (!layer) {
          return void 0;
        }
        if (typeof layer.getAttr === "function") {
          return layer.getAttr(attrPath);
        }
        if (typeof layer.getValue === "function") {
          return layer.getValue(attrPath);
        }
        if (typeof layer.get === "function") {
          return layer.get(attrPath);
        }
        return Guard.deepGet(layer, attrPath);
      };
      CavalrySceneAdapter.prototype.setAttribute = function setAttribute(layerId, attrPath, value) {
        if (!this.capabilities.setAttribute) {
          throw Guard.createError(
            "E_ADAPTER_API_UNAVAILABLE",
            "setAttribute API unavailable in this Cavalry adapter.",
            { method: "setAttribute", layerId, attrPath }
          );
        }
        return this.host.setAttribute(layerId, attrPath, value);
      };
      CavalrySceneAdapter.prototype.createLayer = function createLayer(type, options) {
        if (!this.capabilities.createLayer) {
          throw Guard.createError(
            "E_ADAPTER_API_UNAVAILABLE",
            "createLayer API unavailable in this Cavalry adapter.",
            { method: "createLayer", type }
          );
        }
        return this.host.createLayer(type, options || {});
      };
      CavalrySceneAdapter.prototype.connect = function connect(fromEndpoint, toEndpoint) {
        if (!this.capabilities.connect) {
          throw Guard.createError(
            "E_ADAPTER_API_UNAVAILABLE",
            "connect API unavailable in this Cavalry adapter.",
            { method: "connect", fromEndpoint, toEndpoint }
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
            "E_ADAPTER_API_UNAVAILABLE",
            "getKeyframes API unavailable in this Cavalry adapter.",
            { method: "getKeyframes", layerId, attrPath }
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
            "E_ADAPTER_API_UNAVAILABLE",
            "renameLayer API unavailable in this Cavalry adapter.",
            { method: "renameLayer", layerId, name }
          );
        }
        return this.host.renameLayer(layerId, name);
      };
      CavalrySceneAdapter.prototype.getInterpolation = function getInterpolation(layerId, attrPath, frame) {
        if (!this.capabilities.easingInspection) {
          return null;
        }
        var interpolation = this.host.getInterpolation(layerId, attrPath, frame);
        if (interpolation === null || interpolation === void 0) {
          return null;
        }
        if (typeof interpolation === "string") {
          return {
            in: interpolation,
            out: interpolation,
            mode: interpolation
          };
        }
        if (Array.isArray(interpolation)) {
          var inFromArray = typeof interpolation[0] === "string" ? interpolation[0] : null;
          var outFromArray = typeof interpolation[1] === "string" ? interpolation[1] : inFromArray;
          if (!inFromArray && !outFromArray) {
            return null;
          }
          return {
            in: inFromArray,
            out: outFromArray,
            mode: null
          };
        }
        if (typeof interpolation !== "object") {
          return null;
        }
        var inType = interpolation.in;
        if (typeof inType !== "string") {
          inType = interpolation.inType;
        }
        if (typeof inType !== "string") {
          inType = interpolation.easeIn;
        }
        if (typeof inType !== "string") {
          inType = interpolation.inInterpolation;
        }
        var outType = interpolation.out;
        if (typeof outType !== "string") {
          outType = interpolation.outType;
        }
        if (typeof outType !== "string") {
          outType = interpolation.easeOut;
        }
        if (typeof outType !== "string") {
          outType = interpolation.outInterpolation;
        }
        var mode = interpolation.mode;
        if (typeof mode !== "string") {
          mode = interpolation.type;
        }
        if (typeof mode !== "string") {
          mode = interpolation.interpolation;
        }
        if (typeof inType === "string" || typeof outType === "string" || typeof mode === "string") {
          return {
            in: typeof inType === "string" ? inType : null,
            out: typeof outType === "string" ? outType : null,
            mode: typeof mode === "string" ? mode : null
          };
        }
        return null;
      };
      module.exports = CavalrySceneAdapter;
    }
  });

  // src/core/TargetResolver.js
  var require_TargetResolver = __commonJS({
    "src/core/TargetResolver.js"(exports, module) {
      "use strict";
      var FuzzyMatch = require_FuzzyMatch();
      function TargetResolver(sceneAdapter, options) {
        this.sceneAdapter = sceneAdapter;
        this.options = options || {};
        this.threshold = typeof this.options.threshold === "number" ? this.options.threshold : 0.7;
      }
      TargetResolver.prototype.resolve = function resolve(target, relinkMap) {
        var map = relinkMap || {};
        var logicalId = target && target.logicalId;
        if (!logicalId) {
          return {
            found: false,
            reason: "missing_logical_id",
            candidates: []
          };
        }
        var relinkedLayerId = map[logicalId];
        if (relinkedLayerId) {
          var relinkedLayer = this.sceneAdapter.findLayerById(relinkedLayerId);
          if (relinkedLayer) {
            return {
              found: true,
              source: "relink",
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
            reason: "no_candidates",
            candidates: []
          };
        }
        candidates.sort(function(a, b) {
          if (b.score === a.score) {
            return String(a.layer.name || "").localeCompare(String(b.layer.name || ""));
          }
          return b.score - a.score;
        });
        var best = candidates[0];
        if (best.score < this.threshold) {
          return {
            found: false,
            reason: "below_threshold",
            candidates
          };
        }
        return {
          found: true,
          source: "fuzzy",
          layerId: best.layer.id,
          layer: best.layer,
          score: best.score,
          candidates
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
          if (preferredType && String(layer.type || "").toLowerCase() === preferredType) {
            typeScore = 0.2;
          }
          var bestNameScore = 0;
          if (!hints.length) {
            bestNameScore = 0.65;
          } else {
            for (var j = 0; j < hints.length; j += 1) {
              var hint = hints[j];
              var score = FuzzyMatch.similarityScore(hint, layer.name || "");
              var normalizedHint = FuzzyMatch.normalize(hint);
              var normalizedLayerName = FuzzyMatch.normalize(layer.name || "");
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
            layer,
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
    }
  });

  // src/core/ValidationEngine.js
  var require_ValidationEngine = __commonJS({
    "src/core/ValidationEngine.js"(exports, module) {
      "use strict";
      var FuzzyMatch = require_FuzzyMatch();
      function ValidationEngine(sceneAdapter, options) {
        this.sceneAdapter = sceneAdapter;
        this.options = options || {};
        this.defaultTolerance = typeof this.options.defaultTolerance === "number" ? this.options.defaultTolerance : 1e-3;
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
          summary: passedCount + "/" + results.length + " checks passed",
          checks: results
        };
      };
      ValidationEngine.prototype._runCheck = function _runCheck(step, check, resolvedTarget, context) {
        var fn = this._checkHandlers()[check.type];
        if (!fn) {
          return this._result(check, false, "Supported check type", "Unknown type: " + check.type, "error", "Update tutorial schema or engine.");
        }
        try {
          return fn.call(this, step, check, resolvedTarget, context);
        } catch (error) {
          return this._result(
            check,
            false,
            "Check executes without adapter errors",
            "Runtime error: " + error.message,
            "error",
            "Retry, or use fallback if host API is unavailable."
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
          expected,
          actual,
          severity: severity || check.severity || "error",
          suggestion: suggestion || check.suggestion
        };
      };
      ValidationEngine.prototype._checkLayerExists = function _checkLayerExists(step, check, resolvedTarget) {
        var layer = this._targetLayer(resolvedTarget);
        return this._result(
          check,
          !!layer,
          "Layer for logical target " + step.target.logicalId + " exists",
          layer ? "Layer found: " + layer.name : "No matching layer found",
          check.severity || "error"
        );
      };
      ValidationEngine.prototype._checkLayerType = function _checkLayerType(step, check, resolvedTarget) {
        var layer = this._targetLayer(resolvedTarget);
        var expectedType = check.expectedType || step.target.preferredType;
        if (!layer) {
          return this._result(check, false, "Layer type is " + expectedType, "Layer is missing", "error");
        }
        var pass = String(layer.type || "").toLowerCase() === String(expectedType || "").toLowerCase();
        return this._result(check, pass, "Layer type is " + expectedType, "Found type: " + layer.type, "error");
      };
      ValidationEngine.prototype._checkNameMatches = function _checkNameMatches(step, check, resolvedTarget) {
        var layer = this._targetLayer(resolvedTarget);
        if (!layer) {
          return this._result(check, false, "Layer name matches expected hint", "Layer is missing", "error");
        }
        var names = check.allowedNames || step.target.nameHints || [];
        var best = null;
        for (var i = 0; i < names.length; i += 1) {
          var score = FuzzyMatch.similarityScore(layer.name || "", names[i]);
          if (!best || score > best.score) {
            best = { score, name: names[i] };
          }
        }
        var threshold = typeof check.threshold === "number" ? check.threshold : 0.7;
        var passed = !!best && best.score >= threshold;
        return this._result(
          check,
          passed,
          "Name similar to one of [" + names.join(", ") + "] (threshold " + threshold + ")",
          "Found name: " + (layer.name || "") + ", best similarity " + (best ? best.score.toFixed(2) : "0.00"),
          "error"
        );
      };
      ValidationEngine.prototype._checkAttrRange = function _checkAttrRange(step, check, resolvedTarget) {
        var layer = this._targetLayer(resolvedTarget);
        if (!layer) {
          return this._result(check, false, "Attribute in range", "Layer is missing", "error");
        }
        var value = this.sceneAdapter.getAttribute(layer.id, check.attrPath);
        var min = Number(check.min);
        var max = Number(check.max);
        var isNumeric = typeof value === "number" && !Number.isNaN(value);
        var pass = isNumeric && value >= min && value <= max;
        return this._result(
          check,
          pass,
          check.attrPath + " between " + min + " and " + max,
          check.attrPath + " = " + value,
          "error"
        );
      };
      ValidationEngine.prototype._checkAttrEqualsTolerant = function _checkAttrEqualsTolerant(step, check, resolvedTarget) {
        var layer = this._targetLayer(resolvedTarget);
        if (!layer) {
          return this._result(check, false, "Attribute equals expected", "Layer is missing", "error");
        }
        var expected = check.expected;
        var actual = this.sceneAdapter.getAttribute(layer.id, check.attrPath);
        var tolerance = typeof check.tolerance === "number" ? check.tolerance : this.defaultTolerance;
        var pass;
        if (typeof expected === "number" && typeof actual === "number") {
          pass = Math.abs(actual - expected) <= tolerance;
        } else {
          pass = actual === expected;
        }
        return this._result(
          check,
          pass,
          check.attrPath + " equals " + expected + " (tol " + tolerance + ")",
          check.attrPath + " = " + actual,
          "error"
        );
      };
      ValidationEngine.prototype._checkKeyframeExists = function _checkKeyframeExists(step, check, resolvedTarget) {
        var layer = this._targetLayer(resolvedTarget);
        if (!layer) {
          return this._result(check, false, "Keyframe exists", "Layer is missing", "error");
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
          "Keyframe at frame " + frame + " for " + check.attrPath,
          found ? "Found keyframe" : "No keyframe found",
          "error"
        );
      };
      ValidationEngine.prototype._checkKeyframeValue = function _checkKeyframeValue(step, check, resolvedTarget) {
        var layer = this._targetLayer(resolvedTarget);
        if (!layer) {
          return this._result(check, false, "Keyframe value near expected", "Layer is missing", "error");
        }
        var keyframes = this.sceneAdapter.getKeyframes(layer.id, check.attrPath);
        var frame = Number(check.frame);
        var expected = Number(check.expected);
        var tolerance = typeof check.tolerance === "number" ? check.tolerance : this.defaultTolerance;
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
            "Keyframe at frame " + frame + " for " + check.attrPath,
            "Keyframe missing at frame " + frame,
            "error"
          );
        }
        var pass = Math.abs(actual - expected) <= tolerance;
        return this._result(
          check,
          pass,
          check.attrPath + " at frame " + frame + " ~= " + expected + " (tol " + tolerance + ")",
          "Found value " + actual,
          "error"
        );
      };
      ValidationEngine.prototype._checkConnectionExists = function _checkConnectionExists(step, check, resolvedTarget) {
        var layer = this._targetLayer(resolvedTarget);
        var all = this.sceneAdapter.getConnections(check.layerId || (layer ? layer.id : void 0));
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
          "Connection exists" + (expectedFrom ? " from " + expectedFrom : "") + (expectedTo ? " to " + expectedTo : ""),
          found ? "Connection found" : "No matching connection found",
          "error"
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
          check.prompt || "Manual confirmation required",
          confirmed ? "User confirmed" : nonBlocking ? "Capability fallback accepted (non-blocking)" : "Not confirmed yet",
          check.severity || (nonBlocking ? "warning" : "error"),
          check.suggestion
        );
      };
      module.exports = ValidationEngine;
    }
  });

  // src/core/StepRunner.js
  var require_StepRunner = __commonJS({
    "src/core/StepRunner.js"(exports, module) {
      "use strict";
      function StepRunner(options) {
        var opts = options || {};
        this.adapter = opts.adapter;
        this.targetResolver = opts.targetResolver;
        this.validationEngine = opts.validationEngine;
        this.logger = opts.logger;
      }
      StepRunner.prototype.runStep = function runStep(step, appState, runtimeContext) {
        var resolution = this.targetResolver.resolve(step.target, appState.relinkMap || {});
        var result = this.validationEngine.validateStep(
          step,
          resolution,
          runtimeContext || {}
        );
        if (this.logger) {
          this.logger.log("step_checked", {
            tutorialId: appState.tutorialId,
            stepId: step.id,
            passed: result.passed
          });
          this.logger.log(result.passed ? "step_passed" : "step_failed", {
            tutorialId: appState.tutorialId,
            stepId: step.id,
            summary: result.summary
          });
        }
        return {
          resolution,
          validation: result
        };
      };
      StepRunner.prototype.applyAutofix = function applyAutofix(step, appState) {
        var autofix = step.autofix;
        if (!autofix || !autofix.enabled || !Array.isArray(autofix.actions)) {
          return {
            applied: false,
            details: ["Autofix not available for this step."]
          };
        }
        var details = [];
        var logicalToLayer = appState.relinkMap || {};
        for (var i = 0; i < autofix.actions.length; i += 1) {
          var action = autofix.actions[i];
          var targetLayerId;
          try {
            switch (action.type) {
              case "create_layer": {
                var created = this.adapter.createLayer(action.layerType, action.options || {});
                if (action.name) {
                  this.adapter.renameLayer(created.id, action.name);
                }
                if (action.assignToLogicalId) {
                  logicalToLayer[action.assignToLogicalId] = created.id;
                }
                details.push("Created layer " + created.id + " (" + action.layerType + ")");
                break;
              }
              case "set_attr": {
                targetLayerId = action.layerId || logicalToLayer[action.logicalId];
                if (!targetLayerId) {
                  details.push("Skipped set_attr because layer target is unresolved.");
                  break;
                }
                this.adapter.setAttribute(targetLayerId, action.attrPath, action.value);
                details.push("Set " + action.attrPath + " on layer " + targetLayerId);
                break;
              }
              case "rename_layer": {
                targetLayerId = action.layerId || logicalToLayer[action.logicalId];
                if (!targetLayerId) {
                  details.push("Skipped rename_layer because layer target is unresolved.");
                  break;
                }
                this.adapter.renameLayer(targetLayerId, action.name);
                details.push("Renamed layer " + targetLayerId + " to " + action.name);
                break;
              }
              case "connect": {
                this.adapter.connect(action.from, action.to);
                details.push("Created connection from " + action.from + " to " + action.to);
                break;
              }
              case "select_layer": {
                targetLayerId = action.layerId || logicalToLayer[action.logicalId];
                if (!targetLayerId) {
                  details.push("Skipped select_layer because layer target is unresolved.");
                  break;
                }
                this.adapter.selectLayer(targetLayerId);
                details.push("Selected layer " + targetLayerId);
                break;
              }
              default:
                details.push("Skipped unknown autofix action type: " + action.type);
            }
          } catch (error) {
            details.push("Autofix action failed (" + action.type + "): " + error.message);
          }
        }
        if (this.logger) {
          this.logger.log("autofix_used", {
            tutorialId: appState.tutorialId,
            stepId: step.id,
            details
          });
        }
        return {
          applied: true,
          details,
          relinkMap: logicalToLayer
        };
      };
      StepRunner.prototype.focusTarget = function focusTarget(step, appState) {
        var resolution = this.targetResolver.resolve(step.target, appState.relinkMap || {});
        if (!resolution.found) {
          return {
            ok: false,
            message: "Target not found for focus. Relink may be required."
          };
        }
        var selected = this.adapter.selectLayer(resolution.layerId);
        return {
          ok: !!selected,
          message: selected ? "Target focused." : "Selection API unavailable in this host version."
        };
      };
      module.exports = StepRunner;
    }
  });

  // src/utils/Path.js
  var require_Path = __commonJS({
    "src/utils/Path.js"(exports, module) {
      "use strict";
      function cleanSegment(segment) {
        return String(segment || "").replace(/\\/g, "/").replace(/^\/+/, "").replace(/\/+$/, "");
      }
      function join(parts) {
        var list = Array.isArray(parts) ? parts : Array.prototype.slice.call(arguments);
        var out = [];
        var firstRaw = list.length ? String(list[0] || "") : "";
        var isUnixAbsolute = firstRaw.indexOf("/") === 0;
        var isWindowsAbsolute = /^[a-zA-Z]:[\\/]/.test(firstRaw);
        var absolutePrefix = "";
        if (isWindowsAbsolute) {
          absolutePrefix = firstRaw.slice(0, 2) + "/";
        } else if (isUnixAbsolute) {
          absolutePrefix = "/";
        }
        for (var i = 0; i < list.length; i += 1) {
          var seg = cleanSegment(list[i]);
          if (!seg) {
            continue;
          }
          out.push(seg);
        }
        if (!out.length) {
          return absolutePrefix || "";
        }
        return absolutePrefix + out.join("/");
      }
      module.exports = {
        join
      };
    }
  });

  // src/persistence/ProgressStore.js
  var require_ProgressStore = __commonJS({
    "src/persistence/ProgressStore.js"(exports, module) {
      "use strict";
      var Guard = require_Guard();
      var Path = require_Path();
      function getCwdSafe() {
        if (typeof process !== "undefined" && process && typeof process.cwd === "function") {
          return process.cwd();
        }
        return ".";
      }
      function defaultState(tutorialId, sceneFingerprint) {
        var ts = Guard.now();
        return {
          tutorialId,
          sceneFingerprint,
          currentStepIndex: 0,
          completedSteps: [],
          relinkMap: {},
          attemptsPerStep: {},
          startedAt: ts,
          lastUpdatedAt: ts
        };
      }
      function sanitizeKey(value) {
        return String(value || "unknown").replace(/[^a-zA-Z0-9._-]/g, "_");
      }
      function ProgressStore(options) {
        var opts = options || {};
        this.basePath = opts.basePath || Path.join([getCwdSafe(), ".cavalry_tutor_panel"]);
        this.io = opts.io || null;
        this.memory = {};
        if (this.io && typeof this.io.mkdirSync === "function") {
          try {
            this.io.mkdirSync(this.basePath, { recursive: true });
          } catch (error) {
          }
        }
      }
      ProgressStore.prototype._buildKey = function _buildKey(tutorialId, sceneFingerprint) {
        return sanitizeKey(tutorialId) + "__" + sanitizeKey(sceneFingerprint);
      };
      ProgressStore.prototype._filePath = function _filePath(tutorialId, sceneFingerprint) {
        return Path.join([this.basePath, this._buildKey(tutorialId, sceneFingerprint) + ".json"]);
      };
      ProgressStore.prototype.load = function load(tutorialId, sceneFingerprint) {
        var fallback = defaultState(tutorialId, sceneFingerprint);
        var key = this._buildKey(tutorialId, sceneFingerprint);
        if (!this.io || typeof this.io.readFileSync !== "function") {
          return this.memory[key] || fallback;
        }
        var filePath = this._filePath(tutorialId, sceneFingerprint);
        try {
          if (!this.io.existsSync(filePath)) {
            return fallback;
          }
          var raw = this.io.readFileSync(filePath, "utf8");
          var parsed = Guard.safeParseJSON(raw);
          if (!parsed.ok || !Guard.isObject(parsed.value)) {
            this._backupCorrupt(filePath, raw);
            return fallback;
          }
          return Object.assign({}, fallback, parsed.value, {
            tutorialId,
            sceneFingerprint
          });
        } catch (error) {
          throw Guard.createError(
            "E_PERSISTENCE_IO_FAILED",
            "Failed to load tutorial progress.",
            { cause: error.message }
          );
        }
      };
      ProgressStore.prototype.save = function save(state) {
        Guard.assert(state && state.tutorialId, "E_PERSISTENCE_IO_FAILED", "Cannot save state without tutorialId.");
        Guard.assert(state && state.sceneFingerprint, "E_PERSISTENCE_IO_FAILED", "Cannot save state without sceneFingerprint.");
        var key = this._buildKey(state.tutorialId, state.sceneFingerprint);
        var payload = Object.assign({}, state, { lastUpdatedAt: Guard.now() });
        if (!this.io || typeof this.io.writeFileSync !== "function") {
          this.memory[key] = payload;
          return;
        }
        try {
          var filePath = this._filePath(state.tutorialId, state.sceneFingerprint);
          this.io.mkdirSync(this.basePath, { recursive: true });
          this.io.writeFileSync(filePath, JSON.stringify(payload, null, 2), "utf8");
        } catch (error) {
          throw Guard.createError(
            "E_PERSISTENCE_IO_FAILED",
            "Failed to persist tutorial progress.",
            { cause: error.message }
          );
        }
      };
      ProgressStore.prototype.reset = function reset(tutorialId, sceneFingerprint) {
        var key = this._buildKey(tutorialId, sceneFingerprint);
        delete this.memory[key];
        if (!this.io || typeof this.io.unlinkSync !== "function") {
          return;
        }
        var filePath = this._filePath(tutorialId, sceneFingerprint);
        if (this.io.existsSync(filePath)) {
          this.io.unlinkSync(filePath);
        }
      };
      ProgressStore.prototype._backupCorrupt = function _backupCorrupt(filePath, raw) {
        if (!this.io || typeof this.io.writeFileSync !== "function") {
          return;
        }
        try {
          var backupPath = filePath + ".corrupt." + Guard.now();
          this.io.writeFileSync(backupPath, raw || "", "utf8");
        } catch (error) {
        }
      };
      ProgressStore.defaultState = defaultState;
      module.exports = ProgressStore;
    }
  });

  // src/core/TutorialEngine.js
  var require_TutorialEngine = __commonJS({
    "src/core/TutorialEngine.js"(exports, module) {
      "use strict";
      var Guard = require_Guard();
      var ProgressStore = require_ProgressStore();
      function TutorialEngine(options) {
        var opts = options || {};
        this.adapter = opts.adapter;
        this.progressStore = opts.progressStore || new ProgressStore();
        this.logger = opts.logger;
        this.stepRunner = opts.stepRunner;
        this.tutorial = null;
        this.state = null;
        this.lastValidation = null;
        this.lastError = null;
      }
      TutorialEngine.prototype.loadTutorialObject = function loadTutorialObject(tutorial, sceneFingerprint) {
        try {
          this._validateTutorialShape(tutorial);
        } catch (error) {
          this.lastError = {
            code: "E_JSON_SCHEMA_INVALID",
            message: "Tutorial JSON is invalid.",
            cause: error.message,
            recovery: {
              primaryAction: "Retry",
              detail: "Fix tutorial schema errors and reload the file."
            }
          };
          throw error;
        }
        this.tutorial = tutorial;
        var loaded = this.progressStore.load(tutorial.id, sceneFingerprint);
        this.state = Object.assign(
          ProgressStore.defaultState(tutorial.id, sceneFingerprint),
          loaded
        );
        this.state.tutorialId = tutorial.id;
        this.state.sceneFingerprint = sceneFingerprint;
        this.state.lastUpdatedAt = Guard.now();
        if (this.logger) {
          this.logger.log("tutorial_started", {
            tutorialId: tutorial.id,
            sceneFingerprint
          });
        }
        this._persist();
        return this.state;
      };
      TutorialEngine.prototype._validateTutorialShape = function _validateTutorialShape(tutorial) {
        Guard.assert(tutorial && tutorial.id, "E_JSON_SCHEMA_INVALID", "Missing tutorial.id");
        Guard.assert(Array.isArray(tutorial.steps) && tutorial.steps.length > 0, "E_JSON_SCHEMA_INVALID", "Tutorial must include steps.");
        for (var i = 0; i < tutorial.steps.length; i += 1) {
          var step = tutorial.steps[i];
          Guard.assert(step.id, "E_JSON_SCHEMA_INVALID", "Step is missing id at index " + i);
          Guard.assert(Array.isArray(step.checks), "E_JSON_SCHEMA_INVALID", "Step " + step.id + " is missing checks array.");
          Guard.assert(step.target && step.target.logicalId, "E_JSON_SCHEMA_INVALID", "Step " + step.id + " is missing target.logicalId");
        }
      };
      TutorialEngine.prototype.getCurrentStep = function getCurrentStep() {
        if (!this.tutorial || !this.state) {
          return null;
        }
        return this.tutorial.steps[this.state.currentStepIndex] || null;
      };
      TutorialEngine.prototype.getProgress = function getProgress() {
        if (!this.tutorial || !this.state) {
          return {
            total: 0,
            completed: 0,
            percent: 0
          };
        }
        var total = this.tutorial.steps.length;
        var completed = this.state.completedSteps.length;
        var percent = total ? Math.round(completed / total * 100) : 0;
        return {
          total,
          completed,
          percent
        };
      };
      TutorialEngine.prototype.checkCurrentStep = function checkCurrentStep(runtimeContext) {
        var step = this.getCurrentStep();
        Guard.assert(step, "E_TUTORIAL_LOAD_FAILED", "No active step loaded.");
        var attempts = this.state.attemptsPerStep[step.id] || 0;
        this.state.attemptsPerStep[step.id] = attempts + 1;
        var run = this.stepRunner.runStep(step, this.state, runtimeContext || {});
        this.lastValidation = run.validation;
        if (run.validation.passed) {
          if (this.state.completedSteps.indexOf(step.id) === -1) {
            this.state.completedSteps.push(step.id);
          }
        }
        this._persist();
        return {
          step,
          resolution: run.resolution,
          validation: run.validation
        };
      };
      TutorialEngine.prototype.nextStep = function nextStep() {
        var step = this.getCurrentStep();
        if (!step) {
          return false;
        }
        var completed = this.state.completedSteps.indexOf(step.id) !== -1;
        if (!completed) {
          return false;
        }
        var next = Math.min(this.state.currentStepIndex + 1, this.tutorial.steps.length - 1);
        this.state.currentStepIndex = next;
        this._persist();
        if (this.isCompleted() && this.logger) {
          this.logger.log("tutorial_completed", {
            tutorialId: this.state.tutorialId,
            sceneFingerprint: this.state.sceneFingerprint
          });
        }
        return true;
      };
      TutorialEngine.prototype.isCompleted = function isCompleted() {
        if (!this.tutorial || !this.state) {
          return false;
        }
        return this.state.completedSteps.length >= this.tutorial.steps.length;
      };
      TutorialEngine.prototype.resetStep = function resetStep() {
        this.lastValidation = null;
        this._persist();
      };
      TutorialEngine.prototype.resetAll = function resetAll() {
        var tutorialId = this.state.tutorialId;
        var sceneFingerprint = this.state.sceneFingerprint;
        this.progressStore.reset(tutorialId, sceneFingerprint);
        this.state = ProgressStore.defaultState(tutorialId, sceneFingerprint);
        this._persist();
      };
      TutorialEngine.prototype.showHint = function showHint(index) {
        var step = this.getCurrentStep();
        if (!step || !Array.isArray(step.hints)) {
          return null;
        }
        var hintIndex = typeof index === "number" ? index : 0;
        var hint = step.hints[hintIndex] || step.hints[0] || null;
        if (this.logger && hint) {
          this.logger.log("hint_opened", {
            tutorialId: this.state.tutorialId,
            stepId: step.id,
            hintIndex
          });
        }
        return hint;
      };
      TutorialEngine.prototype.focusCurrentTarget = function focusCurrentTarget() {
        var step = this.getCurrentStep();
        Guard.assert(step, "E_TUTORIAL_LOAD_FAILED", "No active step loaded.");
        return this.stepRunner.focusTarget(step, this.state);
      };
      TutorialEngine.prototype.applyAutoFixCurrentStep = function applyAutoFixCurrentStep() {
        var step = this.getCurrentStep();
        Guard.assert(step, "E_TUTORIAL_LOAD_FAILED", "No active step loaded.");
        var result = this.stepRunner.applyAutofix(step, this.state);
        if (result.relinkMap) {
          this.state.relinkMap = result.relinkMap;
        }
        this._persist();
        return result;
      };
      TutorialEngine.prototype.relinkTarget = function relinkTarget(logicalId, layerId) {
        this.state.relinkMap[logicalId] = layerId;
        this._persist();
      };
      TutorialEngine.prototype.abandon = function abandon(reason) {
        if (this.logger && this.state) {
          this.logger.log("tutorial_abandoned", {
            tutorialId: this.state.tutorialId,
            sceneFingerprint: this.state.sceneFingerprint,
            reason: reason || "user_exit"
          });
        }
      };
      TutorialEngine.prototype._persist = function _persist() {
        if (!this.state) {
          return;
        }
        this.state.lastUpdatedAt = Guard.now();
        try {
          this.progressStore.save(this.state);
        } catch (error) {
          this.lastError = {
            code: "E_PERSISTENCE_IO_FAILED",
            message: "Progress could not be saved. Session continues in memory.",
            cause: error.message,
            recovery: {
              primaryAction: "Reset",
              detail: "Reset progress storage or check file permissions."
            }
          };
        }
      };
      module.exports = TutorialEngine;
    }
  });

  // src/utils/Logger.js
  var require_Logger = __commonJS({
    "src/utils/Logger.js"(exports, module) {
      "use strict";
      var Guard = require_Guard();
      function Logger(options) {
        var opts = options || {};
        this.enabled = opts.enabled !== false;
        this.maxBuffer = typeof opts.maxBuffer === "number" ? opts.maxBuffer : 1e3;
        this.sink = typeof opts.sink === "function" ? opts.sink : null;
        this.buffer = [];
      }
      Logger.prototype.log = function log(event, payload) {
        if (!this.enabled) {
          return;
        }
        var record = {
          event,
          ts: Guard.now(),
          payload: payload || {}
        };
        this.buffer.push(record);
        if (this.buffer.length > this.maxBuffer) {
          this.buffer.shift();
        }
        if (this.sink) {
          this.sink(record);
        }
      };
      Logger.prototype.getEvents = function getEvents() {
        return this.buffer.slice();
      };
      Logger.prototype.clear = function clear() {
        this.buffer = [];
      };
      Logger.prototype.exportJSON = function exportJSON(path, io) {
        if (!io || typeof io.writeFileSync !== "function") {
          throw Guard.createError(
            "E_PERSISTENCE_IO_FAILED",
            "Logger export failed because writeFileSync is unavailable."
          );
        }
        io.writeFileSync(path, JSON.stringify(this.buffer, null, 2), "utf8");
        return path;
      };
      module.exports = Logger;
    }
  });

  // src/utils/SceneFingerprint.js
  var require_SceneFingerprint = __commonJS({
    "src/utils/SceneFingerprint.js"(exports, module) {
      "use strict";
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
          name: layer && layer.name ? layer.name : "",
          type: layer && layer.type ? layer.type : "",
          parent: layer && layer.parentId ? layer.parentId : null
        });
      }
      function buildFromLayers(layers) {
        var list = Array.isArray(layers) ? layers.slice() : [];
        list.sort(function(a, b) {
          var aKey = (a.type || "") + "|" + (a.name || "");
          var bKey = (b.type || "") + "|" + (b.name || "");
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
        return hashString(payload.join("||"));
      }
      function build(sceneAdapter) {
        var layers = [];
        if (sceneAdapter && typeof sceneAdapter.getLayers === "function") {
          layers = sceneAdapter.getLayers();
        }
        return buildFromLayers(layers);
      }
      module.exports = {
        hashString,
        buildFromLayers,
        build
      };
    }
  });

  // src/ui/components/StepCard.js
  var require_StepCard = __commonJS({
    "src/ui/components/StepCard.js"(exports, module) {
      "use strict";
      function StepCard() {
      }
      StepCard.prototype.render = function render(step, opts) {
        var options = opts || {};
        return {
          title: step ? step.title : "No Step Loaded",
          instruction: step ? step.instruction : "Load a tutorial to begin.",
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
    }
  });

  // src/ui/components/ProgressBar.js
  var require_ProgressBar = __commonJS({
    "src/ui/components/ProgressBar.js"(exports, module) {
      "use strict";
      function ProgressBar() {
      }
      ProgressBar.prototype.render = function render(progress) {
        var pct = Math.max(0, Math.min(100, progress.percent || 0));
        var completed = progress.completed || 0;
        var total = progress.total || 0;
        return {
          text: "Progress: " + completed + "/" + total + " (" + pct + "%)",
          percent: pct
        };
      };
      module.exports = ProgressBar;
    }
  });

  // src/ui/components/HintPanel.js
  var require_HintPanel = __commonJS({
    "src/ui/components/HintPanel.js"(exports, module) {
      "use strict";
      function HintPanel() {
      }
      HintPanel.prototype.render = function render(step, hintIndex) {
        if (!step || !Array.isArray(step.hints) || !step.hints.length) {
          return {
            visible: false,
            text: "No hints available."
          };
        }
        var idx = typeof hintIndex === "number" ? hintIndex : 0;
        return {
          visible: true,
          text: step.hints[idx] || step.hints[0]
        };
      };
      module.exports = HintPanel;
    }
  });

  // src/ui/components/ValidationSummary.js
  var require_ValidationSummary = __commonJS({
    "src/ui/components/ValidationSummary.js"(exports, module) {
      "use strict";
      function ValidationSummary() {
      }
      ValidationSummary.prototype.render = function render(validation) {
        if (!validation) {
          return {
            heading: "Validation",
            lines: ["Run Check Step to see results."]
          };
        }
        var lines = [];
        for (var i = 0; i < validation.checks.length; i += 1) {
          var check = validation.checks[i];
          var status = check.passed ? "[PASS]" : "[FAIL]";
          var line = status + " " + check.expected + " | actual: " + check.actual;
          if (!check.passed && check.suggestion) {
            line += " | hint: " + check.suggestion;
          }
          lines.push(line);
        }
        return {
          heading: validation.summary,
          lines
        };
      };
      module.exports = ValidationSummary;
    }
  });

  // src/ui/TutorPanelUI.js
  var require_TutorPanelUI = __commonJS({
    "src/ui/TutorPanelUI.js"(exports, module) {
      "use strict";
      var StepCard = require_StepCard();
      var ProgressBar = require_ProgressBar();
      var HintPanel = require_HintPanel();
      var ValidationSummary = require_ValidationSummary();
      function TutorPanelUI(options) {
        var opts = options || {};
        this.engine = opts.engine;
        this.logger = opts.logger;
        this.hostUi = opts.hostUi || null;
        this.stepCard = new StepCard();
        this.progressBar = new ProgressBar();
        this.hintPanel = new HintPanel();
        this.validationSummary = new ValidationSummary();
        this.hintIndex = 0;
        this.lastRender = null;
      }
      TutorPanelUI.prototype.mount = function mount() {
        var self = this;
        var host = this.hostUi;
        var actionMap = {
          checkStep: function checkStep(payload) {
            return self.onCheckStep(payload || {});
          },
          nextStep: function nextStep() {
            return self.onNextStep();
          },
          focusLayer: function focusLayer() {
            return self.onFocusLayer();
          },
          showHint: function showHint() {
            return self.onShowHint();
          },
          autoApply: function autoApply() {
            return self.onAutoApply();
          },
          resetStep: function resetStep() {
            return self.onResetStep();
          },
          resetTutorial: function resetTutorial() {
            return self.onResetTutorial();
          }
        };
        if (host && typeof host.createDockWidget === "function") {
          host = host.createDockWidget({
            id: "cavalryTutorPanel",
            title: "Cavalry Tutor Panel",
            dockable: true
          }) || host;
        } else if (host && typeof host.createDockablePanel === "function") {
          host = host.createDockablePanel({
            id: "cavalryTutorPanel",
            title: "Cavalry Tutor Panel"
          }) || host;
        } else if (host && typeof host.createPanel === "function") {
          host = host.createPanel({
            id: "cavalryTutorPanel",
            title: "Cavalry Tutor Panel"
          }) || host;
        }
        if (host && typeof host.bindActions === "function") {
          host.bindActions(actionMap);
        } else if (host && typeof host.registerActions === "function") {
          host.registerActions(actionMap);
        } else if (host && typeof host.setCallbacks === "function") {
          host.setCallbacks(actionMap);
        } else if (host && typeof host.setActionHandler === "function") {
          Object.keys(actionMap).forEach(function eachAction(name) {
            host.setActionHandler(name, actionMap[name]);
          });
        } else if (host && typeof host.on === "function") {
          Object.keys(actionMap).forEach(function eachAction(name) {
            host.on(name, actionMap[name]);
          });
        } else if (host && typeof host === "object") {
          host.actions = actionMap;
        }
        this.hostUi = host;
        return this.render();
      };
      TutorPanelUI.prototype.render = function render() {
        var step = this.engine.getCurrentStep();
        var progress = this.engine.getProgress();
        var isStepCompleted = !!(step && this.engine.state.completedSteps.indexOf(step.id) !== -1);
        var view = {
          header: {
            title: this.engine.tutorial ? this.engine.tutorial.title : "Cavalry Tutor Panel",
            stepCount: progress.total
          },
          progress: this.progressBar.render(progress),
          stepCard: this.stepCard.render(step, {
            allowAutoApply: !!(this.engine.tutorial && this.engine.tutorial.settings && this.engine.tutorial.settings.allowAutoApply),
            canNextStep: isStepCompleted
          }),
          hint: this.hintPanel.render(step, this.hintIndex),
          validation: this.validationSummary.render(this.engine.lastValidation),
          completion: this.engine.isCompleted() ? {
            title: "Tutorial Completed",
            message: "You finished all steps for this scene."
          } : null,
          error: this.engine.lastError
        };
        this.lastRender = view;
        if (this.hostUi && typeof this.hostUi.update === "function") {
          this.hostUi.update(view);
        }
        return view;
      };
      TutorPanelUI.prototype.onCheckStep = function onCheckStep(runtimeContext) {
        var result = this.engine.checkCurrentStep(runtimeContext || {});
        return {
          result,
          view: this.render()
        };
      };
      TutorPanelUI.prototype.onNextStep = function onNextStep() {
        this.engine.nextStep();
        this.hintIndex = 0;
        return this.render();
      };
      TutorPanelUI.prototype.onFocusLayer = function onFocusLayer() {
        var focus = this.engine.focusCurrentTarget();
        return {
          focus,
          view: this.render()
        };
      };
      TutorPanelUI.prototype.onShowHint = function onShowHint() {
        var step = this.engine.getCurrentStep();
        if (step && Array.isArray(step.hints) && step.hints.length > 0) {
          this.hintIndex = (this.hintIndex + 1) % step.hints.length;
        }
        this.engine.showHint(this.hintIndex);
        return this.render();
      };
      TutorPanelUI.prototype.onAutoApply = function onAutoApply() {
        var result = this.engine.applyAutoFixCurrentStep();
        return {
          autofix: result,
          view: this.render()
        };
      };
      TutorPanelUI.prototype.onResetStep = function onResetStep() {
        this.engine.resetStep();
        return this.render();
      };
      TutorPanelUI.prototype.onResetTutorial = function onResetTutorial() {
        this.engine.resetAll();
        this.hintIndex = 0;
        return this.render();
      };
      module.exports = TutorPanelUI;
    }
  });

  // src/index.js
  var require_index = __commonJS({
    "src/index.js"(exports, module) {
      var CavalrySceneAdapter = require_CavalrySceneAdapter();
      var TargetResolver = require_TargetResolver();
      var ValidationEngine = require_ValidationEngine();
      var StepRunner = require_StepRunner();
      var TutorialEngine = require_TutorialEngine();
      var ProgressStore = require_ProgressStore();
      var Logger = require_Logger();
      var SceneFingerprint = require_SceneFingerprint();
      var TutorPanelUI = require_TutorPanelUI();
      var Path = require_Path();
      var Guard = require_Guard();
      function getCwdSafe() {
        if (typeof process !== "undefined" && process && typeof process.cwd === "function") {
          return process.cwd();
        }
        return ".";
      }
      function createTutorPanelApp(options) {
        var opts = options || {};
        var adapter = new CavalrySceneAdapter(opts.hostApi || {}, opts.adapterOptions || {});
        var logger = opts.logger || new Logger({ enabled: true });
        var progressStore = opts.progressStore || new ProgressStore({
          basePath: opts.progressPath || Path.join([getCwdSafe(), ".cavalry_tutor_panel"]),
          io: opts.io
        });
        var targetResolver = new TargetResolver(adapter, opts.targetResolverOptions || {});
        var validationEngine = new ValidationEngine(adapter, opts.validationOptions || {});
        var stepRunner = new StepRunner({
          adapter,
          targetResolver,
          validationEngine,
          logger
        });
        var tutorialEngine = new TutorialEngine({
          adapter,
          progressStore,
          logger,
          stepRunner
        });
        var panelUi = new TutorPanelUI({
          engine: tutorialEngine,
          logger,
          hostUi: opts.hostUi
        });
        return {
          adapter,
          logger,
          progressStore,
          targetResolver,
          validationEngine,
          stepRunner,
          tutorialEngine,
          panelUi
        };
      }
      function loadTutorialFromFile(filePath) {
        var io = arguments.length > 1 ? arguments[1] : null;
        if (!io || typeof io.readFileSync !== "function") {
          throw Guard.createError(
            "E_TUTORIAL_LOAD_FAILED",
            "No file IO bridge provided. Pass tutorialObject directly or provide options.io.readFileSync."
          );
        }
        var raw = io.readFileSync(filePath, "utf8");
        return JSON.parse(raw);
      }
      function boot(options) {
        var opts = options || {};
        var app = createTutorPanelApp(opts);
        var tutorial = opts.tutorialObject;
        if (!tutorial && opts.tutorialPath) {
          tutorial = loadTutorialFromFile(opts.tutorialPath, opts.io);
        }
        if (!tutorial) {
          throw new Error("No tutorial provided. Pass tutorialObject or tutorialPath.");
        }
        var fingerprint = opts.sceneFingerprint || SceneFingerprint.build(app.adapter);
        app.tutorialEngine.loadTutorialObject(tutorial, fingerprint);
        app.panelUi.mount();
        return app;
      }
      module.exports = {
        createTutorPanelApp,
        loadTutorialFromFile,
        boot
      };
    }
  });
  return require_index();
})();
