// app/api/live-streams/pico/route.ts
//
// Guarda el MÁXIMO de personas que estuvieron viendo una transmisión al mismo tiempo.
// Lo llama el contador "viendo ahora" de la pantalla pública (sin sesión) cada vez que supera
// su propio máximo. Solo sube el número, nunca lo baja, y es aproximado: cualquiera con el link
// podría mandar un número falso, por eso se limita a un tope razonable.

import { NextRequest, NextResponse } from "next/server";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_REASONABLE = 2000;

export async function POST(req: NextRequest) {
  if (!isAdminConfigured) return NextResponse.json({ ok: false }, { status: 200 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ ok: false }, { status: 200 });

  let body: { streamId?: string; count?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const count = Math.floor(Number(body.count));
  if (typeof body.streamId !== "string" || !UUID.test(body.streamId) || !Number.isFinite(count) || count < 1) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  // Solo sube: el update solo aplica si el nuevo número es mayor al guardado.
  const { error } = await admin
    .from("live_streams")
    .update({ peak_viewers: Math.min(count, MAX_REASONABLE) })
    .eq("id", body.streamId)
    .lt("peak_viewers", Math.min(count, MAX_REASONABLE));
  if (error) {
    console.error("Error guardando pico de espectadores", error);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
  return NextResponse.json({ ok: true });
}
