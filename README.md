# X-Bot (gated launcher)

A password-gated launcher for [X-Bot](https://xbot.x-network.lol/). The access gate is a static GitHub Pages page; the proxied app is served by a small path-preserving reverse proxy.

**Live gate:** https://damonrosshutchins-boop.github.io/xbot-client/

**X-Bot proxy:** https://xbot-client-proxy.damonrosshutchins.workers.dev/

## How it works

1. GitHub Pages serves `index.html`, `gate.css`, `gate.js`, and `app.js`.
2. `gate.js` checks the entered password against a salted PBKDF2-SHA256 hash. Only after it matches does the gate load `app.js` and mark the tab unlocked for the session.
3. `app.js` loads the X-Bot proxy in the `#game` iframe.
4. The proxy (`_worker/index.js`, deployed to Cloudflare Workers) forwards each request to the same path on `https://xbot.x-network.lol`: the landing page, `/bot`, `/api/*`, `/assets/*`, and the rest. It removes X-Bot's `X-Frame-Options` and its CSP `frame-ancestors` directive so the gate can embed the app, and rewrites target-origin redirects and cookies to the proxy origin.

### Why not Scramjet?

X-Bot is a path-routed React single-page app. A URL-rewriting proxy puts the target inside an internal proxy prefix such as `/~/sj/.../https%3A%2F%2Fxbot.x-network.lol%2Fbot`; X-Bot's router sees that prefix instead of `/bot`, fails to match, and renders its own 404 page. The path-preserving proxy keeps `/bot` as `/bot`, so the real X-Bot landing page and bot tool render normally. It also keeps `/api/entitlement` and the rest of X-Bot's same-origin API working.

## Access gate

The page opens on a password prompt. `gate.js` verifies the entered password with PBKDF2-SHA256 (600,000 iterations and a random salt) and compares the derived hash to a value stored in that file. Only the hash and salt are in this repository; the password itself is not. A successful unlock lasts for the tab's session (`sessionStorage`), so reloads stay open, but a newly opened tab or a new browser session asks again (some browsers copy sessionStorage into a duplicated tab). The gate requires JavaScript and fails closed: without JavaScript, or if `gate.js` cannot load, the site stays hidden and the gate shows an error instead of opening.

This is a client-side deterrent, not real access control. The GitHub Pages files, the proxy URL in `app.js`, and X-Bot itself are public. Anyone who reads or bypasses the JavaScript can reach the proxy and X-Bot directly. The gate stops casual visitors, not a determined one. The stored verifier is public too, so a determined visitor can attack it offline; the gate is a speed bump, not a secret store. For real access control, put the site behind Cloudflare Access, an authenticated reverse proxy, or another server-side gate.

## The proxy

`_worker/index.js` is an ES-module Worker with no dependencies. It:

- forwards the request method, body, cookies, and non-hop-by-hop headers to `https://xbot.x-network.lol` at the same path and query;
- rejects any path that resolves to another origin (for example a protocol-relative `//host` path), so it is not an open proxy;
- sends a target-origin `Origin`/`Referer` so X-Bot's API sees a normal same-site request;
- removes frame-blocking headers (`X-Frame-Options`, CSP `frame-ancestors`) from responses, including its own error page;
- removes hop-by-hop and stale compression headers from the upstream response;
- rewrites target-origin `Location` headers and strips the target domain from `Set-Cookie`;
- returns an embeddable error page with a direct X-Bot link if the upstream cannot be reached.

It only ever proxies `xbot.x-network.lol`.

### Local proxy

```sh
cd _worker
PORT=8142 bun run dev.ts
```

Then point `PROXY_URL` in `app.js` at `http://127.0.0.1:8142/` and serve the repository root as static files. The deployed build points at the Cloudflare Worker URL.

### Deploying the proxy

`_worker/wrangler.toml` deploys the Worker directly to Cloudflare Workers. The production deployment is `https://xbot-client-proxy.damonrosshutchins.workers.dev/`; run `npx wrangler deploy` from `_worker/` to update it. If the proxy URL changes, update `PROXY_URL` in `app.js` and redeploy GitHub Pages. `_worker/site.json` is retained as a fallback Freebuff Sites manifest.

## Security notes

- X-Bot is a third-party Blooket bot/flooder tool, not Blooket. It runs under `xbot.x-network.lol`. Any Blooket session, token, or other credential entered there is handled by X-Network, not Blooket.
- The proxied page loads its own third-party resources, including Google ads and Cloudflare scripts. Those resources run inside the proxied page.
- The access gate is a client-side convenience, not a security boundary. The proxy URL and X-Bot are public; see [Access gate](#access-gate).
- Do not enter your Blooket password in this client. The page shows the same warning permanently. For normal play, use https://play.blooket.com.

This project is not affiliated with Blooket, X-Bot, or X-Network.

## Deploying the gate

The static gate lives at the repository root and is deployed from `main` / `/` by GitHub Pages. `.nojekyll` keeps Jekyll from processing files. Commit and push; Pages rebuilds automatically.

To change the access password, compute a new PBKDF2-SHA256 salt and hash and update the constants in `gate.js`; never commit the password itself. To change the target, edit the origin in `_worker/index.js` and redeploy the proxy.

## Third-party notices

See `THIRD_PARTY_NOTICES.md`. The proxy is original code; no Scramjet or other proxy bundle is vendored in this repository.
