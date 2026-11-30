const squadFormation = (() => {
  const roleDefinitions = typeof module !== 'undefined' ? require('./player-roles') : playerRoles;
  const positionRows = [
    [['ST', 'กองหน้า']],
    [['AML', 'ริมเส้นรุกซ้าย'], ['AMC', 'กลางรุก'], ['AMR', 'ริมเส้นรุกขวา']],
    [['ML', 'กลางซ้าย'], ['MC', 'กองกลาง'], ['MR', 'กลางขวา']],
    [['WBL', 'วิงแบ็กซ้าย'], ['DM', 'กลางรับ'], ['WBR', 'วิงแบ็กขวา']],
    [['DL', 'แบ็กซ้าย'], ['DC', 'เซ็นเตอร์แบ็ก'], ['DR', 'แบ็กขวา']],
    [['GK', 'ผู้รักษาประตู']]
  ];
  const labels = new Map(positionRows.flat());
  const formations = {
    '4-2-3-1': ['GK', 'DL', 'DC', 'DC', 'DR', 'DM', 'DM', 'AML', 'AMC', 'AMR', 'ST'],
    '4-3-3': ['GK', 'DL', 'DC', 'DC', 'DR', 'DM', 'MC', 'MC', 'AML', 'AMR', 'ST'],
    '4-4-2': ['GK', 'DL', 'DC', 'DC', 'DR', 'ML', 'MC', 'MC', 'MR', 'ST', 'ST'],
    '3-5-2': ['GK', 'DC', 'DC', 'DC', 'WBL', 'DM', 'MC', 'MC', 'WBR', 'ST', 'ST']
  };

  function roleScore(player, role) {
    const keys = roleDefinitions.keys(role);
    const values = keys.map(key => player.attrs?.[key]);
    return values.length && values.every(value => Number.isInteger(value) && value >= 1 && value <= 20)
      ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  }

  function bestRole(player, position) {
    let role = '';
    let fit = null;
    for (const option of roleDefinitions.options(position)) {
      const score = roleScore(player, option);
      if (score !== null && (fit === null || score > fit)) {
        role = option;
        fit = score;
      }
    }
    return { role, fit };
  }

  function betterScore(score, previous) {
    for (let index = 0; index < score.length; index++) {
      if (Math.abs(score[index] - previous[index]) > 1e-9) return score[index] > previous[index];
    }
    return false;
  }

  function assignPlayers(positions, players, roles) {
    const size = 1 << positions.length;
    const states = Array(size).fill(null);
    states[0] = { score: [0, 0, 0, 0, 0] };
    const comparableRoles = Array(positions.length).fill(true);
    const matches = players.map(player => {
      const eligible = [];
      positions.forEach((pos, slot) => {
        const natural = player.natural.has(pos);
        if (!player.playable.has(pos)) return;
        const role = roles[slot];
        const match = role === null ? bestRole(player, pos) : { role, fit: roleScore(player, role) };
        if (match.fit === null) comparableRoles[slot] = false;
        eligible.push({ slot, natural, ...match, bit: 1 << slot });
      });
      return { player, eligible };
    });
    // Preserve natural coverage where role scores cannot be compared fairly.
    for (const { player, eligible } of matches) {
      for (let mask = size - 1; mask >= 0; mask--) {
        const previous = states[mask];
        if (!previous) continue;
        for (const { slot, natural, role, fit, bit } of eligible) {
          if (mask & bit) continue;
          const next = mask | bit;
          const compareRole = comparableRoles[slot];
          const naturalBonus = Number(natural);
          const score = [
            previous.score[0] + 1,
            previous.score[1] + (compareRole ? 0 : naturalBonus),
            previous.score[2] + (compareRole ? fit + naturalBonus : 0),
            previous.score[3] + naturalBonus,
            previous.score[4] + player.rankCA
          ];
          if (!states[next] || betterScore(score, states[next].score)) {
            states[next] = { score, previous, slot, role, player: {
              ...player.summary, natural, naturalKnown: player.natural.size > 0, roleScore: fit
            } };
          }
        }
      }
    }
    const assigned = Array(positions.length).fill(null);
    let best = states.reduce((highest, state) => state && betterScore(state.score, highest.score) ? state : highest);
    while (best.previous) {
      assigned[best.slot] = best.player;
      if (roles[best.slot] === null) roles[best.slot] = best.role;
      best = best.previous;
    }
    return assigned;
  }

  function analyzeFormation(positions, roster, roles = [], suggestRoles = false) {
    if (positions.length !== 11 || positions.filter(pos => pos === 'GK').length !== 1 ||
        positions.some(pos => !labels.has(pos))) throw new Error('Invalid formation');
    roles = positions.map((position, index) => suggestRoles ? null
      : roleDefinitions.options(position).includes(roles[index]) ? roles[index] : '');
    const players = [...new Map(roster.filter(player => Number.isSafeInteger(player.id))
      .map(player => [player.id, player])).values()].map(({ id, name, ca, pos, posNat, posArr, attrs }) => {
      const natural = new Set(Array.isArray(posNat) ? posNat : []);
      const playable = new Set([...(Array.isArray(posArr) ? posArr : []), ...natural,
        ...(typeof pos === 'string' ? pos.split(',').map(value => value.trim().toUpperCase()) : [])]);
      return {
        summary: { id, name, ca }, natural, playable, attrs,
        rankCA: Number.isInteger(ca) && ca >= 1 && ca <= 200 ? ca : 0
      };
    }).sort((a, b) => a.summary.id - b.summary.id);
    const starters = assignPlayers(positions, players, roles);
    roles = roles.map(role => role ?? '');
    const starterIds = new Set(starters.flatMap(player => player ? [player.id] : []));
    const bench = players.filter(player => !starterIds.has(player.summary.id));
    const reserves = assignPlayers(positions, bench, roles);
    const benchPositions = new Map(bench.map(player => [player.summary.id, player.playable]));
    const benchPlayers = new Map(bench.map(player => [player.summary.id, player]));
    return positions.map((position, index) => {
      const sharedReserves = reserves.flatMap((player, slot) =>
        player && slot !== index && benchPositions.get(player.id).has(position)
          ? [{ ...player, roleScore: roleScore(benchPlayers.get(player.id), roles[index]), slot, position: positions[slot] }] : []);
      return { position, role: roles[index], starter: starters[index], reserve: reserves[index], sharedReserves };
    });
  }

  function recommendFormations(roster) {
    return Object.entries(formations).map(([name, positions]) => {
      const slots = analyzeFormation(positions, roster, [], true);
      const starters = slots.flatMap(slot => slot.starter ? [slot.starter] : []);
      const roleScores = starters.map(player => player.roleScore).filter(Number.isFinite);
      return {
        name, slots, filled: starters.length,
        natural: starters.filter(player => player.natural).length,
        reserves: slots.filter(slot => slot.reserve).length,
        rolesScored: roleScores.length,
        roleAverage: roleScores.length ? roleScores.reduce((sum, score) => sum + score, 0) / roleScores.length : null,
        totalCA: starters.reduce((sum, player) => sum + (Number.isInteger(player.ca) && player.ca >= 1 && player.ca <= 200 ? player.ca : 0), 0),
        needs: formationNeeds(slots)
      };
    }).filter(plan => plan.filled > 0).sort((a, b) =>
      b.filled - a.filled || b.natural - a.natural || b.reserves - a.reserves ||
      b.rolesScored - a.rolesScored || b.roleAverage - a.roleAverage || b.totalCA - a.totalCA
    ).slice(0, 3);
  }

  function formationNeeds(slots) {
    return slots.flatMap(({ starter, reserve, sharedReserves = [], role }, index) => {
      let priority, reason;
      if (!starter) { priority = 0; reason = 'ไม่มีตัวจริงในตำแหน่งนี้'; }
      else if (!reserve) {
        priority = sharedReserves.length ? 2 : 1;
        reason = sharedReserves.length ? 'ต้องใช้ตัวสำรองร่วมกับตำแหน่งอื่น' : 'ไม่มีตัวสำรองในตำแหน่งนี้';
      } else if (!starter.natural && starter.naturalKnown !== false) { priority = 3; reason = 'ตัวจริงเล่นตำแหน่งรอง'; }
      else if (Number.isInteger(starter.ca) && starter.ca > 0 && Number.isInteger(reserve.ca) && reserve.ca > 0 && starter.ca - reserve.ca >= 20) {
        priority = 4; reason = `CA ตัวสำรองห่างตัวจริง ${starter.ca - reserve.ca} คะแนน`;
      } else if (role && Number.isFinite(starter.roleScore) && Number.isFinite(reserve.roleScore) && starter.roleScore < 12 && reserve.roleScore < 12) {
        priority = 5; reason = 'ความเหมาะกับบทบาทของตัวจริงและสำรองต่ำกว่าเกณฑ์คร่าว ๆ 12/20';
      } else return [];
      return [{ index, reason, priority }];
    }).sort((a, b) => a.priority - b.priority || a.index - b.index).map(({ index, reason }) => ({ index, reason }));
  }

  return { positionRows, labels, formations, analyzeFormation, formationNeeds, recommendFormations };
})();

if (typeof module !== 'undefined') module.exports = squadFormation;
