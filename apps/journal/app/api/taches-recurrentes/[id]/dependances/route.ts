import { NextResponse } from "next/server";
import { dependancesRepository } from "@/lib/adapters/dependances";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  if (!Array.isArray(body.prerequis) || !body.prerequis.every((v: unknown) => typeof v === "string")) {
    return NextResponse.json({ error: "Liste de prérequis invalide." }, { status: 400 });
  }
  const erreur = await dependancesRepository.remplacer("recurrente", id, body.prerequis);
  return erreur ? NextResponse.json({ error: erreur }, { status: 409 }) : NextResponse.json({ ok: true });
}
