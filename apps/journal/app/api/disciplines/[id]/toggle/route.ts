export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { disciplinesRepository, joursValidesRepository } from "@/lib/adapters/repositories";
import { todayISO } from "@/lib/domain/services";

/**
 * Avec `fait` dans le corps : pose cet etat (idempotent). Sans : bascule,
 * comportement historique encore utilise par le widget d'accueil.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const corps = await req.json().catch(() => null);
  const note = typeof corps?.note === "string" ? corps.note.trim().slice(0, 500) || null : undefined;

  if (typeof corps?.fait === "boolean") {
    if (!(await disciplinesRepository.parId(id))) {
      return NextResponse.json({ error: "Discipline introuvable." }, { status: 404 });
    }
    return NextResponse.json({ valide: await joursValidesRepository.definir(id, todayISO(), corps.fait, note) });
  }
  return NextResponse.json({ valide: await joursValidesRepository.toggle(id, todayISO(), note ?? null) });
}
