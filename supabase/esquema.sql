-- Jugadores, partidas y ranking de Monstruos del Clóset y Tercia.
-- Un solo proyecto de Supabase sirve a los dos juegos. Se ejecuta completo en SQL Editor;
-- se puede volver a ejecutar sin perder datos.

-- Jugadores: uno por cuenta (anónima o, más adelante, con correo o Google).
create table if not exists public.jugadores (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null check (nombre = btrim(nombre) and char_length(nombre) between 2 and 16 and nombre !~ '[<>]'),
  creado timestamptz not null default now()
);
create unique index if not exists jugadores_nombre_unico on public.jugadores (lower(nombre));

-- Partidas terminadas. Solo las registra el anfitrión (o quien jugó contra la computadora);
-- cada asiento lleva el id del jugador si tenía cuenta. «repeticion» guarda lo necesario
-- para volver a jugarla paso a paso: el reparto (o la semilla) y la lista de jugadas.
create table if not exists public.partidas (
  id uuid primary key default gen_random_uuid(),
  juego text not null check (juego in ('monstruos', 'tercia')),
  clave text not null check (char_length(clave) between 4 and 40),
  registro uuid not null default auth.uid() references public.jugadores(id) on delete cascade,
  jugada timestamptz not null,
  creada timestamptz not null default now(),
  en_linea boolean not null default false,
  modo text check (char_length(modo) <= 20),
  jugadores jsonb not null check (jsonb_typeof(jugadores) = 'array' and jsonb_array_length(jugadores) between 2 and 6),
  ganador smallint not null,
  ganador_usuario uuid references public.jugadores(id) on delete set null,
  turnos integer not null check (turnos >= 0),
  duracion_s integer check (duracion_s >= 0),
  repeticion jsonb not null,
  unique (registro, clave)
);
create index if not exists partidas_jugadores on public.partidas using gin (jugadores jsonb_path_ops);
create index if not exists partidas_juego_fecha on public.partidas (juego, jugada desc);

-- Revisa cada partida antes de guardarla: quién la registra, el ganador y los asientos.
create or replace function public.partidas_validar() returns trigger
language plpgsql set search_path = public as $$
declare
  n int := jsonb_array_length(new.jugadores);
  u text;
begin
  new.registro := auth.uid();
  new.creada := now();
  if new.registro is null then raise exception 'Se necesita una sesión para guardar partidas'; end if;
  if new.ganador < 0 or new.ganador >= n then raise exception 'El ganador no está en la mesa'; end if;
  if pg_column_size(new.repeticion) > 200000 then raise exception 'La repetición es demasiado grande'; end if;
  if new.jugada > now() + interval '1 hour' then new.jugada := now(); end if;
  if exists (
    select 1 from jsonb_array_elements(new.jugadores) e
    where jsonb_typeof(e) <> 'object'
       or char_length(coalesce(e->>'nombre', '')) not between 1 and 24
       or (e->>'usuario' is not null and e->>'usuario' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
  ) then raise exception 'Asientos con formato incorrecto'; end if;
  if (select count(e->>'usuario') - count(distinct e->>'usuario') from jsonb_array_elements(new.jugadores) e) > 0 then
    raise exception 'Un jugador aparece en dos asientos';
  end if;
  -- quien registra siempre es el asiento 0
  if new.jugadores->0->>'usuario' is distinct from new.registro::text then
    raise exception 'El asiento 0 debe ser quien registra la partida';
  end if;
  -- se quitan los ids que no son jugadores
  select jsonb_agg(case when e->>'usuario' is not null and not exists (select 1 from jugadores j where j.id::text = e->>'usuario')
                        then e - 'usuario' else e end order by o)
    into new.jugadores
    from jsonb_array_elements(new.jugadores) with ordinality as t(e, o);
  u := new.jugadores->new.ganador->>'usuario';
  new.ganador_usuario := case when u is not null then u::uuid end;
  return new;
end $$;

drop trigger if exists partidas_validar on public.partidas;
create trigger partidas_validar before insert on public.partidas
  for each row execute function public.partidas_validar();

-- Reglas: cualquier jugador con sesión lee; cada quien crea y cambia solo lo suyo.
alter table public.jugadores enable row level security;
alter table public.partidas enable row level security;

drop policy if exists "jugadores: leer" on public.jugadores;
drop policy if exists "jugadores: crear el propio" on public.jugadores;
drop policy if exists "jugadores: cambiar el propio" on public.jugadores;
create policy "jugadores: leer" on public.jugadores for select to authenticated using (true);
create policy "jugadores: crear el propio" on public.jugadores for insert to authenticated with check (id = auth.uid());
create policy "jugadores: cambiar el propio" on public.jugadores for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "partidas: leer" on public.partidas;
drop policy if exists "partidas: registrar" on public.partidas;
drop policy if exists "partidas: borrar las propias" on public.partidas;
create policy "partidas: leer" on public.partidas for select to authenticated using (true);
create policy "partidas: registrar" on public.partidas for insert to authenticated with check (registro = auth.uid());
create policy "partidas: borrar las propias" on public.partidas for delete to authenticated using (registro = auth.uid());

-- permisos explícitos: funcionan aunque el proyecto no dé acceso automático a las tablas nuevas
revoke all on public.jugadores, public.partidas from anon, authenticated;
grant usage on schema public to authenticated;
grant select, insert on public.jugadores to authenticated;
-- del jugador solo se cambia el nombre, nunca el id
grant update (nombre) on public.jugadores to authenticated;
-- las partidas no se modifican: se registran, se leen y quien las registró las puede borrar
grant select, insert, delete on public.partidas to authenticated;

-- Ranking por juego: partidas jugadas y ganadas por cada jugador con cuenta.
create or replace view public.ranking with (security_invoker = true) as
select p.juego,
       j.id as jugador,
       j.nombre,
       count(*) filter (where p.ganador_usuario = j.id) as victorias,
       count(*) as partidas,
       count(*) filter (where p.en_linea) as en_linea,
       count(*) filter (where p.en_linea and p.ganador_usuario = j.id) as victorias_en_linea,
       max(p.jugada) as ultima
  from public.partidas p
  join public.jugadores j on p.jugadores @> jsonb_build_array(jsonb_build_object('usuario', j.id::text))
 group by p.juego, j.id, j.nombre;

revoke all on public.ranking from anon;
grant select on public.ranking to authenticated;

-- Partidas en las que jugué (también las que registró otro anfitrión), sin la repetición.
create or replace function public.mis_partidas(p_juego text, p_limite int default 50)
returns table (id uuid, juego text, clave text, registro uuid, jugada timestamptz, en_linea boolean, modo text,
               jugadores jsonb, ganador smallint, turnos int, duracion_s int)
language sql stable set search_path = public as $$
  select id, juego, clave, registro, jugada, en_linea, modo, jugadores, ganador, turnos, duracion_s
    from public.partidas
   where juego = p_juego
     and jugadores @> jsonb_build_array(jsonb_build_object('usuario', auth.uid()::text))
   order by jugada desc
   limit least(greatest(coalesce(p_limite, 50), 1), 200);
$$;
revoke execute on function public.mis_partidas(text, int) from public, anon;
grant execute on function public.mis_partidas(text, int) to authenticated;
