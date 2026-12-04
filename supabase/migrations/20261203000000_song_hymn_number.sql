-- Hymn number and hymnal of a song. Hymn numbers belong to a hymnal (each one
-- starts at 1), so both are kept; both are optional and editable.

alter table public.songs
  add column hymnal text check (hymnal is null or char_length(hymnal) between 1 and 60),
  add column hymn_number integer check (hymn_number is null or hymn_number between 1 and 99999);

-- push_song: as before, also storing the hymnal and hymn number.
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
    hymnal = excluded.hymnal,
    hymn_number = excluded.hymn_number,
    is_favorite = excluded.is_favorite,
    tag_ids = excluded.tag_ids,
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

-- purge_song: as before, also clearing the hymnal and hymn number of the tombstone.
create or replace function public.purge_song(p_id uuid, p_base_version integer)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_remote public.songs%rowtype;
begin
  select * into v_remote from public.songs where id = p_id for update;
  if not found or v_remote.purged_at is not null then
    return jsonb_build_object('status', 'ok');
  end if;
  if v_remote.version <> p_base_version then
    return jsonb_build_object('status', 'conflict', 'version', v_remote.version);
  end if;

  delete from public.song_sections where song_id = p_id;
  delete from public.song_preferences where song_id = p_id;
  delete from public.playlist_songs where song_id = p_id;
  update public.songs set
    title = '',
    artist = null,
    original_key = null,
    category = null,
    hymnal = null,
    hymn_number = null,
    is_favorite = false,
    tag_ids = '{}',
    version = v_remote.version + 1,
    deleted_at = coalesce(deleted_at, now()),
    purged_at = now()
  where id = p_id;
  return jsonb_build_object('status', 'ok');
end;
$$;
