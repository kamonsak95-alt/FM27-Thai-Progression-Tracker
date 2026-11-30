const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeFormation, formationNeeds, formations, recommendFormations } = require('../public/squad-formation');

const player = (id, ca, posNat, posArr = posNat) => ({ id, name: 'Player ' + id, ca, posNat, posArr });

test('ranks three standard plans by distinct starters, natural positions and bench coverage', () => {
  const roster = formations['4-3-3'].map((pos, index) => player(index + 1, 140, [pos]));
  roster.push(player(20, 120, ['MC']), player(21, 121, ['AML']));
  const results = recommendFormations(roster);
  assert.equal(results.length, 3);
  assert.equal(results[0].name, '4-3-3');
  assert.equal(results[0].filled, 11);
  assert.equal(results[0].natural, 11);
  assert.equal(results[0].reserves, 2);
  assert.equal(new Set(results[0].slots.map(slot => slot.starter.id)).size, 11);
  assert.deepEqual(recommendFormations([]), []);
});

test('suggested roles affect lineup selection and use only known attributes', () => {
  const winger = {
    ...player(2, 130, ['AML']),
    attrs: { Crossing: 19, Dribbling: 19, Acceleration: 19, Pace: 19, Technique: 19 }
  };
  const other = { ...player(1, 150, ['AML']), attrs: { Crossing: 10, Dribbling: 10, Acceleration: 10, Pace: 10, Technique: 10 } };
  const keeper = player(3, 140, ['GK']);
  const plans = recommendFormations([other, winger, keeper]);
  const plan = plans.find(result => result.slots.some(slot => slot.position === 'AML'));
  const slot = plan.slots.find(slot => slot.position === 'AML');
  assert.equal(slot.starter.id, 2);
  assert.equal(slot.role, 'Winger');
  assert.equal(slot.starter.roleScore, 19);
  assert.equal(slot.reserve.roleScore, 10);
  assert.equal(plan.slots.find(slot => slot.position === 'GK').role, '');
  assert.deepEqual(analyzeFormation(plan.slots.map(slot => slot.position),
    [other, winger, keeper],
    plan.slots.map(slot => slot.role)), plan.slots);
});

test('unknown natural positions do not trigger a secondary-position recommendation', () => {
  const slots = analyzeFormation(formations['4-4-2'], [
    player(1, 140, [], ['GK']), player(2, 135, [], ['GK'])
  ]);
  assert.ok(slots.find(slot => slot.position === 'GK').reserve);
  assert.ok(!formationNeeds(slots).some(({ index }) => slots[index].position === 'GK'));
});

test('manual plans keep eleven slots and exactly one goalkeeper', () => {
  for (const positions of Object.values(formations)) {
    assert.equal(positions.length, 11);
    assert.equal(positions.filter(position => position === 'GK').length, 1);
    assert.equal(analyzeFormation(positions, []).length, 11);
  }
  assert.throws(() => analyzeFormation(Array(11).fill('DC'), []));
});

test('suggests eleven different starters and fills both center-back slots when players overlap', () => {
  const positions = formations['4-2-3-1'];
  const others = positions.filter(pos => !['DR', 'DC'].includes(pos));
  const roster = [
    player(1, 170, ['DC'], ['DC', 'DR']),
    player(2, 145, ['DC']),
    player(3, 140, ['DC']),
    ...others.map((pos, i) => player(10 + i, 125, [pos]))
  ];
  const slots = analyzeFormation(positions, roster);
  assert.equal(new Set(slots.map(slot => slot.starter.id)).size, 11);
  assert.equal(slots.find(slot => slot.position === 'DR').starter.id, 1);
  assert.equal(slots.find(slot => slot.position === 'DR').starter.natural, false);
  assert.deepEqual(slots.filter(slot => slot.position === 'DC').map(slot => slot.starter.id).sort(), [2, 3]);
});

