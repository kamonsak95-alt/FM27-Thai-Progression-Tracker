const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { loadSqliteHistory, saveSqliteHistory } = require('../server/historySqlite');

test('migrates history intact, writes only changed rounds, and rejects stale changes', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm27-sqlite-history-'));
  const file = path.join(dir, 'history.json');
  const legacy = {
    careers: [{ id: 'fixture', refCode: '#QA-123456', managerId: 101, confirmedGameDate: '2026-10-24' }],
    snapshots: [
      { id: 'scan1', gameDate: '2026-10-24', careerId: 'fixture', confirmedScan: 'scan-token',
        players: { 42: { ca: 75, pa: 150, attributeValues: 'ABC' } } }
    ]
  };
  const original = JSON.stringify(legacy, null, 2);
  fs.writeFileSync(file, original);
  try {
    const first = loadSqliteHistory(file);
    const stale = loadSqliteHistory(file);
    assert.deepEqual(first, legacy);
    first.snapshots.push({ id: 'scan2', gameDate: '2026-11-01', careerId: 'fixture', players: { 42: { ca: 77 } } });
    assert.equal(saveSqliteHistory(file, first), true);
    stale.careers[0].confirmedGameDate = '2026-09-01';
    assert.throws(() => saveSqliteHistory(file, stale), /changed in another process/);
    const reopened = loadSqliteHistory(file);
    assert.deepEqual(reopened.snapshots[0], legacy.snapshots[0]);
    assert.equal(reopened.snapshots[1].players[42].ca, 77);
    assert.equal(fs.readFileSync(file, 'utf8'), original);
  } finally {
    fs.rmSync(path.join(dir, 'history.sqlite'), { force: true });
    fs.rmSync(file, { force: true });
    fs.rmdirSync(dir);
  }
});
