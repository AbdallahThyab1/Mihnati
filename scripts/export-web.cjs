const { spawnSync } = require('node:child_process');
const result = spawnSync(process.execPath, [
  require.resolve('expo/bin/cli'),
  'export',
  '--platform',
  'web',
  ...process.argv.slice(2),
], { stdio: 'inherit' });
if (result.status !== 0) process.exit(result.status || 1);
require('./web-meta.cjs');
