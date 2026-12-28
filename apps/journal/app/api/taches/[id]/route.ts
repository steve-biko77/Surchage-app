export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { objectifsRepository, tachesRepository } from "@/lib/adapters/repositories";
import { DependanceError } from "@/lib/domain/dependances";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const input = await req.json().catch(() => null);
  if (input && Object.prototype.hasOwnProperty.call(input, "disciplineId")) {
    const idDiscipline = input.disciplineId;
    if (idDiscipline !== null && (typeof idDiscipline !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idDiscipline))) {
      return NextResponse.json({ error: "Discipline invalide" }, { status: 400 });
    }
    const row = await tachesRepository.setDiscipline(id, idDiscipline);
    return row ? NextResponse.json(row) : NextResponse.json({ error: "Tâche introuvable" }, { status: 404 });
  }
  if (input && Object.prototype.hasOwnProperty.call(input, "objectifId")) {
    const objectifId = input.objectifId;
    if (objectifId !== null && (typeof objectifId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(objectifId) || !await objectifsRepository.parId(objectifId))) {
      return NextResponse.json({ error: "Objectif introuvable" }, { status: 400 });
    }
    const row = await tachesRepository.setObjectif(id, objectifId);
    return row ? NextResponse.json(row) : NextResponse.json({ error: "Tâche introuvable" }, { status: 404 });
  }
  try {
    const row = await tachesRepository.toggleFait(id);
    return NextResponse.json(row);
  } catch (error) {
    if (error instanceof DependanceError) return NextResponse.json({ error: error.message }, { status: 409 });
    throw error;
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await tachesRepository.delete(id);
  return NextResponse.json({ ok: true });
}
