import type { Save } from "../advice";
import type { Op, Reply, Told } from "./types";

const OPEN = 60000, IDLE = 120000;
type Script = { u: string; l: unknown };

/** Baixa do próprio site os mesmos arquivos públicos que o jogo já carregou. */
async function gameCode(signal: AbortSignal): Promise<string> {
  const text = async (u: string) => { const r = await fetch(u, { signal, cache: "force-cache" }); if (!r.ok) throw new Error(`O site respondeu ${r.status}.`); return r.text(); };
  const list = /var M = (\[.*?\]);/s.exec(await text("/"))?.[1];
  if (!list) throw new Error("O jogo mudou e o simulador não abriu.");
  const files = (JSON.parse(list) as Script[]).filter((m) => !m.l && /^a\/[\w.-]+\.js$/.test(m.u));
  return (await Promise.all(files.map((m) => text(`/${m.u}`)))).join("\n;\n");
}

/** Uma simulação por vez. Parar descarta a página isolada, então nada continua rodando. */
export function makeSim(home: () => ParentNode) {
  let frame: HTMLIFrameElement | null = null, ready = false, stop: AbortController | null = null, idle = 0;
  const drop = () => { clearTimeout(idle); frame?.remove(); frame = null; ready = false; };
  const next = (signal: AbortSignal, ms: number, part?: (p: number) => void) => new Promise<Reply>((ok, no) => {
    let timer = ms ? window.setTimeout(() => end(() => no(new Error("O simulador não respondeu."))), ms) : 0;
    const end = (f: () => void) => { clearTimeout(timer); removeEventListener("message", hear); signal.removeEventListener("abort", quit); f(); };
    const quit = () => end(() => no(new DOMException("", "AbortError")));
    const hear = (e: MessageEvent<Reply>) => {
      if (!frame || e.source !== frame.contentWindow) return;
      if ("part" in e.data) return part?.(e.data.part);
      const m = e.data;
      end(() => ("error" in m ? no(new Error(m.error)) : ok(m)));
    };
    addEventListener("message", hear); signal.addEventListener("abort", quit);
  });

  async function open(signal: AbortSignal) {
    if (ready) return;
    drop();
    const el = document.createElement("iframe");
    el.src = chrome.runtime.getURL("sim.html"); el.hidden = true; el.title = "";
    const loaded = new Promise((r) => el.addEventListener("load", r, { once: true }));
    frame = el; home().append(el);
    const [code] = await Promise.all([gameCode(signal), loaded]);
    signal.throwIfAborted();
    const up = next(signal, OPEN);
    el.contentWindow!.postMessage({ code }, "*");
    await up; ready = true;
  }

  return {
    busy: () => !!stop,
    stop: () => stop?.abort(),
    /** null quando o jogador parou. */
    async run(op: Op, save: Save, part: (p: number) => void): Promise<Told | null> {
      if (stop) return null;
      clearTimeout(idle);
      const { signal } = stop = new AbortController();
      try {
        await open(signal);
        const reply = next(signal, 0, part);
        frame!.contentWindow!.postMessage({ op, save }, "*");
        const m = await reply;
        return "told" in m ? m.told : null;
      } catch (e) {
        drop();
        if (signal.aborted) return null;
        throw e;
      } finally { stop = null; idle = window.setTimeout(drop, IDLE); }
    },
  };
}
