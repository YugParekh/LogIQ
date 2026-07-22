'use strict';

const { randomUUID } = require('crypto');

const MAX_ENTRIES = 50;
// Express allows request bodies up to 10mb (see server.js). Without a cap
// here, 50 stored entries could hold up to ~500MB of raw log/config text in
// memory at once — comfortably enough to OOM a typical free-tier (512MB)
// deployment on its own, before the rest of the app even runs.
const MAX_INPUT_LENGTH = 5000;
const history = [];

function addEntry(entry) {
  const record = { id: randomUUID(), ...entry };
  if (typeof record.input === 'string' && record.input.length > MAX_INPUT_LENGTH) {
    const originalLength = record.input.length;
    record.input = `${record.input.slice(0, MAX_INPUT_LENGTH)}\n... [truncated for storage, ${originalLength} total characters]`;
    record.inputTruncated = true;
  }
  history.unshift(record);
  if (history.length > MAX_ENTRIES) {
    history.length = MAX_ENTRIES;
  }
}

function getAll() {
  return history;
}

function getById(id) {
  return history.find((entry) => entry.id === id) || null;
}

function clear() {
  history.length = 0;
}

function getCount() {
  return history.length;
}

module.exports = { addEntry, getAll, getById, clear, getCount };
