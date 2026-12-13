// app/[teamSlug]/jugador/[playerId]/informe/page.tsx
//
// El informe oficial del jugador como página propia (solo el informe, sin menú). Sirve para
// imprimir o guardar en PDF desde cualquier navegador, incluido iPad/iPhone con Compartir → Imprimir,
// aunque el botón "Descargar PDF" del perfil no responda.

import Link from "next/link";
import { notFound } from "next/navigation";
import PrintButton from "@/components/PrintButton";
import PlayerReportPrint from "@/components/PlayerReportPrint";
import { getPlayerAttendance } from "@/lib/data-asistencia";
import { getTeamBySlug } from "@/lib/data";
import {
  getPlayerProfile,
  getLatestFormativeSnapshot,
  getLatestFormativeBreakdown,
  getPlayerCycleMessage,
  getPhysicalEvalEnabled,
  getPhysicalMetrics,
  getPhysicalResultsForPlayer,
  getPhysicalTeamAverages,
} from "@/lib/data-evaluaciones";

export default async function InformeJugadorPage({
  params,
}: {
  params: { teamSlug: string; playerId: string };
}) {
  const team = await getTeamBySlug(params.teamSlug);
  if (!team) notFound();
  if (team.role !== "coach" && team.role !== "assistant") notFound();

  const player = await getPlayerProfile(params.playerId);
  if (!player || player.team_id !== team.id) notFound();

  const physicalEnabled = await getPhysicalEvalEnabled(team.id);
  const attYear = new Date().getFullYear();

  const [attendance, snapshot, breakdown, metrics] = await Promise.all([
    getPlayerAttendance(player.id, attYear),
    getLatestFormativeSnapshot(player.id, team.id),
    getLatestFormativeBreakdown(player.id, team.id),
    physicalEnabled ? getPhysicalMetrics(team.id) : Promise.resolve([]),
  ]);
  const historial = physicalEnabled ? await getPhysicalResultsForPlayer(player.id) : {};
  const teamAverages =
    physicalEnabled && metrics.length > 0 ? await getPhysicalTeamAverages(team.id, metrics.map((m) => m.id)) : {};
  const coachMessage = breakdown ? await getPlayerCycleMessage(player.id, breakdown.cycleId) : null;

  return (
    <div className="min-h-screen bg-white">
      <div className="no-print bg-[#003C71] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs leading-snug max-w-xl">
          <b>Informe de {player.full_name}.</b> Para guardarlo en PDF: toca <b>Imprimir</b>. En iPad o iPhone también puedes
          usar Compartir → Imprimir y, en la vista previa, separar dos dedos para ampliarla y guardar el PDF.
        </div>
        <div className="flex items-center gap-4">
          <Link href={`/${team.slug}/jugador/${player.id}`} className="text-xs font-bold text-[#F9E547] hover:underline">
            Volver al perfil
          </Link>
          <PrintButton label="Imprimir" />
        </div>
      </div>
      <div className="max-w-[8.5in] mx-auto px-6 py-6">
        <PlayerReportPrint
          screen
          teamName={team.name}
          playerName={player.full_name}
          jerseyNumber={player.jersey_number ?? null}
          position={player.position ?? null}
          photoUrl={player.photo_url ?? null}
          attendance={attendance}
          attYear={attYear}
          cycleName={snapshot?.cycleName ?? null}
          areas={snapshot?.areas ?? null}
          metrics={metrics.map((m) => ({ id: m.id, nombre: m.nombre, unidad: m.unidad }))}
          historial={historial}
          teamAverages={teamAverages}
          breakdown={breakdown}
          message={coachMessage}
        />
      </div>
    </div>
  );
}
