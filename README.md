# X-Bot (gated launcher)

A password-gated launcher for [X-Bot](https://xbot.x-network.lol/). The access gate is a static GitHub Pages page; the proxied app is served by a static **surge.sh** site that proxies X-Bot through a Wisp relay.

**Live gate:** https://damonrosshutchins-boop.github.io/xbot-client/

**X-Bot tunnel:** https://xbot-xn.surge.sh/

## How it works

1. GitHub Pages serves `index.html`, `gate.css`, `gate.js`, and `app.js`.
2. `gate.js` checks the entered password against a salted PBKDF2-SHA256 hash. Only after it matches does the gate load `app.js` and mark the tab unlocked for the session.
3. `app.js` embeds `https://xbot-xn.surge.sh/` in the `#game` iframe.
4. That surge site is a static copy of this project's proxy behaviour (`../xbot-surge`): a service worker forwards every request to the same path on `https://xbot.x-network.lol` through a public [Wisp](https://github.com/MercuryWorkshop/wisp) relay using `libcurl.js`.
5. Because paths, cookies and the `/api/*` namespace stay on one origin, X-Bot's client-side router, its same-origin API and its cookie session keep working. Nothing is fetched directly from the Worker host, which some school networks block.

### Why a service worker instead of the old Worker?

The old `_worker/index.js` did the same path-preserving forwarding, but it lived on `xbot-client-proxy.damonrosshutchins.workers.dev`, and that host is blocked on the network this launcher is used on. surge.sh is a static host: it cannot run server-side code, so the same forwarding logic runs as a service worker in the browser and the traffic leaves through a Wisp relay instead of through Cloudflare. The Worker is kept in `_worker/` as a fallback for networks where `workers.dev` works.

## The tunnel (surge site)

`../xbot-surge` holds the deployed site:

- `proxy-config.js` — target origin and the relay list. Requests keep their path and query.
- `sw.js` — the proxy. It drops frame-denying headers, rewrites target redirects and cookies, keeps a cookie jar in the Cache API, caches `/assets/*` and `/icons/*`, and fails over between relays.
- `index.html` / `200.html` — the boot card. It registers the worker, waits for it to take control, checks the relays with a real WebSocket connect, hands the winner to the worker, then reloads into X-Bot. `200.html` makes deep links such as `/bot` boot the same way.
- `sw-assets/libcurl-client.js` — the Wisp transport.
- `__health` — static "ok" for uptime checks.

Deploy it with:

```sh
surge ./xbot-surge xbot-xn.surge.sh
```

### Limitations

- The tunnel needs one of the relay hosts in `proxy-config.js` to be reachable. If every relay is blocked, the boot card names the hosts and offers Retry; the direct link stays available.
- The first visit installs the service worker and reloads once, so it is slower than later visits. Assets are cached after that.
- Service workers in a third-party iframe work in Chromium (verified). Firefox and Safari were not tested and may block them; if the frame stays on the boot card, open the surge URL directly.
- Both HTTP and X-Bot's gameplay WebSocket are proxied. The tunnel injects a small module into X-Bot's HTML that wraps `WebSocket` and carries the app's `wss://…x-network.lol` sockets through the same Wisp relay, with TLS handled by epoxy-tls in WASM. If the relay cannot hold a socket, the connection falls back to the direct address.
- This is a proxy for a third-party app, not Blooket. See the warnings below.

### Local tunnel

```sh
node serve-static.js xbot-surge 8152   # any static file server works
```

Open `http://127.0.0.1:8152/`. Service workers need a secure context; `localhost` and `127.0.0.1` count.

## Access gate

The page opens on a password prompt. `gate.js` verifies the entered password with PBKDF2-SHA256 (600,000 iterations and a random salt) and compares the derived hash to a value stored in that file. Only the hash and salt are in this repository; the password itself is not. A successful unlock lasts for the tab's session (`sessionStorage`), so reloads stay open, but a newly opened tab or a new browser session asks again (some browsers copy sessionStorage into a duplicated tab). The gate requires JavaScript and fails closed: without JavaScript, or if `gate.js` cannot load, the site stays hidden and the gate shows an error instead of opening.

This is a client-side deterrent, not real access control. The GitHub Pages files, the tunnel URL in `app.js`, and X-Bot itself are public. Anyone who reads or bypasses the JavaScript can reach the tunnel and X-Bot directly. The gate stops casual visitors, not a determined one. The stored verifier is public too, so a determined visitor can attack it offline; the gate is a speed bump, not a secret store. For real access control, put the site behind Cloudflare Access, an authenticated reverse proxy, or another server-side gate.

## The Worker fallback

`_worker/index.js` is an ES-module Worker with no dependencies. It forwards the request method, body, cookies, and non-hop-by-hop headers to `https://xbot.x-network.lol` at the same path and query; rejects paths that resolve to another origin; presents a target-origin `Origin`/`Referer`; removes frame-blocking headers; rewrites target-origin redirects; and returns an embeddable error page if the upstream cannot be reached. `_worker/wrangler.toml` deploys it to Cloudflare Workers.

### Local Worker

```sh
cd _worker
PORT=8142 bun run dev.ts
```

## Security notes

- X-Bot is a third-party Blooket bot/flooder tool, not Blooket. It runs under `x-network.lol`. Any Blooket session, token, or other credential entered there is handled by X-Network, not Blooket.
- The proxied page loads its own third-party resources, including Google ads and Cloudflare scripts. Those resources run inside the proxied page.
- The relay sees the plaintext of the proxied traffic. Use a disposable account, and never enter a Blooket password here.
- The access gate is a client-side convenience, not a security boundary. The tunnel URL and X-Bot are public; see [Access gate](#access-gate).

This project is not affiliated with Blooket, X-Bot, or X-Network.

## Deploying the gate

The static gate lives at the repository root and is deployed from `main` / `/` by GitHub Pages. `.nojekyll` keeps Jekyll from processing files. Commit and push; Pages rebuilds automatically.

To change the access password, compute a new PBKDF2-SHA256 salt and hash and update the constants in `gate.js`; never commit the password itself. To change the target, edit `xbot-surge/proxy-config.js` and redeploy the surge site.

## Third-party notices

See `THIRD_PARTY_NOTICES.md`.
