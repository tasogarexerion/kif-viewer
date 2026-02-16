const DUMMY_OPENING_MOVES = [
  "7g7f","3c3d","2g2f","8c8d","2f2e","8d8e","2e2d","8e8f","2d2c+","8f8g+",
  "8h2b+","3a2b","2h2f","8b3b","3i3h","4a3b","5g5f","5c5d","6i7h","6a7b",
  "4g4f","4c4d","6g6f","6c6d","7i6h","7a6b","1g1f","1c1d","9g9f","9c9d",
  "5i6h","5a6b","7f7e","7c7d","2h6h","4b4c","6h6f","4c4d","6f6e","5d5e",
  "4i5h","5b5c","3g3f","3d3e","3f3e","3c3d","4f4e","4d4e","4g4f","7d7e",
  "2b3c","7e7f","3h4h","6d6e","4h5h","8a7c","9i9h","9a9b","1i1h","1a1b",
  "6h7h","7b7c","7h8h","2b2a","8h7g","7c8d","5h6i","3b4b","6i7i","4b5b"
];

const COMMON_FIRST_MOVES = ["7g7f", "2g2f", "2h2f", "8h2b+", "3i3h"];

let backend = null;
let activeMode = "dummy";

function post(type, payload = {}) {
  self.postMessage({ type, ...payload });
}

