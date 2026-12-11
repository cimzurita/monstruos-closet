-- Jugadores, partidas, ranking, Elo por temporadas y amigos de Monstruos del Clóset, Tercia y Tuercas.
-- Un solo proyecto de Supabase sirve a los tres juegos. Se ejecuta completo en SQL Editor;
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
-- Avatar de cuerpo completo (la «receta» que dibuja avatar.js). Lo valida el cliente; aquí solo forma y tamaño.
alter table public.jugadores add column if not exists avatar jsonb;
alter table public.jugadores drop constraint if exists jugadores_avatar_valido;
alter table public.jugadores add constraint jugadores_avatar_valido
  check (avatar is null or (jsonb_typeof(avatar) = 'object' and octet_length(avatar::text) <= 4000));

-- Partidas terminadas. Todos los que jugaron guardan una copia y la sube el primero que tenga
-- cuenta; los demás apartan su asiento con reclamar_asiento. «repeticion» guarda lo necesario
-- para volver a jugarla paso a paso: el reparto (o la semilla) y la lista de jugadas.
create table if not exists public.partidas (
  id uuid primary key default gen_random_uuid(),
  juego text not null check (juego in ('monstruos', 'tercia', 'tuercas')),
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

-- Hazañas de un asiento para los logros: {clave: veces}, hasta 40 claves cortas y números enteros de 0 a 99.
create or replace function public.hazanas_validas(h jsonb) returns boolean
language plpgsql immutable set search_path = public as $$
begin
  if jsonb_typeof(h) <> 'object' then return false; end if;
  if (select count(*) from jsonb_each(h)) > 40 then return false; end if;
  return not exists (select 1 from jsonb_each(h) x
                      where x.key !~ '^[a-z0-9]{1,12}$' or jsonb_typeof(x.value) <> 'number'
                         or (x.value)::text !~ '^[0-9]{1,2}$');
end $$;
-- la usa la revisión de partidas, que corre como quien guarda
revoke execute on function public.hazanas_validas(jsonb) from public, anon;
grant execute on function public.hazanas_validas(jsonb) to authenticated;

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
  -- se quitan los ids que no son jugadores y las hazañas que no tienen el formato
  select jsonb_agg(case when e->>'usuario' is not null and not exists (select 1 from jugadores j where j.id::text = e->>'usuario')
                        then e - 'usuario' else e end order by o)
    into new.jugadores
    from (select o, case when e ? 'hazanas' and not hazanas_validas(e->'hazanas') then e - 'hazanas' else e end as e
            from jsonb_array_elements(new.jugadores) with ordinality as t(e, o)) t;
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
grant update (nombre, avatar) on public.jugadores to authenticated;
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

-- Avatares de varios jugadores (ranking, amigos, salas), públicos como el ranking. Hasta 100 por llamada.
create or replace function public.avatares(p_ids uuid[])
returns table (jugador uuid, avatar jsonb)
language sql stable security definer set search_path = public as $$
  select j.id, j.avatar from jugadores j where j.id = any (p_ids[1:100]) and j.avatar is not null;
$$;
revoke execute on function public.avatares(uuid[]) from public;
grant execute on function public.avatares(uuid[]) to anon, authenticated;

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

-- ===================== Amigos y quién está en línea =====================
-- Sirven a los dos juegos. Las tablas no se leen directo: todo pasa por las funciones de abajo,
-- que solo enseñan a cada quien sus amigos, sus solicitudes y dónde juegan sus amigos.

-- Último latido de cada jugador: en qué juego está y, si está en una sala, su código.
create table if not exists public.presencia (
  jugador uuid primary key references public.jugadores(id) on delete cascade,
  visto timestamptz not null default now(),
  activo boolean not null default true,
  juego text check (juego in ('monstruos', 'tercia', 'tuercas')),
  sala text check (sala ~ '^[A-Z]{4}$')
);

-- Una fila por pareja: «de» pidió la amistad a «para»; aceptada cuando «para» dice que sí.
create table if not exists public.amistades (
  de uuid not null references public.jugadores(id) on delete cascade,
  para uuid not null references public.jugadores(id) on delete cascade,
  aceptada boolean not null default false,
  creada timestamptz not null default now(),
  primary key (de, para),
  check (de <> para)
);
create unique index if not exists amistades_pareja on public.amistades (least(de, para), greatest(de, para));
create index if not exists amistades_para on public.amistades (para);

-- Buzón: avisos para cada jugador. «solicitud» (alguien quiere ser tu amigo), «aceptada» (aceptó la tuya)
-- e «invitacion» (te invita a su sala). Uno por pareja y tipo: uno nuevo reemplaza al anterior.
-- «entregado»: ya salió el aviso emergente; «leido»: ya abrió el buzón.
create table if not exists public.avisos (
  id bigint generated always as identity primary key,
  para uuid not null references public.jugadores(id) on delete cascade,
  de uuid not null references public.jugadores(id) on delete cascade,
  tipo text not null check (tipo in ('solicitud', 'aceptada', 'invitacion')),
  juego text check (juego in ('monstruos', 'tercia', 'tuercas')),
  sala text check (sala ~ '^[A-Z]{4}$'),
  creada timestamptz not null default now(),
  entregado boolean not null default false,
  leido boolean not null default false
);
create unique index if not exists avisos_pareja_tipo on public.avisos (para, de, tipo);
-- la primera versión de los amigos entregaba las invitaciones en otra tabla; ahora van en el buzón
drop table if exists public.invitaciones;

-- Los juegos que acepta el servidor. En una instalación anterior las tablas ya existen con la lista vieja:
-- se quita la restricción de «juego» que tengan (sea cual sea su nombre) y se pone la de ahora.
do $$
declare
  t text;
  c record;
begin
  foreach t in array array['partidas', 'presencia', 'avisos'] loop
    for c in select conname from pg_constraint
              where conrelid = ('public.' || t)::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%juego%'
    loop
      execute format('alter table public.%I drop constraint %I', t, c.conname);
    end loop;
    execute format('alter table public.%I add constraint %I check (juego in (%L, %L, %L))', t, t || '_juego_valido', 'monstruos', 'tercia', 'tuercas');
  end loop;
end $$;

alter table public.presencia enable row level security;
alter table public.amistades enable row level security;
alter table public.avisos enable row level security;
revoke all on public.presencia, public.amistades, public.avisos from anon, authenticated;

-- las solicitudes que ya estaban pendientes también llegan al buzón
insert into public.avisos (para, de, tipo, creada)
select a.para, a.de, 'solicitud', a.creada from public.amistades a where not a.aceptada
on conflict (para, de, tipo) do nothing;

create or replace function public.dejar_aviso(p_para uuid, p_de uuid, p_tipo text, p_juego text default null, p_sala text default null)
returns void language sql security definer set search_path = public as $$
  insert into avisos (para, de, tipo, juego, sala) values (p_para, p_de, p_tipo, p_juego, p_sala)
  on conflict (para, de, tipo) do update set juego = excluded.juego, sala = excluded.sala, creada = now(), entregado = false, leido = false;
$$;
revoke execute on function public.dejar_aviso(uuid, uuid, text, text, text) from public, anon, authenticated;

create or replace function public.es_amigo(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from amistades where aceptada and ((de = a and para = b) or (de = b and para = a)));
$$;
revoke execute on function public.es_amigo(uuid, uuid) from public, anon, authenticated;

-- Cada juego lo llama cada 45 s mientras está abierto (y con p_activo = false al cerrarse).
-- Devuelve cuántos amigos están en línea, cuántas solicitudes esperan, cuántos avisos sin leer hay en el
-- buzón y los avisos que todavía no se mostraron («nuevos»; «invitaciones» es para la versión anterior).
create or replace function public.latido(p_juego text, p_sala text default null, p_activo boolean default true)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  s text := upper(btrim(coalesce(p_sala, '')));
  nuevos jsonb;
begin
  if yo is null or not exists (select 1 from jugadores where id = yo) then return null; end if;
  if p_juego not in ('monstruos', 'tercia', 'tuercas') then p_juego := null; end if;
  if s !~ '^[A-Z]{4}$' then s := null; end if;
  insert into presencia (jugador, visto, activo, juego, sala)
  values (yo, now(), coalesce(p_activo, true), p_juego, s)
  on conflict (jugador) do update set visto = excluded.visto, activo = excluded.activo, juego = excluded.juego, sala = excluded.sala;
  if not coalesce(p_activo, true) then return null; end if;
  delete from avisos where para = yo and tipo <> 'solicitud' and creada < now() - interval '30 days';
  with b as (update avisos v set entregado = true where v.para = yo and not v.entregado returning v.id, v.tipo, v.de, v.juego, v.sala, v.creada)
  select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'tipo', b.tipo, 'de', j.nombre, 'de_id', b.de, 'juego', b.juego, 'sala', b.sala, 'creada', b.creada) order by b.creada), '[]'::jsonb)
    into nuevos
    from b join jugadores j on j.id = b.de
   where b.tipo <> 'invitacion' or b.creada > now() - interval '10 minutes';
  return jsonb_build_object(
    'en_linea', (select count(*) from amistades a join presencia p on p.jugador = case when a.de = yo then a.para else a.de end
                  where a.aceptada and (a.de = yo or a.para = yo) and p.activo and p.visto > now() - interval '90 seconds'),
    'solicitudes', (select count(*) from amistades where para = yo and not aceptada),
    'buzon', (select count(*) from avisos where para = yo and not leido),
    'nuevos', nuevos,
    'invitaciones', coalesce((select jsonb_agg(x) from jsonb_array_elements(nuevos) x where x->>'tipo' = 'invitacion'), '[]'::jsonb));
