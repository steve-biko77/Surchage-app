// Tests du coeur de calcul de Surcharge.
//
// Ces fonctions sont pures : elles prennent des donnees deja chargees et
// rendent un resultat. C'est aussi la ou un bug se voit le moins -- un 1RM
// fausse, un volume de travers, une dominante mal attribuee passent inapercus
// a l'oeil et corrompent ce que l'utilisateur lit sur ses courbes. D'ou des
// tests, premiere suite du module sport (SURCH-10).
//
// Deux familles de defauts sont visees. Les bornes : niveau de flamme, seuil
// de double progression, seuil de 40 % de la dominante -- une inegalite
// inversee ne se trompe que sur la valeur limite. Et le fuseau : le serveur
// tourne en UTC, la personne vit a Paris, et une date mal convertie decale le
// jour. Chaque attendu est calcule a la main, et les calculs non evidents sont
// en commentaire. Si un test echoue, soupconner l'attente avant le code.

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  todayISO,
  jourDeLaSemaine,
  calculerNiveauFlamme,
  epley1RM,
  volumeSerie,
  calculerProgression,
  calculerProgressionV2,
  calculerCoherence,
  calculerResumeSeance,
  calculerCibleAuto,
  INCREMENT_PAR_TYPE,
} from "./services";
import type { Serie } from "./types";

/** Fabrique une serie ; seuls les champs utiles au calcul testes sont imposes. */
function serie(p: Partial<Serie> & { date: string }): Serie {
  return {
    id: p.date,
    exerciceId: "e1",
    poids: 0,
    reps: 0,
    sets: 1,
    dureeSecondes: null,
    note: null,
    source: "manuel",
    ...p,
  };
}

describe("todayISO", () => {
  test("rend la date locale de Paris, pas celle d'UTC (hiver)", () => {
    // 23:30 UTC le 15 janvier = 00:30 le 16 a Paris (UTC+1).
    assert.equal(todayISO(new Date("2026-01-15T23:30:00Z")), "2026-01-16");
  });

  test("bascule a minuit heure de Paris, en ete aussi", () => {
    // 22:30 UTC le 15 juillet = 00:30 le 16 a Paris (UTC+2).
    assert.equal(todayISO(new Date("2026-07-15T22:30:00Z")), "2026-07-16");
  });

  test("une heure de plein jour reste sur sa date", () => {
    assert.equal(todayISO(new Date("2026-11-07T12:00:00Z")), "2026-11-07");
  });

  test("le format porte les zeros (cle de comparaison en base)", () => {
    assert.equal(todayISO(new Date("2026-03-05T12:00:00Z")), "2026-03-05");
  });
});

describe("jourDeLaSemaine", () => {
  test("rend le jour francais correct", () => {
    // 2026-11-07 est un samedi, 2026-12-07 un lundi (ancres connus).
    assert.equal(jourDeLaSemaine(new Date("2026-11-07T12:00:00Z")), "samedi");
    assert.equal(jourDeLaSemaine(new Date("2026-12-07T12:00:00Z")), "lundi");
  });

  test("le basculement de minuit a Paris change le jour", () => {
    // 23:30 UTC le vendredi 6 = 00:30 le samedi 7 a Paris.
    assert.equal(jourDeLaSemaine(new Date("2026-11-06T23:30:00Z")), "samedi");
  });
});

describe("calculerNiveauFlamme", () => {
  test("zero ou moins : aucun feu", () => {
    assert.equal(calculerNiveauFlamme(0), 0);
    assert.equal(calculerNiveauFlamme(-3), 0);
  });

  // Les trois seuils sont le seul endroit ou une inegalite peut se tromper
  // sans que rien ne le signale : on teste chaque valeur limite des deux cotes.
  test("palier 1 : de 1 a 5 inclus", () => {
    assert.equal(calculerNiveauFlamme(1), 1);
    assert.equal(calculerNiveauFlamme(5), 1);
  });

  test("palier 2 : de 6 a 12 inclus", () => {
    assert.equal(calculerNiveauFlamme(6), 2);
    assert.equal(calculerNiveauFlamme(12), 2);
  });

  test("palier 3 : au-dela de 12", () => {
    assert.equal(calculerNiveauFlamme(13), 3);
    assert.equal(calculerNiveauFlamme(40), 3);
  });
});

