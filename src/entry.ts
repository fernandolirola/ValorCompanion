import { makeAlerts } from "./alerts";
import { cleanRules } from "./filter";
import { cleanAims, type Aim } from "./goals";
import { cleanBefore, type Before } from "./goto";
import { cleanHistory, record } from "./history";
import { cleanTargets } from "./market";
import { cleanPaid, keyOfItem, makePaid, type PaidBook } from "./paid";
import { makePrices } from "./prices";
import { teamOf } from "./team";
import type { Kept } from "./advice";
import { alive, store } from "./alive";
import { savedAccount, savedGame, savedItems } from "./save";
import { BUY, CARDS, HEROES, HISTORY, LISTINGS, buying, historyOf, itemOf, listingOf } from "./scan";
import { h } from "./ui/dom";
import { makeMore } from "./ui/more";
import { paint, paintHeroes, paidText, worthText, type Options } from "./ui/marks";
import { makePanel, type State } from "./ui/panel";
import { makeNotice } from "./ui/notice";
import { makeSniper } from "./ui/sniper";
import type { Tested } from "./gear";
import { makeGuide } from "./ui/guide";
import { CSS } from "./ui/styles";
import { place, tooltipBody } from "./ui/tooltip";

const DEFAULTS: Options = { marks: true, tips: true, dim: true, sound: true, alerts: true, bag: true, boost: true };

