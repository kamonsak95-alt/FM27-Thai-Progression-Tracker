const assert = require('node:assert/strict');
const test = require('node:test');
const { estimateAskingPrice } = require('../server/askingPrice');

const meta = { myClub: 'Buyer', myClubRep: 6000, gameDate: '2027-08-01' };
const player = { club: 'Seller', clubRep: 6000, value: 10_000_000, age: 27, ca: 140, pa: 150, expires: '2030-08-01' };

test('calculates a range from scanned market value and ignores the duplicate raw askingPrice field', () => {
  const range = estimateAskingPrice(player, meta);
  assert.ok(range.low > 0 && range.high > range.low);
  assert.deepEqual(estimateAskingPrice({ ...player, askingPrice: 99 }, meta), range);
  assert.equal(estimateAskingPrice({ ...player, value: null, askingPrice: 10_000_000 }, meta), null);
  assert.equal(estimateAskingPrice({ ...player, club: '' }, meta), null);
  assert.equal(estimateAskingPrice({ ...player, club: meta.myClub }, meta), null);
  assert.equal(estimateAskingPrice({ ...player, expires: '2027-07-30' }, meta), null);
});

test('reflects selling intent, remaining contract, potential and buying club reputation', () => {
  const ordinary = estimateAskingPrice(player, meta);
  const listed = estimateAskingPrice({ ...player, listed: true }, meta);
  const releasing = estimateAskingPrice({ ...player, setForRelease: true }, meta);
  assert.ok(releasing.high < listed.high && listed.high < ordinary.high);
  assert.ok(estimateAskingPrice({ ...player, notForSale: true }, meta).high > ordinary.high);
  assert.ok(estimateAskingPrice({ ...player, expires: '2028-01-01' }, meta).high < ordinary.high);
  assert.ok(estimateAskingPrice({ ...player, age: 19, pa: 190 }, meta).high > ordinary.high);
  assert.ok(estimateAskingPrice(player, { ...meta, myClubRep: 8000 }).high > ordinary.high);
  assert.ok(estimateAskingPrice({ ...player, expires: null }, meta).low > 0);
});