describe("epley1RM", () => {
  test("applique la formule d'Epley, arrondie au dixieme", () => {
    // 100 * (1 + 10/30) = 133.33... -> 133.3
    assert.equal(epley1RM(100, 10), 133.3);
    // 80 * (1 + 7/30) = 98.66... -> 98.7
    assert.equal(epley1RM(80, 7), 98.7);
  });

  test("a une repetition, le 1RM est la charge elle-meme", () => {
    // 60 * (1 + 1/30) = 62 exactement.
    assert.equal(epley1RM(60, 1), 62);
  });

  test("a zero repetition, le 1RM egale la charge", () => {
    assert.equal(epley1RM(100, 0), 100);
  });

  test("sans charge, pas de 1RM (poids du corps, duree)", () => {
    assert.equal(epley1RM(0, 10), null);
    assert.equal(epley1RM(-10, 5), null);
  });
});

describe("volumeSerie", () => {
  test("charge x reps x series", () => {
    assert.equal(volumeSerie(serie({ date: "2026-01-01", poids: 50, reps: 10, sets: 3 })), 1500);
  });

  test("au poids du corps, la charge retombe a 1 pour rendre visibles reps et series", () => {
    // Sinon le volume serait nul et la progression en reps/series invisible.
    assert.equal(volumeSerie(serie({ date: "2026-01-01", poids: 0, reps: 12, sets: 3 })), 36);
  });
});

describe("calculerCoherence", () => {
  test("pourcentage de jours tenus, arrondi", () => {
    assert.equal(calculerCoherence(3, 4), 75);
    assert.equal(calculerCoherence(1, 3), 33); // 33.33 -> 33
    assert.equal(calculerCoherence(5, 5), 100);
  });

  test("aucun jour prevu : zero, pas une division par zero", () => {
    assert.equal(calculerCoherence(0, 0), 0);
    assert.equal(calculerCoherence(7, 0), 0);
  });
});

describe("calculerProgression", () => {
  test("trie par date, et le delta va du premier au dernier jour", () => {
    // Entree volontairement dans le desordre : le tri doit la remettre d'aplomb.
    const r = calculerProgression([
      serie({ date: "2026-01-08", poids: 55, reps: 8, sets: 3 }),
      serie({ date: "2026-01-01", poids: 50, reps: 10, sets: 3 }),
    ]);
    assert.equal(r.nbSeances, 2);
    assert.equal(r.delta, 5); // 55 - 50
    // 1RM max : epley(50,10)=66.7 ; epley(55,8)=69.7 -> 69.7
    assert.equal(r.unRMMax, 69.7);
    assert.deepEqual(r.courbe.map((p) => p.date), ["2026-01-01", "2026-01-08"]);
  });

  test("une seule seance : delta nul", () => {
    const r = calculerProgression([serie({ date: "2026-01-01", poids: 50, reps: 10, sets: 3 })]);
    assert.equal(r.delta, 0);
    assert.equal(r.nbSeances, 1);
  });
});

describe("calculerProgressionV2", () => {
  const deuxSeries = [
    serie({ date: "2026-01-01", poids: 50, reps: 10, sets: 3 }),
    serie({ date: "2026-01-08", poids: 55, reps: 10, sets: 3 }),
  ];

  test("exercice a charge : metrique principale = poids", () => {
    const r = calculerProgressionV2(deuxSeries, { typeCharge: "barre", uniteMesure: "repetitions" });
    assert.equal(r.metriquePrincipale, "poids");
    assert.equal(r.deltas.poids, 5);
    assert.equal(r.auPoidsDuCorps, false);
  });

  test("au poids du corps : metrique principale = volume", () => {
    const r = calculerProgressionV2(
      [
        serie({ date: "2026-01-01", poids: 0, reps: 10, sets: 3 }),
        serie({ date: "2026-01-08", poids: 0, reps: 12, sets: 3 }),
      ],
      { typeCharge: "poids_du_corps", uniteMesure: "repetitions" }
    );
    assert.equal(r.metriquePrincipale, "volume");
    assert.equal(r.auPoidsDuCorps, true);
    // volume: 1*10*3=30 -> 1*12*3=36, delta 6
    assert.equal(r.deltas.volume, 6);
  });

  test("exercice a duree : metrique principale = duree", () => {
    const r = calculerProgressionV2(
      [
        serie({ date: "2026-01-01", dureeSecondes: 30 }),
        serie({ date: "2026-01-08", dureeSecondes: 45 }),
      ],
      { typeCharge: "poids_du_corps", uniteMesure: "duree" }
    );
    assert.equal(r.metriquePrincipale, "duree");
    assert.equal(r.aDuree, true);
    assert.equal(r.deltas.duree, 15);
  });
});