test('prefers natural positions, uses known CA for ties, and exposes shared reserves', () => {
  const positions = formations['4-4-2'];
  const slots = analyzeFormation(positions, [
    player(1, 130, ['ML']), player(2, 140, ['ML']),
    player(3, 140, ['MR']), player(4, 180, ['AMC'], ['ML', 'MR']),
    player(5, 80, [], ['GK'])
  ]);
  const left = slots.find(slot => slot.position === 'ML');
  const right = slots.find(slot => slot.position === 'MR');
  assert.equal(left.starter.id, 2);
  assert.equal(right.starter.id, 3);
  assert.equal(left.reserve.id, 1);
  assert.equal(right.reserve.id, 4);
  assert.deepEqual(left.sharedReserves.map(option => [option.id, option.position]), [[4, 'MR']]);
  assert.equal(slots.find(slot => slot.position === 'GK').starter.id, 5);
  assert.equal(slots.find(slot => slot.position === 'ST').starter, null);
});

test('one utility substitute does not count as independent backup on both wings', () => {
  const slots = analyzeFormation(formations['4-4-2'], [
    player(1, 150, ['ML']), player(2, 150, ['MR']),
    player(3, 120, [], ['ML', 'MR'])
  ]);
  const wings = slots.filter(slot => ['ML', 'MR'].includes(slot.position));
  assert.equal(wings.filter(slot => slot.reserve).length, 1);
  const uncovered = wings.find(slot => !slot.reserve);
  assert.deepEqual(uncovered.sharedReserves.map(option => option.id), [3]);
});

test('a clear advantage in the selected role can beat a natural position', () => {
  const positions = formations['4-4-2'];
  const roles = Array(11).fill(''); roles[5] = 'Winger';
  const attrs = score => ({ Crossing: score, Dribbling: score, Acceleration: score, Pace: score, Technique: score });
  const roster = [
    { ...player(1, 180, ['ML']), attrs: attrs(10) },
    { ...player(2, 100, ['ML']), attrs: attrs(16) },
    { ...player(3, 200, ['AMC'], ['ML']), attrs: attrs(20) }
  ];
  assert.equal(analyzeFormation(positions, roster)[5].starter.id, 1);
  const left = analyzeFormation(positions, roster, roles)[5];
  assert.equal(left.role, 'Winger');
  assert.equal(left.starter.id, 3);
  assert.equal(left.starter.roleScore, 20);
  assert.equal(left.reserve.id, 2);
  assert.equal(left.reserve.roleScore, 16);
  const closeRoster = [...roster.slice(0, 2), { ...roster[2], attrs: { ...attrs(17), Crossing: 16 } }];
  assert.equal(analyzeFormation(positions, closeRoster, roles)[5].starter.id, 2);
});

test('the best role fit stays available to fill another slot in the XI', () => {
  const positions = [...formations['4-3-3']];
  const roles = Array(11).fill('');
  roles[6] = 'Channel Midfielder';
  const attrs = score => ({ OffTheBall: score, WorkRate: score, Stamina: score, Acceleration: score, Passing: score });
  const roster = [
    { ...player(1, 145, ['MC']), attrs: attrs(16) },
    { ...player(2, 176, ['AMC'], ['AMC', 'MC']), attrs: attrs(18) },
    ...positions.flatMap((position, index) => index === 6 ? [] : [{ ...player(index + 10, 120, [position]), attrs: attrs(12) }])
  ];
  assert.equal(analyzeFormation(positions, roster, roles)[6].starter.id, 2);
  positions[7] = 'AMC';
  const slots = analyzeFormation(positions, roster, roles);
  assert.equal(slots[6].starter.id, 1);
  assert.equal(slots[7].starter.id, 2);
});

test('missing or invalid role attributes stay unknown and unselected roles preserve selection', () => {
  const positions = formations['4-4-2'];
  const roster = [player(1, 180, ['ML']), { ...player(2, 100, ['ML']), attrs: { Crossing: 20 } }];
  const roles = Array(11).fill(''); roles[5] = 'Winger';
  const slots = analyzeFormation(positions, roster, roles);
  assert.equal(slots[5].starter.id, 1);
  assert.equal(slots[5].starter.roleScore, null);
  assert.equal(slots[5].reserve.roleScore, null);
  assert.equal(analyzeFormation(positions, roster)[5].role, '');
  assert.equal(analyzeFormation(positions, roster)[5].starter.roleScore, null);
  roster[1].attrs = { Crossing: 20, Dribbling: 20, Acceleration: 20, Pace: 20, Technique: 20 };
  assert.equal(analyzeFormation(positions, roster, roles)[5].starter.id, 1);
  assert.equal(analyzeFormation(positions, roster, roles)[5].reserve.roleScore, 20);
});

