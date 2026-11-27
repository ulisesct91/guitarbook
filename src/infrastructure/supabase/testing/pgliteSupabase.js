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

  const argumentTypes = new Map();
  async function getArgumentTypes(name) {
    if (!argumentTypes.has(name)) {
      const result = await pg.query(
        `select unnest(proargnames) as name, unnest(proargtypes::regtype[]::text[]) as type
         from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace`,
        [name],
      );
      argumentTypes.set(name, Object.fromEntries(result.rows.map((row) => [row.name, row.type])));
    }
    return argumentTypes.get(name);
  }

  /** An `rpc(name, params)` function acting as the given user, like supabase.rpc. */
  function rpcAs(userId) {
    return async (name, params) => {
      const types = await getArgumentTypes(name);
      return as(userId, async () => {
        const names = Object.keys(params);
        // Like PostgREST: each value is converted to the parameter's declared type.
        const args = names.map((key) => {
          const value = params[key];
          if (value === null || typeof value !== 'object') return value;
          return types[key]?.endsWith('[]') ? value : JSON.stringify(value);
        });
        const list = names.map((key, index) => `${key} => $${index + 1}`).join(', ');
        const result = await pg.query(`select public.${name}(${list}) as result`, args);
        return result.rows[0].result;
      });
    };
  }

  return { pg, as, rpcAs, close: () => pg.close() };
}