end $$;
revoke execute on function public.latido(text, text, boolean) from public, anon;
grant execute on function public.latido(text, text, boolean) to authenticated;

-- Mis amigos y solicitudes. Dónde juega cada quien solo se ve entre amigos.
create or replace function public.mis_amigos()
returns table (jugador uuid, nombre text, relacion text, en_linea boolean, juego text, sala text, visto timestamptz)
language sql stable security definer set search_path = public as $$
  with r as (
    select j.id, j.nombre, a.aceptada,
           case when a.aceptada then 'amigo' when a.de = auth.uid() then 'enviada' else 'recibida' end as relacion,
           coalesce(a.aceptada and p.activo and p.visto > now() - interval '90 seconds', false) as en_linea,
           p.juego, p.sala, p.visto
      from amistades a
      join jugadores j on j.id = case when a.de = auth.uid() then a.para else a.de end
      left join presencia p on p.jugador = j.id
     where a.de = auth.uid() or a.para = auth.uid()
  )
  select id, nombre, relacion, en_linea,
         case when en_linea then juego end, case when en_linea then sala end,
         case when aceptada then visto end
    from r
   order by case relacion when 'recibida' then 0 when 'amigo' then 1 else 2 end, en_linea desc, lower(nombre);
$$;
revoke execute on function public.mis_amigos() from public, anon;
grant execute on function public.mis_amigos() to authenticated;

