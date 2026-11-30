const { getContractEnd } = require('./contractDates');

const validReputation = value => Number.isInteger(value) && value > 0 && value <= 10_000;

function estimateAskingPrice(player, meta = {}) {
  if (typeof player.club !== 'string' || !player.club.trim() || player.club === meta.myClub ||
    !Number.isSafeInteger(player.value) || player.value <= 0) return null;

  const expires = getContractEnd(player);
  const today = getContractEnd({ expires: meta.gameDate });
  if (expires && today && expires <= today) return null;

  const yearsLeft = expires && today
    ? (Date.parse(expires) - Date.parse(today)) / (365.25 * 86_400_000)
    : null;
  const contract = Math.min(yearsLeft ?? 2, 4) / 4;
  let multiplier = 0.9 + 0.7 * contract;
  if (player.setForRelease === true) multiplier = 0.3;
  else if (player.listed === true) multiplier = 0.65 + 0.25 * contract;
  else {
    if (player.notForSale === true) multiplier *= 1.4;
    if (Number.isInteger(player.age) && player.age > 0) {
      if (player.age >= 30) multiplier *= 1 - Math.min((player.age - 29) * 0.025, 0.2);
      if (player.age <= 23 && player.ca > 0 && player.pa > player.ca) {
        multiplier *= 1 + Math.min((player.pa - player.ca) / 200, 0.3);
      }
    }
  }

  // Without both club reputations, assume a neutral buyer.
  if (validReputation(meta.myClubRep) && validReputation(player.clubRep)) {
    multiplier *= 1 + Math.max(-0.15, Math.min(0.15, (meta.myClubRep - player.clubRep) / 15_000));
  }
  const estimate = player.value * multiplier;
  const spread = yearsLeft === null ? 0.25 : 0.15;
  return { low: Math.max(1, Math.floor(estimate * (1 - spread))), high: Math.max(1, Math.ceil(estimate * (1 + spread))) };
}

module.exports = { estimateAskingPrice };
