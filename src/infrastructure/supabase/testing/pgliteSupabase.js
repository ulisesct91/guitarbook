import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';

// Test-only: PostgreSQL (PGlite) with the parts of Supabase the migrations
// rely on (auth schema, auth.uid(), anon/authenticated roles), so the real
// SQL and Row Level Security can be exercised in unit tests.
const MIGRATIONS_DIR = join(import.meta.dirname, '../../../../supabase/migrations');

const SUPABASE_STUB = `
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  create role anon nologin;
  create role authenticated nologin;
  grant usage on schema public to anon, authenticated;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`;

export async function createSupabaseTestDatabase(userIds = []) {
  const pg = new PGlite();
  await pg.exec(SUPABASE_STUB);
  for (const file of readdirSync(MIGRATIONS_DIR).sort()) {
    await pg.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
  }
  for (const id of userIds) await pg.query('insert into auth.users (id) values ($1)', [id]);

  // PGlite has one connection, so calls are serialized to keep roles from leaking between them.
  let queue = Promise.resolve();
  function serialized(task) {
    const result = queue.then(task);
    queue = result.catch(() => {});
    return result;
  }

  async function as(userId, run) {
    return serialized(async () => {
      await pg.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${userId}', false);`);
      try {
        return await run();
      } finally {
        await pg.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
      }
    });
  }

  /** An `rpc(name, params)` function acting as the given user, like supabase.rpc. */
  function rpcAs(userId) {
    return (name, params) =>
      as(userId, async () => {
        const names = Object.keys(params);
        // Like PostgREST: arrays of ids are Postgres arrays, other objects are JSON.
        const args = names.map((key) => {
          const value = params[key];
          const isIdArray = Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string');
          return value !== null && typeof value === 'object' && !isIdArray ? JSON.stringify(value) : value;
        });
        const list = names.map((key, index) => `${key} => $${index + 1}`).join(', ');
        const result = await pg.query(`select public.${name}(${list}) as result`, args);
        return result.rows[0].result;
      });
  }

  return { pg, as, rpcAs, close: () => pg.close() };
}
