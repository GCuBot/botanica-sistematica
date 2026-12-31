import assert from "node:assert/strict";
import test from "node:test";
import { assess, insertRetry, practiceLists, restore } from "../src/lib/practice";

const day = 86400000;
const bank = ["a", "b", "c", "d", "e"].map(id => ({ id }));

test("Se conservan los pendientes anteriores como dudas", () => {
  const history = restore(JSON.stringify({ pending: ["a", "b"] }));
  assert.deepEqual(practiceLists(bank, history, 0).doubts, bank.slice(0, 2));
});

test("Prioriza errores frecuentes y respeta los plazos y la estrella", () => {
  const a = assess({ saved: true }, 0, 0);
  const b = assess(a, 0, 0);
  const c = assess(undefined, 1, 0);
  const marks = { a, b, c };
  assert.deepEqual(practiceLists(bank, marks, 1).smart, [bank[1], bank[0]]);
  assert.equal(practiceLists(bank, marks, day / 4).smart.length, 3);
  const known = assess(a, 2, 0);
  const lists = practiceLists(bank, { a: known }, day - 1);
  assert.deepEqual(lists.saved, [bank[0]]);
  assert.equal(lists.errors.length + lists.doubts.length + lists.smart.length, 0);
  assert.equal(assess(known, 2, day).due, 4 * day);
  assert.equal(assess(known, 0, day).streak, 0);
});

test("Espacia los reintentos y evita bucles en la misma ronda", () => {
  const retry = insertRetry(bank, 0, 0);
  assert.equal(retry[3], bank[0]);
  assert.equal(insertRetry(retry, 3, 0), retry);
  assert.equal(insertRetry(bank, 0, 1)[5], bank[0]);
  assert.equal(insertRetry(bank, 4, 0), bank);
  assert.equal(insertRetry(bank, 0, 2), bank);
});
