export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { modelesSeanceRepository } from "@/lib/adapters/repositories";
import { exigerUtilisateur, reponseErreur } from "@/lib/auth-serveur";

// GET /api/modeles — liste des modeles de seance, du plus ancien au plus recent.
export async function GET(req: Request) {
  try {
    const me = await exigerUtilisateur(req);
    const rows = await modelesSeanceRepository.all(me);
    return NextResponse.json(rows);
  } catch (e) {
    return reponseErreur(e);
  }
}

// POST /api/modeles — cree un modele { nom, exerciceIds, disciplineId? }.
export async function POST(req: Request) {
  try {
    const me = await exigerUtilisateur(req);
    const { nom, exerciceIds, disciplineId } = await req.json();
    if (!nom || !Array.isArray(exerciceIds) || exerciceIds.length === 0) {
      return NextResponse.json({ error: "nom et exerciceIds (non vide) sont requis" }, { status: 400 });
    }
    const row = await modelesSeanceRepository.create(me, {
      nom,
      exerciceIds,
      disciplineId: disciplineId ?? null,
    });
    return NextResponse.json(row, { status: 201 });
  } catch (e) {
    return reponseErreur(e);
  }
}
