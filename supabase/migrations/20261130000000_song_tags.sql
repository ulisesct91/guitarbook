-- GuitarBook – song tags.
-- Users create their own tags ("Fácil", "Domingo"...) and put none, one or
-- several on each song. A song keeps the ids of its tags in `tag_ids`, so
-- changing a song's tags is a song edit (same versioning and conflicts).
-- Tags sync on their own with push_tag / pull_tags; deleting a tag is a soft
-- delete, and songs simply stop showing it.

create table public.tags (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 40),
  version integer not null check (version >= 1),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now()
);

create index tags_user_changes_idx on public.tags (user_id, server_updated_at, id);

create trigger tags_touch before insert or update on public.tags
  for each row execute function public.touch_server_updated_at();

alter table public.tags enable row level security;
create policy "Users manage their own rows" on public.tags for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.tags from anon;
grant select, insert, update, delete on public.tags to authenticated;

alter table public.songs add column tag_ids uuid[] not null default '{}';

-- ---------------------------------------------------------------------------
-- push_song: as before, now also storing the song's tags.
-- ---------------------------------------------------------------------------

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
    id, title, artist, original_key, category, is_favorite, tag_ids, version, created_at, updated_at, deleted_at
  ) values (
    v_id,
    p_song ->> 'title',
    p_song ->> 'artist',
    p_song ->> 'original_key',
    p_song ->> 'category',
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

-- purge_song: as before, also clearing the tags of the tombstone.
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
    is_favorite = false,
    tag_ids = '{}',
    version = v_remote.version + 1,
    deleted_at = coalesce(deleted_at, now()),
    purged_at = now()
  where id = p_id;
  return jsonb_build_object('status', 'ok');
end;
$$;

-- ---------------------------------------------------------------------------
-- push_tag: upload one tag, with optimistic concurrency on `version`.
-- If the remote tag changed since p_base_version nothing is written and
-- 'conflict' is returned with the remote tag, so the device can decide.
-- ---------------------------------------------------------------------------

create function public.push_tag(p_tag jsonb, p_base_version integer)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid := (p_tag ->> 'id')::uuid;
  v_version integer := (p_tag ->> 'version')::integer;
  v_remote public.tags%rowtype;
begin
  select * into v_remote from public.tags where id = v_id for update;

  if found then
    if p_base_version is null or v_remote.version <> p_base_version then
      return jsonb_build_object('status', 'conflict', 'remote', to_jsonb(v_remote) - 'user_id');
    end if;
    if v_version <= v_remote.version then
      raise exception 'version must increase (remote %, pushed %)', v_remote.version, v_version;
    end if;
  end if;

  insert into public.tags as t (id, name, version, created_at, updated_at, deleted_at)
  values (
    v_id,
    trim(p_tag ->> 'name'),
    v_version,
    (p_tag ->> 'created_at')::timestamptz,
    (p_tag ->> 'updated_at')::timestamptz,
    (p_tag ->> 'deleted_at')::timestamptz
  )
  on conflict (id) do update set
    name = excluded.name,
    version = excluded.version,
    updated_at = excluded.updated_at,
    deleted_at = excluded.deleted_at;

  return jsonb_build_object('status', 'ok');
end;
$$;

-- pull_tags: tags changed after a (server_updated_at, id) cursor.
create function public.pull_tags(p_since timestamptz, p_since_id uuid, p_limit integer default 100)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(changed) - 'user_id' order by changed.server_updated_at, changed.id), '[]'::jsonb)
  from (
    select *
    from public.tags
    where p_since is null
       or (server_updated_at, id) > (p_since, coalesce(p_since_id, '00000000-0000-0000-0000-000000000000'::uuid))
    order by server_updated_at, id
    limit least(greatest(p_limit, 1), 500)
  ) as changed;
$$;

revoke all on function public.push_tag(jsonb, integer) from public, anon;
revoke all on function public.pull_tags(timestamptz, uuid, integer) from public, anon;
grant execute on function public.push_tag(jsonb, integer) to authenticated;
grant execute on function public.pull_tags(timestamptz, uuid, integer) to authenticated;
