-- Jugadores, partidas y ranking de Monstruos del Clóset y Tercia.
-- Un solo proyecto de Supabase sirve a los dos juegos. Se ejecuta completo en SQL Editor;
-- se puede volver a ejecutar sin perder datos (también actualiza una instalación anterior).
-- En Authentication → Sign In / Providers: «Allow anonymous sign-ins» activado y, en Email,
-- «Confirm email» desactivado (las cuentas usan nombre y contraseña, no un correo real).

-- Jugadores: uno por cuenta.
create table if not exists public.jugadores (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null check (nombre = btrim(nombre) and char_length(nombre) between 2 and 16 and nombre !~ '[<>]'),
  creado timestamptz not null default now()
);
create unique index if not exists jugadores_nombre_unico on public.jugadores (lower(nombre));

-- Partidas terminadas. Todos los que jugaron guardan una copia y la sube el primero que tenga
-- cuenta; los demás apartan su asiento con reclamar_asiento. «repeticion» guarda lo necesario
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
  repeticion jsonb not null
);
-- una partida se guarda una sola vez, la suba quien la suba (antes era una por quien registraba)
alter table public.partidas drop constraint if exists partidas_registro_clave_key;
create unique index if not exists partidas_juego_clave on public.partidas (juego, clave);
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
  -- quien la sube tiene que haber jugado
  if not exists (select 1 from jsonb_array_elements(new.jugadores) e where e->>'usuario' = new.registro::text and e->>'tipo' is distinct from 'compu') then
    raise exception 'Solo quien jugó la partida la puede guardar';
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

-- Reglas: cada quien ve su jugador y los demás; las partidas, solo quienes jugaron.
alter table public.jugadores enable row level security;
alter table public.partidas enable row level security;

drop policy if exists "jugadores: leer" on public.jugadores;
drop policy if exists "jugadores: crear el propio" on public.jugadores;
drop policy if exists "jugadores: cambiar el propio" on public.jugadores;
create policy "jugadores: leer" on public.jugadores for select to authenticated using (true);
create policy "jugadores: crear el propio" on public.jugadores for insert to authenticated with check (id = auth.uid());
create policy "jugadores: cambiar el propio" on public.jugadores for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "partidas: leer" on public.partidas;
drop policy if exists "partidas: leer las mías" on public.partidas;
drop policy if exists "partidas: registrar" on public.partidas;
drop policy if exists "partidas: borrar las propias" on public.partidas;
create policy "partidas: leer las mías" on public.partidas for select to authenticated
  using (registro = auth.uid() or jugadores @> jsonb_build_array(jsonb_build_object('usuario', auth.uid()::text)));
create policy "partidas: registrar" on public.partidas for insert to authenticated with check (registro = auth.uid());
create policy "partidas: borrar las propias" on public.partidas for delete to authenticated using (registro = auth.uid());

-- permisos explícitos: funcionan aunque el proyecto no dé acceso automático a las tablas nuevas
revoke all on public.jugadores, public.partidas from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select, insert on public.jugadores to authenticated;
-- del jugador solo se cambia el nombre, nunca el id
grant update (nombre) on public.jugadores to authenticated;
-- las partidas no se modifican: se registran, se leen y quien las registró las puede borrar
grant select, insert, delete on public.partidas to authenticated;

-- Quien jugó una partida que ya subió otro aparta su asiento (si estaba libre y no era la computadora).
create or replace function public.reclamar_asiento(p_juego text, p_clave text, p_asiento int)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  p public.partidas;
  yo text := auth.uid()::text;
begin
  if yo is null or not exists (select 1 from jugadores where id = auth.uid()) then return false; end if;
  select * into p from partidas where juego = p_juego and clave = p_clave for update;
  if not found then return false; end if;
  if p.jugadores @> jsonb_build_array(jsonb_build_object('usuario', yo)) then return true; end if;
  if p_asiento < 0 or p_asiento >= jsonb_array_length(p.jugadores)
     or p.jugadores->p_asiento->>'usuario' is not null
     or p.jugadores->p_asiento->>'tipo' = 'compu' then return false; end if;
  update partidas
     set jugadores = jsonb_set(jugadores, array[p_asiento::text, 'usuario'], to_jsonb(yo)),
         ganador_usuario = case when ganador = p_asiento then auth.uid() else ganador_usuario end
   where id = p.id;
  return true;
end $$;
revoke execute on function public.reclamar_asiento(text, text, int) from public, anon;
grant execute on function public.reclamar_asiento(text, text, int) to authenticated;

-- Ranking por juego, público: partidas jugadas y ganadas por cada jugador.
drop view if exists public.ranking;
create or replace function public.ranking(p_juego text)
returns table (jugador uuid, nombre text, victorias bigint, partidas bigint, victorias_en_linea bigint, ultima timestamptz)
language sql stable security definer set search_path = public as $$
  select j.id, j.nombre,
         count(*) filter (where p.ganador_usuario = j.id),
         count(*),
         count(*) filter (where p.en_linea and p.ganador_usuario = j.id),
         max(p.jugada)
    from partidas p
    join jugadores j on p.jugadores @> jsonb_build_array(jsonb_build_object('usuario', j.id::text))
   where p.juego = p_juego
   group by j.id, j.nombre
   order by 3 desc, 4 asc, 2
   limit 100;
$$;
revoke execute on function public.ranking(text) from public;
grant execute on function public.ranking(text) to anon, authenticated;

-- Para crear cuenta: ¿el nombre está libre? (sin distinguir mayúsculas)
create or replace function public.nombre_disponible(p_nombre text)
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from jugadores where lower(nombre) = lower(btrim(p_nombre)));
$$;
revoke execute on function public.nombre_disponible(text) from public;
grant execute on function public.nombre_disponible(text) to anon, authenticated;

-- Partidas en las que jugué, sin la repetición.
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
