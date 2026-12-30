import type { Role, Stat } from "./rules";

export const AGENTS: [string, Role][] = [
  ["Isa", "healer"],
  ["Mirelle", "healer"],
  ["Raga", "dps"],
  ["Rey", "dps"],
  ["Aeron", "dps"],
  ["Brax", "tank"],
  ["Kael", "tank"],
  ["Thorum", "tank"],
  ["Elyon", "buffer"],
  ["Seraphine", "buffer"],
  ["Corrupt", "debuffer"],
  ["Karen", "debuffer"],
  ["Koda", "debuffer"],
  ["Naja", "dps"],
  ["Ellie", "buffer"],
  ["Zora", "healer"],
  ["Nymera", "tank"],
];
export const HERO_MULT = [1, 1.2, 1.4, 1.6, 1.8, 2, 3, 4, 5];
export const ROLE_BASE: Record<Role, { hp: number; dmg: number; int: number }> = {
  tank: { hp: 3, dmg: 0.6, int: 1.4 },
  dps: { hp: 1, dmg: 1.3, int: 1.1 },
  healer: { hp: 1.15, dmg: 0.5, int: 1.3 },
  buffer: { hp: 1.25, dmg: 0.75, int: 1.2 },
  debuffer: { hp: 1.2, dmg: 0.8, int: 1.2 },
};
export const POWER_WEIGHTS: Record<Role, Record<string, number>> = {
  tank: { dps: 0.09, ehp: 0.19 },
  dps: { dps: 0.3, ehp: 0.03 },
  buffer: { dps: 0.1, ehp: 0.02, forca: 0.25, cura: 0.05 },
  debuffer: { dps: 0.14, ehp: 0.02, forca: 0.22 },
  healer: { dps: 0.08, ehp: 0.05, cura: 0.18, forca: 0.05 },
};

