export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { exercicesRepository } from "@/lib/adapters/repositories";
import { exigerUtilisateur, reponseErreur } from "@/lib/auth-serveur";

export async function GET(req: Request) {
  try {
    const me = await exigerUtilisateur(req);
    const rows = await exercicesRepository.all(me);
    return NextResponse.json(rows);
  } catch (e) {
    return reponseErreur(e);
  }
}

export async function POST(req: Request) {
  try {
    const me = await exigerUtilisateur(req);
    const body = await req.json();
    const row = await exercicesRepository.create(me, body);
    return NextResponse.json(row, { status: 201 });
  } catch (e) {
    return reponseErreur(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const me = await exigerUtilisateur(req);
    const { id, prioritaire } = await req.json();
    const row = await exercicesRepository.togglePrioritaire(me, id, prioritaire);
    return NextResponse.json(row);
  } catch (e) {
    return reponseErreur(e);
  }
}
