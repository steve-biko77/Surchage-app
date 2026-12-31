export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { appliquer, contexteAgent, defaire, oublier, retenir } from "@/lib/adapters/agent";
import { todayISO } from "@/lib/domain/services";

/** Ce que l'acolyte doit savoir pour comprendre une phrase. La lecture elle-même se fait sur l'appareil. */
export async function GET() { return NextResponse.json(await contexteAgent(todayISO())); }

export async function POST(req: Request) {
  const corps = await req.json().catch(() => null), auj = todayISO();
  if (Array.isArray(corps?.defaire)) { await defaire(corps.defaire.slice(0, 60), auj); return NextResponse.json({ contexte: await contexteAgent(auj) }); }
  if (!Array.isArray(corps?.propositions) || !corps.propositions.length || corps.propositions.length > 40) return NextResponse.json({ error: "Rien à valider." }, { status: 400 });
  const resultat = await appliquer(String(corps.texte ?? ""), corps.propositions, auj);
  if (Array.isArray(corps.lecons)) await retenir(corps.lecons);
  return NextResponse.json({ ...resultat, contexte: await contexteAgent(auj) }, { status: resultat.gestes.length || !resultat.erreurs.length ? 200 : 409 });
}

export async function DELETE() { await oublier(); return NextResponse.json({ ok: true }); }