export type SetTier = { st?: Partial<Record<Stat | "hp", number>>; md?: Record<string, number>; fx?: Record<string, number> };
export const SETS: Record<string, { items: string[]; t: Record<number, SetTier> }> = {
  runico: {
    items: ["Cajado Arcano", "Diadema Arcano", "Manto Rúnico", "Calça Rúnica", "Botas Rúnicas", "Anel Lunar"],
    t: {
      2: { md: { abilPow: 0.12 } },
      4: { md: { abilPow: 0.25, cdr: 0.12 }, fx: { setEcho: 1 } },
      6: { md: { abilPow: 0.32, cdr: 0.15, extraHits: 1 }, fx: { setEcho: 1 } },
    },
  },
  bastiao: {
    items: ["Espada e Escudo", "Elmo do Cavaleiro", "Couraça de Placas", "Grevas de Placas", "Botas de Ferro", "Anel de Safira"],
    t: {
      2: { st: { def: 20 } },
      4: { st: { def: 45 }, md: { dmgRed: 0.08, thorns: 0.2 }, fx: { setBastion: 0.15 } },
      6: { st: { def: 60 }, md: { dmgRed: 0.1, thorns: 0.25, shieldPow: 0.15, lifesteal: 0.04 }, fx: { setBastion: 0.2 } },
    },
  },
  andarilho: {
    items: ["Arco e Flecha", "Capuz do Andarilho", "Gibão de Couro", "Calça de Couro", "Botas de Couro", "Anel de Esmeralda"],
    t: {
      2: { st: { ms: 20 }, md: { dodge: 0.05 } },
      4: { st: { ms: 20, as: 14 }, md: { dodge: 0.12 }, fx: { setCounter: 1 } },
      6: { st: { ms: 25, as: 18, crit: 10 }, md: { dodge: 0.14, bossDmg: 0.12 }, fx: { setCounter: 1 } },
    },
  },
  alado: {
    items: ["Espada Longa", "Elmo Alado", "Cota de Malha", "Perneiras de Escamas", "Botas Aladas", "Anel de Rubi"],
    t: {
      2: { st: { crit: 10 } },
      4: { st: { crit: 20 }, md: { critDmg: 0.12 }, fx: { setBurn: 0.3 } },
      6: { st: { crit: 24, atk: 4 }, md: { critDmg: 0.18 }, fx: { setBurn: 0.4 } },
    },
  },
  sagrado: {
    items: ["Martelo de Guerra", "Elmo Sagrado", "Couraça Sagrada", "Calça Sagrada", "Botas Sagradas", "Anel de Topázio"],
    t: {
      2: { st: { sup: 20 } },
      4: { st: { sup: 35 }, md: { healPow: 0.15, shieldPow: 0.15 }, fx: { setBless: 0.06 } },
      6: { st: { sup: 45 }, md: { healPow: 0.22, shieldPow: 0.22, bossDmg: 0.1 }, fx: { setBless: 0.08, setStun: 0.1 } },
    },
  },
  sombrio: {
    items: ["Adagas Gêmeas", "Capuz Sombrio", "Colete Sombrio", "Calça Sombria", "Botas Sombrias", "Anel de Ametista"],
    t: {
      2: { st: { as: 8 } },
      4: { st: { as: 14 }, md: { critDmg: 0.1 }, fx: { setExec: 0.3 } },
      6: { st: { as: 18, crit: 8 }, md: { critDmg: 0.15, lifesteal: 0.05 }, fx: { setExec: 0.4 } },
    },
  },
  hidra: {
    items: ["Presa da Hidra", "Coroa da Hidra", "Couraça da Hidra", "Grevas da Hidra", "Garras da Hidra", "Olho da Hidra"],
    t: {
      2: { st: { atk: 6, def: 15 } },
      4: { st: { atk: 10, def: 30, crit: 10 }, md: { bossDmg: 0.12, lifesteal: 0.03 } },
      6: { st: { atk: 14, def: 40, crit: 15 }, md: { bossDmg: 0.18, lifesteal: 0.05, critDmg: 0.15 }, fx: { setHydra: 0.4 } },
    },
  },
  infinito: {
    items: ["Lâmina do Infinito", "Diadema do Infinito", "Manto do Infinito", "Grevas do Infinito", "Passos do Infinito", "Elo do Infinito"],
    t: {
      2: { st: { sup: 10, def: 10 } },
      4: { st: { atk: 8, sup: 20, as: 8 }, md: { cdr: 0.06, abilPow: 0.08 } },
      6: { st: { atk: 12, sup: 30, as: 12 }, md: { cdr: 0.1, abilPow: 0.12 }, fx: { setInf: 0.03 } },
    },
  },
  travessia: {
    items: ["Cajado do Guia", "Capuz do Guia", "Manto do Guia", "Calça do Guia", "Botas do Guia", "Lanterna do Guia"],
    t: {
      2: { st: { sup: 15, def: 8 } },
      4: { st: { sup: 26, def: 14 }, md: { healPow: 0.1, shieldPow: 0.1, buffDur: 0.08 } },
      6: { st: { sup: 40, def: 20 }, md: { healPow: 0.18, shieldPow: 0.18, buffDur: 0.12 }, fx: { setAmp: 0.12 } },
    },
  },
  flagelo: {
    items: ["Foice do Flagelo", "Máscara do Flagelo", "Manto do Flagelo", "Calça do Flagelo", "Botas do Flagelo", "Anel do Flagelo"],
    t: {
      2: { st: { sup: 15 } },
      4: { st: { sup: 28, as: 8 }, md: { debDmg: 0.06, buffDur: 0.1 } },
      6: { st: { sup: 38, as: 12 }, md: { debDmg: 0.09, buffDur: 0.15 }, fx: { setRot: 0.07 } },
    },
  },
  colosso: {
    items: ["Maça do Colosso", "Elmo do Colosso", "Couraça do Colosso", "Grevas do Colosso", "Botas do Colosso", "Anel do Colosso"],
    t: {
      2: { st: { hp: 20 } },
      4: { st: { hp: 40, def: 15 }, md: { dmgRed: 0.05 }, fx: { setTitan: 0.016 } },
      6: { st: { hp: 55, def: 20 }, md: { dmgRed: 0.07 }, fx: { setTitan: 0.024 } },
    },
  },
  arauto: {
    items: ["Estandarte do Arauto", "Tiara do Arauto", "Túnica do Arauto", "Calça do Arauto", "Botas do Arauto", "Anel do Arauto"],
    t: {
      2: { st: { sup: 15 } },
      4: { st: { sup: 28 }, md: { buffDur: 0.12, cdr: 0.06 } },
      6: { st: { sup: 38, as: 10 }, md: { buffDur: 0.18, cdr: 0.1 }, fx: { setHerald: 0.06 } },
    },
  },
};
export const SET_SCALE = [0.4, 0.5, 0.62, 0.78, 1, 1.15, 1.35, 1.55, 1.75];
export const SET_FLAT = ["extraHits", "setEcho", "setCounter", "setStun"];

