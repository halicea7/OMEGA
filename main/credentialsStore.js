const { safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

let credsPath;
let _data = {};

function getPath() {
  if (!credsPath) credsPath = path.join(app.getPath('userData'), 'credentials.json');
  return credsPath;
}

function load() {
  try {
    _data = JSON.parse(fs.readFileSync(getPath(), 'utf8'));
  } catch {
    _data = {};
  }
}

function persist() {
  fs.writeFileSync(getPath(), JSON.stringify(_data, null, 2), 'utf8');
}

function save(origin, username, password) {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('safeStorage unavailable');
  const enc = safeStorage.encryptString(password).toString('base64');
  _data[origin] = { username, password: enc };
  persist();
}

function get(origin) {
  const entry = _data[origin];
  if (!entry || !safeStorage.isEncryptionAvailable()) return null;
  try {
    const password = safeStorage.decryptString(Buffer.from(entry.password, 'base64'));
    return { username: entry.username, password };
  } catch {
    return null;
  }
}

function remove(origin) {
  delete _data[origin];
  persist();
}

function list() {
  return Object.keys(_data).map((origin) => ({ origin, username: _data[origin].username }));
}

module.exports = { load, save, get, remove, list };
