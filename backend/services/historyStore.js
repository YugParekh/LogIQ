'use strict';

const { randomUUID } = require('crypto');

const MAX_ENTRIES = 50;
const history = [];

function addEntry(entry) {
  const record = { id: randomUUID(), ...entry };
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
