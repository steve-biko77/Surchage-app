export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { seriesRepository } from "@/lib/adapters/repositories";
import { exigerUtilisateur, reponseErreur } from "@/lib/auth-serveur";
import { calculerNiveauFlamme } from "@/lib/domain/services";

// GET /api/calendrier?annee=2026&mois=8
export async function GET(req: Request) {
  try {
    const me = await exigerUtilisateur(req);
    const toutesLesSeries = await seriesRepository.all(me);

    const parJour: Record<string, number> = {};
    for (const s of toutesLesSeries) {
      parJour[s.date] = (parJour[s.date] ?? 0) + s.sets;
    }
    const flammesParJour = Object.fromEntries(
      Object.entries(parJour).map(([date, total]) => [date, calculerNiveauFlamme(total)])
    );

    return NextResponse.json({ flammesParJour });
  } catch (e) {
    return reponseErreur(e);
  }
}
