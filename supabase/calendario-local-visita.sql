-- Local / visitante en los partidos del calendario.
-- 'home' = jugamos en casa (local), 'away' = visitantes, vacío = sin definir.
alter table public.events
  add column if not exists home_away text
  check (home_away in ('home', 'away'));
