// In-possession role lists follow the supplied game screens.
// Each pair records the green Key and blue Preferred highlights in FM27.
const playerRoles = (() => {
  const gameHighlights = {
    'Deep Lying Forward': [
      'Finishing FirstTouch Technique Composure OffTheBall Strength',
      'Dribbling Passing Anticipation Decisions Teamwork Vision Balance'
    ],
    'Centre-Forward': [
      'Finishing FirstTouch Heading Technique Composure OffTheBall Acceleration Strength',
      'Dribbling Passing Anticipation Decisions Agility Balance JumpingReach Pace'
    ],
    'Target Forward': [
      'Finishing Heading Aggression Bravery Composure OffTheBall Balance JumpingReach Strength',
      'FirstTouch Anticipation Decisions Teamwork'
    ],
    'Poacher': [
      'Finishing Heading Anticipation Composure Concentration OffTheBall Acceleration',
      'FirstTouch Technique Decisions Balance'
    ],
    'Channel Forward': [
      'Dribbling Finishing FirstTouch Technique Composure OffTheBall WorkRate Acceleration',
      'Crossing Heading Passing Anticipation Decisions Agility Balance Pace Stamina'
    ],
    'False Nine': [
      'Dribbling FirstTouch Passing Technique Composure Decisions OffTheBall Teamwork Vision Acceleration',
      'Finishing Anticipation Flair Agility Balance'
    ],
    'Winger': [
      'Crossing Dribbling Technique Teamwork Acceleration Agility Pace',
      'FirstTouch Passing Anticipation Flair OffTheBall WorkRate Balance Stamina'
    ],
    'Inside Forward': [
      'Dribbling Finishing FirstTouch Technique Anticipation Composure OffTheBall Acceleration Agility',
      'Crossing LongShots Passing Flair Vision WorkRate Balance Pace Stamina'
    ],
    'Playmaking Winger': [
      'Crossing Dribbling FirstTouch Passing Technique Composure Decisions OffTheBall Teamwork Vision Acceleration',
      'Anticipation Flair WorkRate Agility Pace Stamina'
    ],
    'Wide Forward': [
      'Dribbling Finishing FirstTouch Technique Anticipation OffTheBall Acceleration Agility Pace',
      'Crossing Passing Composure Flair WorkRate Balance Stamina'
    ],
    'Inside Winger': [
      'Dribbling FirstTouch Technique Composure Teamwork Acceleration Agility',
      'Crossing LongShots Passing Anticipation Flair OffTheBall Vision WorkRate Balance Pace Stamina'
    ],
    'Wide Midfielder': [
      'Crossing Passing Technique Decisions Teamwork WorkRate Stamina',
      'Dribbling FirstTouch Anticipation Composure OffTheBall Vision Acceleration Agility'
    ],
    'Central Midfielder': [
      'FirstTouch Passing Tackling Decisions Teamwork',
      'Technique Anticipation Composure Concentration OffTheBall Positioning Vision WorkRate Stamina'
    ],
    'Advanced Wing-Back': [
      'Crossing Dribbling Technique OffTheBall Teamwork WorkRate Acceleration Agility Pace Stamina',
      'FirstTouch Marking Passing Tackling Anticipation Decisions Flair Positioning Balance'
    ],
    'Goalkeeper': [
      'AerialReach CommandOfArea Communication Handling Reflexes Concentration Positioning Agility',
      'Kicking OneOnOnes Throwing Anticipation Decisions'
    ],
    'Ball-Playing Goalkeeper': [
      'AerialReach CommandOfArea Communication Handling Kicking Reflexes Concentration Positioning Agility',
      'Eccentricity OneOnOnes Passing Throwing Anticipation Composure Decisions'
    ],
    'No Nonsense Goalkeeper': [
      'AerialReach CommandOfArea Communication Handling Reflexes Concentration Positioning Agility',
      'OneOnOnes Anticipation Decisions'
    ],
    'Ball-Playing Centre-Back': [
      'Heading Marking Passing Tackling Anticipation Composure Positioning JumpingReach Strength',
      'FirstTouch Technique Aggression Bravery Concentration Decisions Vision Pace'
    ],
    'Advanced Centre-Back': [
      'Heading Marking Passing Tackling Technique Anticipation Composure Decisions Positioning Teamwork JumpingReach Strength',
      'Dribbling FirstTouch Aggression Bravery Concentration Vision Pace Stamina'
    ],
    'Overlapping Centre-Back': [
      'Crossing Heading Marking Tackling Anticipation WorkRate JumpingReach Pace Stamina Strength',
      'Dribbling Technique Aggression Bravery Composure Concentration Decisions OffTheBall Positioning Acceleration Agility'
    ],
    'No-Nonsense Centre-Back': [
      'Heading Marking Tackling Anticipation Positioning JumpingReach Strength',
      'Aggression Bravery Concentration Pace'
    ],
    'Centre-Back': [
      'Heading Marking Tackling Anticipation Positioning JumpingReach Strength',
      'Aggression Bravery Composure Concentration Decisions Pace'
    ],
    'Wide Centre-Back': [
      'Heading Marking Tackling Anticipation Positioning JumpingReach Strength',
      'Dribbling Aggression Bravery Composure Concentration Decisions WorkRate Acceleration Agility Pace Stamina'
    ],
    'Defensive Midfielder': [
      'Tackling Anticipation Concentration Positioning Teamwork',
      'FirstTouch Marking Passing Aggression Composure Decisions WorkRate Stamina Strength'
    ],
    'Half Back': [
      'Heading Marking Tackling Anticipation Concentration Positioning Teamwork JumpingReach Strength',
      'FirstTouch Passing Aggression Bravery Composure Decisions WorkRate Stamina'
    ],
    'Deep Lying Playmaker': [
      'FirstTouch Passing Technique Composure Decisions Teamwork Vision',
      'Marking Tackling Anticipation Concentration OffTheBall Positioning WorkRate Balance Stamina'
    ],
    'Box To Box Playmaker': [
      'FirstTouch Passing Technique Composure Decisions OffTheBall Teamwork Vision WorkRate Stamina',
      'Dribbling LongShots Marking Tackling Anticipation Positioning Acceleration Agility Balance Pace'
    ],
    'Box To Box Midfielder': [
      'Passing Tackling OffTheBall Teamwork WorkRate Stamina',
      'Dribbling Finishing FirstTouch LongShots Technique Aggression Anticipation Composure Decisions Positioning Acceleration Balance Pace Strength'
    ],
    'Wing-Back': [
      'Crossing Marking Tackling Teamwork WorkRate Acceleration Pace Stamina',
      'Dribbling FirstTouch Passing Technique Anticipation Concentration Decisions OffTheBall Positioning Agility Balance'
    ],
    'Inside Full-Back': [
      'Heading Marking Tackling Anticipation Positioning Strength',
      'Dribbling Aggression Bravery Composure Concentration Decisions WorkRate Acceleration Agility JumpingReach Pace Stamina'
    ],
    'Full-Back': [
      'Marking Tackling Anticipation Concentration Positioning Teamwork Acceleration',
      'Crossing Dribbling Passing Technique Decisions WorkRate Agility Pace Stamina'
    ],
    'Inside Wing-Back': [
      'Passing Tackling Anticipation Composure Decisions Positioning Teamwork Acceleration',
      'FirstTouch Marking Technique Concentration WorkRate Agility Pace Stamina'
    ],
    'Playmaking Wing-Back': [
      'FirstTouch Passing Tackling Technique Composure Decisions Teamwork Vision Acceleration',
      'Crossing Dribbling Marking Anticipation Concentration OffTheBall Positioning WorkRate Agility Pace Stamina'
    ],
    'Channel Midfielder': [
      'Crossing FirstTouch Passing Technique Composure OffTheBall WorkRate Acceleration',
      'Dribbling LongShots Anticipation Decisions Flair Vision Agility Pace Stamina'
    ],
    'Attacking Midfielder': [
      'FirstTouch LongShots Passing Technique Composure Flair OffTheBall',
      'Crossing Dribbling Finishing Anticipation Decisions Vision Acceleration Agility'
    ],
    'Advanced Playmaker': [
      'FirstTouch Passing Technique Composure Decisions OffTheBall Teamwork Vision',
      'Crossing Dribbling Anticipation Flair Acceleration Agility'
    ],
    'Free Role': [
      'Dribbling FirstTouch LongShots Passing Technique Composure Flair OffTheBall Vision',
      'Crossing Finishing Anticipation Decisions Acceleration Agility'
    ],
    'Second Striker': [
      'Finishing FirstTouch Anticipation Composure OffTheBall Acceleration',
      'Dribbling LongShots Passing Technique Concentration Decisions WorkRate Agility Pace Stamina'
    ],
    'Midfield Playmaker': [
      'FirstTouch Passing Technique Composure Decisions OffTheBall Teamwork Vision',
      'Dribbling Tackling Anticipation Flair Positioning WorkRate Agility Stamina'
    ],
    'Wide Central Midfielder': [
      'FirstTouch Passing Tackling Decisions Teamwork',
      'Crossing Dribbling Technique Anticipation Composure Concentration OffTheBall Positioning Vision WorkRate Agility Stamina'
    ]
  };
  const criteria = new Map(Object.entries(gameHighlights).map(([role, [key, preferred]]) => {
    const keyAttributes = key.split(' ');
    const preferredAttributes = preferred.split(' ');
    return [role, { key: keyAttributes, preferred: preferredAttributes, attributes: [...keyAttributes, ...preferredAttributes] }];
  }));

  const roles = {
    ST: ['Deep Lying Forward', 'Centre-Forward', 'Target Forward', 'Poacher', 'Channel Forward', 'False Nine'],
    AML: ['Winger', 'Inside Forward', 'Playmaking Winger', 'Wide Forward', 'Inside Winger'],
    AMC: ['Attacking Midfielder', 'Advanced Playmaker', 'Free Role', 'Second Striker', 'Channel Midfielder'],
    ML: ['Wide Midfielder', 'Winger', 'Playmaking Winger', 'Inside Winger'],
    MC: ['Central Midfielder', 'Attacking Midfielder', 'Advanced Playmaker', 'Wide Central Midfielder', 'Channel Midfielder', 'Midfield Playmaker'],
    WBL: ['Wing-Back', 'Advanced Wing-Back', 'Inside Wing-Back', 'Playmaking Wing-Back'],
    DM: ['Defensive Midfielder', 'Deep Lying Playmaker', 'Box To Box Midfielder', 'Half Back', 'Box To Box Playmaker'],
    DL: ['Full-Back', 'Wing-Back', 'Inside Wing-Back', 'Inside Full-Back', 'Playmaking Wing-Back'],
    DC: ['Centre-Back', 'Advanced Centre-Back', 'Ball-Playing Centre-Back', 'No-Nonsense Centre-Back', 'Wide Centre-Back', 'Overlapping Centre-Back'],
    GK: ['Goalkeeper', 'Ball-Playing Goalkeeper', 'No Nonsense Goalkeeper']
  };
  const aliases = { AMR: 'AML', MR: 'ML', WBR: 'WBL', DR: 'DL' };
  const isKnownAttribute = value => Number.isInteger(value) && value >= 1 && value <= 20;
  return {
    options(position) {
      const key = aliases[position] ?? position;
      return Object.hasOwn(roles, key) ? roles[key] : [];
    },
    optionsForSelection(positions) {
      return [...new Set(positions.split(',').flatMap(position => this.options(position)))];
    },
    highlights(role) {
      return criteria.get(role) ?? null;
    },
    keys(role) {
      return criteria.get(role)?.attributes ?? [];
    },
    score(attrs, role) {
      const keys = criteria.get(role)?.attributes;
      if (!attrs || !keys) return null;
      let total = 0;
      for (const key of keys) {
        const value = attrs[key];
        if (!isKnownAttribute(value)) return null;
        total += value;
      }
      return total / keys.length;
    },
    isKnownAttribute
  };
})();

if (typeof module !== 'undefined') module.exports = playerRoles;