-- Pedir amistad por nombre exacto (sin distinguir mayúsculas). Si el otro ya me la había pedido, queda aceptada.
-- Responde: enviada, aceptada, ya_amigos, pendiente, no_existe, tu_mismo o limite.
create or replace function public.solicitar_amistad(p_nombre text)
returns text language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  otro uuid;
  a public.amistades;
begin
  if yo is null or not exists (select 1 from jugadores where id = yo) then return 'no_existe'; end if;
  select id into otro from jugadores where lower(nombre) = lower(btrim(coalesce(p_nombre, '')));
  if otro is null then return 'no_existe'; end if;
  if otro = yo then return 'tu_mismo'; end if;
  select * into a from amistades where (de = yo and para = otro) or (de = otro and para = yo) for update;
  if found then
    if a.aceptada then return 'ya_amigos'; end if;
    if a.de = otro then
      update amistades set aceptada = true where de = otro and para = yo;
      delete from avisos where para = yo and de = otro and tipo = 'solicitud';
      perform dejar_aviso(otro, yo, 'aceptada');
      return 'aceptada';
    end if;
    return 'pendiente';
  end if;
  if (select count(*) from amistades where de = yo and not aceptada) >= 30 then return 'limite'; end if;
  insert into amistades (de, para) values (yo, otro);
  perform dejar_aviso(otro, yo, 'solicitud');
  return 'enviada';
