import { h, icon } from "./dom";
import { beep } from "./sniper";

export function makeNotice() {
  const text = h("span", {}), box = h("section", { className: "notice", hidden: true, role: "status" }, text,
    h("button", { className: "btn x sq", type: "button", "aria-label": "Fechar aviso", onclick: () => { box.hidden = true; } }, icon("close")));
  let title = "";
  // Com o jogo em segundo plano, o aviso também aparece no nome da aba.
  const back = () => { if (!document.hidden && title) { document.title = title; title = ""; } };
  document.addEventListener("visibilitychange", back);
  return { box, show(lines: string[], sound: boolean) {
    text.textContent = lines.join(" e ");
    box.hidden = false;
    if (document.hidden) { title ||= document.title; document.title = `${lines.join(" e ")} · ${title}`; }
    if (sound) beep();
  } };
}
