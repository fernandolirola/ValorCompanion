export const STATS = ["atk", "def", "as", "ms", "crit", "sup"] as const;
export type Stat = (typeof STATS)[number];
export const STAT_NAME: Record<Stat, string> = { atk: "Ataque", def: "Defesa", as: "Vel. de Ataque", ms: "Vel. de Movimento", crit: "Crítico", sup: "Suporte" };

export type Rarity = { name: string; color: string; min: number; max: number; lines: [number, number] };
export const RARITIES: Rarity[] = [
  { name: "Comum", color: "#cfd5dc", min: 1, max: 5, lines: [1, 1] },
  { name: "Incomum", color: "#55d66b", min: 6, max: 10, lines: [1, 2] },
  { name: "Raro", color: "#3f9cff", min: 11, max: 15, lines: [2, 2] },
  { name: "Épico", color: "#b65cff", min: 16, max: 20, lines: [2, 3] },
  { name: "Lendário", color: "#ffc23d", min: 21, max: 25, lines: [3, 3] },
  { name: "Mítico", color: "#ff3d3d", min: 26, max: 30, lines: [3, 4] },
  { name: "Supremo", color: "#ff7ad9", min: 31, max: 40, lines: [4, 4] },
  { name: "Celestial", color: "#cfe0ff", min: 41, max: 55, lines: [4, 5] },
  { name: "Divino", color: "#ffd76a", min: 56, max: 75, lines: [5, 5] },
];

export const SLOTS = ["arma", "habilidade", "mouse", "mousepad", "teclado", "idolo"] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_NAME: Record<Slot, string> = { arma: "Arma", habilidade: "Capacete", mouse: "Peitoral", mousepad: "Calça", teclado: "Bota", idolo: "Acessório" };

export const REFINE = [0, 0.03, 0.06, 0.09, 0.13, 0.17, 0.22, 0.28, 0.36, 0.45];
export const EXTRA_AT = 6;
export const EXTRA_EFFECT = 0.5;
export const ROLL: [number, number] = [0.85, 1.15];
/** Escrito à parte porque 1.15 - 0.85 dá 0.29999… e muda o arredondamento em relação ao jogo. */
export const ROLL_SPAN = 0.3;

export type Mod = { name: string; vals: number[]; neg?: true; fixed?: true };
export const MODS: Record<string, Mod> = {
  abilPow: { name: "Poder das habilidades", vals: [0.06, 0.1, 0.15, 0.22, 0.3, 0.4, 0.6, 0.78, 0.96] },
  cdr: { name: "Recarga das habilidades", vals: [0.03, 0.05, 0.07, 0.1, 0.13, 0.17, 0.25, 0.32, 0.4], neg: true },
  extraHits: { name: "Golpes/alvos extras", vals: [1, 1, 1, 2, 2, 3, 4, 5, 6], fixed: true },
  buffDur: { name: "Duração de efeitos", vals: [0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.6, 0.78, 0.96] },
};

export const EFFECTS: Record<string, { text: string; short: string; base: number }> = {
  healPow: { text: "Suas curas curam +{v}", short: "Cura", base: 0.08 },
  shieldPow: { text: "Seus escudos absorvem +{v}", short: "Escudo", base: 0.1 },
  lifesteal: { text: "Roubo de vida de {v} do dano causado", short: "Roubo de vida", base: 0.02 },
  bossDmg: { text: "+{v} de dano contra mini bosses e bosses", short: "Dano em chefes", base: 0.06 },
  dmgRed: { text: "Recebe {v} a menos de dano", short: "Redução de dano", base: 0.025 },
  dodge: { text: "+{v} de chance de esquiva", short: "Esquiva", base: 0.02 },
  killHeal: { text: "Ao eliminar um inimigo, cura {v} da vida", short: "Cura ao eliminar", base: 0.01 },
  critDmg: { text: "+{v} de dano crítico", short: "Dano crítico", base: 0.08 },
  xpGain: { text: "+{v} de EXP para a equipe", short: "EXP da equipe", base: 0.04 },
  goldGain: { text: "+{v} de ouro para a equipe", short: "Ouro da equipe", base: 0.05 },
  moveSpd: { text: "+{v} de velocidade de movimento da equipe (soma até +50%)", short: "Movimento da equipe", base: 0.03 },
  thorns: { text: "Devolve {v} do dano recebido", short: "Devolver dano", base: 0.06 },
};
export const EFFECT_SCALE = [1, 1.5, 2, 2.8, 3.8, 5, 7.5, 9.75, 12];
export const effectCount = (r: number) => (r >= 8 ? 3 : r >= 6 ? 2 : 1);

