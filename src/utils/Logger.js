'use strict';

var Guard = require('./Guard');

function Logger(options) {
  var opts = options || {};
  this.enabled = opts.enabled !== false;
  this.maxBuffer = typeof opts.maxBuffer === 'number' ? opts.maxBuffer : 1000;
  this.sink = typeof opts.sink === 'function' ? opts.sink : null;
  this.buffer = [];
}

Logger.prototype.log = function log(event, payload) {
  if (!this.enabled) {
    return;
  }

  var record = {
    event: event,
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
  if (!io || typeof io.writeFileSync !== 'function') {
    throw Guard.createError(
      'E_PERSISTENCE_IO_FAILED',
      'Logger export failed because writeFileSync is unavailable.'
    );
  }

  io.writeFileSync(path, JSON.stringify(this.buffer, null, 2), 'utf8');
  return path;
};

module.exports = Logger;
