// Mede em batalha quanto valem a qualidade, a nota por função e cada conjunto, com itens todos 100 Perfeito.
// node tools/test-roles.mjs notas|conjuntos|herois
import { build } from "esbuild";
import { openGame } from "./game.mjs";

const { outputFiles } = await build({ stdin: { contents: 'export { edge } from "./src/sim/search"; export { quality, roleScores } from "./src/item"; export { ROLES } from "./src/rules";', resolveDir: ".", loader: "ts" }, bundle: true, format: "iife", globalName: "__vc", write: false, target: "chrome120" });
const mode = process.argv[2] ?? "notas", { ctx, page } = await openGame();
try {
  await page.evaluate(outputFiles[0].text + ";window.__vc=__vc;");
  const out = await page.evaluate(async (mode) => {
    const V = window.__vi, S = V.S, C = window.__vc, R = 4, real = Math.random;
    let n = 4242; Math.random = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
    S.prog.auto = false; S.prog.max = 1999;
    const first = (role) => V.AGENTS.findIndex((a) => a.role === role && !a.pre), hero = (role, a = first(role)) => { const h = V.genHero(a, R); h.b = h.b.map(() => 70); h.lv = 90; h.eq = {}; h.id = 5e5 + a; return h; };
    let id = 8e6;
    const lines = Math.max(...V.RAR[R].lines);
    /** Item no máximo de todos os sorteios. Só mudam os atributos que vieram. */
    const perfect = (slot, nm) => {
      let it; do it = V.genItem(slot, R); while (it.st && Object.keys(it.st).length < lines);
      for (const k in it.st ?? {}) it.st[k] = V.RAR[R].imax;
      for (const k in it.md ?? {}) if (k !== "extraHits") it.md[k] = Math.round(V.ABIL_MODS[k].vals[R] * 1.15 * 1e3) / 1e3;
      for (const e of it.idl ?? []) e.v = Math.round(V.IDOLS[e.k].base * V.IDOL_SCALE[R] * 1.15 * 1e3) / 1e3;
      delete it.uq; return Object.assign(it, { id: id++, nm: nm ?? "kit" });
    };
    const wear = (h, items) => { for (const it of items) V.itemMap.set(it.id, it); return { ...h, eq: Object.fromEntries(items.map((it) => [it.s, it.id])) }; };
    const gear = () => V.SLOTS.map((s) => perfect(s)), good = (role) => V.SLOTS.map((s) => Array.from({ length: 40 }, () => perfect(s)).sort((a, b) => (C.roleScores(b)?.[role] ?? V.itemScoreFor(b, role)) - (C.roleScores(a)?.[role] ?? V.itemScoreFor(a, role)))[0]);
    const base = C.ROLES.map((role) => wear(hero(role), good(role))), last = {};
    const force = (team, key) => {
      let sum = 0, k = 0;
      for (const stage of [149, 155]) for (let seed = 1; seed <= 4; seed++) {
        const c = `${key}${stage}${seed}`, fight = (x) => ({ win: V.campSim(V.formationOrder(team).map((h) => V.tpSnap(h, Math.exp((200 - x) * 0.02))), seed * 977, stage).win });
        last[c] = C.edge(fight, last[c] ?? 200, 400); sum += last[c]; k++;
      }
      return (sum / k) * 0.02;
    };
    const rows = [], breathe = () => new Promise((r) => setTimeout(r, 5));
    for (const [i, role] of C.ROLES.entries()) {
      const put = (items) => base.map((h, k) => (k === i ? wear(h, items) : h));
      if (mode === "notas") for (let k = 0; k < 14; k++) {
        const items = gear(), notes = items.map((it) => C.roleScores(it)?.[role]).filter((x) => x != null), q = items.map((it) => C.quality(it)), t = put(items);
        rows.push({ role, q: Math.min(...q), note: notes.reduce((a, b) => a + b, 0) / notes.length, power: Math.log(V.heroCalc(t[i]).power), force: force(t, role) }); await breathe();
      } else if (mode === "herois") for (let k = 0; k < 14; k++) {
        const h = { ...base[i], b: V.genHero(first(role), R).b }, t = base.map((x, j) => (j === i ? h : x));
        rows.push({ role, note: V.heroPot(h), power: h.b.reduce((a, b) => a + b, 0) / 6, force: force(t, role) }); await breathe();
      } else {
        const items = good(role), f0 = force(put(items), role), p0 = V.heroCalc(put(items)[i]).power;
        for (const fam of Object.keys(V.SETS)) {
          const t = put(items.map((it) => ({ ...it, id: id++, nm: V.ITEM_NAMES[it.s].find((x) => V.ITEM_FAM[x] === fam) })));
          rows.push({ role, fam: V.SETS[fam].n, force: Math.exp(force(t, role) - f0) - 1, power: V.heroCalc(t[i]).power / p0 - 1 }); await breathe();
        }
      }
    }
    Math.random = real; return rows;
  }, mode);
  const roles = [...new Set(out.map((r) => r.role))], pc = (v) => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1)}%`;
  const corr = (l, a, b) => { const m = (k) => l.reduce((s, r) => s + r[k], 0) / l.length, x = m(a), y = m(b); let xy = 0, xx = 0, yy = 0; for (const r of l) { xy += (r[a] - x) * (r[b] - y); xx += (r[a] - x) ** 2; yy += (r[b] - y) ** 2; } return xy / Math.sqrt(xx * yy); };
  for (const role of roles) {
    const l = out.filter((r) => r.role === role);
    if (mode === "notas") { const f = l.map((r) => r.force), s = [...l].sort((a, b) => a.note - b.note), m = (x) => x.reduce((a, r) => a + r.force, 0) / x.length; console.log(role, "qualidade mín.", Math.min(...l.map((r) => r.q)), "| nota", s[0].note.toFixed(0), "a", s.at(-1).note.toFixed(0), "| pior para melhor", pc(Math.exp(Math.max(...f) - Math.min(...f)) - 1), "| 5 notas altas x 5 baixas", pc(Math.exp(m(s.slice(-5)) - m(s.slice(0, 5))) - 1), "| corr. nota", corr(l, "note", "force").toFixed(2), "poder", corr(l, "power", "force").toFixed(2)); }
    else if (mode === "herois") { const s = [...l].sort((a, b) => a.note - b.note), m = (x) => x.reduce((a, r) => a + r.force, 0) / x.length; console.log(role, "Potencial", s[0].note, "a", s.at(-1).note, "| 5 altos x 5 baixos", pc(Math.exp(m(s.slice(-5)) - m(s.slice(0, 5))) - 1), "| corr. Potencial", corr(l, "note", "force").toFixed(2), "média simples", corr(l, "power", "force").toFixed(2)); }
    else console.log(role, l.sort((a, b) => b.force - a.force).map((r) => `${r.fam} ${pc(r.force)} (Poder ${pc(r.power)})`).join(" | "));
  }
} finally { await ctx.close(); }
