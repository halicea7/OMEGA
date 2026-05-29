const { ipcRenderer } = require('electron');

let filled = false;

// --- Autofill ---

async function tryAutofill() {
  if (filled) return;
  const pwField = document.querySelector('input[type="password"]');
  if (!pwField) return;

  const creds = await ipcRenderer.invoke('credentials:get', location.origin);
  if (!creds) return;

  const userField = findUsernameField(pwField);
  if (userField) setNativeValue(userField, creds.username);
  setNativeValue(pwField, creds.password);
  filled = true;
}

function findUsernameField(pwField) {
  const form = pwField.closest('form');
  const sel = 'input[type="text"],input[type="email"],input[name*="user" i],input[name*="login" i],input[name*="email" i],input[id*="user" i],input[id*="login" i],input[id*="email" i]';
  return form?.querySelector(sel) ?? document.querySelector(sel);
}

// Trigger React/Vue/Angular onChange by going through the native setter
function setNativeValue(el, value) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

// Watch for password field appearing in SPAs that render after DOMContentLoaded
function watchForPasswordField() {
  if (document.querySelector('input[type="password"]')) { tryAutofill(); return; }
  const obs = new MutationObserver(() => {
    if (document.querySelector('input[type="password"]')) {
      obs.disconnect();
      tryAutofill();
    }
  });
  obs.observe(document.documentElement, { childList: true, subtree: true });
  setTimeout(() => obs.disconnect(), 15000);
}

// --- Credential capture ---

function watchForm(form) {
  if (form._omegaWatched) return;
  form._omegaWatched = true;

  form.addEventListener('submit', () => {
    const pwField = form.querySelector('input[type="password"]');
    if (!pwField?.value) return;
    const userField = findUsernameField(pwField);
    if (!userField?.value) return;
    ipcRenderer.sendToHost('credentials:detected', {
      origin: location.origin,
      username: userField.value,
      password: pwField.value,
    });
  });
}

function watchForForms() {
  document.querySelectorAll('form').forEach(watchForm);
  const obs = new MutationObserver(() => document.querySelectorAll('form').forEach(watchForm));
  obs.observe(document.documentElement, { childList: true, subtree: true });
}

document.addEventListener('DOMContentLoaded', () => {
  watchForPasswordField();
  watchForForms();
});
