'use strict';

function createError(code, message, meta) {
  var err = new Error(message);
  err.code = code;
  err.meta = meta || {};
  return err;
}

function assert(condition, code, message, meta) {
  if (!condition) {
    throw createError(code || 'E_ASSERT', message || 'Assertion failed', meta);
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
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function deepGet(obj, path, fallback) {
  if (!obj || !path) {
    return fallback;
  }

  var parts = String(path).split('.');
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
      error: error
    };
  }
}

module.exports = {
  createError: createError,
  assert: assert,
  now: now,
  clamp: clamp,
  isObject: isObject,
  deepGet: deepGet,
  safeParseJSON: safeParseJSON
};
