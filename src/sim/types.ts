import type { Save } from "../advice";
import type { Farmed, Squad } from "./search";

export type Op = "stages" | "team" | "skills" | "tower" | "dungeon" | "cross";
export type Ask = { op: Op; save: Save };
export type Told =
  | ({ kind: "stages" } & Farmed)
  | { kind: "team" | "skills" | "tower" | "dungeon"; from: number; to: number; better: boolean; base: Squad; squad: Squad; skills: Record<number, string[]> }
  | { kind: "cross"; wins: number; team: { name: string; r: number; kit: string; skills: string[] }[] };
export type Reply = { ready: true } | { part: number } | { told: Told } | { error: string };
