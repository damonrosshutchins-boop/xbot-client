// Loads X-Bot from the path-preserving reverse proxy. The gate loads this
// script only after the password matches. X-Bot's client-side router must see
// the real page path, so this is a plain iframe rather than a URL-rewriting
// proxy frame.
(function () {
  'use strict';

  // Path-preserving X-Bot proxy. See _worker/index.js and README.md.
  var PROXY_URL = 'https://xbot-client-proxy.damonrosshutchins.workers.dev/';

  var frameEl = document.getElementById('game');
  var loading = document.getElementById('loading');
  var statusEl = document.getElementById('status');
  var hintEl = document.getElementById('hint');
  var retryEl = document.getElementById('retry');
  var failed = false;
  var timer = null;

  function fail(message) {
    if (failed) return;
    failed = true;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (loading) {
      loading.hidden = false;
      loading.classList.remove('done');
      loading.setAttribute('aria-hidden', 'false');
    }
    if (statusEl) statusEl.textContent = 'X-Bot did not load.';
    if (hintEl) {
      hintEl.textContent = message + ' Try again, or use Open direct above.';
      hintEl.hidden = false;
    }
    if (retryEl) retryEl.hidden = false;
  }

  function reveal() {
    if (failed || !loading) return;
    loading.classList.add('done');
    loading.setAttribute('aria-hidden', 'true');
    setTimeout(function () {
      if (!failed && loading) loading.hidden = true;
    }, 350);
  }

  function onFrameLoad() {
    if (failed) return;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    // The document has loaded; give its first render a moment before removing
    // the branded splash so the transition is not a flash of blank content.
    if (statusEl) statusEl.textContent = 'Loaded X-Bot.';
    setTimeout(function () {
      if (!failed) reveal();
    }, 200);
  }

  if (!frameEl) {
    fail('The X-Bot frame is missing.');
    return;
  }

  frameEl.addEventListener('load', onFrameLoad);
  frameEl.addEventListener('error', function () {
    fail('The proxy could not load X-Bot.');
  });

  if (retryEl) {
    retryEl.addEventListener('click', function () {
      location.reload();
    });
  }

  if (statusEl) statusEl.textContent = 'Checking the X-Bot proxy\u2026';
  if (hintEl) hintEl.hidden = true;
  if (retryEl) retryEl.hidden = true;

  fetch(PROXY_URL + '__health', { cache: 'no-store' })
    .then(function (response) {
      if (!response.ok) throw new Error('The X-Bot proxy health check returned ' + response.status + '.');
      if (statusEl) statusEl.textContent = 'Loading X-Bot\u2026';
      frameEl.src = PROXY_URL;
      timer = setTimeout(function () {
        fail('X-Bot is taking longer than expected to load. The proxy may be unavailable.');
      }, 30000);
    })
    .catch(function () {
      fail('The X-Bot proxy is not reachable.');
    });
})();
