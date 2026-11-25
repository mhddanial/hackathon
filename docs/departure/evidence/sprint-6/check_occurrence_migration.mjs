// In-memory PostgreSQL/PGlite only. No Supabase connection, .env, live schema or data.
import assert from 'node:assert/strict';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const { PGlite } = require(join(process.env.DEPARTURE_PGLITE_DIR || '/private/tmp/departure-pg-check/node_modules', '@electric-sql/pglite'));
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const names = (await readdir(join(root, 'supabase/migrations'))).filter(name => name.endsWith('_departure_schedule_occurrences.sql'));
assert.equal(names.length, 1);
const migration = join(root, 'supabase/migrations', names[0]);
const db = new PGlite();
const checks = [];
const visible = '00000000-0000-4000-8000-000000000001', hidden = '00000000-0000-4000-8000-000000000002', partial = '00000000-0000-4000-8000-000000000003';
async function check(name, run) { await run(); checks.push(name); console.log(`PASS ${name}`); }
async function error(code, query, params = []) { await assert.rejects(db.query(query, params), e => e.code === code); }
const insert = (id, date = '2026-10-25', departure = '2026-10-25T09:30:00+07:00', cutoff = '2026-10-25T09:00:00+07:00') => db.query(`INSERT INTO public.departure_schedule_occurrences
  (schedule_id,service_date,source_timezone,source_departure_at,source_cutoff_at,allowed_service_kinds,verified_at,verification_source)
  VALUES ($1,$2,'Asia/Jakarta',$3,$4,ARRAY['cargo'],'2026-10-25T00:00:00+00:00','Synthetic test only')`, [id, date, departure, cutoff]);
try {
  await db.exec(`CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;
    GRANT USAGE ON SCHEMA public TO anon, authenticated;
    CREATE TABLE public.ferry_schedules (id uuid PRIMARY KEY, terminal text, destination text, departure_time time, cutoff_time time, created_at timestamptz);
    INSERT INTO public.ferry_schedules VALUES
    ('${visible}','batu_ampar','Synthetic visible','09:30','09:00','2026-10-25T00:00:00Z'),
    ('${hidden}','batu_ampar','Synthetic hidden','09:30','09:00','2026-10-25T00:00:00Z'),
    ('${partial}','batu_ampar','Synthetic partial','09:30','09:00','2026-10-25T00:00:00Z');
    ALTER TABLE public.ferry_schedules ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.ferry_schedules TO authenticated;
    CREATE POLICY fixture_parent_visibility ON public.ferry_schedules FOR SELECT TO authenticated USING (id='${visible}'::uuid);`);
  const before = (await db.query('SELECT * FROM public.ferry_schedules ORDER BY id')).rows;
  await check('Generated migration executes against an isolated legacy schema', async () => { await db.exec(await readFile(migration, 'utf8')); });
  await check('Legacy rows and columns are unchanged', async () => {
    assert.deepEqual((await db.query('SELECT * FROM public.ferry_schedules ORDER BY id')).rows, before);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM information_schema.columns WHERE table_name='ferry_schedules' AND column_name='service_date'")).rows[0].n, 0);
  });
  await check('A dated occurrence retains its original source-offset text', async () => {
    await insert(visible); await insert(hidden);
    const row = (await db.query('SELECT source_departure_at FROM public.departure_schedule_occurrences WHERE schedule_id=$1', [visible])).rows[0];
    assert.equal(row.source_departure_at, '2026-10-25T09:30:00+07:00');
  });
  await check('Duplicate identity and date are rejected', async () => { await assert.rejects(insert(visible), e => e.code === '23505'); });
  await check('Unknown parent identity is rejected', async () => { await assert.rejects(insert('00000000-0000-4000-8000-000000000099'), e => e.code === '23503'); });
  await check('Cutoff at or after departure is rejected', async () => { await assert.rejects(insert(partial, '2026-10-25', '2026-10-25T09:30:00+07:00', '2026-10-25T09:30:00+07:00'), e => e.code === '23514'); });
  await check('Service date must match the Jakarta departure date', async () => { await assert.rejects(insert(partial, '2026-10-24'), e => e.code === '23514'); });
  await check('Source timestamps without an offset are rejected', async () => { await assert.rejects(insert(partial, '2026-10-25', '2026-10-25T09:30:00'), e => e.code === '23514'); });
  await check('Unknown service permission and null array members are rejected', async () => {
    for (const array of ["ARRAY['truck']", "ARRAY[NULL]::text[]"]) await error('23514', `INSERT INTO public.departure_schedule_occurrences(schedule_id,service_date,allowed_service_kinds) VALUES ('${partial}','2026-10-25',${array})`);
  });
  await check('Missing verification is not filled from creation time or a default', async () => {
    await db.query('INSERT INTO public.departure_schedule_occurrences(schedule_id,service_date) VALUES ($1,$2)', [partial,'2026-10-25']);
    const row = (await db.query('SELECT verified_at,source_timezone,source_departure_at FROM public.departure_schedule_occurrences WHERE schedule_id=$1',[partial])).rows[0];
    assert.deepEqual(row, { verified_at: null, source_timezone: null, source_departure_at: null });
  });
  await check('Authenticated SELECT retains parent RLS visibility', async () => {
    await db.exec('SET ROLE authenticated');
    assert.deepEqual((await db.query('SELECT schedule_id FROM public.departure_schedule_occurrences ORDER BY schedule_id')).rows.map(row=>row.schedule_id), [visible]);
    await db.exec('RESET ROLE');
  });
  await check('Authenticated has no INSERT UPDATE DELETE privileges', async () => {
    const row = (await db.query("SELECT has_table_privilege('authenticated','public.departure_schedule_occurrences','INSERT') AS i, has_table_privilege('authenticated','public.departure_schedule_occurrences','UPDATE') AS u, has_table_privilege('authenticated','public.departure_schedule_occurrences','DELETE') AS d")).rows[0];
    assert.deepEqual(row,{ i:false,u:false,d:false });
    await db.exec('SET ROLE authenticated');
    await error('42501', 'DELETE FROM public.departure_schedule_occurrences');
    await db.exec('RESET ROLE');
  });
  await check('Anonymous cannot read occurrence metadata', async () => {
    await db.exec('SET ROLE anon'); await error('42501', 'SELECT * FROM public.departure_schedule_occurrences'); await db.exec('RESET ROLE');
  });
  await check('Deleting a template cleans its own occurrences without blocking legacy CRUD', async () => {
    await db.query('DELETE FROM public.ferry_schedules WHERE id=$1',[visible]);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM public.departure_schedule_occurrences WHERE schedule_id=$1',[visible])).rows[0].n,0);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM public.departure_schedule_occurrences')).rows[0].n,2);
  });
  const version = (await db.query('SELECT version() AS version')).rows[0].version;
  await writeFile(new URL('./occurrence-repair-20261025/migration-results.json', import.meta.url), JSON.stringify({date:'2026-10-25', timezone:'Asia/Jakarta', provenance:'Isolated in-memory PGlite/PostgreSQL with synthetic parent rows and roles, not Supabase live deployment or JWT acceptance.', version, migration:names[0], result:'passed', checks_passed:checks.length, checks, live_writes:false},null,2)+'\n');
  console.log(`${checks.length} isolated migration/RLS groups passed.`);
} finally { await db.close(); }
