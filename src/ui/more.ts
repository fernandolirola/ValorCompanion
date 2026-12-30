import type { Prices } from "../prices";
import { LISTINGS, listingOf } from "../scan";
import { h } from "./dom";

const MORE = '#panel .mk-more [data-act="mkMore"]', PAGES = 8, GAP = 1200, PATIENCE = 15000;

/** Carrega mais anúncios pelo botão do jogo, depois de um clique do jogador, até dar para estimar os que estão na tela. */
export function makeMore(prices: Prices, listings: () => NonNullable<ReturnType<typeof listingOf>>[], scan: () => void) {
  let running = 0;
  const lacking = () => listings().some((l) => !l.auction && !l.mine && !prices.estimate(l));
  const button = () => document.querySelector<HTMLButtonElement>(MORE);
  const cards = () => document.querySelectorAll(LISTINGS).length;
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  async function run() {
    const mine = running = Date.now();
    mark();
    for (let page = 0; page < PAGES && running === mine && lacking(); page++) {
      const b = button(), before = cards();
      if (!b || b.disabled) break;
      b.click();
      const until = Date.now() + PATIENCE;
      do await sleep(300); while (running === mine && Date.now() < until && button()?.disabled);
      if (running !== mine || document.hidden) break;
      scan();
      mark();
      if (cards() <= before) break;
      await sleep(GAP);
    }
    if (running === mine) running = 0;
    mark();
  }

  function mark() {
    const more = button(), old = document.querySelector<HTMLButtonElement>(".vc-more"), text = running ? "Parar" : "Carregar até estimar";
    if (!more || (!running && !lacking())) return old?.remove();
    if (old?.textContent === text && old.parentElement === more.parentElement) return;
    old?.remove();
    more.after(h("button", { type: "button", className: "btn vc-more", title: running ? null : `Carrega até ${PAGES} páginas, para ter anúncios suficientes para estimar os preços`, onclick: () => { if (running) { running = 0; mark(); } else void run(); } }, text));
  }
  return { mark, stop: () => { running = 0; document.querySelector(".vc-more")?.remove(); } };
}
