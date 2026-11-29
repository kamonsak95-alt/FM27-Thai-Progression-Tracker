const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const {
  listHistorySaves, deleteSaveHistory, previewHistoryCompaction, compactSaveHistory,
  calculateFirstSeenDeltas, getPriorCareerSnapshots, getSnapshot, listSnapshots, saveSnapshot,
  setAutoHistoryCompaction
} = require('../server/historyEngine');

test('lists history by save and removes only the selected rounds', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm27-manage-history-'));
  const file = path.join(dir, 'history.json');
  process.env.FM27_HISTORY_FILE = file;
  const careers = [
    { id: 'one', refCode: '#FM-000001', managerName: 'Same Manager' },
    { id: 'two', refCode: '#FM-00000002', managerName: 'Same Manager' }
  ];
  const round = (gameDate, careerId, saveKey) => ({ gameDate, careerId, saveKey, players: { 42: { ca: 75 } } });
  const first = round('2026-08-01', 'one', '#FM-000001');
  const second = round('2026-09-01', 'one', '#FM-000001');
  const other = round('2026-09-01', 'two', '#FM-00000002');
  const unidentified = round('2026-09-01', null, 'default');
  fs.writeFileSync(file, JSON.stringify({ careers, snapshots: [first, second, other, unidentified] }));
  fs.writeFileSync(path.join(dir, 'shortlist.json'), '{}');
  try {
    const saves = listHistorySaves();
    const selected = saves.find(save => save.refCode === '#FM-000001');
    assert.equal(saves.length, 2);
    assert.equal(selected.rounds, 2);
    assert.equal(selected.lastDate, second.gameDate);
    assert.equal(selected.bytes, Buffer.byteLength(JSON.stringify(first)) + Buffer.byteLength(JSON.stringify(second)));
    assert.equal(deleteSaveHistory('default', 1), 'missing');
    assert.equal(deleteSaveHistory('#FM-000001', 1), 'changed');
    assert.equal(deleteSaveHistory('#FM-000001', 2), 'deleted');
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { careers, snapshots: [other, unidentified] });
    assert.equal(fs.readFileSync(path.join(dir, 'shortlist.json'), 'utf8'), '{}');
  } finally {
    delete process.env.FM27_HISTORY_FILE;
    fs.rmSync(file, { force: true });
    fs.rmSync(path.join(dir, 'shortlist.json'), { force: true });
    fs.rmdirSync(dir);
  }
});

test('auto compaction preserves baselines during ten new rounds and saves atomically', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm27-auto-compact-'));
  const file = path.join(dir, 'history.json');
  const previousFile = process.env.FM27_HISTORY_FILE;
  process.env.FM27_HISTORY_FILE = file;
  t.after(() => {
    if (previousFile === undefined) delete process.env.FM27_HISTORY_FILE;
    else process.env.FM27_HISTORY_FILE = previousFile;
    fs.rmSync(file, { force: true });
    fs.rmSync(path.join(dir, 'history-auto-compact.json'), { force: true });
    fs.rmdirSync(dir);
  });

  const ref = '#FM-000ABC';
  const otherRef = '#FM-005678';
  const read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
  const date = n => `2026-08-${String(n).padStart(2, '0')}`;
  const roster = n => [
    ...Array.from({ length: 12 }, (_, i) => ({
      id: i + 1, ca: 100 + n, pa: 140, age: 24, name: 'Senior ' + i,
      ...(n >= 2 ? { attrs: { Passing: 11 + n } } : {})
    })),
    ...(n >= 4 ? [{ id: 21, ca: 70 + n, pa: 165, age: 16, name: 'Newgen',
      ...(n >= 6 ? { attrs: { Passing: 8 + n } } : {}) }] : [])
  ];
  const save = (n, players = roster(n)) => saveSnapshot(date(n), players, 'Manager', 'Club', ref, [], undefined, date(n));
  fs.writeFileSync(file, JSON.stringify({ careers: [{ id: 'career', refCode: ref, managerName: 'Manager', currentClub: 'Club' }], snapshots: [] }));
  assert.ok(save(1));
  assert.ok(saveSnapshot(date(1), roster(1), 'Other', 'Other Club', otherRef));
  const untouched = read().snapshots.find(s => s.saveKey === otherRef);
  assert.equal(listHistorySaves().find(s => s.refCode === ref).autoCompact, false);
  const beforeEnabling = fs.readFileSync(file, 'utf8');
  assert.equal(setAutoHistoryCompaction(ref, true), 'updated');
  assert.equal(fs.readFileSync(file, 'utf8'), beforeEnabling);

  const originalRename = fs.renameSync;
  const rename = t.mock.method(fs, 'renameSync', originalRename);
  for (let n = 2; n <= 11; n++) {
    const writes = rename.mock.callCount();
    assert.ok(save(n));
    assert.equal(rename.mock.callCount() - writes, 1);
    assert.deepEqual(listSnapshots('Manager', 'Club', ref).map(s => s.gameDate), [date(n - 1), date(n)]);
    assert.deepEqual(read().snapshots.find(s => s.saveKey === otherRef), untouched);
    const recent = getSnapshot(date(n - 1), 'Manager', 'Club', ref);
    assert.equal(recent.players[1].ca, 99 + n);
    const [senior, newgen] = calculateFirstSeenDeltas([{ id: 1, ca: 120 }, { id: 21, ca: 90 }],
      read().snapshots, date(n + 1), 'Manager', 'Club', ref);
    assert.equal(senior.firstSeenDate, date(1));
    assert.equal(senior.prevCA, 101);
    if (n >= 2) assert.equal(senior.attributeBaselineDate, date(2));
    if (n >= 4) {
      assert.equal(newgen.firstSeenDate, date(4));
      assert.equal(newgen.prevCA, 74);
    }
    if (n >= 6) assert.equal(newgen.attributeBaselineDate, date(6));
  }

  assert.ok(save(7));
  assert.deepEqual(listSnapshots('Manager', 'Club', ref).map(s => s.gameDate), [date(7), date(10), date(11)]);
  const before = fs.readFileSync(file, 'utf8');
  rename.mock.mockImplementation(() => { throw Object.assign(new Error('disk full'), { code: 'ENOSPC' }); });
  assert.equal(save(12), null);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
  rename.mock.mockImplementation(originalRename);
  assert.ok(save(12));
  assert.deepEqual(listSnapshots('Manager', 'Club', ref).map(s => s.gameDate), [date(11), date(12)]);
  assert.equal(setAutoHistoryCompaction(ref, false), 'updated');
  assert.ok(save(13));
  assert.deepEqual(listSnapshots('Manager', 'Club', ref).map(s => s.gameDate), [date(11), date(12), date(13)]);
});