export const ROLES = ["tank", "dps", "healer", "buffer", "debuffer"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_NAME: Record<Role, string> = { tank: "Tanque", dps: "DPS", healer: "Curandeiro", buffer: "Amplificador", debuffer: "Supressor" };
export const ROLE_SHORT: Record<Role, string> = { tank: "Tanque", dps: "DPS", healer: "Cura", buffer: "Ampl.", debuffer: "Supr." };
export const ROLE_STATS: Record<Role, Record<Stat, number>> = {
  tank: { atk: 0.6, def: 2.2, as: 0.8, ms: 0.4, crit: 0.5, sup: 0.4 },
  dps: { atk: 2.2, def: 0.5, as: 1.4, ms: 0.4, crit: 1.4, sup: 0.1 },
  healer: { atk: 0.3, def: 1, as: 0.8, ms: 0.3, crit: 0.3, sup: 2.4 },
  buffer: { atk: 0.6, def: 0.9, as: 1, ms: 0.3, crit: 0.6, sup: 2 },
  debuffer: { atk: 0.6, def: 0.9, as: 1, ms: 0.3, crit: 0.6, sup: 2 },
};
export const ROLE_EFFECTS: Record<Role, Record<string, number>> = {
  tank: { dmgRed: 3, dodge: 2.5, thorns: 1.5, killHeal: 1.5, lifesteal: 1, xpGain: 0.2, moveSpd: 0.6, goldGain: 0.6, shieldPow: 0.5, bossDmg: 0.5 },
  dps: { bossDmg: 2.5, critDmg: 1.8, lifesteal: 1.5, killHeal: 1, dodge: 1, dmgRed: 1, xpGain: 0.2, moveSpd: 0.8, goldGain: 0.6 },
  healer: { healPow: 3, shieldPow: 2, dmgRed: 1.2, dodge: 1.2, xpGain: 0.2, goldGain: 0.6, moveSpd: 0.5 },
  buffer: { shieldPow: 2.5, healPow: 1.5, dmgRed: 1.2, dodge: 1.2, xpGain: 0.2, goldGain: 0.6, moveSpd: 0.6 },
  debuffer: { bossDmg: 1.5, critDmg: 1, dmgRed: 1.2, dodge: 1.2, lifesteal: 1, xpGain: 0.2, goldGain: 0.6, moveSpd: 0.6 },
};
export const EFFECT_DEFAULT = 0.5;

export type Tier = { min: number; name: string; color: string };
export const TIERS: Tier[] = [
  { min: 98, name: "Perfeito", color: "#ffffff" },
  { min: 90, name: "Fenomenal", color: "#ff9b3d" },
  { min: 75, name: "Excelente", color: "#ffe066" },
  { min: 60, name: "Ótimo", color: "#3fe0c5" },
  { min: 40, name: "Bom", color: "#a8d8cc" },
  { min: 0, name: "Fraco", color: "#8d96a8" },
];
export const lineColor = (p: number) => (p < 0.34 ? "#ff6b6b" : p < 0.67 ? "#ffd166" : "#6fe39a");
export const tierOf = (q: number): Tier => TIERS.find((t) => q >= t.min) ?? TIERS[TIERS.length - 1];
