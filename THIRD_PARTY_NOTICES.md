# Third-party notices

## Proxied site

The page loads `https://xbot.x-network.lol/` (X-Bot) through the reverse proxy in `_worker/index.js`. X-Bot is not part of this repository and is not affiliated with Blooket, X-Bot, or X-Network.

The proxied X-Bot page loads its own third-party resources (for example Google ads and Cloudflare scripts) directly in the frame. Those are governed by X-Bot's and the respective providers' terms, not this repository's.

## Proxy code

The Worker in `_worker/` is original code for this project. It does not vendor Scramjet, Ultraviolet, or another proxy bundle. The static gate uses only browser built-ins (`crypto.subtle`, `sessionStorage`).
