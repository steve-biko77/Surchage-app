export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { disciplinesRepository } from "@/lib/adapters/repositories";
import { preparerDiscipline } from "@/lib/domain/disciplines";

export async function POST(req: Request) {
  const corps = await req.json().catch(() => null);
  const existantes = await disciplinesRepository.all();
  const resultat = preparerDiscipline(corps ?? {}, existantes.map((d) => d.nom));
  if (!resultat.ok) return NextResponse.json({ error: resultat.erreur }, { status: 400 });
  return NextResponse.json(await disciplinesRepository.creer(resultat.valeur), { status: 201 });
}
