const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { formationPresets } = require('../server/formationPresetStore');

test('saves, updates and deletes up to five validated formation presets', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm27-formation-test-'));
  const previousFile = process.env.FM27_HISTORY_FILE;
  process.env.FM27_HISTORY_FILE = path.join(dir, 'history.json');
  const file = path.join(dir, 'formation-presets.json');
  t.after(() => {
    if (previousFile === undefined) delete process.env.FM27_HISTORY_FILE;
    else process.env.FM27_HISTORY_FILE = previousFile;
    fs.rmSync(file, { force: true });
    fs.rmdirSync(dir);
  });

  const positions = ['GK', 'DL', 'DC', 'DC', 'DR', 'DM', 'MC', 'MC', 'AML', 'AMR', 'ST'];
  const roles = Array(11).fill('');
  const save = (name, overrides) => formationPresets({ action: 'save', name, positions, roles, ...overrides });
  assert.deepEqual(formationPresets(), []);
  assert.throws(() => save('สั้น', { positions: positions.slice(0, 10) }), TypeError);
  assert.throws(() => save('ไม่มีกองหน้า', { positions: [...positions.slice(0, -1), 'GK'] }), TypeError);
  assert.throws(() => save('ไม่ตรงตำแหน่ง', { roles: ['Poacher', ...roles.slice(1)] }), TypeError);
  assert.throws(() => save('รหัสไม่รู้จัก', { positions: [...positions.slice(0, -1), 'UNKNOWN'] }), TypeError);
  assert.deepEqual(save('แผนหลัก'), [{ name: 'แผนหลัก', positions, roles }]);
  save('แผนสำรอง');
  save('เกมยุโรป');
  save('แผนที่สี่');
  save('แผนที่ห้า');
  assert.throws(() => save('แผนที่หก'), RangeError);
  const updated = save('แผนหลัก', { roles: [...roles.slice(0, -1), 'Poacher'] });
  assert.equal(updated.length, 5);
  assert.equal(updated[0].roles[10], 'Poacher');
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), updated);
  assert.deepEqual(formationPresets({ action: 'delete', name: 'แผนสำรอง' }).map(preset => preset.name),
    ['แผนหลัก', 'เกมยุโรป', 'แผนที่สี่', 'แผนที่ห้า']);
  assert.equal(save('แผนที่หก').length, 5);
});
