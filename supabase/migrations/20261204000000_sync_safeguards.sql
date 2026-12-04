-- Sync safeguards.
--
-- 1. push_song keeps the columns a client does not send. An app version
--    older than a column (e.g. an installed app that has not updated yet)
--    must not erase what newer versions stored in it, such as tags or hymn
--    numbers. Columns added in the future must follow the same rule.
-- 2. sync_schema_version() lets the app check, before syncing, that every
--    migration it relies on is applied. Without it, a server missing a
--    column accepts songs but silently drops that field.

-- push_song: as before, keeping the columns the client did not send.
create or replace function public.push_song(p_song jsonb, p_sections jsonb, p_base_version integer)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid := (p_song ->> 'id')::uuid;
  v_version integer := (p_song ->> 'version')::integer;
  v_remote public.songs%rowtype;
  v_saved public.songs%rowtype;
begin
  select * into v_remote from public.songs where id = v_id for update;

  if found then
    if v_remote.purged_at is not null then
      return jsonb_build_object('status', 'purged');
    end if;
    if p_base_version is null or v_remote.version <> p_base_version then
      return jsonb_build_object('status', 'conflict', 'version', v_remote.version);
    end if;
    if v_version <= v_remote.version then
      raise exception 'version must increase (remote %, pushed %)', v_remote.version, v_version;
    end if;
  elsif p_base_version is not null then
    -- Synced before but gone remotely (e.g. account data removed).
    return jsonb_build_object('status', 'conflict', 'version', null);
  end if;

  insert into public.songs as s (
    id, title, artist, original_key, category, hymnal, hymn_number, is_favorite, tag_ids, version, created_at, updated_at, deleted_at
  ) values (
    v_id,
    p_song ->> 'title',
    p_song ->> 'artist',
    p_song ->> 'original_key',
    p_song ->> 'category',
    p_song ->> 'hymnal',
    (p_song ->> 'hymn_number')::integer,
    coalesce((p_song ->> 'is_favorite')::boolean, false),
    coalesce(
      (select array_agg(distinct tag_id::uuid order by tag_id::uuid)
       from jsonb_array_elements_text(coalesce(p_song -> 'tag_ids', '[]'::jsonb)) as t(tag_id)),
      '{}'::uuid[]
    ),
    v_version,
    (p_song ->> 'created_at')::timestamptz,
    (p_song ->> 'updated_at')::timestamptz,
    (p_song ->> 'deleted_at')::timestamptz
  )
  on conflict (id) do update set
    title = excluded.title,
    artist = excluded.artist,
    original_key = excluded.original_key,
    category = excluded.category,
    hymnal = case when p_song ? 'hymnal' then excluded.hymnal else s.hymnal end,
    hymn_number = case when p_song ? 'hymn_number' then excluded.hymn_number else s.hymn_number end,
    is_favorite = excluded.is_favorite,
    tag_ids = case when p_song ? 'tag_ids' then excluded.tag_ids else s.tag_ids end,
    version = excluded.version,
    updated_at = excluded.updated_at,
    deleted_at = excluded.deleted_at
  returning * into v_saved;

  -- Content is replaced as a whole; lines and chord events cascade.
  delete from public.song_sections where song_id = v_id;

  insert into public.song_sections (id, song_id, type, name, position)
  select (sec ->> 'id')::uuid, v_id, sec ->> 'type', sec ->> 'name', (sec_ord - 1)::integer
  from jsonb_array_elements(p_sections) with ordinality as s(sec, sec_ord);

  insert into public.song_lines (id, section_id, song_id, lyrics, position)
  select (line ->> 'id')::uuid, (sec ->> 'id')::uuid, v_id, coalesce(line ->> 'lyrics', ''), (line_ord - 1)::integer
  from jsonb_array_elements(p_sections) as s(sec),
       jsonb_array_elements(sec -> 'lines') with ordinality as l(line, line_ord);

  insert into public.chord_events (
    id, line_id, song_id, char_position, anchor_text, anchor_start, anchor_end, root, quality, bass, position
  )
  select
    (chord ->> 'id')::uuid,
    (line ->> 'id')::uuid,
    v_id,
    (chord ->> 'char_position')::integer,
    chord ->> 'anchor_text',
    (chord ->> 'anchor_start')::integer,
    (chord ->> 'anchor_end')::integer,
    chord ->> 'root',
    coalesce(chord ->> 'quality', ''),
    chord ->> 'bass',
    (chord_ord - 1)::integer
  from jsonb_array_elements(p_sections) as s(sec),
       jsonb_array_elements(sec -> 'lines') as l(line),
       jsonb_array_elements(line -> 'chords') with ordinality as c(chord, chord_ord);

  return jsonb_build_object('status', 'ok', 'version', v_saved.version, 'server_updated_at', v_saved.server_updated_at);
end;
$$;

create or replace function public.sync_schema_version()
returns integer
language sql
immutable
security invoker
set search_path = ''
as $$
  select 5;
$$;

grant execute on function public.sync_schema_version() to authenticated;