export const PET_BASE: Record<string, number> = { dano: 0.05, vida: 0.06, dmgRed: 0.04, healPow: 0.1, shieldPow: 0.15, critDmg: 0.09, bossDmg: 0.07, xp: 0.1, gold: 0.15, ms: 0.06, dodge: 0.02, thorns: 0.08, lifesteal: 0.03, cdr: 0.05, abilPow: 0.1, bufPow: 0.03, debPow: 0.04, buffDur: 0.08 };
export const PET_LINE: Record<string, string> = {
  dano: "Dano", vida: "Vida", dmgRed: "Redução de dano", healPow: "Cura", shieldPow: "Escudo", critDmg: "Dano crítico", bossDmg: "Dano em chefes", xp: "EXP da equipe", gold: "Ouro da equipe", ms: "Movimento da equipe",
  dodge: "Esquiva", thorns: "Espinhos", lifesteal: "Roubo de vida", cdr: "Recarga", abilPow: "Habilidades", bufPow: "Força de buff", debPow: "Força de debuff", buffDur: "Duração de efeitos",
};
export const PET_TEAM = ["xp", "gold", "ms"];
export const PET_SCALE = [0.15, 0.2, 0.3, 0.4, 0.6, 0.8, 1, 1.3, 1.6];
export const PET_MOD: Record<string, string> = { dano: "petDmg", vida: "petHp" };
export const PET_ROLE_SPECIES = ["casco", "foice", "axo", "batuque", "fiapo"];
export const PET_ROLE_K = 0.8;
export const PET_SHINY_K = 1.25;

export const DIFFS = ["Normal", "Difícil", "Pesadelo", "Tormenta", "Inferno", "Eclipse", "Abismo", "Ruína", "Caos", "Vazio"];
/** Quanto a raridade do herói multiplica a EXP de cada nível. */
export const HERO_XP = [1, 1.2, 1.44, 1.728, 2.0736, 2.48832, 2.985984, 3.58, 4.3];
export const TIER_HOURS = [32, 92, 252, 612, 1212, 2412, 4212, 6612, 9612, 13212];
export const FORGE = {
  frag: [10, 20, 30, 40, 50, 60, 70, 80, 90], chance: [1, 1, 1, 0.8, 0.65, 0.5, 0.4, 0.3, 0.2], pity: 0.05,
  gold: [1, 2, 4, 7, 11, 16, 23, 32, 45], goldRarity: [100, 400, 1000, 2500, 6000, 15000, 40000, 100000, 250000],
};

