-- GuitarBook initial schema.
-- Every row belongs to the authenticated user (Row Level Security).
-- Songs sync as whole aggregates (song + sections + lines + chord events)
-- through push_song / pull_songs / get_songs, with optimistic concurrency on `version`.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.songs (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  artist text,
  original_key text,
  category text,
  is_favorite boolean not null default false,
  version integer not null check (version >= 1),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  -- Permanently deleted: content is removed, the row stays as a tombstone so
  -- other devices learn about the deletion.
  purged_at timestamptz,
  -- Set by the server on every change; drives incremental pulls.
  server_updated_at timestamptz not null default now()
);

create index songs_user_changes_idx on public.songs (user_id, server_updated_at, id);

create table public.song_sections (
  id uuid primary key,
  song_id uuid not null references public.songs (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('intro', 'verse', 'pre-chorus', 'chorus', 'bridge', 'instrumental', 'outro', 'custom')),
  name text,
  position integer not null check (position >= 0)
);

create index song_sections_song_idx on public.song_sections (song_id, position);

create table public.song_lines (
  id uuid primary key,
  section_id uuid not null references public.song_sections (id) on delete cascade,
  song_id uuid not null references public.songs (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lyrics text not null default '',
  position integer not null check (position >= 0)
);

create index song_lines_section_idx on public.song_lines (section_id, position);
create index song_lines_song_idx on public.song_lines (song_id);

create table public.chord_events (
  id uuid primary key,
  line_id uuid not null references public.song_lines (id) on delete cascade,
  song_id uuid not null references public.songs (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  char_position integer not null check (char_position >= 0),
  anchor_text text,
  anchor_start integer,
  anchor_end integer,
  root text not null,
  quality text not null default '',
  bass text,
  position integer not null check (position >= 0),
  -- Anchors are all set or all empty (chords at a line start have none).
  check (
    (anchor_text is null and anchor_start is null and anchor_end is null)
    or (anchor_text is not null and anchor_start >= 0 and anchor_end > anchor_start)
  )
);

create index chord_events_line_idx on public.chord_events (line_id, position);
create index chord_events_song_idx on public.chord_events (song_id);

create table public.song_preferences (
  song_id uuid primary key references public.songs (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  transpose_semitones integer not null default 0 check (transpose_semitones between -11 and 11),
  notation text not null default 'auto' check (notation in ('auto', 'sharps', 'flats')),
  font_size integer not null default 100 check (font_size between 50 and 300),
  scroll_speed integer not null default 3 check (scroll_speed between 1 and 10),
  updated_at timestamptz not null,
  server_updated_at timestamptz not null default now()
);

create index song_preferences_user_changes_idx on public.song_preferences (user_id, server_updated_at);

-- Playlists are synced in a later step; the tables exist so backups and the
-- data model stay complete.
create table public.playlists (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now()
);

create index playlists_user_changes_idx on public.playlists (user_id, server_updated_at);

create table public.playlist_songs (
  playlist_id uuid not null references public.playlists (id) on delete cascade,
  song_id uuid not null references public.songs (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position integer not null check (position >= 0),
  primary key (playlist_id, song_id)
);

create index playlist_songs_song_idx on public.playlist_songs (song_id);

-- ---------------------------------------------------------------------------
-- server_updated_at maintenance
-- ---------------------------------------------------------------------------

create function public.touch_server_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.server_updated_at := now();
  return new;
end;
$$;

create trigger songs_touch before insert or update on public.songs
  for each row execute function public.touch_server_updated_at();
create trigger song_preferences_touch before insert or update on public.song_preferences
  for each row execute function public.touch_server_updated_at();
create trigger playlists_touch before insert or update on public.playlists
  for each row execute function public.touch_server_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security: each user only sees and changes their own rows.
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['songs', 'song_sections', 'song_lines', 'chord_events', 'song_preferences', 'playlists', 'playlist_songs']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Users manage their own rows" on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t
    );
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- push_song: upload one song aggregate atomically.
--
-- p_base_version is the remote version the device last synced (null for a
-- song never uploaded). If the remote song changed since then, nothing is
-- written and 'conflict' is returned with the remote version: a newer remote
-- version is never overwritten silently. Runs with the caller's rights, so
-- RLS applies to every statement.
-- ---------------------------------------------------------------------------

create function public.push_song(p_song jsonb, p_sections jsonb, p_base_version integer)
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
    id, title, artist, original_key, category, is_favorite, version, created_at, updated_at, deleted_at
  ) values (
    v_id,
    p_song ->> 'title',
    p_song ->> 'artist',
    p_song ->> 'original_key',
    p_song ->> 'category',
    coalesce((p_song ->> 'is_favorite')::boolean, false),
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
    is_favorite = excluded.is_favorite,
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

-- ---------------------------------------------------------------------------
-- purge_song: permanently delete a song, keeping a tombstone.
-- Refuses when the song changed elsewhere since the device last synced it.
-- ---------------------------------------------------------------------------

create function public.purge_song(p_id uuid, p_base_version integer)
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
    is_favorite = false,
    version = v_remote.version + 1,
    deleted_at = coalesce(deleted_at, now()),
    purged_at = now()
  where id = p_id;
  return jsonb_build_object('status', 'ok');
end;
$$;

-- ---------------------------------------------------------------------------
-- song_json: one song with its content, as the app stores it locally.
-- ---------------------------------------------------------------------------

create function public.song_json(p_song public.songs)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'song', to_jsonb(p_song) - 'user_id',
    'sections', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', sec.id,
        'type', sec.type,
        'name', sec.name,
        'lines', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', line.id,
            'lyrics', line.lyrics,
            'chords', coalesce((
              select jsonb_agg(jsonb_build_object(
                'id', chord.id,
                'root', chord.root,
                'quality', chord.quality,
                'bass', chord.bass,
                'char_position', chord.char_position,
                'anchor_text', chord.anchor_text,
                'anchor_start', chord.anchor_start,
                'anchor_end', chord.anchor_end
              ) order by chord.position)
              from public.chord_events as chord
              where chord.line_id = line.id
            ), '[]'::jsonb)
          ) order by line.position)
          from public.song_lines as line
          where line.section_id = sec.id
        ), '[]'::jsonb)
      ) order by sec.position)
      from public.song_sections as sec
      where sec.song_id = p_song.id
    ), '[]'::jsonb)
  );
