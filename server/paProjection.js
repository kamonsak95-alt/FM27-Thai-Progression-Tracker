const weightsByPosition = require('./paAttributeWeights.json');
const { ATTRIBUTE_KEYS } = require('./snapshotAttributes');

const mirroredPositions = { DR: 'DL', WBR: 'WBL', AMR: 'AML', MR: 'ML' };
const validAbility = value => Number.isInteger(value) && value >= 1 && value <= 200;
const validAttribute = value => Number.isInteger(value) && value >= 1 && value <= 20;

// Nonnegative CA coefficients fitted to scanner data by primary position, controlling for foot and
// position counts. Anchor projections to scanned CA and hold those characteristics fixed.
function projectAttributesAtPA(player) {
  const currentCA = player.ca;
  const targetCA = player.pa;
  const unavailable = { status: 'unavailable', currentCA, targetCA };
  if (!validAbility(currentCA) || !validAbility(targetCA) || targetCA < currentCA) return unavailable;

  const position = player.posNat?.[0] || player.posArr?.[0] || player.pos?.split(',')[0]?.trim();
  const costs = Object.hasOwn(weightsByPosition, mirroredPositions[position] ?? position)
    ? weightsByPosition[mirroredPositions[position] ?? position] : null;
  if (!costs) return unavailable;

  const attributes = Object.fromEntries(ATTRIBUTE_KEYS
    .filter(key => validAttribute(player.attrs?.[key]))
    .map(key => [key, player.attrs[key]]));
  const weightedKeys = Object.entries(costs);
  const known = weightedKeys.filter(([key]) => Object.hasOwn(attributes, key));
  const totalWeight = weightedKeys.reduce((sum, [, cost]) => sum + cost, 0);
  const knownWeight = known.reduce((sum, [, cost]) => sum + cost, 0);
  if (knownWeight < totalWeight * 0.9) return unavailable;

  // Each upgrade is a whole point. Prioritize equal relative growth from each starting value.
  const upgrades = [];
  for (const [key, cost] of known) {
    const startingValue = attributes[key];
    for (let value = startingValue + 1; value <= 20; value++) {
      upgrades.push({ key, value, cost: Math.round(cost * 1000), growth: (value - startingValue) / startingValue });
    }
  }
  upgrades.sort((a, b) => a.growth - b.growth || b.cost - a.cost);
  const budget = (targetCA - currentCA) * 1000;
  let spent = 0;
  for (const { key, value, cost } of upgrades) {
    if (spent >= budget - 500) break;
    if (value !== attributes[key] + 1 || spent + cost > budget) continue;
    attributes[key] = value;
    spent += cost;
  }
  const caSpent = spent / 1000;
  return { status: 'ok', currentCA, targetCA, estimatedCA: Math.round(currentCA + caSpent),
    caSpent, position, attributes, costs };
}

module.exports = { projectAttributesAtPA };