export const DUNGEON_STAGE = [60, 150, 230, 290, 360, 420, 480, 560, 640, 720];
export const FUSE_CHANCE = [0.4, 0.3, 0.2, 0.1, 0.08, 0.02, 0, 0, 0];
export const SET_NAME: Record<string, string> = {
  runico: "Rúnico", bastiao: "Bastião", andarilho: "Andarilho", alado: "Alado", sagrado: "Sagrado", sombrio: "Sombrio", hidra: "Hidra", infinito: "Infinito", travessia: "Travessia",
  flagelo: "Flagelo", colosso: "Colosso", arauto: "Arauto",
};
export const PET_NAME: Record<string, string> = {
  fagulha: "Fagulha", oraculo: "Oráculo", geleco: "Geleco", bruma: "Bruma", lume: "Lume", pedrito: "Pedrito", rubi: "Rubi", trico: "Tricó", aurea: "Áurea", nebula: "Nébula",
  casco: "Casco", foice: "Foice", axo: "Axo", batuque: "Batuque", fiapo: "Fiapo",
};

export const SHOWN_NAME: Record<string, string> = {
  "Cajado Arcano": "Cajado Rúnico",
  "Espada e Escudo": "Escudo do Bastião",
  "Arco e Flecha": "Arco do Andarilho",
  "Espada Longa": "Espada Alada",
  "Martelo de Guerra": "Martelo Sagrado",
  "Adagas Gêmeas": "Adagas Sombrias",
  "Diadema Arcano": "Diadema Rúnico",
  "Elmo do Cavaleiro": "Elmo do Bastião",
  "Couraça de Placas": "Couraça do Bastião",
  "Gibão de Couro": "Gibão do Andarilho",
  "Cota de Malha": "Cota Alada",
  "Grevas de Placas": "Calça do Bastião",
  "Calça de Couro": "Calça do Andarilho",
  "Perneiras de Escamas": "Perneiras Aladas",
  "Botas de Ferro": "Botas do Bastião",
  "Botas de Couro": "Botas do Andarilho",
  "Anel Lunar": "Anel Rúnico",
  "Anel de Safira": "Anel do Bastião",
  "Anel de Esmeralda": "Anel do Andarilho",
  "Anel de Rubi": "Anel Alado",
  "Anel de Topázio": "Anel Sagrado",
  "Anel de Ametista": "Anel Sombrio",
};

