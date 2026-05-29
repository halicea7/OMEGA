const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const { defaultTools } = require('../shared/defaultTools');
const { defaultCategories } = require('../shared/defaultCategories');

const DEFAULTS = {
  ssh: {
    host: '172.16.235.130',
    user: 'alex',
    keyPath: '~/.ssh/id_ed25519',
  },
  tools: [],
  profiles: [],
  categories: [],
  activeProfileId: null,
  keybinds: { toggleWindow: 'Ctrl+Alt+O' },
};

let configPath;
let _data;

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function getPath() {
  if (!configPath) {
    configPath = path.join(app.getPath('userData'), 'config.json');
  }
  return configPath;
}

function load() {
  try {
    const raw = fs.readFileSync(getPath(), 'utf8');
    _data = JSON.parse(raw);
  } catch {
    _data = { ...DEFAULTS, tools: [...defaultTools] };
    persist();
  }

  if (!_data.tools || _data.tools.length === 0) {
    _data.tools = [...defaultTools];
    persist();
  }

  if (!_data.categories || _data.categories.length === 0) {
    _data.categories = [...defaultCategories];
    persist();
  }

  // Seed profiles from existing ssh config if none exist
  if (!_data.profiles || _data.profiles.length === 0) {
    const id = generateId();
    _data.profiles = [{ id, name: 'Default', ssh: { ..._data.ssh } }];
    _data.activeProfileId = id;
    persist();
  } else if (!_data.activeProfileId) {
    _data.activeProfileId = _data.profiles[0].id;
    persist();
  }

  return _data;
}

function persist() {
  fs.writeFileSync(getPath(), JSON.stringify(_data, null, 2), 'utf8');
}

function get(key) {
  if (!_data) load();
  return key ? _data[key] : _data;
}

function set(key, value) {
  if (!_data) load();
  _data[key] = value;
  persist();
}

function getProfiles() {
  if (!_data) load();
  return _data.profiles || [];
}

function getActiveProfileId() {
  if (!_data) load();
  return _data.activeProfileId || getProfiles()[0]?.id;
}

function saveProfile(profile) {
  const profiles = getProfiles();
  if (!profile.id) profile = { ...profile, id: generateId() };
  const idx = profiles.findIndex((p) => p.id === profile.id);
  if (idx >= 0) profiles[idx] = profile;
  else profiles.push(profile);
  set('profiles', profiles);
  // Keep active ssh config in sync if this is the active profile
  if (profile.id === getActiveProfileId()) {
    set('ssh', { ...profile.ssh });
  }
  return profile;
}

function deleteProfile(id) {
  const profiles = getProfiles().filter((p) => p.id !== id);
  if (profiles.length === 0) return; // never delete the last profile
  set('profiles', profiles);
  if (getActiveProfileId() === id) {
    set('activeProfileId', profiles[0].id);
    set('ssh', { ...profiles[0].ssh });
  }
}

function activateProfile(id) {
  const profile = getProfiles().find((p) => p.id === id);
  if (!profile) return false;
  set('activeProfileId', id);
  set('ssh', { ...profile.ssh });
  return true;
}

function getCategories() {
  if (!_data) load();
  return _data.categories || [];
}

function saveCategory(cat) {
  const cats = getCategories();
  if (!cat.id) cat = { ...cat, id: cat.name.toLowerCase().replace(/\s+/g, '-') + '-' + Date.now().toString(36) };
  const idx = cats.findIndex((c) => c.id === cat.id);
  if (idx >= 0) cats[idx] = cat;
  else cats.push(cat);
  set('categories', cats);
  return cat;
}

function deleteCategory(id) {
  const cats = getCategories().filter((c) => c.id !== id);
  set('categories', cats);
}

module.exports = { load, get, set, getProfiles, getActiveProfileId, saveProfile, deleteProfile, activateProfile, getCategories, saveCategory, deleteCategory };
