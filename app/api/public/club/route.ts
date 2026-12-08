import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clubParts } from "@/lib/tz";
import { isR2Configured, r2ViewUrl } from "@/lib/r2";

// GET /api/public/club
// Datos PÚBLICOS para el sitio web del club (NidoAustin.com):
//   - live:     transmisiones que están en vivo ahora (para el aviso "EN VIVO")
//   - upcoming: próximos partidos y torneos del calendario
//   - results:  últimos marcadores capturados en el año (solo del equipo)
//   - records:  récord del año por categoría (G-E-P, goles a favor/en contra)
//   - photos:   fotos que el cuerpo técnico marcó "Mostrar en el sitio" (30 días);
//               enlaces temporales de 1 h, solo de esas fotos
//
// Solo devuelve campos que ya son públicos o no identifican a nadie:
// categoría, rival, liga, cancha, hora, local/visitante y el link a /en-vivo/<id> (que ya es
// una página pública). NUNCA devuelve notas, entrenamientos, jugadores,
// highlights, estadísticas individuales ni datos de familias.
//
// La respuesta se guarda 60 s en la CDN de Vercel, así que aunque muchas
// personas abran el sitio a la vez, la base de datos se consulta como
// máximo una vez por minuto.

export const dynamic = "force-dynamic";

