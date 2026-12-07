export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { modelesSeanceRepository } from "@/lib/adapters/repositories";

// GET /api/modeles — liste des modeles de seance, du plus ancien au plus recent.
export async function GET() {
  const rows = await modelesSeanceRepository.all();
  return NextResponse.json(rows);
}

// POST /api/modeles — cree un modele { nom, exerciceIds, disciplineId? }.
export async function POST(req: Request) {
  const { nom, exerciceIds, disciplineId } = await req.json();
  if (!nom || !Array.isArray(exerciceIds) || exerciceIds.length === 0) {
    return NextResponse.json({ error: "nom et exerciceIds (non vide) sont requis" }, { status: 400 });
  }
  const row = await modelesSeanceRepository.create({
    nom,
    exerciceIds,
    disciplineId: disciplineId ?? null,
  });
  return NextResponse.json(row, { status: 201 });
}
