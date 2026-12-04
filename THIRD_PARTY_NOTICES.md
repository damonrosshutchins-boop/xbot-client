# Third-party notices

## Proxied site

The page loads `https://xbot.x-network.lol/` (X-Bot) through the tunnel at `https://xbot-xn.surge.sh/`. X-Bot is not part of this repository and is not affiliated with Blooket, X-Bot, or X-Network.

The proxied X-Bot page loads its own third-party resources (for example Google ads and Cloudflare scripts) in the frame. Those are governed by X-Bot's and the respective providers' terms, not this repository's.

## Tunnel code

- [libcurl.js](https://github.com/ading2210/libcurl.js) by ading2210, MIT licence. The surge site ships `sw-assets/libcurl-client.js` for HTTP over a Wisp relay.
- [Wisp](https://github.com/MercuryWorkshop/wisp) by Mercury Workshop. The tunnel connects to public Wisp relays; no Wisp server code is vendored here.
- The service worker bridge (`xbot-surge/sw.js`) and the boot card are original code for this project.

## Worker fallback

The Worker in `_worker/` is original code for this project. It does not vendor Scramjet, Ultraviolet, or another proxy bundle. The static gate uses only browser built-ins (`crypto.subtle`, `sessionStorage`).
