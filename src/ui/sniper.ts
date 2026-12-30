import { quality } from "../item";
import { below, showPrice, type Listing } from "../market";
import { RARITIES, ROLE_NAME, tierOf } from "../rules";
import { h, icon } from "./dom";
import type { Found } from "./marks";

const SHOWN = 5, KEEP = 800;

function detail(l: Listing) {
  const q = l.item ? quality(l.item) : null;
  return [RARITIES[l.r]?.name, q != null ? `${q} ${tierOf(q).name}` : "", l.pot != null ? `potencial ${l.pot}` : "", l.role ? ROLE_NAME[l.role] : "", l.auction ? "leilão" : ""].filter(Boolean).join(" · ");
}

export function beep() {
  try {
    const ctx = new AudioContext(), gain = ctx.createGain();
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    [880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.frequency.value = f; o.connect(gain);
      o.start(ctx.currentTime + i * 0.13); o.stop(ctx.currentTime + 0.45);
      if (i) o.onended = () => void ctx.close();
    });
  } catch { /* sem áudio, fica o aviso na tela */ }
}

type Deps = { seen: string[]; save: (seen: string[]) => void; sound: () => boolean; editing: () => string };

export function makeSniper({ seen, save, sound, editing }: Deps) {
  const known = new Set(seen), open = new Set<string>();
  let now = new Map<string, Found>(), drawn = "";
  const box = h("section", { className: "snipes", hidden: true, "aria-label": "Achados do sniper", "aria-live": "polite" });

  function go(id: string) {
    const el = now.get(id)?.el;
    if (!el?.isConnected) return;
    el.scrollIntoView({ block: "center" });
    el.focus({ preventScroll: true });
    el.setAttribute("data-vc-go", "");
    setTimeout(() => el.removeAttribute("data-vc-go"), 1600);
  }

  function draw() {
    const list = [...open].flatMap((id) => { const f = now.get(id); return f?.el.isConnected ? [f] : []; })
      .sort((a, b) => below(b.listing, b.target) - below(a.listing, a.target));
    const key = list.map((f) => `${f.listing.id}:${f.listing.price}:${f.target.name}`).join("|");
    if (key === drawn) return;
    drawn = key;
    box.hidden = !list.length;
    box.replaceChildren(
      h("header", {}, h("h2", {}, list.length === 1 ? "1 achado" : `${list.length} achados`),
        h("button", { className: "btn x sq", type: "button", "aria-label": "Dispensar achados", onclick: () => { open.clear(); draw(); } }, icon("close"))),
      h("ul", {}, ...list.slice(0, SHOWN).map(({ listing: l, target: t }) => h("li", { style: `--rc:${RARITIES[l.r]?.color}` },
        h("div", {}, h("b", {}, l.name), h("small", {}, detail(l))),
        h("div", { className: "price" }, h("b", { className: l.cur }, showPrice(l.price)), l.cur === "dia" ? " diamantes" : " ouro",
          h("small", {}, `${Math.floor(below(l, t) * 100)}% abaixo`)),
        h("button", { className: "btn go", type: "button", "aria-label": `Ver ${l.name}`, onclick: () => go(l.id) }, "Ver")))),
      ...(list.length > SHOWN ? [h("p", {}, `Mais ${list.length - SHOWN} na lista.`)] : []));
  }

  /** all: a varredura cobriu a tela inteira, então o que não veio deixou de atender. */
  function update(found: Found[], all: boolean) {
    if (all) now = new Map();
    let fresh = false;
    for (const f of found) {
      const { id } = f.listing;
      now.set(id, f);
      if (known.has(id) || f.target.id === editing()) continue;
      known.add(id); open.add(id); fresh = true;
    }
    if (fresh) { save([...known].slice(-KEEP)); if (sound()) beep(); }
    draw();
  }
  return { box, update, count: (target: string) => [...now.values()].filter((f) => f.target.id === target && f.el.isConnected).length };
}