exception when unique_violation then return 'pendiente';
end $$;
revoke execute on function public.solicitar_amistad(text) from public, anon;
grant execute on function public.solicitar_amistad(text) to authenticated;

-- Aceptar o rechazar una solicitud que me llegó.
create or replace function public.responder_amistad(p_jugador uuid, p_aceptar boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  if p_aceptar then
    update amistades set aceptada = true where de = p_jugador and para = auth.uid() and not aceptada;
  else
    delete from amistades where de = p_jugador and para = auth.uid() and not aceptada;
  end if;
  ok := found;
  if ok then
    delete from avisos where para = auth.uid() and de = p_jugador and tipo = 'solicitud';
    if p_aceptar then perform dejar_aviso(p_jugador, auth.uid(), 'aceptada'); end if;
  end if;
  return ok;
end $$;
revoke execute on function public.responder_amistad(uuid, boolean) from public, anon;
grant execute on function public.responder_amistad(uuid, boolean) to authenticated;

-- Quitar a un amigo o cancelar una solicitud (en cualquier sentido).
create or replace function public.quitar_amistad(p_jugador uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid();
begin
  delete from avisos where (de = yo and para = p_jugador) or (de = p_jugador and para = yo);
  delete from amistades where (de = yo and para = p_jugador) or (de = p_jugador and para = yo);
  return found;
end $$;
revoke execute on function public.quitar_amistad(uuid) from public, anon;
grant execute on function public.quitar_amistad(uuid) to authenticated;

-- Invitar a un amigo a mi sala. Una invitación nueva reemplaza la anterior; no más de una cada 15 s.
create or replace function public.invitar(p_jugador uuid, p_juego text, p_sala text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  s text := upper(btrim(coalesce(p_sala, '')));
begin
  if yo is null or not es_amigo(yo, p_jugador) or p_juego not in ('monstruos', 'tercia', 'tuercas') or s !~ '^[A-Z]{4}$' then return false; end if;
  if exists (select 1 from avisos where de = yo and para = p_jugador and tipo = 'invitacion' and creada > now() - interval '15 seconds') then return false; end if;
  perform dejar_aviso(p_jugador, yo, 'invitacion', p_juego, s);
  return true;
end $$;
revoke execute on function public.invitar(uuid, text, text) from public, anon;
grant execute on function public.invitar(uuid, text, text) to authenticated;

-- Mi buzón: solicitudes pendientes, solicitudes aceptadas e invitaciones de los últimos 30 días.
create or replace function public.buzon()
returns table (id bigint, tipo text, de uuid, nombre text, juego text, sala text, creada timestamptz, leido boolean)
language sql stable security definer set search_path = public as $$
  select v.id, v.tipo, v.de, j.nombre, v.juego, v.sala, v.creada, v.leido
    from avisos v join jugadores j on j.id = v.de
   where v.para = auth.uid()
     and (v.tipo <> 'solicitud' or exists (select 1 from amistades a where a.de = v.de and a.para = v.para and not a.aceptada))
   order by v.creada desc
   limit 60;
$$;
revoke execute on function public.buzon() from public, anon;
grant execute on function public.buzon() to authenticated;

-- Al abrir el buzón todo queda leído.
create or replace function public.marcar_leidos()
returns integer language sql security definer set search_path = public as $$
  with u as (update avisos set leido = true, entregado = true where para = auth.uid() and not leido returning 1)
  select count(*)::int from u;
$$;
revoke execute on function public.marcar_leidos() from public, anon;
grant execute on function public.marcar_leidos() to authenticated;

-- Borrar un aviso del buzón (las solicitudes se quitan al aceptarlas o rechazarlas).
create or replace function public.borrar_aviso(p_id bigint)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from avisos where id = p_id and para = auth.uid() and tipo <> 'solicitud';
  return found;
end $$;
revoke execute on function public.borrar_aviso(bigint) from public, anon;
grant execute on function public.borrar_aviso(bigint) to authenticated;

-- ===================== Elo y temporadas =====================
-- Una temporada es un trimestre del calendario en hora del centro de México (ene–mar, abr–jun, jul–sep
-- y oct–dic) y se llama «2026-T4». Al empezar cada temporada todos vuelven a 1000.
-- Solo cuentan las partidas en línea con al menos dos jugadores con cuenta (sin la computadora ni
-- invitados) y que ganó alguien con cuenta. El ganador le gana a cada uno de los demás: con más de dos,
-- cada pareja pesa 1/(n-1). K vale 40 en las primeras 10 partidas de la temporada y 24 después.
-- Se calcula al pedirlo, en orden de fecha: así también cuenta un asiento que se reclamó después.
-- Con 5 partidas en la temporada ya se tiene puesto; antes el Elo es provisional.
create or replace function public.temporada_inicio(p_t timestamptz) returns timestamptz
language sql stable set search_path = public as $$
  select date_trunc('quarter', p_t at time zone 'America/Mexico_City') at time zone 'America/Mexico_City';
$$;
create or replace function public.temporada_siguiente(p_t timestamptz) returns timestamptz
language sql stable set search_path = public as $$
  select (date_trunc('quarter', p_t at time zone 'America/Mexico_City') + interval '3 months') at time zone 'America/Mexico_City';
$$;
create or replace function public.temporada_clave(p_t timestamptz) returns text
language sql stable set search_path = public as $$
  select to_char(p_t at time zone 'America/Mexico_City', 'YYYY') || '-T' || extract(quarter from p_t at time zone 'America/Mexico_City');
$$;
-- «2026-T4» → inicio de la temporada; null si no tiene ese formato
create or replace function public.temporada_desde(p_clave text) returns timestamptz
language sql stable set search_path = public as $$
  select case when p_clave ~ '^[0-9]{4}-T[1-4]$'
              then make_timestamptz(left(p_clave, 4)::int, (right(p_clave, 1)::int - 1) * 3 + 1, 1, 0, 0, 0, 'America/Mexico_City') end;
$$;

-- Elo de cada jugador con las partidas de un periodo (null = sin límite).
create or replace function public.elo_tabla(p_juego text, p_desde timestamptz, p_hasta timestamptz)
returns table (jugador uuid, elo int, partidas int, victorias int, mejor int)
language plpgsql stable security definer set search_path = public as $$
declare
  r record; us uuid[]; u uuid; m int; i int; iw int;
  ids uuid[] := '{}'; e float8[] := '{}'; n int[] := '{}'; g int[] := '{}'; b float8[] := '{}';
  ra float8; pw float8; kw float8; dw float8;
begin
  for r in select (select array_agg(distinct (x->>'usuario')::uuid) from jsonb_array_elements(p.jugadores) x
                    where x->>'usuario' is not null and x->>'tipo' is distinct from 'compu') as us,
                  p.ganador_usuario as w
             from partidas p
            where p.juego = p_juego and p.en_linea and p.ganador_usuario is not null
              and p.jugada >= coalesce(p_desde, '-infinity'::timestamptz) and p.jugada < coalesce(p_hasta, 'infinity'::timestamptz)
            order by p.jugada, p.id
  loop
    us := r.us; m := coalesce(array_length(us, 1), 0);
    continue when m < 2 or not (r.w = any(us));
    foreach u in array us loop
      if not (u = any(ids)) then ids := ids || u; e := e || 1000::float8; n := n || 0; g := g || 0; b := b || 1000::float8; end if;
    end loop;
    iw := array_position(ids, r.w);
    ra := e[iw]; kw := case when n[iw] < 10 then 40 else 24 end; dw := 0;
    foreach u in array us loop
      continue when u = r.w;
      i := array_position(ids, u);
      pw := 1 / (1 + power(10::float8, (e[i] - ra) / 400));     -- lo que se esperaba que ganara
      dw := dw + kw / (m - 1) * (1 - pw);
      e[i] := e[i] - (case when n[i] < 10 then 40 else 24 end)::float8 / (m - 1) * (1 - pw);
      n[i] := n[i] + 1; b[i] := greatest(b[i], e[i]);
    end loop;
    e[iw] := ra + dw; n[iw] := n[iw] + 1; g[iw] := g[iw] + 1; b[iw] := greatest(b[iw], e[iw]);
  end loop;
  return query select ids[k], round(e[k])::int, n[k], g[k], round(b[k])::int from generate_subscripts(ids, 1) k;
end $$;
revoke execute on function public.elo_tabla(text, timestamptz, timestamptz) from public, anon, authenticated;

-- La tabla con puesto: solo quien tiene 5 partidas o más en el periodo; los demás van al final, sin puesto.
create or replace function public.elo_puestos(p_juego text, p_desde timestamptz, p_hasta timestamptz)
returns table (jugador uuid, elo int, partidas int, victorias int, mejor int, puesto int, clasificados int)
language sql stable security definer set search_path = public as $$
  select t.jugador, t.elo, t.partidas, t.victorias, t.mejor,
         case when t.partidas >= 5 then (rank() over (partition by t.partidas >= 5 order by t.elo desc))::int end,
         (count(*) filter (where t.partidas >= 5) over ())::int
    from elo_tabla(p_juego, p_desde, p_hasta) t;
$$;
revoke execute on function public.elo_puestos(text, timestamptz, timestamptz) from public, anon, authenticated;

-- Ranking Elo, público. p_temporada: null = la actual, «2026-T4» = esa, «historico» = todas las partidas.
create or replace function public.ranking_elo(p_juego text, p_temporada text default null)
returns table (jugador uuid, nombre text, elo int, partidas int, victorias int, mejor int, puesto int, temporada text)
language plpgsql stable security definer set search_path = public as $$
declare
  d timestamptz; h timestamptz; c text;
begin
  if p_temporada = 'historico' then c := 'historico';
  else
    d := coalesce(temporada_desde(p_temporada), temporada_inicio(now()));
    h := temporada_siguiente(d); c := temporada_clave(d);
  end if;
  return query
    select t.jugador, j.nombre, t.elo, t.partidas, t.victorias, t.mejor, t.puesto, c
      from elo_puestos(p_juego, d, h) t join jugadores j on j.id = t.jugador
     order by t.puesto is null, t.elo desc, t.partidas desc, j.nombre
     limit 100;
end $$;
revoke execute on function public.ranking_elo(text, text) from public;
grant execute on function public.ranking_elo(text, text) to anon, authenticated;

-- Elo de un jugador en un juego: la temporada actual, cómo terminó cada temporada anterior
-- (la más reciente primero), su mejor Elo de temporada y su Elo histórico.
create or replace function public.elo_jugador(p_jugador uuid, p_juego text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  t timestamptz; act timestamptz := temporada_inicio(now()); x record;
  actual jsonb; pasadas jsonb := '[]'; mejor int; hist jsonb;
begin
  select temporada_inicio(min(p.jugada)) into t from partidas p
   where p.juego = p_juego and p.en_linea and p.jugadores @> jsonb_build_array(jsonb_build_object('usuario', p_jugador::text));
  if t is null then return null; end if;
  while t <= act loop
    select * into x from elo_puestos(p_juego, t, temporada_siguiente(t)) q where q.jugador = p_jugador;
    if found then
      mejor := greatest(coalesce(mejor, 0), x.mejor);
      if t = act then
        actual := jsonb_build_object('elo', x.elo, 'partidas', x.partidas, 'victorias', x.victorias, 'puesto', x.puesto, 'clasificados', x.clasificados);
      else
        pasadas := jsonb_build_object('temporada', temporada_clave(t), 'elo', x.elo, 'partidas', x.partidas,
                                      'puesto', x.puesto, 'clasificados', x.clasificados) || pasadas;
      end if;
    end if;
    t := temporada_siguiente(t);
  end loop;
  select jsonb_build_object('elo', q.elo, 'partidas', q.partidas, 'puesto', q.puesto) into hist
    from elo_puestos(p_juego, null, null) q where q.jugador = p_jugador;
  if mejor is null then return null; end if;
  return jsonb_build_object('temporada', temporada_clave(act), 'actual', actual, 'pasadas', pasadas, 'mejor', mejor, 'historico', hist);
end $$;
revoke execute on function public.elo_jugador(uuid, text) from public, anon, authenticated;

-- ===================== Perfil y estadísticas =====================
-- Lo de un jugador en un juego: partidas, victorias, rachas, las últimas 10 y sus rivales más frecuentes.
-- Solo cuentas (como el ranking, que ya es público); nunca las partidas ni sus repeticiones.
create or replace function public.estadisticas(p_jugador uuid, p_juego text)
returns jsonb language sql stable security definer set search_path = public as $$
  with mias as (
    select p.jugada, p.en_linea, p.duracion_s, p.jugadores, p.ganador_usuario,
           coalesce(p.ganador_usuario = p_jugador, false) as gane,
           not exists (select 1 from jsonb_array_elements(p.jugadores) e where e->>'tipo' = 'compu') as sin_compu
      from partidas p
     where p.juego = p_juego
       and p.jugadores @> jsonb_build_array(jsonb_build_object('usuario', p_jugador::text))
  ), orden as (
    select gane, jugada,
           row_number() over (order by jugada desc) as reciente,
           row_number() over (order by jugada) - row_number() over (partition by gane order by jugada) as grupo
      from mias
  ), humanas as (
    -- los logros solo cuentan partidas sin la computadora
    select * from mias where sin_compu
  ), orden_h as (
    select gane, row_number() over (order by jugada) - row_number() over (partition by gane order by jugada) as grupo
      from humanas
  ), rivales as (
    select r.usuario, count(*) as partidas,
           count(*) filter (where m.gane) as mias,
           count(*) filter (where m.ganador_usuario = r.usuario) as suyas
      from mias m
      cross join lateral (select (e->>'usuario')::uuid as usuario from jsonb_array_elements(m.jugadores) e
                           where e->>'usuario' is not null and e->>'usuario' <> p_jugador::text) r
     group by r.usuario
  )
  select jsonb_build_object(
    'partidas', (select count(*) from mias),
    'victorias', (select count(*) from mias where gane),
    'en_linea', (select count(*) from mias where en_linea),
    'victorias_en_linea', (select count(*) from mias where en_linea and gane),
    'ultima', (select max(jugada) from mias),
    'segundos', (select coalesce(sum(duracion_s), 0) from mias),
    'mejor_racha', (select coalesce(max(c), 0) from (select count(*) as c from orden where gane group by grupo) x),
    'racha', (select count(*) from orden where gane and reciente < coalesce((select min(reciente) from orden where not gane), 2147483647)),
    'logros', jsonb_build_object(
      'partidas', (select count(*) from humanas),
      'victorias', (select count(*) from humanas where gane),
      'victorias_en_linea', (select count(*) from humanas where en_linea and gane),
      'mejor_racha', (select coalesce(max(c), 0) from (select count(*) as c from orden_h where gane group by grupo) x),
      'hazanas', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb)
                    from (select h.key as k, sum(h.value::int) as n
                            from humanas m
                            cross join lateral jsonb_array_elements(m.jugadores) e
                            cross join lateral jsonb_each_text(case when jsonb_typeof(e->'hazanas') = 'object' then e->'hazanas' else '{}'::jsonb end) h
                           where e->>'usuario' = p_jugador::text
                           group by h.key) x)),
    'hazanas', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb)
                  from (select h.key as k, sum(h.value::int) as n
                          from mias m
                          cross join lateral jsonb_array_elements(m.jugadores) e
                          cross join lateral jsonb_each_text(case when jsonb_typeof(e->'hazanas') = 'object' then e->'hazanas' else '{}'::jsonb end) h
                         where e->>'usuario' = p_jugador::text
                         group by h.key) x),
    'ultimas', (select coalesce(string_agg(case when gane then 'G' else 'P' end, '' order by reciente), '') from orden where reciente <= 10),
    'rivales', (select coalesce(jsonb_agg(jsonb_build_object('jugador', r.usuario, 'nombre', j.nombre, 'partidas', r.partidas, 'mias', r.mias, 'suyas', r.suyas)
                                          order by r.partidas desc, j.nombre), '[]'::jsonb)
                  from (select * from rivales order by partidas desc limit 5) r join jugadores j on j.id = r.usuario));