/** Builds de mapa que o jogo recomenda: habilidades, atributos em ordem, conjunto, efeitos do capacete e do acessório. note vazio é a build padrão da função. */
export type Build = { ab: number[]; names: string[]; st: string[]; set: string[]; rel: string[]; idol: string[]; note: string };
export const BUILDS: Record<string, Build> = {
  "Isa": { ab: [3, 4], names: ["Proteção Real", "Não Me Deixe"], st: ["sup", "def", "ms"], set: ["sagrado"], rel: ["cdr", "abilPow"], idol: ["healPow", "shieldPow"], note: "+13% no mapa contra a build padrão (farm +51%)" },
  "Mirelle": { ab: [0, 1], names: ["Seiva Vital", "Bosque Curativo"], st: ["sup", "def", "as"], set: ["sagrado"], rel: ["abilPow", "cdr"], idol: ["healPow", "shieldPow"], note: "" },
  "Raga": { ab: [2, 4], names: ["Corte Divino", "Rajada de Luz"], st: ["atk", "crit", "ms"], set: ["runico"], rel: ["abilPow", "cdr"], idol: ["critDmg", "dmgRed"], note: "+16% no mapa contra a build padrão (farm +14%)" },
  "Rey": { ab: [2, 3], names: ["Pulso do Vazio", "Execução"], st: ["atk", "as", "crit"], set: ["alado"], rel: ["abilPow", "cdr"], idol: ["critDmg", "bossDmg"], note: "" },
  "Aeron": { ab: [0, 3], names: ["Dono do Vento", "Brisa Destrutível"], st: ["atk", "as", "crit"], set: ["alado"], rel: ["abilPow", "cdr"], idol: ["critDmg", "bossDmg"], note: "+33% no mapa contra a build padrão (farm +22%)" },
  "Brax": { ab: [1, 4], names: ["Muralha de Fumaça", "Barragem"], st: ["def", "atk", "as"], set: ["bastiao"], rel: ["buffDur", "cdr"], idol: ["dmgRed", "thorns"], note: "+26% no mapa contra a build padrão (farm +29%)" },
  "Kael": { ab: [0, 2], names: ["Pele de Rocha", "Grito de Guerra"], st: ["def", "as", "atk"], set: ["bastiao"], rel: ["abilPow", "cdr"], idol: ["dmgRed", "thorns"], note: "" },
  "Thorum": { ab: [0, 2], names: ["Bolha Protetora", "Corrente Atrativa"], st: ["def", "as", "atk"], set: ["bastiao"], rel: ["abilPow", "cdr"], idol: ["dmgRed", "thorns"], note: "" },
  "Elyon": { ab: [1, 3], names: ["Caminhos do Destino", "Mude o Passado"], st: ["sup", "def", "as"], set: ["sagrado"], rel: ["cdr", "buffDur"], idol: ["dodge", "critDmg"], note: "+27% no mapa contra a build padrão (farm +35%)" },
  "Seraphine": { ab: [1, 2], names: ["Nevasca", "Aventurina"], st: ["sup", "as", "def"], set: ["sagrado"], rel: ["buffDur", "cdr"], idol: ["dmgRed", "dodge"], note: "" },
  "Corrupt": { ab: [0, 3], names: ["Praga Corrosiva", "Necrose"], st: ["def", "sup", "as"], set: ["bastiao"], rel: ["buffDur", "cdr"], idol: ["dmgRed", "critDmg"], note: "+65% no mapa contra a build padrão (farm +49%)" },
  "Karen": { ab: [0, 1], names: ["Momo, Ataque!", "Abraço Maldito"], st: ["sup", "as", "def"], set: ["runico"], rel: ["buffDur", "cdr"], idol: ["bossDmg", "dmgRed"], note: "" },
  "Koda": { ab: [0, 1], names: ["Selo-Armadilha", "Circuito Invasor"], st: ["sup", "as", "def"], set: ["runico"], rel: ["buffDur", "cdr"], idol: ["bossDmg", "dmgRed"], note: "" },
  "Naja": { ab: [2, 3], names: ["Dança das Lâminas", "Contrato Fechado"], st: ["atk", "as", "crit"], set: ["alado"], rel: ["abilPow", "cdr"], idol: ["critDmg", "bossDmg"], note: "" },
  "Ellie": { ab: [1, 4], names: ["Elixir Dourado", "Pedra Filosofal"], st: ["sup", "ms", "as"], set: ["sagrado"], rel: ["buffDur", "cdr"], idol: ["dmgRed", "dodge"], note: "+23% no mapa contra a build padrão (farm +56%)" },
  "Zora": { ab: [0, 1], names: ["Corrente Vital", "Para-raios"], st: ["sup", "def", "as"], set: ["sagrado"], rel: ["abilPow", "cdr"], idol: ["healPow", "shieldPow"], note: "" },
  "Nymera": { ab: [0, 3], names: ["Pele de Ursa", "Vigília da Coruja"], st: ["def", "atk", "ms"], set: ["bastiao"], rel: ["buffDur", "cdr"], idol: ["thorns", "dmgRed"], note: "+21% no mapa contra a build padrão (farm +1%)" },
};

/** Conjuntos da Loja do Abismo: não combinam e têm atributos e efeitos 20% maiores, menos a linha extra do refino. */
export const EXCLUSIVE = ["hidra", "infinito", "travessia"], EXCLUSIVE_BOOST = 1.2;
const BOOSTED = new Set(EXCLUSIVE.flatMap((k) => SETS[k].items));
export const boostOf = (name: string) => (BOOSTED.has(name) ? EXCLUSIVE_BOOST : 1);