test('compacts old rounds without changing individual baselines or the last two full rounds', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm27-compact-'));
  const file = path.join(dir, 'history.json');
  const previousFile = process.env.FM27_HISTORY_FILE;
  process.env.FM27_HISTORY_FILE = file;
  t.after(() => {
    if (previousFile === undefined) delete process.env.FM27_HISTORY_FILE;
    else process.env.FM27_HISTORY_FILE = previousFile;
    fs.rmSync(file, { force: true });
    fs.rmdirSync(dir);
  });
  const ref = '#FM-001234';
  const career = { id: 'one', refCode: ref, managerName: 'Manager', currentClub: 'Club' };
  const round = (gameDate, players, extra = {}) => ({ gameDate, careerId: 'one', saveKey: ref, players, ...extra });
  const sample = (ca, attributeValues) => ({ ca, pa: 150, age: 20, club: 'Club', pos: 'MC', attributeValues });
  const rounds = [
    round('2026-07-01', { 1: sample(100), 3: sample(0, 'A0') }),
    round('2026-08-01', { 1: sample(104, 'A1'), 2: sample(70, 'B1'), 3: sample(90) }),
    round('2026-09-01', { 1: sample(107, 'A2'), 2: sample(73, 'B2'), 3: sample(94, 'A3') }),
    round('2026-10-01', { 1: sample(111, 'A4'), 2: sample(80, 'B4') }),
    round('2026-11-01', { 1: sample(112, 'A5'), 2: sample(83, 'B5') })
  ];
  const otherSave = { ...rounds[2], careerId: 'other', saveKey: '#FM-005678' };
  fs.writeFileSync(file, JSON.stringify({ careers: [career], snapshots: [...rounds, otherSave] }));
  const beforeBytes = fs.statSync(file).size;
  const current = [1, 2, 3].map(id => ({ id, ca: 120 }));
  const baseline = (snapshots, date) => calculateFirstSeenDeltas(current, snapshots, date, 'Manager', 'Club', ref);
  const preview = previewHistoryCompaction(ref);
  assert.deepEqual(preview.dates, ['2026-07-01', '2026-08-01', '2026-09-01']);
  assert.ok(preview.bytes > 0);
  assert.equal(compactSaveHistory(ref, 'wrong-token'), 'changed');
  assert.equal(fs.statSync(file).size, beforeBytes);
  const expected = [baseline(rounds, '2026-11-01'), baseline(rounds, '2026-08-15')];
  assert.equal(compactSaveHistory(ref, preview.token), 'compacted');
  assert.equal(beforeBytes - fs.statSync(file).size, preview.bytes);
  const after = JSON.parse(fs.readFileSync(file, 'utf8')).snapshots;
  assert.deepEqual(after.slice(3, 5), rounds.slice(3, 5));
  assert.deepEqual(after.at(-1), otherSave);
  assert.deepEqual([baseline(after, '2026-11-01'), baseline(after, '2026-08-15')], expected);
  assert.equal(getPriorCareerSnapshots('2026-11-01', 'Manager', 'Club', ref).find(s => s.players[3]?.attributeValues).gameDate, '2026-07-01');
  assert.deepEqual(listSnapshots('Manager', 'Club', ref).map(s => s.gameDate), ['2026-10-01', '2026-11-01']);
  assert.equal(getSnapshot('2026-08-01', 'Manager', 'Club', ref), null);
  assert.deepEqual(previewHistoryCompaction(ref).dates, []);
  assert.ok(saveSnapshot('2026-08-01', [{ id: 2, ca: 95 }], 'Manager', 'Club', ref));
  assert.equal(getSnapshot('2026-08-01', 'Manager', 'Club', ref).players[2].ca, 95);
  assert.equal(baseline(getPriorCareerSnapshots('2026-11-01', 'Manager', 'Club', ref), '2026-11-01')[1].prevCA, 70);
});