$$;
revoke execute on function public.estadisticas(uuid, text) from public, anon, authenticated;

-- Perfil de un jugador (el mío si no se indica): nombre, desde cuándo juega, cuántos amigos tiene,
-- su relación conmigo y las estadísticas y el Elo de los dos juegos.
create or replace function public.perfil(p_jugador uuid default null)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'jugador', j.id, 'nombre', j.nombre, 'creado', j.creado, 'avatar', j.avatar,
    'amigos', (select count(*) from amistades a where a.aceptada and (a.de = j.id or a.para = j.id)),
    -- días distintos en que jugó, en hora del centro de México
    'dias', (select count(distinct (p.jugada at time zone 'America/Mexico_City')::date) from partidas p
              where p.jugadores @> jsonb_build_array(jsonb_build_object('usuario', j.id::text))),
    -- los mismos días, pero solo con partidas sin la computadora (para el logro)
    'dias_logros', (select count(distinct (p.jugada at time zone 'America/Mexico_City')::date) from partidas p
              where p.jugadores @> jsonb_build_array(jsonb_build_object('usuario', j.id::text))
                and not exists (select 1 from jsonb_array_elements(p.jugadores) e where e->>'tipo' = 'compu')),
    'relacion', case when j.id = auth.uid() then 'yo'
                     when exists (select 1 from amistades a where a.aceptada and ((a.de = j.id and a.para = auth.uid()) or (a.para = j.id and a.de = auth.uid()))) then 'amigo'
                     when exists (select 1 from amistades a where a.de = auth.uid() and a.para = j.id) then 'enviada'
                     when exists (select 1 from amistades a where a.para = auth.uid() and a.de = j.id) then 'recibida'
                     else 'ninguna' end,
    'juegos', jsonb_build_object('monstruos', estadisticas(j.id, 'monstruos') || jsonb_build_object('elo', elo_jugador(j.id, 'monstruos')),
                                 'tercia', estadisticas(j.id, 'tercia') || jsonb_build_object('elo', elo_jugador(j.id, 'tercia')),
                                 'tuercas', estadisticas(j.id, 'tuercas') || jsonb_build_object('elo', elo_jugador(j.id, 'tuercas'))))
    from jugadores j
   where j.id = coalesce(p_jugador, auth.uid());
$$;
revoke execute on function public.perfil(uuid) from public, anon;
grant execute on function public.perfil(uuid) to authenticated;