const CORS = {
  "Access-Control-Allow-Origin": "*", // datos públicos y de solo lectura
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
const CACHE = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" };

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(req: Request) {
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ live: [], upcoming: [], results: [], records: [], photos: [] }, { headers: { ...CORS, ...CACHE } });
  }

  const origin = new URL(req.url).origin;
  // Mostrar también un partido que empezó hace menos de 2 h (sigue "hoy").
  const from = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

  const [liveRes, eventsRes] = await Promise.all([
    admin
      .from("live_streams")
      .select("id, title, started_at, teams!inner(age_category, active)")
      .eq("status", "live")
      .eq("teams.active", true)
      .order("started_at", { ascending: false })
      .limit(6),
    admin
      .from("events")
      // "*" para que funcione exista o no cada columna nueva (cancelled, home_away...);
      // abajo solo se devuelven los campos públicos.
      .select("*, teams!inner(age_category, active)")
      .in("type", ["game", "tournament"])
      .eq("teams.active", true)
      .gte("start_at", from)
      .order("start_at", { ascending: true })
      .limit(60),
  ]);

  // Si todavía no existe la columna "cancelled" (SQL sin correr), se pide sin ella.
  let eventRows: any[] = eventsRes.data ?? [];
  if (eventsRes.error) {
    const retry = await admin
      .from("events")
      .select("id, type, title, opponent, opponent_logo_url, league, location, start_at, end_at, teams!inner(age_category, active)")
      .in("type", ["game", "tournament"])
      .eq("teams.active", true)
      .gte("start_at", from)
      .order("start_at", { ascending: true })
      .limit(60);
    eventRows = retry.data ?? [];
  }

  const live = (liveRes.data ?? []).map((s: any) => ({
    id: s.id,
    category: s.teams?.age_category ?? null,
    title: s.title,
    started_at: s.started_at,
    watch_url: `${origin}/en-vivo/${s.id}`,
  }));

  // Torneos con juegos: en el sitio se muestran SOLO los juegos, cada uno con
  // el nombre del torneo (event_name) y la dirección del torneo (venue).
  // El torneo "padre" se oculta si tiene juegos; si no tiene, se muestra solo.
  const active = eventRows.filter((e: any) => !e.cancelled);
  const parentIds = Array.from(new Set(active.map((e: any) => e.parent_event_id).filter(Boolean)));
  const tournIds = active.filter((e: any) => e.type === "tournament").map((e: any) => e.id);
  const parents = new Map<string, { title: string | null; location: string | null; league: string | null; logo: string | null }>();
  const withGames = new Set<string>();
  if (parentIds.length) {
    const { data: ps } = await admin.from("events").select("id, title, location, league, opponent_logo_url").in("id", parentIds);
    for (const x of ps ?? []) parents.set(x.id, { title: x.title, location: x.location, league: x.league, logo: x.opponent_logo_url ?? null });
  }
  if (tournIds.length) {
    const { data: kids } = await admin
      .from("events")
      .select("parent_event_id, cancelled")
      .in("parent_event_id", tournIds);
    for (const k of kids ?? []) if (!k.cancelled) withGames.add(k.parent_event_id);
  }

  const upcoming = active
    .filter((e: any) => !(e.type === "tournament" && withGames.has(e.id)))
    .slice(0, 30)
    .map((e: any) => {
      const parent = e.parent_event_id ? parents.get(e.parent_event_id) : undefined;
      return {
        id: e.id,
        type: e.type,
        category: e.teams?.age_category ?? null,
        title: e.title,
        opponent: e.opponent,
        opponent_logo_url: e.opponent_logo_url,
        league: e.league || parent?.league || null,
        location: e.location || parent?.location || null, // cancha del juego
        event_name: parent?.title ?? null,                // nombre del torneo
        event_logo_url: parent?.logo ?? null,             // logo del torneo (para los gráficos de compartir)
        venue: parent?.location && parent.location !== e.location ? parent.location : null, // dirección del torneo
        start_at: e.start_at,
        end_at: e.end_at,
        home_away: e.home_away ?? null,                   // "home" = local, "away" = visitante
      };
    });

  // ---- Resultados del año (mismo criterio que el Perfil del equipo: año calendario del club).
  // Solo marcador del EQUIPO; game_stats (jugadores) nunca se lee aquí.
  const year = clubParts(new Date()).year;
  const yearStart = new Date(Date.UTC(year, 0, 1)).toISOString();
  const { data: resRows } = await admin
    .from("game_results")
    .select("goals_for, goals_against, events!inner(*, teams!inner(age_category, active))")
    .gte("events.start_at", yearStart)
    .eq("events.teams.active", true);

  const played = (resRows ?? [])
    .filter((r: any) => r.goals_for != null && r.goals_against != null && r.events)
    .map((r: any) => ({
      id: r.events.id,
      category: r.events.teams?.age_category ?? null,
      opponent: r.events.opponent,
      opponent_logo_url: r.events.opponent_logo_url,
      title: r.events.title,
      league: r.events.league,
      start_at: r.events.start_at,
      home_away: r.events.home_away ?? null,
      goals_for: r.goals_for as number,
      goals_against: r.goals_against as number,
      outcome: r.goals_for > r.goals_against ? "W" : r.goals_for < r.goals_against ? "L" : "D",
    }))
    .sort((a: any, b: any) => (a.start_at < b.start_at ? 1 : -1));

  const results = played.slice(0, 12);

  const byCat = new Map<string, { category: string; played: number; wins: number; draws: number; losses: number; goals_for: number; goals_against: number }>();
  for (const g of played) {
    if (!g.category) continue;
    const r = byCat.get(g.category) ?? { category: g.category, played: 0, wins: 0, draws: 0, losses: 0, goals_for: 0, goals_against: 0 };
    r.played++;
    if (g.outcome === "W") r.wins++; else if (g.outcome === "L") r.losses++; else r.draws++;
    r.goals_for += g.goals_for;
    r.goals_against += g.goals_against;
    byCat.set(g.category, r);
  }
  const records = Array.from(byCat.values()).map((r) => ({ ...r, year }));

  // ---- Fotos publicadas en el sitio (solo fotos, nunca videos ni nombres de archivo)
  let photos: { id: string; category: string | null; url: string; thumb_url: string }[] = [];
  if (isR2Configured) {
    const { data: ph } = await admin
      .from("photos")
      .select("id, r2_key, thumb_key, kind, web_until, teams!inner(age_category, active)")
      .gt("web_until", new Date().toISOString())
      .eq("kind", "photo")
      .eq("teams.active", true)
      .order("web_until", { ascending: false })
      .limit(60);
    photos = (ph ?? []).map((x: any) => ({
      id: x.id,
      category: x.teams?.age_category ?? null,
      url: r2ViewUrl(x.r2_key),
      thumb_url: r2ViewUrl(x.thumb_key),
    }));
  }

  return NextResponse.json({ live, upcoming, results, records, photos }, { headers: { ...CORS, ...CACHE } });
}
