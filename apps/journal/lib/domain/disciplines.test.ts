import test from "node:test";
import assert from "node:assert/strict";
import { emojiPour, preparerDiscipline } from "./disciplines";

test("nettoie le nom et déduit l'icône", () => {
  const r = preparerDiscipline({ nom: "  Lecture   du soir ", couleur: "#22C55E" }, []);
  assert.deepEqual(r, { ok: true, valeur: { nom: "Lecture du soir", couleur: "#22c55e", icone: "📚" } });
});

test("refuse un nom vide, trop long ou déjà pris (casse et accents ignorés)", () => {
  assert.equal(preparerDiscipline({ nom: "   " }, []).ok, false);
  assert.equal(preparerDiscipline({}, []).ok, false);
  assert.equal(preparerDiscipline({ nom: "x".repeat(33) }, []).ok, false);
  assert.equal(preparerDiscipline({ nom: "echecs" }, ["Échecs"]).ok, false);
});

test("une couleur invalide retombe sur une teinte sûre", () => {
  const r = preparerDiscipline({ nom: "Yoga", couleur: "red;}" }, []);
  assert.ok(r.ok && /^#[0-9a-f]{6}$/.test(r.valeur.couleur));
});

test("icône de repli", () => assert.equal(emojiPour("Zzz"), "🎯"));
