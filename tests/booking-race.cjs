// Two local psql sessions contend for a single slot in the disposable fixture cluster.
const { spawn } = require('node:child_process');
const [bin, port] = process.argv.slice(2);
if (!bin || !/^5[0-9]{4}$/.test(port) || process.env.MIHNATI_FIXTURE_PORT !== port) {
  throw Error('Run through test:db only');
}
const args = [
  '-X',
  '-qAt',
  '-h',
  '127.0.0.1',
  '-p',
  port,
  '-U',
  'fixture',
  '-d',
  'postgres',
  '-v',
  'ON_ERROR_STOP=1',
];
function session() {
  const proc = spawn(bin, args, { timeout: 12000 });
  let output = '';
  proc.stdout.on('data', (b) => output += b);
  proc.stderr.on('data', (b) => output += b);
  const end = new Promise((resolve, reject) => {
    proc.on('error', reject);
    proc.on('close', (code) => code === 0 ? resolve(output) : reject(Error(output)));
  });
  return { proc, end };
}
async function check() {
  const setup = session();
  setup.proc.stdin.end(`
 update craftsmen set publication='published';
 insert into auth.users(id,raw_user_meta_data) select ('00000000-0000-0000-0000-00000000000'||n)::uuid,'{"full_name":"Test","phone":"+970000000000"}' from generate_series(4,5) n;
 `);
  await setup.end;
  const request = (n) =>
    `set role authenticated;
 set fixture.id='00000000-0000-0000-0000-00000000000${n}';
 select schedule((select id from craftsmen limit 1),current_date+5,'10:00');`;
  const first = session();
  const ready = new Promise((resolve) => first.proc.stdout.once('data', resolve));
  first.proc.stdin.write('begin;' + request(4) + '\n');
  await Promise.race([ready, first.end]);
  const other = session();
  other.proc.stdin.end(`set role authenticated;
 set fixture.id='00000000-0000-0000-0000-000000000005';
 do $$ begin
 perform schedule((select id from craftsmen limit 1),current_date+5,'10:00');
 assert false,'slot was booked twice';
 exception when unique_violation then raise notice 'conflict confirmed';end $$;`);
  const barrier = session();
  barrier.proc.stdin.end(`do $$ begin
 for i in 1..100 loop
 if exists(select from pg_locks where not granted and locktype='transactionid') then return;end if;
 perform pg_sleep(.03);
 end loop;raise exception 'second session failed to contend';end $$;`);
  try {
    await Promise.all([
      barrier.end.then(() => first.proc.stdin.end('commit;\n')),
      other.end,
      first.end,
    ]);
  } finally {
    if (!first.proc.stdin.writableEnded) first.proc.stdin.end('rollback;\n');
  }
  const verify = session();
  verify.proc.stdin.end(
    `do $$ begin assert (select count(*) from bookings where booking_date=current_date+5 and status='pending')=1;end $$;`,
  );
  await verify.end;
}
check().then(() => console.log('Two-session booking race passed')).catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
