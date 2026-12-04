// Loads X-Bot from the static-site tunnel on surge.sh. The gate loads this
// script only after the password matches.
//
// The tunnel is a path-preserving proxy that runs as a service worker on the
// surge origin (see xbot-surge/ in the workspace): every request is forwarded
// to https://xbot.x-network.lol through a Wisp relay, so X-Bot keeps its routes,
// its same-origin API and its cookie session. Cross-origin subresources are not
// readable from here, which is why this file loads the frame directly instead
// of probing a health endpoint first.
(function () {
  'use strict';

  var PROXY_URL = 'https://xbot-xn.surge.sh/';
  var PROXY_ORIGIN = 'https://xbot-xn.surge.sh';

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
    fail('The tunnel could not load X-Bot.');
  });

  if (retryEl) {
    retryEl.addEventListener('click', function () {
      location.reload();
    });
  }

  // The iframe's load event fires for the tunnel's error page too, and a
  // cross-origin frame cannot be read. The tunnel reports its own failure.
  window.addEventListener('message', function (event) {
    if (event.origin !== PROXY_ORIGIN) return;
    if (!event.data || event.data.type !== 'xbot:tunnel-error') return;
    fail('The tunnel reported: ' + String(event.data.detail || 'X-Bot could not be reached.').split('\n')[0]);
  });

  if (statusEl) statusEl.textContent = 'Loading X-Bot through the tunnel\u2026';
  if (hintEl) hintEl.hidden = true;
  if (retryEl) retryEl.hidden = true;

  // The first visit shows the tunnel's own boot card while it installs its
  // worker and picks a relay, then reloads itself into X-Bot. That load can
  // take longer than a normal page, so the backstop here is generous.
  frameEl.src = PROXY_URL;
  timer = setTimeout(function () {
    fail('The tunnel is taking longer than expected. The relay may be slow or unavailable.');
  }, 45000);
})();
