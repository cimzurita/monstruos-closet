-- Diagnóstico: sesiones (auth.users) y su jugador (public.jugadores). Solo lee; se ejecuta en SQL Editor.
-- «jugador» vacío = la sesión no tiene jugador: el servidor no la reconoce (amigos, partidas, buzón)
-- y al pedir amistad responde «no existe». Los juegos lo reparan solos al abrirse desde 2026-12-11.
-- Cambia los nombres de la última condición por los que quieras revisar.
select u.id,
       j.nombre                              as jugador,
       u.raw_user_meta_data->>'nombre'       as nombre_al_crear,
       u.is_anonymous                        as sin_contrasena,
       u.created_at                          as creada,
       u.last_sign_in_at                     as ultimo_ingreso
  from auth.users u
  left join public.jugadores j on j.id = u.id
 where j.id is null
    or lower(j.nombre) in ('draco', 'kazper')
    or lower(u.raw_user_meta_data->>'nombre') in ('draco', 'kazper')
 order by u.created_at;
