// Access gate for the static site. Only a salted PBKDF2-SHA256 hash is stored
// here; the access password is not in this repository or its history.
(function () {
  'use strict';

  window.__xbotGateLoaded = true;

  var unlockKey = document.querySelector('meta[name="xbot-unlock-key"]');
  var STORAGE_KEY = unlockKey ? unlockKey.content : '';
  var ITERATIONS = 600000;
  var SALT = '6641f3c7aed84fd6c1234f17fa4a999a';
  var HASH = '6ecb6934a5e3a5e1df123a10107c17c816f84beba4f530e06f9577902a17f962';

  var gate = document.getElementById('gate');
  var site = document.getElementById('site');
  var form = document.getElementById('gate-form');
  var input = document.getElementById('gate-password');
  var errorEl = document.getElementById('gate-error');
  var button = document.getElementById('gate-submit');
  var busy = false;
  var appLoaded = false;

  function loadApp() {
    if (appLoaded) return;
    appLoaded = true;
    var script = document.createElement('script');
    // Versioned so GitHub Pages' 10-minute HTML/asset cache cannot keep an
    // older proxy URL in front of returning visitors after a redeploy.
    script.src = 'app.js?v=5';
    script.onerror = function () {
      var status = document.getElementById('status');
      var hint = document.getElementById('hint');
      var retry = document.getElementById('retry');
      if (status) status.textContent = 'The proxy script could not load.';
      if (hint) {
        hint.textContent = 'Reload the page to try again.';
        hint.hidden = false;
      }
      if (retry) {
        retry.hidden = false;
        retry.addEventListener('click', function () { location.reload(); }, { once: true });
      }
    };
    document.body.appendChild(script);
  }

  function openSite(remember) {
    if (remember) {
      try { sessionStorage.setItem(STORAGE_KEY, '1'); } catch (e) { /* private mode */ }
    }
    if (site) {
      site.removeAttribute('inert');
      site.setAttribute('aria-hidden', 'false');
    }
    if (gate) gate.hidden = true;
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
    var main = site ? site.querySelector('main') : null;
    if (main) main.focus();
    loadApp();
  }

  function hexToBytes(hex) {
    var bytes = new Uint8Array(hex.length / 2);
    for (var i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    return bytes;
  }

  function toHex(bytes) {
    var out = '';
    for (var i = 0; i < bytes.length; i++) {
      out += bytes[i].toString(16).padStart(2, '0');
    }
    return out;
  }

  async function verify(password) {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error('Web Crypto is unavailable');
    }
    var key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    var bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: hexToBytes(SALT), iterations: ITERATIONS, hash: 'SHA-256' },
      key,
      256
    );
    return toHex(new Uint8Array(bits)) === HASH;
  }

  function showError(message) {
    if (!errorEl) return;
    errorEl.textContent = message;
    errorEl.hidden = false;
  }

  function setBusy(value) {
    busy = value;
    if (!button) return;
    button.disabled = value;
    button.textContent = value ? 'Checking\u2026' : 'Enter';
  }

  if (document.documentElement.classList.contains('unlocked')) {
    openSite(false);
    return;
  }

  if (!gate || !form || !input || !button) {
    showError('The access gate is unavailable. Reload the page.');
    return;
  }

  async function attemptUnlock() {
    if (busy) return;
    if (!input.value) {
      showError('Enter the access password.');
      input.focus();
      return;
    }
    if (errorEl) errorEl.hidden = true;
    setBusy(true);
    try {
      if (await verify(input.value)) {
        input.value = '';
        openSite(true);
        return;
      }
      showError('Incorrect password. Try again.');
      input.value = '';
      input.focus();
    } catch (e) {
      input.value = '';
      showError('This browser cannot verify the password. Try a current browser.');
      input.focus();
      console.error('Access gate error:', e);
    } finally {
      setBusy(false);
    }
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    attemptUnlock();
  });

  input.focus();
})();
