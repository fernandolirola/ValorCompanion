import type { Save } from "../advice";
import { byPower, lastItem } from "../gear";
import { campMode, climb, cross, dungeonMode, farm, gears, nextStage, skills, swaps, towerMode, type Engine, type Runner, type Squad } from "./search";
import type { Ask, Reply, Told } from "./types";

// Página isolada da extensão: sem rede, sem acesso ao jogo aberto nem ao armazenamento. Roda o código público do jogo sobre uma cópia do save.
type Any = any; // eslint-disable-line
const NAMES = ["campSim", "dunSim", "twSim", "exSim", "tpSnap", "formationOrder", "newState", "deepFill", "twFloor", "AGENTS", "AGENT_IDX", "DEFAULT_ABIL", "xpFrontMul", "exHeroes", "exRotInfo", "exNew", "exFightOf", "exMap", "EX_KITS", "EX", "AGENTS"];
/** Sem o botão de equipar do jogo, o teste de itens usa só a nossa conta. */
const EXTRA = ["bestItemsFor", "heroInUseIds"];
const soon = window.setTimeout.bind(window), tell = (m: Reply) => parent.postMessage(m, "*");
let G: Any = null;

function load(code: string) {
  const empty = { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
  for (const k of ["localStorage", "sessionStorage"]) Object.defineProperty(window, k, { value: empty, configurable: true });
  // O jogo só abre sozinho quando a página termina de carregar, e aqui isso não pode acontecer.
  Object.defineProperty(document, "readyState", { value: "loading" });
  Object.assign(window, { setInterval: () => 0, setTimeout: () => 0, requestAnimationFrame: () => 0 });
  const el = document.createElement("script");
  // Vencer a fase mais alta entrega baú e redesenha o menu, e nada disso existe aqui.
  const off = ["renderTabs", "grantChest", "bpAdd", "fragDrop"].map((n) => `if(typeof ${n}==="function")${n}=()=>0;`).join("");
  el.textContent = `(function(){\n${code}\n;${off}window.__sim={${[...new Set([...NAMES, ...EXTRA])].map((n) => `${n}:typeof ${n}==="undefined"?undefined:${n}`).join(",")},put(v){S=v;rebuildMaps()}};})();`;
  document.body.append(el); el.remove();
  G = (window as Any).__sim;
  if (!G || NAMES.some((n) => G[n] === undefined)) { G = null; throw new Error("O jogo mudou e o simulador não abriu."); }
}

function engine(s: Save): Engine {
  const hero = new Map(s.heroes.map((h) => [h.id, h])), snaps = new Map<string, Any[]>();
  const snap = (q: Squad, force = 1) => {
    const key = `${force}${JSON.stringify(q)}`;
    let t = snaps.get(key);
    if (!t) { if (snaps.size > 500) snaps.clear(); snaps.set(key, t = G.formationOrder(q.map((u) => ({ ...hero.get(u.id)!, eq: u.eq, ab: u.ab }))).map((h: Any) => G.tpSnap(h, force))); }
    return t!;
  };
  const maps = new Map<number, Any>(), week = G.exRotInfo(Date.now()).k;
  return {
    camp: (q, seed, stage, force) => { const r = G.campSim(snap(q, force), seed, stage); return { win: r.win, sec: r.d, gold: r.g, xp: r.x }; },
    tower: (q, seed, floor) => { const r = G.twSim(snap(q), seed, G.twFloor(floor)); return { win: r.win, hp: r.hp }; },
    dungeon: (q, seed, di, lv) => { const r = G.dunSim(snap(q), seed, di, lv); return { win: r.win, hp: r.hp }; },
    cross: (q, seed) => {
      // Uma travessia nova por semente: a primeira luta, uma elite no meio e o chefe.
      let e = maps.get(seed);
      if (!e) maps.set(seed, e = G.exNew(seed, week, [{ u: "a" }, { u: "b" }, { u: "c" }], Date.now()));
      return ([["luta", 0], ["elite", 3], ["boss", G.EX.STEPS]] as const).map(([type, pos]) => {
        Object.assign(e.p[0], { team: q, pos, hp: 100 });
        const r = G.exSim(G.exFightOf(e, 0, type, {}), seed);
        return { win: r.win, hp: r.hp };
      });
    },
    abilities: (id) => G.AGENTS[hero.get(id)!.a].abil.length,
  };
}

/** O que o Equipar melhores itens do jogo faria, em uma cópia. */
function byButton(s: Any, ids: number[]): Record<string, Record<string, number>> | null {
  if (!G.bestItemsFor || !G.heroInUseIds) return null;
  const copy = structuredClone(s), team = ids.map((id) => copy.heroes.find((h: Any) => h.id === id));
  try { G.put(copy); G.bestItemsFor(team, G.heroInUseIds()); return Object.fromEntries(team.map((h: Any) => [h.id, { ...h.eq }])); }
  catch { return null; }
  finally { G.put(s); }
}

async function answer(ask: Ask): Promise<Told> {
  const s: Any = Object.assign(G.newState(), structuredClone(ask.save));
  G.put(s);
  const e = engine(s), hero = (id: number) => s.heroes.find((h: Any) => h.id === id), names = (id: number, ab: number[]) => ab.map((i) => G.AGENTS[hero(id).a].abil[i].n);
  let last = 0;
  const tick = async (part: number) => { if (performance.now() - last < 120) return; tell({ part }); await new Promise((r) => soon(r)); last = performance.now(); };
  const squad = (ids: (number | null)[]): Squad => ids.filter((id): id is number => id != null && !!hero(id)).map((id) => ({ id, eq: { ...hero(id).eq }, ab: hero(id).ab ?? G.DEFAULT_ABIL[G.AGENTS[hero(id).a].role] }));
  const told = (kind: "team" | "skills" | "tower" | "dungeon", base: Squad, b: Any): Told => ({ kind, from: b.from, to: b.to, better: b.better, base, squad: b.squad, skills: Object.fromEntries(b.squad.map((u: Any) => [u.id, names(u.id, u.ab)])) });
  const party = squad(s.party), near = s.prog?.max ?? 0;
  if (ask.op === "stages") return { kind: "stages", ...await farm(e, party, s, (x) => G.xpFrontMul(x, s.prog.max), tick) };
  if (ask.op === "team") return told("team", party, await climb(campMode(e, nextStage(e, party, near)), party, swaps(s, party, 8, true), tick));
  if (ask.op === "items") {
    const whole = [byPower(ask.save), byButton(s, party.map((u) => u.id))].filter((x) => !!x);
    const b = await climb(campMode(e, nextStage(e, party, near)), party, gears(s, party, whole), tick);
    const gear = b.better ? Object.fromEntries(b.squad.map((u) => [u.id, u.eq])) : {};
    return { kind: "items", better: b.better, tested: { party: party.map((u) => u.id).sort((x, y) => x - y), upTo: lastItem(ask.save), gain: b.better ? Math.exp(b.to - b.from) - 1 : 0, gear } };
  }
  if (ask.op === "skills") return told("skills", party, await climb(campMode(e, nextStage(e, party, near)), party, skills(e, party), tick));
  if (ask.op === "dungeon") return told("dungeon", party, await climb(dungeonMode(e), party, [...swaps(s, party, 5), ...skills(e, party)], tick));
  if (ask.op === "tower") {
    // Na Torre cada herói tem os próprios itens e habilidades, separados do mapa.
    const q = squad(s.twt?.length ? s.twt : s.party), used = new Set<number>();
    for (const u of q) {
      u.eq = Object.fromEntries(Object.entries({ ...(s.twEq?.[u.id] ?? u.eq) } as Record<string, number>).filter(([, id]) => id && !used.has(id) && used.add(id)));
      const ab = s.twAb?.[u.id]; if (Array.isArray(ab) && ab.length === 2) u.ab = ab;
    }
    return told("tower", q, await climb(towerMode(e), q, [...swaps(s, q, 5), ...skills(e, q)], tick));
  }
  const owned: Record<string, number> = {};
  for (const h of s.heroes) { const a = G.AGENTS[h.a]; if (a) owned[a.id] = Math.max(owned[a.id] ?? -1, h.r); }
  const info = G.exRotInfo(Date.now()), pool = G.exHeroes(info.k).map((id: string) => { const a = G.AGENTS[G.AGENT_IDX[id]]; return { id, r: owned[id] ?? G.EX.STD_R, role: a.role, skills: a.abil.length, ab: G.DEFAULT_ABIL[a.role] }; });
  const c = await cross(e, pool, G.EX_KITS.map((k: Any) => k[0]), tick);
  return { kind: "cross", wins: c.wins, team: c.team.map((r: Runner) => { const a = G.AGENTS[G.AGENT_IDX[r.id]]; return { name: a.name, r: r.r, kit: G.EX_KITS.find((k: Any) => k[0] === r.kit)[1], skills: r.ab.map((i) => a.abil[i].n) }; }) };
}

addEventListener("message", (ev: MessageEvent<Ask | { code: string }>) => {
  if (ev.source !== parent) return;
  void (async () => {
    try {
      if ("code" in ev.data) { load(ev.data.code); tell({ ready: true }); }
      else tell({ told: await answer(ev.data) });
    } catch (err) { tell({ error: err instanceof Error ? err.message : String(err) }); }
  })();
});
