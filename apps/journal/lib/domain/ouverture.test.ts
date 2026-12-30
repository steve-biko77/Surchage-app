import assert from "node:assert/strict";
import { test } from "node:test";
import { abreger, chutes, CITATIONS, melanger, piocher, type MotOuverture } from "./ouverture";

const mot = (texte: string): MotOuverture => ({ texte, source: "Toi", genre: "note" });
test("abrège au mot, sans ponctuation pendante", () => {
  assert.equal(abreger("Court."), "Court.");
  const a = abreger("mot ".repeat(80)); assert.ok(a.length <= 120 && a.endsWith("mot…"));
});
test("les siens d'abord, jamais deux fois le même", () => {
  const s = [mot("a"), mot("b"), mot("c")], c = CITATIONS.slice(0, 3), pris = Array.from({ length: 7 }, (_, i) => piocher(s, c, i));
  assert.deepEqual(pris.slice(0, 2).map((p) => p!.genre), ["note", "note"]); assert.equal(pris[2]!.genre, "citation");
  assert.equal(new Set(pris.slice(0, 6).map((p) => p!.texte)).size, 6); assert.equal(pris[6], null);
});
test("sans note, l'écran se remplit de citations", () => assert.equal(piocher([], [...CITATIONS], 0)!.genre, "citation"));
test("les gouttes s'accélèrent", () => {
  const t = chutes(20); assert.equal(t[0], 0.5); assert.ok(Math.abs(t[19] - 4) < 1e-9); assert.ok(t[1] - t[0] > t[19] - t[18]);
});
test("mélanger ne perd rien", () => assert.equal(new Set(melanger(CITATIONS)).size, CITATIONS.length));
