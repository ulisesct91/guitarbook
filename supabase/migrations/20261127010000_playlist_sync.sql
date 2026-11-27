-- GuitarBook – playlist sync.
-- A playlist and its ordered song list form one aggregate, uploaded with
-- push_playlist and downloaded with pull_playlists, with optimistic
-- concurrency on `version` like songs.

alter table public.playlists add column version integer not null default 1 check (version >= 1);

drop index public.playlists_user_changes_idx;
create index playlists_user_changes_idx on public.playlists (user_id, server_updated_at, id);
create index playlist_songs_playlist_idx on public.playlist_songs (playlist_id, position);

-- playlist_json: a playlist with its song ids in order.
create function public.playlist_json(p public.playlists)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'playlist', to_jsonb(p) - 'user_id',
    'song_ids', coalesce(
      (select jsonb_agg(ps.song_id order by ps.position) from public.playlist_songs as ps where ps.playlist_id = p.id),
      '[]'::jsonb
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- push_playlist: upload one playlist with its songs in order.
--
-- If the remote playlist changed since p_base_version, nothing is written and
-- 'conflict' is returned together with the remote playlist so the device can
-- merge. Songs that no longer exist remotely (permanently deleted) are left
-- out of the list.
-- ---------------------------------------------------------------------------

create function public.push_playlist(p_playlist jsonb, p_song_ids uuid[], p_base_version integer)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid := (p_playlist ->> 'id')::uuid;
  v_version integer := (p_playlist ->> 'version')::integer;
  v_remote public.playlists%rowtype;
begin
  select * into v_remote from public.playlists where id = v_id for update;

  if found then
    if p_base_version is null or v_remote.version <> p_base_version then
      return jsonb_build_object('status', 'conflict', 'remote', public.playlist_json(v_remote));
    end if;
    if v_version <= v_remote.version then
      raise exception 'version must increase (remote %, pushed %)', v_remote.version, v_version;
    end if;
  end if;

  insert into public.playlists as p (id, name, version, created_at, updated_at, deleted_at)
  values (
    v_id,
    p_playlist ->> 'name',
    v_version,
    (p_playlist ->> 'created_at')::timestamptz,
    (p_playlist ->> 'updated_at')::timestamptz,
    (p_playlist ->> 'deleted_at')::timestamptz
  )
  on conflict (id) do update set
    name = excluded.name,
    version = excluded.version,
    updated_at = excluded.updated_at,
    deleted_at = excluded.deleted_at;

  delete from public.playlist_songs where playlist_id = v_id;
  insert into public.playlist_songs (playlist_id, song_id, position)
  select v_id, entry.song_id, (row_number() over (order by entry.ord) - 1)::integer
  from unnest(coalesce(p_song_ids, '{}'::uuid[])) with ordinality as entry (song_id, ord)
  where exists (select 1 from public.songs as s where s.id = entry.song_id and s.purged_at is null);

  return jsonb_build_object('status', 'ok');
end;
$$;

-- pull_playlists: playlists changed after a (server_updated_at, id) cursor.
create function public.pull_playlists(p_since timestamptz, p_since_id uuid, p_limit integer default 100)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(public.playlist_json(changed) order by changed.server_updated_at, changed.id), '[]'::jsonb)
  from (
    select *
    from public.playlists
    where p_since is null
       or (server_updated_at, id) > (p_since, coalesce(p_since_id, '00000000-0000-0000-0000-000000000000'::uuid))
    order by server_updated_at, id
    limit least(greatest(p_limit, 1), 500)
  ) as changed;
$$;

revoke all on function public.playlist_json(public.playlists) from public, anon;
revoke all on function public.push_playlist(jsonb, uuid[], integer) from public, anon;
revoke all on function public.pull_playlists(timestamptz, uuid, integer) from public, anon;
grant execute on function public.playlist_json(public.playlists) to authenticated;
grant execute on function public.push_playlist(jsonb, uuid[], integer) to authenticated;
grant execute on function public.pull_playlists(timestamptz, uuid, integer) to authenticated;
