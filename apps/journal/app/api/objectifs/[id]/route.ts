export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { objectifsRepository } from "@/lib/adapters/repositories";
import { dependancesValides } from "@/lib/domain/dependances";

/** Met a jour le rythme vise ou la discipline qui porte l'objectif. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const input = body as { joursParSemaine?: unknown; disciplineId?: unknown; parentId?: unknown };
  if (input.parentId !== undefined) {
    const parent = input.parentId;
    if (parent !== null && (typeof parent !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(parent))) {
      return NextResponse.json({ error: "Objectif parent invalide" }, { status: 400 });
    }
    const objectifs = await objectifsRepository.all();
    if (!objectifs.some(o => o.id === id)) return NextResponse.json({ error: "Objectif introuvable" }, { status: 404 });
    if (parent && !objectifs.some(o => o.id === parent)) return NextResponse.json({ error: "Parent introuvable" }, { status: 404 });
    const liens = objectifs.flatMap(o => o.parentId ? [{ sujetId: o.id, prerequisId: o.parentId }] : []);
    if (!dependancesValides(id, parent ? [parent as string] : [], liens)) return NextResponse.json({ error: "Ce lien créerait une boucle" }, { status: 400 });
    return NextResponse.json(await objectifsRepository.setParent(id, parent as string | null));
  }
  if (input.disciplineId !== undefined) {
    if (input.disciplineId !== null && (typeof input.disciplineId !== "string" || !/^[0-9a-f-]{36}$/i.test(input.disciplineId))) {
      return NextResponse.json({ error: "disciplineId invalide" }, { status: 400 });
    }
    const row = await objectifsRepository.setDiscipline(id, input.disciplineId as string | null);
    if (!row) return NextResponse.json({ error: "Objectif introuvable" }, { status: 404 });
    return NextResponse.json(row);
  }
  const brut = input.joursParSemaine;
  if (brut === undefined) return NextResponse.json({ error: "Un champ modifiable est requis" }, { status: 400 });
  if (brut !== null && (typeof brut !== "number" || !Number.isInteger(brut) || brut < 1 || brut > 7)) {
    return NextResponse.json({ error: "joursParSemaine doit etre un entier de 1 a 7, ou null" }, { status: 400 });
  }
  const row = await objectifsRepository.setJoursParSemaine(id, brut as number | null);
  if (!row) return NextResponse.json({ error: "Objectif introuvable" }, { status: 404 });
  return NextResponse.json(row);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await objectifsRepository.delete(id);
  return NextResponse.json({ ok: true });
}
