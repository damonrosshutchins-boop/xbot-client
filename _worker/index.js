// Path-preserving reverse proxy for X-Bot.
//
// X-Bot is a client-side-routed React app. A URL-rewriting proxy like Scramjet
// makes its router see the proxy's internal path, so it renders its own 404.
// This Worker forwards requests to the same path on xbot.x-network.lol and
// strips only the frame-denial headers, which lets the static access gate embed
// the real app without changing its routes.

const TARGET_ORIGIN = 'https://xbot.x-network.lol';

const REQUEST_HEADERS_TO_DROP = [
  'cf-connecting-ip',
  'cf-ipcountry',
  'cf-ray',
  'cf-visitor',
  'cf-worker',
  'x-forwarded-for',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-real-ip',
];

const RESPONSE_HEADERS_TO_DROP = [
  'alt-svc',
  'connection',
  'content-encoding',
  'content-length',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'x-frame-options',
];

function withTargetOrigin(value, requestUrl) {
  if (!value) return value;
  try {
    const parsed = new URL(value, TARGET_ORIGIN);
    if (parsed.origin === TARGET_ORIGIN) {
      return requestUrl.origin + parsed.pathname + parsed.search + parsed.hash;
    }
    return value;
  } catch (e) {
    return value;
  }
}

function stripFrameAncestors(headers) {
  const csp = headers.get('content-security-policy');
  if (!csp) return;
  const directives = csp
    .split(';')
    .map((directive) => directive.trim())
    .filter((directive) => directive && !/^frame-ancestors\b/i.test(directive));
  if (directives.length) headers.set('content-security-policy', directives.join('; '));
  else headers.delete('content-security-policy');
}

function upstreamHeaders(request) {
  const headers = new Headers(request.headers);
  for (const name of REQUEST_HEADERS_TO_DROP) headers.delete(name);

  // Present the request as a same-origin navigation to X-Bot. Its API checks
  // are not meant to see this Worker's origin.
  headers.set('Origin', TARGET_ORIGIN);
  const referer = request.headers.get('Referer');
  if (referer) {
    try {
      const parsed = new URL(referer);
      headers.set('Referer', TARGET_ORIGIN + parsed.pathname + parsed.search);
    } catch (e) {
      headers.delete('Referer');
    }
  }
  if (!headers.has('Referer')) headers.set('Referer', TARGET_ORIGIN + '/');

  // fetch() requires the host to come from the URL rather than this header.
  headers.delete('Host');
  headers.set('Accept-Encoding', 'identity');
  return headers;
}

function responseHeaders(upstream, requestUrl) {
  const headers = new Headers(upstream.headers);
  for (const name of RESPONSE_HEADERS_TO_DROP) headers.delete(name);
  stripFrameAncestors(headers);

  const location = headers.get('location');
  if (location) headers.set('location', withTargetOrigin(location, requestUrl));

  // X-Bot's cookies are scoped to xbot.x-network.lol. Strip the domain so a
  // future same-site cookie can still apply to this proxy origin.
  const cookies = headers.get('set-cookie');
  if (cookies) {
    const rewritten = cookies
      .split(/,(?=\s*[^;,\s]+=)/)
      .map((cookie) => cookie.replace(/;\s*domain=[^;]+/gi, ''))
      .join(', ');
    headers.set('set-cookie', rewritten);
  }

  return headers;
}

function errorPage(status, message) {
  return new Response(
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>X-Bot proxy unavailable</title>' +
      '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;' +
      'background:#0b0b0e;color:#f0f0f3;font:14px/1.5 system-ui,sans-serif}' +
      'main{max-width:34rem;padding:28px;text-align:center}h1{font-size:20px}' +
      'p{color:#a6a6b0}a{color:#0bc2cf}</style></head><body><main>' +
      '<h1>X-Bot could not be reached</h1><p>' +
      String(message).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      }) +
      '</p><p><a href="https://xbot.x-network.lol/" target="_blank" rel="noopener noreferrer">' +
      'Open X-Bot directly</a></p></main></body></html>',
    {
      status: status,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
      },
    }
  );
}

export default {
  async fetch(request) {
    const requestUrl = new URL(request.url);

    if (requestUrl.pathname === '/__health') {
      const headers = {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
        'access-control-allow-origin': '*',
      };
      try {
        const upstream = await fetch(TARGET_ORIGIN + '/', {
          method: 'GET',
          headers: { Accept: 'text/html', Referer: TARGET_ORIGIN + '/' },
          redirect: 'manual',
        });
        const healthy = upstream.status >= 200 && upstream.status < 400;
        return new Response(healthy ? 'ok' : 'bad', {
          status: healthy ? 200 : 502,
          headers: headers,
        });
      } catch (e) {
        return new Response('bad', { status: 502, headers: headers });
      }
    }

    const target = new URL(requestUrl.pathname + requestUrl.search, TARGET_ORIGIN);
    // A path beginning with // is a protocol-relative URL to new URL(), which
    // would otherwise turn this Worker into an open proxy for that host.
    if (target.origin !== TARGET_ORIGIN) {
      return errorPage(400, 'That path is not part of the X-Bot site.');
    }
    let headers;
    try {
      headers = upstreamHeaders(request);
    } catch (e) {
      return errorPage(502, 'The proxy could not prepare the upstream request.');
    }

    let upstream;
    try {
      upstream = await fetch(target.toString(), {
        method: request.method,
        headers: headers,
        body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
        redirect: 'manual',
      });
    } catch (e) {
      return errorPage(502, 'The X-Bot upstream could not be reached. Try again in a moment.');
    }

    if (upstream.webSocket) {
      return new Response(null, { status: 101, webSocket: upstream.webSocket });
    }

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders(upstream, requestUrl),
    });
  },
};