function stableHash32(input) {
  let h = 0x811c9dc5;
  const s = String(input || "");
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function posMod(a, n) {
  const m = a % n;
  return m < 0 ? m + n : m;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

class DummyBackend {
  constructor(emitUsi, emitStatus) {
    this.emitUsi = emitUsi;
    this.emitStatus = emitStatus;
    this.multiPv = 3;
    this.currentSfen = "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1";
    this.timer = null;
    this.byoyomiMs = 1000;
    this.tickIndex = 0;
    this.evalLoaded = false;
    this.evalBytes = 0;
    this.seed = stableHash32(this.currentSfen);
    this.lastBestMove = "7g7f";
  }

  async init() {
    this.emitStatus("ready", "dummy ready");
  }

  command(line) {
    const cmd = String(line || "").trim();
    if (!cmd) return;

    const mpvMatch = cmd.match(/^setoption\s+name\s+MultiPV\s+value\s+(\d+)/i);
    if (mpvMatch) {
      const n = Number(mpvMatch[1]);
      if (Number.isFinite(n)) this.multiPv = clamp(Math.trunc(n), 1, 5);
      this.emitStatus("option", `MultiPV=${this.multiPv}`);
      return;
    }

    const posMatch = cmd.match(/^position\s+sfen\s+(.+)$/i);
    if (posMatch) {
      this.currentSfen = posMatch[1].trim();
      this.seed = stableHash32(this.currentSfen);
      return;
    }

    if (/^go\b/i.test(cmd)) {
      const m = cmd.match(/\bbyoyomi\s+(\d+)/i) || cmd.match(/\bmovetime\s+(\d+)/i);
      const ms = m ? Number(m[1]) : 1000;
      this.startThinking(Number.isFinite(ms) ? Math.max(100, Math.trunc(ms)) : 1000);
      return;
    }

    if (/^stop$/i.test(cmd)) {
      this.stop(true);
      return;
    }

    if (/^isready$/i.test(cmd)) {
      this.emitStatus("ready", "dummy ready");
      return;
    }
  }

  stop(sendStatus = true) {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (sendStatus) this.emitStatus("stopped", "stopped");
  }

  startThinking(ms) {
    this.stop(false);
    this.byoyomiMs = ms;
    this.tickIndex = 0;
    this.seed = stableHash32(this.currentSfen);
    this.lastBestMove = "7g7f";
    this.emitStatus("thinking", "thinking...");

    this.timer = setInterval(() => {
      this.tickIndex += 1;
      const X = this.byoyomiMs;
      const T = Math.min(X, this.tickIndex * 100);
      const D = 1 + Math.floor(T / 200);
      const cpBase = clamp(-80 + Math.floor(T / 50), -120, 120);
      const jitter = ((this.seed % 7) - 3) * 3;
      const baseNps = 180000;
      const loadFactor = this.evalLoaded ? 0.92 : 1.0;
      const mpvFactor = 1.0 - 0.08 * (this.multiPv - 1);
      const nps = Math.floor(baseNps * loadFactor * mpvFactor);
      const nodes = Math.floor(nps * (T / 1000));
      const hashfull = Math.min(1000, Math.floor((T / Math.max(1, X)) * 650));

      for (let k = 1; k <= this.multiPv; k += 1) {
        const seldepth = D + 6 + (k - 1);
        const pv = this.generatePv(this.seed, k, D);
        if (k === 1) pv[0] = this.ensureCommonFirst(this.seed, D, pv[0]);

        let scoreType = "cp";
        let scoreVal = cpBase - 12 * (k - 1) + jitter;

        if (k === 1 && Math.abs(cpBase) >= 110 && T > 600) {
          scoreType = "mate";
          scoreVal = Math.max(1, 7 - Math.floor((T - 600) / 200));
        }

        if (k === 1) this.lastBestMove = pv[0];

        const line = `info depth ${D} seldepth ${seldepth} time ${T} nodes ${nodes} nps ${nps} hashfull ${hashfull} multipv ${k} score ${scoreType} ${scoreVal} pv ${pv.join(" ")}`;
        this.emitUsi(line);
      }

      if (T >= X) {
        const bestmove = this.lastBestMove || "7g7f";
        const ponder = this.nextPonder(bestmove);
        this.emitUsi(`bestmove ${bestmove} ponder ${ponder}`);
        this.stop(false);
        this.emitStatus("stopped", "stopped");
      }
    }, 100);
  }

  generatePv(seed, k, d) {
    const moves = DUMMY_OPENING_MOVES;
    const idx = posMod(seed + 97 * k + 13 * d, moves.length);
    const out = [];
    for (let i = 0; i < 12; i += 1) out.push(moves[(idx + i) % moves.length]);
    return out;
  }

  ensureCommonFirst(seed, d, first) {
    if (COMMON_FIRST_MOVES.includes(first)) return first;
    const idx = posMod(seed + d * 17, COMMON_FIRST_MOVES.length);
    return COMMON_FIRST_MOVES[idx];
  }

  nextPonder(bestmove) {
    const moves = DUMMY_OPENING_MOVES;
    const idx = posMod(stableHash32(`${this.seed}:${bestmove}`), moves.length);
    const m = moves[idx];
    return m === bestmove ? moves[(idx + 1) % moves.length] : m;
  }

  loadEval(name, buf) {
    this.evalLoaded = true;
    this.evalBytes = buf?.byteLength || 0;
    const mb = this.evalBytes / (1024 * 1024);
    this.emitStatus("eval", `eval loaded ${name} (${mb.toFixed(1)}MB)`);
  }
}

class WasmBackend {
  constructor(emitUsi, emitStatus) {
    this.emitUsi = emitUsi;
    this.emitStatus = emitStatus;
    this.module = null;
    this.commandFn = null;
    this.commandFnName = "";
    this.jsUrl = "./engine.js";
    this.wasmUrl = "./engine.wasm";
  }

  async init(payload) {
    this.jsUrl = payload?.jsUrl || "./engine.js";
    this.wasmUrl = payload?.wasmUrl || "./engine.wasm";
    await this.loadEngineModule();
    this.emitStatus("ready", "wasm ready");
  }

  async loadEngineModule() {
    let imported;
    try {
      imported = await import(this.jsUrl);
    } catch (err) {
      throw new Error(`failed to import engine.js: ${err?.message || "unknown"}`);
    }

    let factory = null;
    if (typeof imported === "function") factory = imported;
    else if (typeof imported.default === "function") factory = imported.default;
    else if (typeof imported.Module === "function") factory = imported.Module;

    if (!factory) {
      throw new Error("engine.js must export a module factory function for wasm mode");
    }

    this.module = await factory({
      noInitialRun: true,
      locateFile: (path, prefix) => {
        if (path.endsWith(".wasm")) return this.wasmUrl;
        return `${prefix || ""}${path}`;
      },
      print: (line) => this.emitUsi(String(line || "")),
      printErr: (line) => this.emitStatus("stderr", String(line || "")),
    });

    this.bindCommandBridge();
    if (!this.commandFn) {
      this.emitStatus("warning", "usi_command bridge not found; commands may not work");
    }
  }

  bindCommandBridge() {
    const m = this.module;
    if (!m) return;

    if (typeof m.cwrap === "function") {
      for (const name of ["usi_command", "command", "send_command"]) {
        try {
          const fn = m.cwrap(name, null, ["string"]);
          fn("isready");
          this.commandFn = fn;
          this.commandFnName = name;
          this.emitStatus("bridge", `command bridge: ${name}`);
          return;
        } catch (_) {
          // try next
        }
      }
    }

    if (typeof m.ccall === "function") {
      for (const name of ["usi_command", "command", "send_command"]) {
        try {
          m.ccall(name, null, ["string"], ["isready"]);
          this.commandFn = (line) => m.ccall(name, null, ["string"], [line]);
          this.commandFnName = name;
          this.emitStatus("bridge", `command bridge: ${name}`);
          return;
        } catch (_) {
          // try next
        }
      }
    }

    if (typeof m._usi_command === "function" && typeof m._malloc === "function" && typeof m._free === "function" && typeof m.lengthBytesUTF8 === "function" && typeof m.stringToUTF8 === "function") {
      this.commandFn = (line) => {
        const str = String(line || "");
        const len = m.lengthBytesUTF8(str) + 1;
        const ptr = m._malloc(len);
        try {
          m.stringToUTF8(str, ptr, len);
          m._usi_command(ptr);
        } finally {
          m._free(ptr);
        }
      };
      this.commandFnName = "_usi_command";
      this.emitStatus("bridge", "command bridge: _usi_command");
    }
  }

  command(line) {
    if (!this.commandFn) {
      this.emitStatus("error", "command bridge unavailable in wasm mode");
      return;
    }
    try {
      this.commandFn(String(line || ""));
    } catch (err) {
      this.emitStatus("error", `command failed: ${err?.message || "unknown"}`);
    }
  }

  stop() {
    this.command("stop");
    this.emitStatus("stopped", "stopped");
  }

  loadEval(name, buf) {
    const bytes = buf?.byteLength || 0;
    const mb = bytes / (1024 * 1024);

    try {
      const fs = this.module?.FS;
      if (!fs || typeof fs.writeFile !== "function") {
        this.emitStatus("eval", `eval received ${name} (${mb.toFixed(1)}MB), FS unavailable`);
        return;
      }

      fs.writeFile("/nn.bin", new Uint8Array(buf));
      this.emitStatus("eval", `eval loaded ${name} (${mb.toFixed(1)}MB) -> /nn.bin`);

      // Option name may differ by build; try common names without failing hard.
      for (const opt of ["EvalFile", "EvalDir"]) {
        try {
          this.command(`setoption name ${opt} value /nn.bin`);
          this.emitStatus("eval", `setoption tried: ${opt}`);
          break;
        } catch (_) {
          // continue
        }
      }
    } catch (err) {
      this.emitStatus("error", `eval load failed: ${err?.message || "unknown"}`);
    }
  }
}

function emitUsi(line) {
  post("usi", { line: String(line || "") });
}

function emitStatus(kind, message) {
  post("status", { status: { kind: String(kind || "status"), message: String(message || "") } });
}

self.addEventListener("message", async (ev) => {
  const msg = ev.data || {};

  try {
    if (msg.type === "init") {
      if (backend && typeof backend.stop === "function") backend.stop(false);

      const mode = msg.payload?.mode === "wasm" ? "wasm" : "dummy";
      activeMode = mode;
      backend = mode === "wasm"
        ? new WasmBackend(emitUsi, emitStatus)
        : new DummyBackend(emitUsi, emitStatus);

      await backend.init(msg.payload || {});
      post("ready");
      return;
    }

    if (!backend) {
      throw new Error("worker is not initialized");
    }

    if (msg.type === "command") {
      backend.command(msg.line || "");
      return;
    }

    if (msg.type === "stop") {
      backend.stop(true);
      return;
    }

    if (msg.type === "load_eval") {
      backend.loadEval(msg.name || "eval.bin", msg.buf);
      return;
    }
  } catch (err) {
    post("error", { error: `${activeMode}: ${err?.message || "unknown error"}` });
  }
});
