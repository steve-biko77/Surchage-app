export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { ideesRepository } from "@/lib/adapters/repositories";
import { estId, preparerIdee } from "@/lib/domain/idees";

type Ctx = { params: Promise<{ id: string }> };
const introuvable = () => NextResponse.json({ error: "Idée introuvable" }, { status: 404 });

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!estId(id)) return introuvable();
  const corps = await req.json().catch(() => ({}));
  const champs: { texte?: string; lanceeLe?: string | null } = {};
  if (corps?.texte !== undefined) {
    const idee = preparerIdee(corps.texte);
    if ("erreur" in idee) return NextResponse.json({ error: idee.erreur }, { status: 400 });
    champs.texte = idee.texte;
  }
  if (corps?.lanceeLe === null || /^\d{4}-\d{2}-\d{2}$/.test(corps?.lanceeLe ?? "")) champs.lanceeLe = corps.lanceeLe;
  if (!Object.keys(champs).length) return NextResponse.json({ error: "Rien à modifier" }, { status: 400 });
  const row = await ideesRepository.modifier(id, champs);
  return row ? NextResponse.json(row) : introuvable();
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!estId(id)) return introuvable();
  const row = await ideesRepository.supprimer(id);
  return row ? NextResponse.json(row) : introuvable();
}
