# Notion Embed Guide (Static Shogi Viewer + Analysis)

This app is intended to be embedded from a static HTTPS URL.

## Required files

At minimum, publish these files at the same origin:

- `index.html`
- `engine_worker.js`

For `?engine=wasm` mode, also publish:

- `engine.js`
- `engine.wasm`

Recommended layout:

- `/index.html`
- `/engine_worker.js`
- `/engine.js` (optional, wasm mode)
- `/engine.wasm` (optional, wasm mode)

## Notion embed requirements

- Use an HTTPS URL in Notion Embed.
- `file://` paths are not supported.
- Worker scripts must be same-origin with the page URL.

## MIME types

For wasm mode, ensure your host serves:

- `engine.wasm` with `Content-Type: application/wasm`

Most static hosts do this automatically, but verify if wasm fails to load.

## Browser constraints

- This app does **not** require COOP/COEP because it does not use wasm pthreads.
- No `SharedArrayBuffer` dependency is required.
- Safari/iPad may have lower memory limits; prefer:
  - smaller `thinkMs`
  - lower `MultiPV`
  - shorter sessions in wasm mode

## Practical embed tips

- Click inside the embed frame before using keyboard shortcuts.
- Use query params to control startup behavior:
  - `?engine=dummy`
  - `?engine=wasm`
