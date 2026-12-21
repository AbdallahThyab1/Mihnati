// Fresh, password-protected loopback cluster.
const { spawnSync } = require('node:child_process'),
  fs = require('node:fs'),
  path = require('node:path');
const bin = process.env.PG_BIN || 'C:/Program Files/PostgreSQL/18/bin';
fs.mkdirSync('.expo', { recursive: true });
const dir = fs.mkdtempSync(path.resolve('.expo/fixture-'));
function run(exe, args, input) {
  const r = spawnSync(path.join(bin, exe), args, {
    stdio: exe === 'pg_ctl' ? 'inherit' : 'pipe',
    input,
    encoding: 'utf8',
  });
  if (r.error) throw r.error;
  const out = String(r.stdout) + r.stderr;
  if (r.status || /ERROR:|FATAL:|PANIC:/.test(out)) {
    console.error(
      out.split(/\n/).filter((s) => /ERROR|FATAL|CONTEXT|DETAIL|HINT|PANIC/.test(s)).map((s) =>
        s.slice(0, 300)
      ),
    );
    throw Error(exe);
  }
}
const pw = require('node:crypto').randomUUID(),
  port = String(50000 + Math.floor(Math.random() * 10000));
const file = dir + '.txt';
fs.writeFileSync(file, pw);
process.env.PGPASSWORD = pw;
run('initdb', [
  '-D',
  dir,
  '-A',
  'scram-sha-256',
  '--pwfile=' + file,
  '-U',
  'fixture',
  '-E',
  'UTF8',
  '--locale=C',
  '--no-sync',
]);
const files = [
  'tests/fixture.sql',
  ...fs.readdirSync('supabase/migrations').filter((s) =>
    process.env.TEST_POSTGIS === '1' || !s.includes('geo')
  ).sort().map((n) => 'supabase/migrations/' + n),
  ...(process.env.TEST_POSTGIS === '1'
    ? []
    : ['tests/discovery-stub.sql', 'supabase/migrations/20261221000900_geo_cards.sql']),
  'tests/market.sql',
  'tests/card-contract.sql',
  ...(process.env.TEST_POSTGIS === '1' ? ['tests/geo.sql'] : []),
];
fs.unlinkSync(file);
run('pg_ctl', [
  '-D',
  dir,
  '-l',
  dir + '/fixture.log',
  '-o',
  '-h 127.0.0.1 -p ' + port,
  '-w',
  'start',
]);
try {
  run('psql', [
    '-X',
    '-h',
    '127.0.0.1',
    '-U',
    'fixture',
    '-p',
    port,
    '-d',
    'postgres',
    '-v',
    'ON_ERROR_STOP=1',
  ], files.map((f) => fs.readFileSync(f, 'utf8')).join('\n'));
  const race = spawnSync(
    process.execPath,
    ['tests/booking-race.cjs', path.join(bin, 'psql'), port],
    { stdio: 'inherit', timeout: 20000, env: { ...process.env, MIHNATI_FIXTURE_PORT: port } },
  );
  if (race.status !== 0) throw Error('booking race failed');
  console.log('Fixture checks passed', files);
} finally {
  run('pg_ctl', ['-D', dir, '-w', 'stop']);
  const root = fs.realpathSync('.expo'), resolved = fs.realpathSync(dir);
  if (
    path.dirname(resolved) === root && /^fixture-[a-zA-Z0-9]{6}$/.test(path.basename(resolved)) &&
    !fs.existsSync(path.join(resolved, 'postmaster.pid'))
  ) fs.rmSync(resolved, { recursive: true });
}
