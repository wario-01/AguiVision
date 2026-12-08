// Local / visitante de un partido. null = no se ha definido (o cancha neutral).
export type HomeAway = "home" | "away" | null;

export function asHomeAway(v: unknown): HomeAway {
  return v === "home" || v === "away" ? v : null;
}

// "Nido vs Rival" si somos locales; "Rival vs Nido" si somos visitantes.
export function matchupTitle(teamName: string, opponent: string | null | undefined, ha: HomeAway | string | null | undefined) {
  const opp = opponent || "?";
  return ha === "away" ? `${opp} vs ${teamName}` : `${teamName} vs ${opp}`;
}
