# KIF Viewer + Browser Analysis (Static HTML)

Single-page shogi KIF/KI2 viewer with branch support, plus in-browser analysis via WebWorker.

- UI app: `index.html`
- Analysis worker: `engine_worker.js`
- Default engine mode: `dummy`
- Optional mode: `wasm` (YaneuraOu adapter path)

## Key points

- Static hosting friendly (GitHub Pages / Notion embed)
- No server-side runtime required
- No `SharedArrayBuffer` dependency
- No COOP/COEP requirement (threads are not used)
- Analysis always runs in a dedicated WebWorker (UI remains responsive)

## Existing viewer features (kept)

- KIF load (file / paste)
- KI2 fallback parser
- Branch tracking with multi-level branch selection
- Move list, bookmarks, notes
- Board flip
- URL sync/share (`kif`, `ply`, `branches`, `sfen`, `flip`)
- SFEN import/export

## Analysis features

- Analyze / Stop
- `thinkMs` input (`100..5000`)
- `MultiPV` input (`1..5`)
- Eval file loader (`.bin`) with ArrayBuffer transfer to worker
- Compact candidate list only:
  - Left: `K) <JP_MOVE>`
  - Right: score (`+300`, `-45`, `#5`, `#-3`)
- Board overlay arrow for MultiPV1 first move

## Engine mode switch

Use query param:

- `?engine=dummy` (default)
- `?engine=wasm`

Example:

- `https://<host>/index.html?engine=dummy`
- `https://<host>/index.html?engine=wasm`

## Analysis architecture

`index.html` communicates with `engine_worker.js` by `postMessage`.

### UI -> Worker

- `{type:"init", payload:{mode:"dummy"|"wasm", wasmUrl?, jsUrl?}}`
- `{type:"command", line:string}`
- `{type:"stop"}`
- `{type:"load_eval", name:string, buf:ArrayBuffer}`

### Worker -> UI

- `{type:"ready"}`
- `{type:"usi", line:string}`
- `{type:"status", status:{kind:string, message:string}}`
- `{type:"error", error:string}`

UI parses standard USI `info ...` lines and stores only:

- `multipv`
- `score cp|mate`
- first move after `pv`

Render rate is capped to once per 250ms.

## Local run

Open directly or run a simple static server.

```bash
python3 -m http.server 8000
# then open http://127.0.0.1:8000/
```

## Static hosting

This repository is designed for static hosting.

- GitHub Pages: works
- Cloudflare Pages: works
- Notion embed: use HTTPS page URL

See `README_NOTION.md` for embed-specific notes.

## WASM mode notes

`wasm` mode expects engine assets on same origin, typically:

- `./engine_worker.js`
- `./engine.js`
- `./engine.wasm`

No pthreads are assumed.

If command bridge export is missing in your wasm build, worker status will report it.

## OSS / license docs

- `LICENSING.md`
- `NOTICE.md`
- `SOURCE_OFFER.md`
- `REPRODUCIBLE_BUILD.md`
- `LICENSES/`
- `patches/`

These are compliance-oriented templates/checklists and are **not legal advice**.
