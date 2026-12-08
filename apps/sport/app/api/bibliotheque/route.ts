export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { exercicesRepository } from "@/lib/adapters/repositories";

// GET /api/bibliotheque?groupe=&equipement=&niveau=
// Bibliotheque d'exercices de reference (SURCH-14), filtrable par groupe
// musculaire, equipement et niveau. Tous les filtres sont optionnels.
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rows = await exercicesRepository.bibliotheque({
    groupe: searchParams.get("groupe") ?? undefined,
    equipement: searchParams.get("equipement") ?? undefined,
    niveau: searchParams.get("niveau") ?? undefined,
  });
  return NextResponse.json(rows);
}
