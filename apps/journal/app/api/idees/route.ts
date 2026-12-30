export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { ideesRepository } from "@/lib/adapters/repositories";
import { preparerIdee } from "@/lib/domain/idees";

export async function POST(req: Request) {
  const corps = await req.json().catch(() => ({}));
  const idee = preparerIdee(corps?.texte);
  if ("erreur" in idee) return NextResponse.json({ error: idee.erreur }, { status: 400 });
  return NextResponse.json(await ideesRepository.creer(idee.texte), { status: 201 });
}
