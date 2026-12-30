export const dynamic = "force-dynamic";
import { notesJourRepository, joursValidesRepository, disciplinesRepository, ideesRepository } from "@/lib/adapters/repositories";
import NotesClient from "@/components/bibliotheque/NotesClient";
import { relier } from "@/lib/domain/bibliotheque";
import { todayISO } from "@/lib/domain/services";

type Entree = {
  date: string;
  texte: string;
  type: "jour" | "checkin";
  label: string;
  icone?: string;
  couleur?: string;
};

export default async function JournalPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue } = await searchParams;
  const [notes, checkinsAvecNote, disciplines, lignesIdees] = await Promise.all([
    notesJourRepository.toutes(),
    joursValidesRepository.avecNotes(),
    disciplinesRepository.all(),
    ideesRepository.toutes(),
  ]);

  const disciplineParId = new Map(disciplines.map((d) => [d.id, d]));

  const entrees: Entree[] = [
    ...notes.map((n) => ({ date: n.date, texte: n.texte, type: "jour" as const, label: "Note du jour" })),
    ...checkinsAvecNote.map((c) => {
      const disc = disciplineParId.get(c.disciplineId);
      return {
        date: c.date,
        texte: c.note ?? "",
        type: "checkin" as const,
        label: disc?.nom ?? "Discipline",
        icone: disc?.icone,
        couleur: disc?.couleur,
      };
    }),
  ];

  // Plus recent d'abord ; a date egale, la note du jour precede les check-ins.
  entrees.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    if (a.type === b.type) return 0;
    return a.type === "jour" ? -1 : 1;
  });

  const joursDistincts = new Set(entrees.map((e) => e.date)).size;

  const aujourdHui = todayISO();
  const idees = lignesIdees.map((i) => ({
    id: i.id, texte: i.texte, lanceeLe: i.lanceeLe,
    date: i.createdAt.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }),
  }));
  const livres = relier(entrees, idees, disciplines.map((d) => ({ nom: d.nom, couleur: /^#[0-9a-f]{6}$/i.test(d.couleur) ? d.couleur : "#8a6a4a" })), aujourdHui);

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Notes</h1>
          <p className="page-sub">
            {entrees.length === 0
              ? "Tes notes et tes idées, reliées au fil des mois."
              : `${entrees.length} note${entrees.length > 1 ? "s" : ""} sur ${joursDistincts} jour${joursDistincts > 1 ? "s" : ""}, reliées au fil des mois.`}
          </p>
        </div>
      </header>

      <NotesClient livres={livres} idees={idees} entrees={entrees} aujourdHui={aujourdHui}
        vueInitiale={vue === "idees" || vue === "chronique" ? vue : "bibliotheque"} />
    </>
  );
}
