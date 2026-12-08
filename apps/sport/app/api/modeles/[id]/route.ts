export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { modelesSeanceRepository } from "@/lib/adapters/repositories";
import { exigerUtilisateur, reponseErreur } from "@/lib/auth-serveur";

// PATCH /api/modeles/[id] — renomme un modele { nom }.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const me = await exigerUtilisateur(req);
    const { id } = await params;
    const { nom } = await req.json();
    if (!nom || typeof nom !== "string") {
      return NextResponse.json({ error: "nom requis" }, { status: 400 });
    }
    const row = await modelesSeanceRepository.renommer(me, id, nom);
    if (!row) return NextResponse.json({ error: "modele introuvable" }, { status: 404 });
    return NextResponse.json(row);
  } catch (e) {
    return reponseErreur(e);
  }
}

// DELETE /api/modeles/[id] — supprime un modele.
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const me = await exigerUtilisateur(req);
    const { id } = await params;
    await modelesSeanceRepository.delete(me, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return reponseErreur(e);
  }
}