describe("calculerResumeSeance", () => {
  test("aucune serie : des zeros et aucune dominante", () => {
    const r = calculerResumeSeance([], {});
    assert.equal(r.nbSeries, 0);
    assert.equal(r.dominante, null);
  });

  test("cumuls et temps estime", () => {
    const r = calculerResumeSeance(
      [
        { exerciceId: "e1", sets: 4, reps: 10 },
        { exerciceId: "e2", sets: 3, reps: 12 },
      ],
      { e1: "pectoraux", e2: "pectoraux" }
    );
    assert.equal(r.nbExercicesDistincts, 2);
    assert.equal(r.nbSeries, 7); // 4 + 3
    assert.equal(r.nbReps, 76); // 4*10 + 3*12
    assert.equal(r.tempsEstimeMin, 11); // round(7 * 1.5) = round(10.5) = 11
  });

  test("un groupe au-dela de 40 % du volume ajoute sa sous-dominante", () => {
    const r = calculerResumeSeance(
      [
        { exerciceId: "e1", sets: 4, reps: 10 },
        { exerciceId: "e2", sets: 3, reps: 12 },
      ],
      { e1: "pectoraux", e2: "pectoraux" }
    );
    // pectoraux = 7/7 du volume, zone "haut du corps".
    assert.equal(r.dominante, "Haut du corps - dominante pectoraux");
  });

  test("sous le seuil de 40 %, seule la zone est nommee", () => {
    // Zone "bras" majoritaire (biceps 2 + triceps 2 = 4 series sur 7), mais
    // aucun groupe seul ne depasse 40 % : 2/7 = 0.285. Donc pas de sous-dominante.
    const r = calculerResumeSeance(
      [
        { exerciceId: "e1", sets: 2, reps: 10 },
        { exerciceId: "e2", sets: 2, reps: 10 },
        { exerciceId: "e3", sets: 3, reps: 8 },
      ],
      { e1: "biceps", e2: "triceps", e3: "pectoraux" }
    );
    assert.equal(r.dominante, "Bras");
  });
});

