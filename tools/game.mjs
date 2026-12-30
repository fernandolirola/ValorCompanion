// Só passam os arquivos públicos de valoridle.com.br; todo o resto da rede é bloqueado.
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";

const SITE = "https://valoridle.com.br";
const files = new Map();
const EXPORTS = ["RAR", "ABIL_MODS", "ABIL_MOD_COUNT", "IDOLS", "IDOL_GEN", "IDOL_SCALE", "idolN", "RF", "RF_XLV", "RF_XEFF", "POT_TIERS", "ROLE_W", "IDOL_W", "STATS", "STAT_NAME", "SLOTS", "SLOT_NAME", "ITEM_GEN", "ITEM_NAMES",
  "inm", "itemNm", "itemQual", "itemLines", "itemScoreFor", "genItem", "rfExtraRoll", "itemMap", "UI", "FG", "MKT", "renderPanel", "rebuildMaps", "saveLocal", "openModal", "closeModal", "itemModal", "slotPicker", "mkCard", "dropCard", "cxgItemTile", "genHero", "AGENTS", "MKL", "MK", "mkSync", "fmt", "ROLES", "heroPot",
  "BAL", "AT3", "MOVE2", "SETS", "SET_SCALE", "SET_FLAT", "ITEM_FAM", "PET", "PETF", "PET_MOD", "petMake", "heroCalc", "recPow", "DIFFS", "diffsOpen", "rfChance", "bestTeamOf", "rendShort", "POWW", "stageInfo", "heroName", "FUSE", "isExclSet", "twFloor", "twRec", "DUNGEON_STAGE", "mapMul", "CAL", "PET_NAMES", "CHESTS", "dunNextLvC", "campSim", "tpSnap", "formationOrder", "partyHeroes", "bestItemsFor", "xpReq", "twSim", "dunSim", "exSim", "exHeroes", "exRotInfo", "exNew", "exFightOf", "ITEM_FAM", "itemStatsOf", "bldTab", "genHydraItem", "genInfItem", "genTvItem", "HY_K", "IN_K", "TV_K"];

/** Chromium do Playwright já instalado, o mais novo. PW_CHROME aponta para outro. */
function browserPath() {
  if (process.env.PW_CHROME) return process.env.PW_CHROME;
  const dir = join(process.env.LOCALAPPDATA ?? join(homedir(), ".cache"), "ms-playwright");
  const found = existsSync(dir) ? readdirSync(dir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => +b.slice(9) - +a.slice(9)).map((d) => join(dir, d, "chrome-win64", "chrome.exe")).find(existsSync) : undefined;
  return found;
}

async function fetchSite(route) {
  const url = route.request().url().split(/[?#]/)[0];
  if (!files.has(url)) {
    const r = await fetch(url);
    files.set(url, { status: r.status, contentType: r.headers.get("content-type") ?? "application/octet-stream", csp: r.headers.get("content-security-policy"), body: Buffer.from(await r.arrayBuffer()) });
  }
  const f = files.get(url);
  let body = f.body;
  if (url === `${SITE}/`) {
    const html = body.toString("utf8"), hook = "all.join('\\n;\\n') + '";
    if (!html.includes(hook)) throw new Error("O carregador do jogo mudou: ajuste tools/game.mjs");
    const pick = EXPORTS.map((n) => `${n}:typeof ${n}==="undefined"?undefined:${n}`).join(",");
    body = html.replace(hook, () => `${hook}\\n;window.__vi={${pick},get S(){return S},get itemMap(){return itemMap}};`);
  } else if (body.includes("const FIREBASE_CONFIG={")) {
    body = body.toString("utf8").replace(/const FIREBASE_CONFIG=\{[^}]*\}/, "const FIREBASE_CONFIG=null");
  }
  await route.fulfill({ status: f.status, contentType: f.contentType, body, headers: f.csp ? { "content-security-policy": f.csp } : {} });
}

/** Monta um pedaço da extensão para rodar dentro da página, em window.__vc. */
export async function bundle(contents) {
  const { outputFiles } = await build({ stdin: { contents, resolveDir: ".", loader: "ts" }, bundle: true, format: "iife", globalName: "__vc", write: false, target: "chrome120" });
  return `${outputFiles[0].text};window.__vc=__vc;`;
}

export async function openGame({ extension = false, viewport = { width: 1440, height: 900 }, touch = false } = {}) {
  const ext = resolve(process.env.EXT ?? "dist");
  const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "vc-")), {
    executablePath: browserPath(), headless: false, viewport, hasTouch: touch, isMobile: touch,
    args: ["--headless=new", "--mute-audio", ...(extension ? [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] : [])],
  });
  await ctx.route(/^https?:/, (r) => {
    const u = new URL(r.request().url());
    return u.origin === SITE && r.request().method() === "GET" ? fetchSite(r) : r.abort();
  });
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${SITE}/#teste`);
  await page.waitForFunction(() => window.__vi && window.__vi.S && window.__vi.UI, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  return { ctx, page, errors };
}
