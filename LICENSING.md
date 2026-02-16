# Licensing Notes and Checklist (GPL-3.0)

**Not legal advice.** This document is a maintainer checklist.

## Scope

This project integrates a browser analysis path intended for YaneuraOu WebAssembly builds.
YaneuraOu is GPL-3.0 licensed. If you distribute `engine.js` / `engine.wasm` derived from GPL code,
source availability obligations apply.

## Required references (fill placeholders)

- Your distribution repo: `<YOUR_REPO_URL>`
- Upstream engine repo: `<UPSTREAM_REPO_URL>`
- Upstream base commit: `<UPSTREAM_COMMIT>`
- Your engine commit: `<YOUR_COMMIT>`
- Build toolchain version: `<BUILD_TOOLCHAIN_VERSION>`

## Checklist

1. Include GPL-3.0 license text in distribution.
2. Provide corresponding source for distributed binaries/artifacts.
3. Provide complete build instructions sufficient to reproduce artifacts.
4. Provide patches/modifications relative to upstream source.
5. Keep notices/attributions visible in docs.
6. Keep source offer location stable and publicly reachable.

## Repository artifacts for compliance

- `LICENSES/GPL-3.0.txt`
- `NOTICE.md`
- `SOURCE_OFFER.md`
- `REPRODUCIBLE_BUILD.md`
- `patches/`

## Important

If you distribute only `index.html` + `engine_worker.js` in `dummy` mode (no GPL engine artifacts),
GPL engine distribution obligations may not be triggered by that package alone.
