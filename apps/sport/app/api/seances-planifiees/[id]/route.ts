export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { seancesPlanifieesRepository } from "@/lib/adapters/repositories";
import { exigerUtilisateur, reponseErreur } from "@/lib/auth-serveur";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const me = await exigerUtilisateur(req);
    const { id } = await params;
    const { statut } = await req.json();
    if (statut !== "planifiee" && statut !== "realisee") {
      return NextResponse.json({ error: "statut invalide" }, { status: 400 });
    }
    const row = await seancesPlanifieesRepository.setStatut(me, id, statut);
    return NextResponse.json(row);
  } catch (e) {
    return reponseErreur(e);
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const me = await exigerUtilisateur(req);
    const { id } = await params;
    await seancesPlanifieesRepository.delete(me, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return reponseErreur(e);
  }
}
