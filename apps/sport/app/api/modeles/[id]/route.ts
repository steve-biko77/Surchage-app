export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { modelesSeanceRepository } from "@/lib/adapters/repositories";

// PATCH /api/modeles/[id] — renomme un modele { nom }.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { nom } = await req.json();
  if (!nom || typeof nom !== "string") {
    return NextResponse.json({ error: "nom requis" }, { status: 400 });
  }
  const row = await modelesSeanceRepository.renommer(id, nom);
  if (!row) return NextResponse.json({ error: "modele introuvable" }, { status: 404 });
  return NextResponse.json(row);
}

// DELETE /api/modeles/[id] — supprime un modele.
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await modelesSeanceRepository.delete(id);
  return NextResponse.json({ ok: true });
}
