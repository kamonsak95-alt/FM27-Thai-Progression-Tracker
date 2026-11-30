const test = require('node:test');
const assert = require('node:assert/strict');
const { projectAttributesAtPA } = require('../server/paProjection');
const { ATTRIBUTE_KEYS } = require('../server/snapshotAttributes');

function player(position = 'ST', values = 12) {
  return {
    ca: 140, pa: 165, posNat: [position],
    attrs: Object.fromEntries(ATTRIBUTE_KEYS.map(key => [key, values])),
  };
}

test('spends the PA headroom on whole attribute points and reports the resulting CA', () => {
  const source = player();
  const result = projectAttributesAtPA(source);
  assert.equal(result.status, 'ok');
  assert.equal(result.estimatedCA, source.pa);
  assert.ok(result.caSpent >= 24.5 && result.caSpent <= 25);
  assert.equal(result.attributes.Reflexes, source.attrs.Reflexes);
  assert.ok(result.attributes.Finishing > source.attrs.Finishing);
  assert.ok(Object.entries(result.attributes).every(([key, value]) =>
    Number.isInteger(value) && value >= source.attrs[key] && value <= 20));
  assert.equal(source.attrs.Finishing, 12);
});

test('different primary positions use different CA costs and mirror equivalent positions', () => {
  const striker = projectAttributesAtPA(player('ST'));
  const keeper = projectAttributesAtPA(player('GK'));
  assert.notEqual(striker.costs.Finishing, keeper.costs.Finishing);
  assert.ok(keeper.costs.Reflexes > 0);
  assert.deepEqual(projectAttributesAtPA(player('DL')).attributes,
    projectAttributesAtPA(player('DR')).attributes);
});

test('at PA nothing grows, and exhausted attributes can leave CA below PA', () => {
  const atCeiling = player();
  atCeiling.pa = atCeiling.ca;
  const unchanged = projectAttributesAtPA(atCeiling);
  assert.equal(unchanged.estimatedCA, atCeiling.ca);
  assert.deepEqual(unchanged.attributes, atCeiling.attrs);
  const saturated = projectAttributesAtPA(player('ST', 20));
  assert.equal(saturated.estimatedCA, 140);
  assert.equal(saturated.caSpent, 0);
});

test('invalid data stays unavailable and incomplete or hidden attributes never get invented', () => {
  const source = player();
  for (const invalid of [{ ca: 0 }, { pa: 130 }, { posNat: ['invalid'] }, { attrs: { Finishing: 12 } }]) {
    assert.equal(projectAttributesAtPA({ ...source, ...invalid }).status, 'unavailable');
  }
  source.attrs.Passing = 0;
  source.attrs.Consistency = 15;
  const result = projectAttributesAtPA(source);
  assert.equal(result.status, 'ok');
  assert.equal(result.attributes.Passing, undefined);
  assert.equal(result.attributes.Consistency, undefined);
});
