const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

test('loads PA projection on request without changing the regular player profile', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm27-pa-endpoint-'));
  const scanDir = path.join(dir, 'FMSuperScout');
  const dumpFile = path.join(scanDir, 'dump.json');
  fs.mkdirSync(scanDir);
  fs.writeFileSync(dumpFile, JSON.stringify({
    meta: { scanId: 'pa-scan' },
    players: [{ id: 42, name: 'Projection Example', ca: 100, pa: 100 }],
    staff: []
  }));
  const previousEnv = { ...process.env };
  process.env.LOCALAPPDATA = dir;
  process.env.FM27_HISTORY_FILE = path.join(dir, 'history.json');
  delete process.env.FM27_FRESH_SCAN_ONLY;
  t.after(() => {
    for (const key of ['LOCALAPPDATA', 'FM27_HISTORY_FILE', 'FM27_FRESH_SCAN_ONLY']) {
      if (previousEnv[key] === undefined) delete process.env[key];
      else process.env[key] = previousEnv[key];
    }
    fs.rmSync(dumpFile, { force: true });
    fs.rmSync(path.join(dir, 'history.json'), { force: true });
    fs.rmdirSync(scanDir);
    fs.rmdirSync(dir);
  });
  const server = require('../server/index');
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port + '/api/player/';
  const profile = await (await fetch(base + '42')).json();
  assert.equal(profile.player.id, 42);
  assert.equal(profile.scanId, 'pa-scan');
  assert.equal(Object.hasOwn(profile, 'projection'), false);

  const response = await fetch(base + '42/pa-projection');
  assert.equal(response.status, 200);
  const projection = await response.json();
  assert.equal(projection.playerId, 42);
  assert.equal(projection.scanId, profile.scanId);
  assert.equal(projection.refCode, profile.refCode);
  assert.equal((await fetch(base + '999/pa-projection')).status, 404);
  for (const invalid of ['0', '-42', '42x', '9007199254740992']) {
    assert.equal((await fetch(base + invalid + '/pa-projection')).status, 400);
  }
});
