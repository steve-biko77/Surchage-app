export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { tachesRecurrentesRepository } from "@/lib/adapters/repositories";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { disciplineId } = await req.json();
  const row = await tachesRecurrentesRepository.setDiscipline(id, disciplineId || null);
  if (!row) return NextResponse.json({ error: "Modèle introuvable" }, { status: 404 });
  return NextResponse.json(row);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await tachesRecurrentesRepository.delete(id);
  return NextResponse.json({ ok: true });
}