describe("calculerCibleAuto", () => {
  const exo = { typeCharge: "barre", repPlancher: 8, repPlafond: 12 };

  test("sans historique, aucune cible", () => {
    assert.equal(calculerCibleAuto([], exo), null);
  });

  test("echec par reps sous le plancher : stabilise la charge", () => {
    const c = calculerCibleAuto(
      [serie({ date: "2026-01-01", poids: 60, reps: 5, sets: 3 })],
      exo
    );
    assert.deepEqual(c, {
      mode: "reps",
      poidsCible: 60,
      repsCible: 8,
      justification: "Stabilise a la charge actuelle avant de reprogresser.",
    });
  });

  test("echec declare dans la note : stabilise aussi", () => {
    const c = calculerCibleAuto(
      [serie({ date: "2026-01-01", poids: 60, reps: 10, sets: 3, note: "échec sur la 3e" })],
      exo
    );
    assert.equal(c?.mode === "reps" && c.repsCible, 8);
    assert.equal(c?.mode === "reps" && c.poidsCible, 60);
  });

  test("sous le plafond de reps : meme charge, une repetition de plus", () => {
    const c = calculerCibleAuto(
      [serie({ date: "2026-01-01", poids: 60, reps: 9, sets: 3 })],
      exo
    );
    assert.equal(c?.mode === "reps" && c.poidsCible, 60);
    assert.equal(c?.mode === "reps" && c.repsCible, 10); // 9 + 1
  });

  test("plafond atteint a la barre : la charge monte de l'increment, les reps repartent au plancher", () => {
    const c = calculerCibleAuto(
      [serie({ date: "2026-01-01", poids: 60, reps: 12, sets: 3 })],
      exo
    );
    // increment barre = 5 ; (60 + 5) arrondi au demi-kilo = 65 ; reps -> plancher 8
    assert.equal(INCREMENT_PAR_TYPE.barre, 5);
    assert.equal(c?.mode === "reps" && c.poidsCible, 65);
    assert.equal(c?.mode === "reps" && c.repsCible, 8);
  });

  test("plafond atteint au poids du corps : pas de charge a ajouter, on repart au plancher a charge nulle", () => {
    const c = calculerCibleAuto(
      [serie({ date: "2026-01-01", poids: 0, reps: 12, sets: 3 })],
      { typeCharge: "poids_du_corps", repPlancher: 8, repPlafond: 12 }
    );
    assert.equal(c?.mode === "reps" && c.poidsCible, 0);
    assert.equal(c?.mode === "reps" && c.repsCible, 8);
  });

  test("prend la serie la plus recente quelle que soit sa place dans l'entree", () => {
    // La plus recente (le 8) est sous le plafond -> +1 rep. Si le tri etait
    // faux, la serie du 1er (reps 12, plafond) donnerait une montee de charge.
    const c = calculerCibleAuto(
      [
        serie({ date: "2026-01-08", poids: 60, reps: 9, sets: 3 }),
        serie({ date: "2026-01-01", poids: 60, reps: 12, sets: 3 }),
      ],
      exo
    );
    assert.equal(c?.mode === "reps" && c.repsCible, 10);
  });

  // --- Rechute de charge (SURCH-46) ---

  test("rechute : deux seances reussies a 50 puis un 45 -> retour a 50 au plancher", () => {
    // Mauvais jour, pas baisse de niveau. On ne repart pas de 45 + 1 rep :
    // on vise le retour au poids etabli (50), au plancher. Inverser la
    // comparaison de charge dans le code casse ce test.
    const c = calculerCibleAuto(
      [
        serie({ date: "2026-01-01", poids: 50, reps: 10, sets: 3 }),
        serie({ date: "2026-01-08", poids: 50, reps: 10, sets: 3 }),
        serie({ date: "2026-01-15", poids: 45, reps: 10, sets: 3 }),
      ],
      exo
    );
    assert.equal(c?.mode === "reps" && c.poidsCible, 50);
    assert.equal(c?.mode === "reps" && c.repsCible, 8); // plancher, pas 45 + 1 rep
  });

  test("progression normale : la derniere au-dessus n'est pas une rechute", () => {
    // 50, 50, 55 : la derniere monte -> double progression normale, intacte.
    const c = calculerCibleAuto(
      [
        serie({ date: "2026-01-01", poids: 50, reps: 10, sets: 3 }),
        serie({ date: "2026-01-08", poids: 50, reps: 10, sets: 3 }),
        serie({ date: "2026-01-15", poids: 55, reps: 10, sets: 3 }),
      ],
      exo
    );
    assert.equal(c?.mode === "reps" && c.poidsCible, 55);
    assert.equal(c?.mode === "reps" && c.repsCible, 11); // 10 + 1
  });

  test("une seule seance recente au-dessus ne suffit pas (N = 2)", () => {
    // 40, 50, 45 : une seule des deux seances de reference depasse 45 -> pas
    // un niveau etabli -> +1 rep a 45, comportement normal.
    const c = calculerCibleAuto(
      [
        serie({ date: "2026-01-01", poids: 40, reps: 10, sets: 3 }),
        serie({ date: "2026-01-08", poids: 50, reps: 10, sets: 3 }),
        serie({ date: "2026-01-15", poids: 45, reps: 10, sets: 3 }),
      ],
      exo
    );
    assert.equal(c?.mode === "reps" && c.poidsCible, 45);
    assert.equal(c?.mode === "reps" && c.repsCible, 11);
  });

  test("une seance de reference en echec ne compte pas comme niveau etabli", () => {
    const c = calculerCibleAuto(
      [
        serie({ date: "2026-01-01", poids: 50, reps: 10, sets: 3, note: "échec" }),
        serie({ date: "2026-01-08", poids: 50, reps: 10, sets: 3 }),
        serie({ date: "2026-01-15", poids: 45, reps: 10, sets: 3 }),
      ],
      exo
    );
    assert.equal(c?.mode === "reps" && c.poidsCible, 45); // pas de rattrapage a 50
  });

  test("un vrai echec sur la derniere garde son comportement malgre l'historique superieur", () => {
    // Derniere a 45 avec reps sous le plancher = echec : stabilise a 45,
    // la rechute ne doit pas court-circuiter la detection d'echec.
    const c = calculerCibleAuto(
      [
        serie({ date: "2026-01-01", poids: 50, reps: 10, sets: 3 }),
        serie({ date: "2026-01-08", poids: 50, reps: 10, sets: 3 }),
        serie({ date: "2026-01-15", poids: 45, reps: 5, sets: 3 }),
      ],
      exo
    );
    assert.equal(c?.mode === "reps" && c.poidsCible, 45);
    assert.equal(c?.mode === "reps" && c.repsCible, 8);
    assert.equal(
      c?.mode === "reps" && c.justification,
      "Stabilise a la charge actuelle avant de reprogresser."
    );
  });

  test("exercice a duree : progression sur les secondes tenues", () => {
    const c = calculerCibleAuto(
      [serie({ date: "2026-01-01", dureeSecondes: 40 })],
      {
        typeCharge: "poids_du_corps",
        repPlancher: 0,
        repPlafond: 0,
        uniteMesure: "duree",
        dureePlancherSec: 30,
        dureePlafondSec: 60,
      }
    );
    // 40 < 60 -> +5 s = 45
    assert.equal(c?.mode === "duree" && c.dureeCibleSec, 45);
  });
});
