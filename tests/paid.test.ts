import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../src/item";
import { cleanPaid, keyOfHero, keyOfItem, keyOfPet, makePaid, whenOf, type Paid } from "../src/paid";

const own = (obj: string, atk = 25, over: Partial<Item> = {}) => ({ id: 1, s: "arma", r: 4, nm: "Cajado Rúnico", st: { atk, as: 25, crit: 25 }, c: { o: obj }, ...over }) as Item;
const stock = (...items: Item[]) => ({ items, heroes: [] });
const buy = (it: Item, price = 100) => ({ key: keyOfItem(it), price, cur: "gold" as const });

test("compra: só conta quando o item chega, e continua achada depois do refino", () => {
  const list: Paid[] = [], book = makePaid(list, () => {}, () => 0), it = own("b");
  book.click(buy(it), stock(own("a")));
  book.follow(stock(own("a")));
  assert.equal(list.length, 0, "o item igual que já existia não é a compra");
  book.follow(stock(own("a"), it));
  assert.deepEqual([list.length, list[0].obj], [1, "b"]);
  const refined = { ...it, rf: 3 };
  book.follow(stock(refined));
  assert.equal(book.of(keyOfItem(refined))?.price, 100, "anunciado, só os atributos sobram");
  assert.equal(book.of("outro", "b")?.price, 100);
  assert.equal(book.of(keyOfItem(own("c", 26)), "c"), null);
});

test("compra que não chega em meia hora é esquecida", () => {
  let now = 0; const list: Paid[] = [], book = makePaid(list, () => {}, () => now);
  book.click(buy(own("b")), stock());
  now = 31 * 6e4;
  book.follow(stock(own("b")));
  assert.equal(list.length, 0);
});

test("histórico: liga ao item do inventário e não repete a compra já guardada", () => {
  const list: Paid[] = [], book = makePaid(list, () => {}, () => 0), it = own("b");
  book.click(buy(it), stock()); book.follow(stock(it));
  const row = { ...buy(it), at: 6e4 };
  book.learn([row, row], stock(it));
  assert.equal(list.length, 1);
  book.learn([{ ...buy(own("z", 27), 7), at: 5 }, { ...buy(own("z", 27), 7), at: 864e5 }], stock());
  assert.equal(list.length, 3, "a mesma peça comprada em dias diferentes conta duas vezes");
});

test("pet: liga pelo número do pet, e brilhante não se confunde com o comum", () => {
  const list: Paid[] = [], book = makePaid(list, () => {}, () => 0), pet = { sp: "fagulha", r: 4, ln: ["dano", "xp"] };
  assert.equal(keyOfPet(pet), "4|Dano +3%|EXP da equipe +6%");
  assert.equal(keyOfPet({ ...pet, br: 1 }), "4|Dano +3,75%|EXP da equipe +6%");
  book.click({ key: keyOfPet(pet), price: 50, cur: "dia" }, stock());
  book.follow({ items: [], heroes: [], pets: { a: pet } });
  assert.deepEqual([list.length, list[0].obj], [1, "pet:a"]);
});

test("herói, data sem ano e dados estragados", () => {
  assert.notEqual(keyOfHero({ r: 4, b: [1, 2, 3, 4, 5, 6] }), keyOfHero({ r: 5, b: [1, 2, 3, 4, 5, 6] }));
  const now = new Date(2027, 0, 2, 12).getTime();
  assert.equal(whenOf("de Fulano · 30/12 às 01:23", now), new Date(2026, 11, 30, 1, 23).getTime());
  assert.equal(whenOf("02/01 às 09:00", now), new Date(2027, 0, 2, 9).getTime());
  assert.deepEqual(cleanPaid({ a: [{ key: "x", price: 0, cur: "gold", at: 1 }, null], b: 3 }), { a: [] });
  assert.deepEqual(cleanPaid(null), {});
});
