export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { todayISO } from "@/lib/domain/services";
import { objectifsRepository, tachesRecurrentesRepository } from "@/lib/adapters/repositories";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const input = await req.json();
  if (Object.prototype.hasOwnProperty.call(input, "objectifId")) {
    const objectifId = input.objectifId;
    if (objectifId !== null && (typeof objectifId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(objectifId) || !await objectifsRepository.parId(objectifId))) {
      return NextResponse.json({ error: "Objectif introuvable" }, { status: 400 });
    }
    const row = await tachesRecurrentesRepository.setObjectif(id, objectifId, todayISO());
    return row ? NextResponse.json(row) : NextResponse.json({ error: "Routine introuvable" }, { status: 404 });
  }
  const { disciplineId } = input;
  const row = await tachesRecurrentesRepository.setDiscipline(id, disciplineId || null, todayISO());
  if (!row) return NextResponse.json({ error: "Modèle introuvable" }, { status: 404 });
  return NextResponse.json(row);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await tachesRecurrentesRepository.delete(id);
  return NextResponse.json({ ok: true });
}
