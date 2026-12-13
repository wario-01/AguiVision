-- Máximo de personas conectadas a la vez en cada transmisión (lo reporta el contador "viendo ahora").
alter table public.live_streams add column if not exists peak_viewers integer not null default 0;