async function start() {
  const saved = await chrome.storage.local.get(["opt", "rules", "targets", "seen", "asks", "paid", "history", "before", "aims", "kept", "tested"]);
  const prices = makePrices(saved.asks, (rows) => store({ asks: rows })), history = cleanHistory(saved.history), undo = cleanBefore(saved.before), aims = cleanAims(saved.aims);
  const saveAims = (a: Aim[]) => { aims[savedAccount()] = a; store({ aims }); };
  const keep = (b: Before | null) => { if (b) undo[savedAccount()] = b; else delete undo[savedAccount()]; store({ before: undo }); };
  const kept = (saved.kept ?? {}) as Record<string, Kept>, saveKept = (k: Kept) => { kept[savedAccount()] = { ...kept[savedAccount()], ...k }; store({ kept }); };
  const paid = cleanPaid(saved.paid), books: Record<string, PaidBook> = {};
  const book = () => { const a = savedAccount(); return books[a] ??= makePaid(paid[a] ??= [], () => store({ paid })); };
  const stock = () => ({ items: savedItems().values(), heroes: savedGame()?.heroes ?? [], pets: savedGame()?.pets });
  const logged = new WeakSet<Element>();
  const readHistory = () => {
    const rows = [...document.querySelectorAll(HISTORY)].filter((e) => !logged.has(e));
    if (!rows.length) return;
    rows.forEach((e) => logged.add(e));
    book().learn(rows.map((e) => historyOf(e)).filter((p) => p != null), stock());
  };
  const tested = (saved.tested && typeof saved.tested === "object" ? saved.tested : {}) as Record<string, Tested>;
  const state: State = { opt: { ...DEFAULTS, ...(saved.opt as Partial<Options>) }, rules: cleanRules(saved.rules), targets: cleanTargets(saved.targets) };

  const host = h("div", { id: "valorcompanion" }), root = host.attachShadow({ mode: "open" });
  const tip = h("div", { className: "float", role: "tooltip" });
  let writing = 0;
  const scan = (cards?: Iterable<HTMLElement>) => { if (!cards) { paintHeroes(state.opt.marks); readHistory(); } sniper.update(paint(state.rules, state.targets, state.opt, prices, book(), cards), !cards); if (!cards) more.mark(); ui.tick(); settleSoon(); };
  const listings = () => [...document.querySelectorAll<HTMLElement>(LISTINGS)].map((el) => listingOf(el, itemOf(el, savedItems()))).filter((l) => l != null);
  const more = makeMore(prices, () => (state.opt.marks ? listings() : []), () => scan());
  // A conta dos conjuntos é longa, então roda aos poucos nas folgas do navegador.
  let settling = false;
  const settleSoon = () => {
    const game = settling || !state.opt.marks ? null : savedGame(), team = game && teamOf(game);
    if (!team || team.settled()) return;
    settling = true;
    requestIdleCallback((time) => {
      settling = false;
      do team.work(); while (!team.settled() && time.timeRemaining() > 15);
      team.settled() ? scan() : settleSoon();
    }, { timeout: 2000 });
  };
  const changed = () => {
    scan();
    clearTimeout(writing);
    writing = window.setTimeout(() => store({ opt: state.opt, rules: state.rules, targets: state.targets }), 300);
  };
  const sniper = makeSniper({
    seen: Array.isArray(saved.seen) ? saved.seen.map(String) : [], save: (seen) => store({ seen }),
    sound: () => state.opt.sound, editing: () => ui.editing(),
  });
  const guide = makeGuide(), notice = makeNotice(), ready = makeAlerts();
  const ui = makePanel({ state, items: () => savedItems().values(), game: savedGame, days: () => history[savedAccount()] ?? [], pricesReady: () => prices.size() >= 30, onScreen: sniper.count, changed, aims: () => aims[savedAccount()] ?? [], saveAims, before: () => undo[savedAccount()] ?? null, keep, kept: () => kept[savedAccount()] ?? {}, saveKept, tested: () => tested[savedAccount()] ?? null, saveTested: (t) => { tested[savedAccount()] = t; store({ tested }); }, see: guide.start, stopSee: guide.stop });
  root.append(h("style", {}, CSS), h("div", { className: "root" }, ui.button, h("div", { className: "stack" }, notice.box, sniper.box), ui.panel, tip));
  document.body.append(host);
  // O jogo tem atalhos de teclado; o que se digita no painel fica no painel.
  for (const ev of ["keydown", "keyup", "keypress"]) host.addEventListener(ev, (e) => e.stopPropagation());
  const life = new AbortController(), { signal } = life;
  document.addEventListener("keydown", (e) => { if (e.altKey && !e.ctrlKey && e.code === "KeyQ") { e.preventDefault(); ui.toggle(); } }, { signal });

  document.addEventListener("click", (e) => { const b = (e.target as Element).closest?.(BUY), p = b && buying(b); if (p) book().click(p, stock()); }, { capture: true, signal });

  let over: Element | null = null;
  const hide = () => { over = null; tip.classList.remove("on"); };
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch" || !state.opt.tips) return hide();
    const el = (e.target as Element).closest?.<HTMLElement>(CARDS) ?? null;
    if (el && el === over) return place(tip, el, e.clientX);
    const it = el && itemOf(el, savedItems());
    if (!el || !it || el.querySelector("[data-vcr]")) return hide();
    over = el;
    const saved = savedItems().get(it.id!) === it, bought = saved && book().of(keyOfItem(it), (it as { c?: { o?: string } }).c?.o);
    const worth = saved ? worthText(it, prices) : "";
    tip.replaceChildren(tooltipBody(it, state.rules, [...(bought ? [["Você pagou", paidText(bought)] as [string, string]] : []), ...(worth ? [["Preço estimado", worth] as [string, string]] : [])]));
    place(tip, el, e.clientX);
    tip.classList.add("on");
    // A dica do jogo pode abrir depois da nossa.
    requestAnimationFrame(() => { if (over === el) place(tip, el, e.clientX); });
  }, { signal });
  document.addEventListener("pointerdown", hide, true);
  document.documentElement.addEventListener("pointerleave", hide);
  addEventListener("scroll", hide, true);

  let queued = 0;
  const later = () => { queued ||= window.setTimeout(() => {
    queued = 0;
    if (signal.aborted) return;
    if (over && !over.isConnected) hide();
    if (!document.hidden) scan();
  }, 1000); };
  const watch = new MutationObserver((list) => {
    // Roda antes de o navegador desenhar, então o selo não pisca quando o jogo refaz o painel.
    const fresh = new Set<HTMLElement>(), heroes = new Set<HTMLElement>();
    for (const m of list) for (const n of m.addedNodes) if (n instanceof HTMLElement && !n.matches(".vc-q, .vc-l, .vc-g, .vc-m")) {
      const card = n.closest<HTMLElement>(CARDS);
      if (card) fresh.add(card);
      for (const c of n.querySelectorAll<HTMLElement>(CARDS)) fresh.add(c);
      const hero = n.closest<HTMLElement>(HEROES);
      if (hero) heroes.add(hero);
      for (const c of n.querySelectorAll<HTMLElement>(HEROES)) heroes.add(c);
    }
    if (heroes.size) paintHeroes(state.opt.marks, heroes);
    if (fresh.size) scan(fresh);
    guide.mark();
    // O save chega ao disco depois da tela; a passada geral corrige o que ficou para trás.
    later();
  });
  watch.observe(document.body, { childList: true, subtree: true });
  document.addEventListener("visibilitychange", later, { signal });

  let read: ReturnType<typeof savedGame> = null;
  const follow = () => {
    const game = savedGame();
    if (!game || game === read) return;
    read = game;
    book().follow(stock());
    const { opt } = state, on = { chest: opt.alerts, bag: opt.bag, boost: opt.boost };
    const news = ready(game).filter((n) => on[n.kind]).map((n) => n.text), days = record(history[savedAccount()] ?? [], game);
    if (news.length) notice.show(news, opt.sound);
    if (days) { history[savedAccount()] = days; store({ history }); ui.tick(); }
  };
  const following = setInterval(follow, 5000);
  // A cópia antiga não consegue mais salvar nem simular, então se desliga.
  const checking = setInterval(() => {
    if (alive()) return;
    clearInterval(checking); clearInterval(following); clearTimeout(writing);
    life.abort(); watch.disconnect(); guide.stop(); more.stop(); hide();
    for (const el of [ui.button, ui.panel, sniper.box, root.querySelector("iframe")]) el?.remove();
    notice.show(["ValorCompanion recarregado. Aperte F5 no jogo."], false);
  }, 1000);
  follow();
  later();
}

void start();
