const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { getHistoryFilePath } = require('./historyEngine');
const { labels } = require('../public/squad-formation');
const playerRoles = require('../public/player-roles');

function formationPresets(change) {
  const file = path.join(path.dirname(getHistoryFilePath()), 'formation-presets.json');
  let presets = [];
  try {
    presets = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (!Array.isArray(presets)) throw new Error('Invalid formation presets file');
  if (!change) return presets;

  const { action, name, positions, roles } = change;
  if (typeof name !== 'string' || name.trim() !== name || name.length < 1 || name.length > 100) {
    throw new TypeError('Invalid formation name');
  }
  const index = presets.findIndex(preset => preset.name === name);
  if (action === 'save') {
    if (!Array.isArray(positions) || positions.length !== 11 ||
        positions.filter(position => position === 'GK').length !== 1 ||
        !Array.isArray(roles) || roles.length !== 11 ||
        !positions.every((position, slot) => labels.has(position) &&
          (roles[slot] === '' || playerRoles.options(position).includes(roles[slot])))) {
      throw new TypeError('Invalid formation positions or roles');
    }
    const preset = { name, positions, roles };
    if (index >= 0) presets[index] = preset;
    else {
      if (presets.length >= 3) throw new RangeError('Too many formation presets');
      presets.push(preset);
    }
  } else if (action === 'delete') {
    if (index < 0) return presets;
    presets.splice(index, 1);
  } else throw new TypeError('Invalid formation preset action');

  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(temp, JSON.stringify(presets));
    fs.renameSync(temp, file);
  } finally {
    fs.rmSync(temp, { force: true });
  }
  return presets;
}

module.exports = { formationPresets };
