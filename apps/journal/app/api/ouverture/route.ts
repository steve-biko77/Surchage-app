export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { disciplinesRepository, ideesRepository, joursValidesRepository, notesJourRepository } from "@/lib/adapters/repositories";
import { abreger, melanger, type MotOuverture } from "@/lib/domain/ouverture";

const jour = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });

/** Une poignée des mots de la personne, tirés au hasard à chaque ouverture. */
export async function GET() {
  const [notes, seances, idees, disciplines] = await Promise.all([notesJourRepository.toutes(), joursValidesRepository.avecNotes(), ideesRepository.toutes(), disciplinesRepository.all()]);
  const parId = new Map(disciplines.map((d) => [d.id, d]));
  const mots: MotOuverture[] = [
    ...notes.map((n) => ({ texte: n.texte, source: `Toi, le ${jour(n.date)}`, genre: "note" as const })),
    ...seances.map((s) => ({ texte: s.note ?? "", source: `${parId.get(s.disciplineId)?.nom ?? "Discipline"}, le ${jour(s.date)}`, genre: "note" as const, couleur: parId.get(s.disciplineId)?.couleur })),
    ...idees.map((i) => ({ texte: i.texte.split("\n")[0], source: "Ton idée", genre: "idee" as const })),
  ].filter((m) => m.texte.trim());
  return NextResponse.json(melanger(mots).slice(0, 24).map((m) => ({ ...m, texte: abreger(m.texte) })), { headers: { "Cache-Control": "private, no-store" } });
}