$$;

-- ---------------------------------------------------------------------------
-- pull_songs: songs changed after a cursor, with their content, oldest first.
-- The cursor is (server_updated_at, id) so equal timestamps never stall paging.
-- ---------------------------------------------------------------------------

create function public.pull_songs(p_since timestamptz, p_since_id uuid, p_limit integer default 100)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(public.song_json(changed) order by changed.server_updated_at, changed.id), '[]'::jsonb)
  from (
    select *
    from public.songs
    where p_since is null
       or (server_updated_at, id) > (p_since, coalesce(p_since_id, '00000000-0000-0000-0000-000000000000'::uuid))
    order by server_updated_at, id
    limit least(greatest(p_limit, 1), 500)
  ) as changed;
$$;

-- get_songs: current remote state of specific songs (used after a conflict).
create function public.get_songs(p_ids uuid[])
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(public.song_json(s)), '[]'::jsonb)
  from public.songs as s
  where s.id = any(p_ids);
$$;

-- ---------------------------------------------------------------------------
-- push_preferences: last writer wins, by the device's updated_at.
-- ---------------------------------------------------------------------------

create function public.push_preferences(p_preferences jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_applied boolean;
begin
  insert into public.song_preferences as p (song_id, transpose_semitones, notation, font_size, scroll_speed, updated_at)
  values (
    (p_preferences ->> 'song_id')::uuid,
    (p_preferences ->> 'transpose_semitones')::integer,
    p_preferences ->> 'notation',
    (p_preferences ->> 'font_size')::integer,
    (p_preferences ->> 'scroll_speed')::integer,
    (p_preferences ->> 'updated_at')::timestamptz
  )
  on conflict (song_id) do update set
    transpose_semitones = excluded.transpose_semitones,
    notation = excluded.notation,
    font_size = excluded.font_size,
    scroll_speed = excluded.scroll_speed,
    updated_at = excluded.updated_at
  where p.updated_at < excluded.updated_at
  returning true into v_applied;

  return jsonb_build_object('status', case when v_applied then 'ok' else 'stale' end);
end;
$$;

-- pull_preferences: preferences changed after a timestamp.
create function public.pull_preferences(p_since timestamptz)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(p) - 'user_id' order by p.server_updated_at), '[]'::jsonb)
  from public.song_preferences as p
  where p_since is null or p.server_updated_at > p_since;
$$;

revoke all on function public.push_song(jsonb, jsonb, integer) from public, anon;
revoke all on function public.pull_preferences(timestamptz) from public, anon;
revoke all on function public.purge_song(uuid, integer) from public, anon;
revoke all on function public.song_json(public.songs) from public, anon;
revoke all on function public.pull_songs(timestamptz, uuid, integer) from public, anon;
revoke all on function public.get_songs(uuid[]) from public, anon;
revoke all on function public.push_preferences(jsonb) from public, anon;
grant execute on function public.push_song(jsonb, jsonb, integer) to authenticated;
grant execute on function public.purge_song(uuid, integer) to authenticated;
grant execute on function public.song_json(public.songs) to authenticated;
grant execute on function public.pull_songs(timestamptz, uuid, integer) to authenticated;
grant execute on function public.get_songs(uuid[]) to authenticated;
grant execute on function public.push_preferences(jsonb) to authenticated;
grant execute on function public.pull_preferences(timestamptz) to authenticated;
