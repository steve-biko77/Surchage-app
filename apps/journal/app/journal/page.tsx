export const dynamic = "force-dynamic";
import { notesJourRepository, joursValidesRepository, disciplinesRepository } from "@/lib/adapters/repositories";
import JournalArchive from "@/components/JournalArchive";

type Entree = {
  date: string;
  texte: string;
  type: "jour" | "checkin";
  label: string;
  icone?: string;
  couleur?: string;
};

export default async function JournalPage() {
  const [notes, checkinsAvecNote, disciplines] = await Promise.all([
    notesJourRepository.toutes(),
    joursValidesRepository.avecNotes(),
    disciplinesRepository.all(),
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

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Journal</h1>
          <p className="page-sub">
            {entrees.length === 0
              ? "Aucune note écrite pour l'instant."
              : `${entrees.length} entrée${entrees.length > 1 ? "s" : ""} sur ${joursDistincts} jour${joursDistincts > 1 ? "s" : ""}.`}
          </p>
        </div>
      </header>

      <JournalArchive entrees={entrees} />
    </>
  );
}