test('formation needs rank absence, backup coverage, secondary fit and known CA gaps selectively', () => {
  const starter = { natural: true, ca: 140, roleScore: null };
  const reserve = { natural: true, ca: 125, roleScore: null };
  const slots = [
    { starter, reserve },
    { starter, reserve: { ...reserve, ca: 120 } },
    { starter: { ...starter, natural: false }, reserve },
    { starter, reserve: null, sharedReserves: [{ id: 9 }] },
    { starter, reserve: null, sharedReserves: [] },
    { starter: null, reserve: null },
    { role: 'Winger', starter: { ...starter, roleScore: 11 }, reserve: { ...reserve, roleScore: 10 } },
    { role: 'Winger', starter: { ...starter, roleScore: 11 }, reserve },
    { starter: { ...starter, ca: 0 }, reserve: { ...reserve, ca: 0 } }
  ];
  const needs = formationNeeds(slots);
  assert.deepEqual(needs.map(need => need.index), [5, 4, 3, 2, 1, 6]);
  assert.match(needs.find(need => need.index === 3).reason, /ร่วม/);
  assert.match(needs.find(need => need.index === 6).reason, /12\/20/);
});

test('formation roster includes only role scoring attributes needed for playable positions', () => {
  const { analyzeSquad } = require('../server/squadAnalysis');
  const dump = { meta: { myClub: 'Our club' }, players: [{
    ...player(1, 140, ['ML']), club: 'Our club',
    attrs: { Crossing: 15, Dribbling: 14, Finishing: 12, Reflexes: 5, Secret: 99 }
  }] };
  const [formationPlayer] = analyzeSquad(dump).formationPlayers;
  assert.equal(formationPlayer.attrs.Crossing, 15);
  assert.equal(formationPlayer.attrs.Dribbling, 14);
  assert.equal(formationPlayer.attrs.Finishing, undefined);
  assert.equal(formationPlayer.attrs.Reflexes, undefined);
  assert.equal(formationPlayer.attrs.Secret, undefined);
});

test('different roles assign two natural center-backs by fit and keep missing values unknown', () => {
  const positions = formations['4-4-2'];
  const roles = Array(11).fill('');
  roles[2] = 'Centre-Back'; roles[3] = 'Ball-Playing Centre-Back';
  const defender = { Marking: 18, Tackling: 18, Heading: 18, Positioning: 18, Anticipation: 18, JumpingReach: 18,
    Passing: 5, Vision: 5, Composure: 5, Technique: 5 };
  const passer = { Marking: 8, Tackling: 16, Heading: 8, Positioning: 16, Anticipation: 8, JumpingReach: 8,
    Passing: 16, Vision: 16, Composure: 16, Technique: 16 };
  const roster = [{ ...player(1, 150, ['DC']), attrs: passer }, { ...player(2, 140, ['DC']), attrs: defender }];
  const slots = analyzeFormation(positions, roster, roles);
  assert.equal(slots[2].starter.id, 2);
  assert.equal(slots[2].starter.roleScore, 18);
  assert.equal(slots[3].starter.id, 1);
  assert.equal(slots[3].starter.roleScore, 16);
  const singleRole = Array(11).fill(''); singleRole[2] = 'Centre-Back';
  for (const invalid of [0, 21, '18', null]) {
    const result = analyzeFormation(positions, [{ ...roster[1], attrs: { ...defender, Heading: invalid } }], singleRole);
    assert.equal(result[2].starter.roleScore, null);
  }
  const incompatible = Array(11).fill(''); incompatible[2] = 'Winger';
  assert.equal(analyzeFormation(positions, roster, incompatible)[2].role, '');
});
