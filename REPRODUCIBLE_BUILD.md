# Reproducible Build Notes (Template)

**Not legal advice.**

This document outlines how to reproduce engine artifacts used by this static app.

## Toolchain placeholders

- Emscripten SDK: `<EMSDK_VERSION>`
- C/C++ compiler target: wasm32-emscripten
- Build host OS: `<BUILD_OS>`

## Constraints for this app

- Build must be single-threaded (no pthreads)
- Do not use `-pthread`
- No COOP/COEP requirement in deployed app

## High-level steps

1. Checkout upstream engine source:
   - `<UPSTREAM_REPO_URL>` at `<UPSTREAM_COMMIT>`
2. Apply local modifications/patches:
   - from `patches/`
3. Build engine wasm/js artifacts with emsdk toolchain
4. Verify outputs:
   - `engine.js`
   - `engine.wasm`
5. Copy outputs into static distribution root (same origin as `index.html`)

## Example command skeleton (placeholder)

```bash
# 1) setup emsdk
# source /path/to/emsdk_env.sh

# 2) configure flags (NO pthreads)
# export CFLAGS="..."
# export CXXFLAGS="..."
# ensure -pthread is NOT present

# 3) build
# <YOUR_BUILD_COMMAND>

# 4) copy artifacts
# cp <BUILD_OUT>/engine.js <DIST>/engine.js
# cp <BUILD_OUT>/engine.wasm <DIST>/engine.wasm
```

## Verification checklist

- [ ] `engine.js` loads in Worker
- [ ] `engine.wasm` served with `application/wasm`
- [ ] Worker accepts commands and emits USI lines
- [ ] No `SharedArrayBuffer` usage required
