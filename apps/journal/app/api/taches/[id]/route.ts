export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { tachesRepository } from "@/lib/adapters/repositories";
import { DependanceError } from "@/lib/domain/dependances";

export async function PATCH(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const row = await tachesRepository.toggleFait(id);
    return NextResponse.json(row);
  } catch (error) {
    if (error instanceof DependanceError) return NextResponse.json({ error: error.message }, { status: 409 });
    throw error;
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await tachesRepository.delete(id);
  return NextResponse.json({ ok: true });
}
