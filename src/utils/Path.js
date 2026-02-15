'use strict';

function cleanSegment(segment) {
  return String(segment || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '');
}

function join(parts) {
  var list = Array.isArray(parts) ? parts : Array.prototype.slice.call(arguments);
  var out = [];
  var firstRaw = list.length ? String(list[0] || '') : '';
  var isUnixAbsolute = firstRaw.indexOf('/') === 0;
  var isWindowsAbsolute = /^[a-zA-Z]:[\\/]/.test(firstRaw);
  var absolutePrefix = '';

  if (isWindowsAbsolute) {
    absolutePrefix = firstRaw.slice(0, 2) + '/';
  } else if (isUnixAbsolute) {
    absolutePrefix = '/';
  }

  for (var i = 0; i < list.length; i += 1) {
    var seg = cleanSegment(list[i]);
    if (!seg) {
      continue;
    }
    out.push(seg);
  }

  if (!out.length) {
    return absolutePrefix || '';
  }

  return absolutePrefix + out.join('/');
}

module.exports = {
  join: join
};
