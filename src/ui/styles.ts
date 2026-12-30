export const CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
.root { font: 500 13px/1.4 var(--font-body, system-ui), "Segoe UI", sans-serif; color: #ece8e1; color-scheme: dark; }
.root small { color: #c9c2e6; }
button, input, select { font: inherit; color: inherit; }
::selection { background: #ffc23d; color: #100d20; }
.ico { display: block; width: 16px; height: 16px; fill: none; }
:focus-visible { outline: 2px solid #ffc23d; outline-offset: 2px; }

.tip { width: 290px; padding: 11px 12px 12px; background: rgba(12, 10, 24, 0.97); border: 1px solid var(--rc); border-radius: 7px; box-shadow: 0 10px 28px rgba(0, 0, 0, 0.6); }
.float { position: fixed; z-index: 9998; left: 0; top: 0; pointer-events: none; visibility: hidden; }
.float.on { visibility: visible; }
.tip header { display: flex; align-items: flex-end; justify-content: space-between; gap: 8px; padding-bottom: 8px; margin-bottom: 8px; border-bottom: 1px solid rgba(255, 255, 255, 0.12); }
.tip header small { display: block; font-size: 12px; }
.tip header .rar { color: var(--rc); }
.tip header strong { font-size: 18px; line-height: 1.1; white-space: nowrap; }
.tip header .off { color: #8d96a8; }
.tip ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 8px; }
.tip li { display: grid; grid-template-columns: auto 1fr 92px; column-gap: 6px; align-items: baseline; }
.tip li b { font-weight: 700; font-variant-numeric: tabular-nums; }
.tip li em { text-align: right; font-style: normal; font-size: 12px; color: #a9a3c4; font-variant-numeric: tabular-nums; }
.tip li .bar { grid-column: 1 / 3; margin-right: 4px; align-self: center; height: 5px; border-radius: 3px; background: rgba(255, 255, 255, 0.13); overflow: hidden; }
.tip li .bar u { display: block; height: 100%; border-radius: 3px; }
.tip li small { text-align: right; font-size: 12px; font-variant-numeric: tabular-nums; }
.tip li.max b, .tip li.max small { color: #ffe066; }
.tip p { margin: 9px 0 0; font-size: 12px; color: #c9c2e6; }
.tip p.money { display: flex; justify-content: space-between; gap: 12px; }
.tip p.money b { color: #fff; font-variant-numeric: tabular-nums; }
.tip p.hit { color: #ffe066; font-weight: 700; }
.roles { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 10px; }
.roles span { padding: 1px 6px; font-size: 12px; border-radius: 4px; background: rgba(255, 255, 255, 0.07); color: #c9c2e6; }
.roles span b { margin-left: 5px; font-variant-numeric: tabular-nums; }
.roles .top { background: rgba(63, 224, 197, 0.18); color: #7ff0dd; }

.open { position: fixed; z-index: 45; left: 12px; bottom: 64px; display: grid; place-items: center; width: 44px; height: 40px; padding: 0; border: 1px solid #6b5426; border-radius: 6px; background: #14102a; color: #ffc23d; cursor: pointer; }
.open .ico { width: 18px; height: 18px; }
.open:hover { background: #221b42; }
.panel { position: fixed; z-index: 8310; left: 12px; bottom: 112px; width: 350px; max-width: calc(100vw - 24px); max-height: min(640px, calc(100vh - 130px)); overflow: auto; overscroll-behavior: contain; scrollbar-gutter: stable; padding: 0 4px 14px 14px; background: #100d20; border: 1px solid #6b5426; border-radius: 8px; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65); scrollbar-width: thin; scrollbar-color: #4a4170 transparent; }
.panel[hidden] { display: none; }
.panel > header { position: sticky; z-index: 1; top: 0; display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; padding-top: 10px; background: #100d20; border-bottom: 1px solid #332c56; }
.panel p { margin: 0 0 10px; color: #c9c2e6; }
.tabs { display: flex; gap: 2px; margin: 0 0 -1px -8px; }
.tabs button { min-height: 34px; padding: 4px 8px; border: 0; border-bottom: 2px solid transparent; background: none; color: #c9c2e6; font-weight: 700; cursor: pointer; }
.tabs button:hover { color: #ffffff; }
.tabs button:focus-visible { outline-offset: -2px; }
.tabs button[aria-selected="true"] { border-color: #ffc23d; color: #ffc23d; }
.panel section { margin-bottom: 12px; }
.panel h3 { margin: 0 0 4px; font-size: 12px; color: #b3a9dc; }
.apply { display: grid; gap: 8px; margin: 0 14px 12px 0; }
.apply .btn { width: 100%; font-weight: 700; }
.apply .btn[hidden] { display: none; }
.apply .btn:disabled { opacity: 0.55; cursor: default; }
.panel .apply p { margin: 0; }
.panel .apply p:empty { display: none; }
.adv { display: grid; grid-template-columns: 1fr auto; gap: 0 10px; align-items: baseline; padding: 6px 0; border-top: 1px solid #332c56; }
.adv.see { grid-template-columns: minmax(0, 1fr) auto auto; }
.adv.see .btn { grid-column: 3; grid-row: 1 / span 2; align-self: center; width: var(--see); padding: 0; }
.adv.see:not(:has(small)) { align-items: center; }
.adv.see:not(:has(small)) .btn { grid-row: 1; }
.panel { --see: 40px; }
.panel h3 span { margin-right: calc(var(--see) + 10px); }
.adv.see small { grid-column: 1 / 3; }
.panel h3 { display: flex; justify-content: space-between; }
.adv i { font-style: normal; }
.adv b { color: #6fe39a; font-variant-numeric: tabular-nums; }
.adv small { grid-column: 1 / -1; font-size: 12px; }
.stack { position: fixed; z-index: 45; right: 12px; top: 100px; width: 350px; max-width: calc(100vw - 24px); display: grid; gap: 8px; }
.notice { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 12px; background: rgba(12, 10, 24, 0.97); border: 1px solid #ffc23d; border-radius: 8px; font-weight: 700; }
.notice[hidden] { display: none; }
.sim { display: grid; gap: 8px; margin-right: 14px; }
.panel .sim h3 { margin: 0; }
.panel .sim p { margin: 0; }
.panel .sim p:empty, .sim div:empty { display: none; }
.three { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.sim .chip:disabled { opacity: 0.55; cursor: default; }
.sim .chip[aria-pressed="true"]:disabled { opacity: 1; }
.simrun { display: grid; grid-template-columns: 1fr auto; gap: 10px; align-items: center; }
.simrun[hidden] { display: none; }
.simrun progress { width: 100%; height: 5px; accent-color: #3fe0c5; }
.sim .btn.go { width: 100%; margin-top: 4px; font-weight: 700; }
.goals { padding: 0 14px 12px 0; border-bottom: 1px solid #332c56; }
.goal { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 2px 10px; align-items: center; margin-bottom: 10px; }
.goal b { color: #6fe39a; font-variant-numeric: tabular-nums; }
.goal progress { grid-column: 1 / -1; width: 100%; height: 5px; appearance: none; border: 0; border-radius: 3px; overflow: hidden; background: rgba(255, 255, 255, 0.13); }
.goal progress::-webkit-progress-bar { background: rgba(255, 255, 255, 0.13); }
.goal progress::-webkit-progress-value { background: #3fe0c5; }
.goal small { grid-column: 1 / -1; font-size: 12px; }
.goals .form { margin-top: 0; padding-top: 0; border-top: 0; }
.goals [role="alert"]:empty { display: none; }
.trend { display: grid; grid-template-columns: 1fr auto; align-items: baseline; margin-bottom: 14px; }
.trend h3 { margin: 0; font-size: 13px; }
.trend output { font-weight: 700; font-variant-numeric: tabular-nums; }
.trend output small { margin-left: 6px; font-weight: 500; }
.trend svg { grid-column: 1 / -1; display: block; width: 100%; height: 64px; overflow: visible; touch-action: pan-y; }
.trend .base { stroke: #332c56; }
.trend .line { fill: none; stroke: #3fe0c5; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.trend .dot { fill: #3fe0c5; stroke: #100d20; stroke-width: 2; }
.trend .hair { stroke: #8d86ad; }
.trend .ends { grid-column: 1 / -1; display: flex; justify-content: space-between; font-size: 12px; }
.snipes { padding: 11px 12px; background: rgba(12, 10, 24, 0.97); border: 1px solid #3fe0c5; border-radius: 8px; box-shadow: 0 12px 30px rgba(0, 0, 0, 0.6); }
.snipes[hidden] { display: none; }
.snipes header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
.snipes h2 { margin: 0; font-size: 15px; color: #7ff0dd; }
.snipes ul { margin: 0; padding: 0; list-style: none; }
.snipes li { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 10px; align-items: center; padding: 8px 0; border-top: 1px solid rgba(255, 255, 255, 0.12); }
.snipes li small { display: block; font-size: 12px; }
.snipes li > div:first-child b { color: var(--rc); }
.snipes .price { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.snipes .price .gold { color: #ffd25a; font-size: 16px; }
.snipes .price .dia { color: #7fe3ff; font-size: 16px; }
.snipes p { margin: 6px 0 0; font-size: 12px; color: #c9c2e6; }
.check { display: flex; align-items: center; gap: 8px; min-height: 30px; cursor: pointer; }
.check + :not(.check) { margin-top: 8px; }
.check input { width: 16px; height: 16px; margin: 0; accent-color: #3fe0c5; }
.btn { min-height: 32px; padding: 4px 11px; border: 1px solid #4a4170; border-radius: 5px; background: #1d1836; cursor: pointer; }
.btn:hover { background: #2a2350; }
.btn.go { border-color: #2d9c8a; background: #14594e; }
.btn.go:hover { background: #1a7163; }
.btn:active, .chip:active, .open:active { transform: translateY(1px); }
.btn.x { min-height: 28px; padding: 2px 9px; }
.btn.sq { display: grid; place-items: center; flex: none; width: 30px; padding: 0; }
.row { display: flex; flex-wrap: wrap; gap: 6px; }
.rule { padding: 9px 10px; margin-bottom: 7px; border: 1px solid #332c56; border-radius: 6px; background: #17132c; }
.rule .top { display: flex; align-items: center; gap: 8px; }
.rule .top .check { flex: 1; min-width: 0; font-weight: 700; }
.rule .top .check span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rule .sum { margin: 2px 0 0 24px; font-size: 12px; }
.rule .sum b { color: #ffe066; }
.form { display: grid; gap: 10px; margin-top: 10px; padding-top: 10px; border-top: 1px solid #332c56; }
.form label > span { display: flex; justify-content: space-between; margin-bottom: 3px; font-size: 12px; color: #c9c2e6; }
.form input[type="text"], .form select { width: 100%; height: 32px; padding: 0 8px; border: 1px solid #4a4170; border-radius: 5px; background: #0b0918; }
.form input[type="range"] { width: 100%; margin: 0; accent-color: #ffc23d; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
fieldset { margin: 0; padding: 0; border: 0; }
legend { padding: 0; margin-bottom: 4px; font-size: 12px; color: #c9c2e6; }
.chip { padding: 3px 8px; min-height: 28px; border: 1px solid #4a4170; border-radius: 5px; background: #0b0918; cursor: pointer; font-size: 12px; }
.chips { gap: 6px 8px; }
.chip:hover { background: #1d1836; }
.form:focus { outline: none; }
.chip[aria-pressed="true"] { border-color: #ffc23d; background: #3b2d0c; color: #ffe066; }
/* Mesmo limite em que o jogo prende o menu embaixo da tela. */
@media (max-width: 620px) and (max-aspect-ratio: 4/3) {
  .open { bottom: 204px; }
  .open[aria-expanded="true"] { visibility: hidden; }
  .panel { bottom: 12px; max-height: calc(100vh - 24px); }
}
@media (pointer: coarse) {
  .panel { --see: 44px; padding-right: 14px; scrollbar-gutter: auto; }
  .tabs button, .btn, .btn.x, .check, .chip, .open { min-height: 44px; }
  .btn.sq { width: 44px; }
  .form input[type="text"], .form select { height: 44px; font-size: 16px; }
  .form input[type="range"] { height: 32px; }
}
.panel .made { margin: 14px 10px 0 0; text-align: center; font-size: 13px; font-weight: 700; letter-spacing: 0.06em; color: #fff0fb; text-shadow: 0 0 3px #ff7ae0, 0 0 9px #ff2fd0, 0 0 20px #c400ff; }
.undo { display: flex; align-items: center; justify-content: space-between; margin-bottom: 7px; }
`;
