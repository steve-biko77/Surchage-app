export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { objectifsRepository } from "@/lib/adapters/repositories";
import { exigerUtilisateur, reponseErreur } from "@/lib/auth-serveur";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const me = await exigerUtilisateur(req);
    const { id } = await params;
    const { minutes } = await req.json();
    const row = await objectifsRepository.ajouterMinutes(me, id, minutes);
    return NextResponse.json(row);
  } catch (e) {
    return reponseErreur(e);
  }
}
