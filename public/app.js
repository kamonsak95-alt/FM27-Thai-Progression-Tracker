// FM27 Thai Progression Tracker & Scout - Client Logic

let state = {
  q: '',
  minAge: 15,
  maxAge: 45,
  minCA: 1,
  maxCA: 200,
  minPA: 1,
  maxPA: 200,
  pos: 'ALL',
  role: '',
  firstTeam: false,
  selectedPitchPositions: new Set(),
  natOnly: false,
  preset: 'all',
  trend: '',
  baseline: '',
  sort: 'ca',
  order: 'desc',
  page: 1,
  limit: 50,
  totalPages: 1,
  total: 0,
  myClub: '',
  gameDate: '',
  loadedCommit: ''
};

let stateStaff = {
  q: '',
  category: 'all',
  role: 'all',
  status: 'any',
  rep: 'any',
  minAge: 15,
  maxAge: 80,
  minCA: 1,
  maxCA: 200,
  minPA: 1,
  maxPA: 200,
  preset: 'all',
  sort: 'ca',
  order: 'desc',
  page: 1,
  limit: 50,
  totalPages: 1,
  total: 0
};

let debounceTimer = null;
let debounceStaffTimer = null;

// Attribute Groups mapping for FM
const ATTR_GROUPS = {
  Technical: [
    'Corners', 'Crossing', 'Dribbling', 'Finishing', 'FirstTouch',
    'FreeKicks', 'Heading', 'LongShots', 'LongThrows', 'Marking',
    'Passing', 'PenaltyTaking', 'Tackling', 'Technique'
  ],
  Mental: [
    'Aggression', 'Anticipation', 'Bravery', 'Composure', 'Concentration',
    'Decisions', 'Determination', 'Flair', 'Leadership', 'OffTheBall',
    'Positioning', 'Teamwork', 'Vision', 'WorkRate'
  ],
  Physical: [
    'Acceleration', 'Agility', 'Balance', 'JumpingReach', 'NaturalFitness',
    'Pace', 'Stamina', 'Strength'
  ],
  Goalkeeping: [
    'AerialReach', 'CommandOfArea', 'Communication', 'Eccentricity',
    'Handling', 'Kicking', 'OneOnOnes', 'Punching', 'Reflexes',
    'RushingOut', 'Throwing'
  ]
};

const PLAYER_ATTRIBUTE_THAI = {
  Corners: 'การเปิดลูกเตะมุม', Crossing: 'การเปิดบอลจากริมเส้น', Dribbling: 'การเลี้ยงบอล',
  Finishing: 'การจบสกอร์', FirstTouch: 'การจับบอลจังหวะแรก', FreeKicks: 'การยิงฟรีคิก',
  Heading: 'การโหม่ง', LongShots: 'การยิงไกล', LongThrows: 'การทุ่มไกล',
  Marking: 'การประกบตัว', Passing: 'การจ่ายบอล', PenaltyTaking: 'การยิงจุดโทษ',
  Tackling: 'การเข้าปะทะแย่งบอล', Technique: 'เทคนิคการเล่นบอล',
  Aggression: 'ความดุดัน', Anticipation: 'การอ่านจังหวะล่วงหน้า', Bravery: 'ความกล้าเข้าบอล',
  Composure: 'ความนิ่งในจังหวะกดดัน', Concentration: 'สมาธิในเกม', Decisions: 'การตัดสินใจ',
  Determination: 'ความมุ่งมั่น', Flair: 'ความคิดสร้างสรรค์ในการเล่น', Leadership: 'ภาวะผู้นำ',
  OffTheBall: 'การเคลื่อนที่ตอนไม่มีบอล', Positioning: 'การยืนตำแหน่งเกมรับ',
  Teamwork: 'การเล่นเป็นทีม', Vision: 'วิสัยทัศน์ในการจ่ายบอล', WorkRate: 'ความขยันในสนาม',
  Acceleration: 'อัตราเร่ง', Agility: 'ความคล่องตัว', Balance: 'การทรงตัว',
  JumpingReach: 'ระยะเอื้อมเมื่อกระโดด', NaturalFitness: 'ความฟิตตามธรรมชาติ',
  Pace: 'ความเร็วในการวิ่ง', Stamina: 'ความอึด', Strength: 'ความแข็งแกร่ง',
  AerialReach: 'ระยะเอื้อมรับบอลกลางอากาศ', CommandOfArea: 'การคุมเขตโทษ',
  Communication: 'การสื่อสารกับแนวรับ', Eccentricity: 'ความชอบเล่นนอกแบบของผู้รักษาประตู',
  Handling: 'การรับบอลให้อยู่มือ', Kicking: 'การเตะเปิดบอล', OneOnOnes: 'การเซฟจังหวะตัวต่อตัว',
  Punching: 'ความถี่ในการชกบอล', Reflexes: 'ปฏิกิริยาการเซฟ',
  RushingOut: 'ความถี่ในการออกมาตัดบอล', Throwing: 'การขว้างบอลเปิดเกม'
};

const SET_PIECE_ATTRIBUTES = ['Corners', 'FreeKicks', 'LongThrows', 'PenaltyTaking'];
const PROFILE_ATTRIBUTE_LABELS = {
  FreeKicks: 'Free Kick Taking', OffTheBall: 'Off The Ball',
  FirstTouch: 'First Touch', LongShots: 'Long Shots', LongThrows: 'Long Throws',
  PenaltyTaking: 'Penalty Taking', WorkRate: 'Work Rate',
  AerialReach: 'Aerial Reach', CommandOfArea: 'Command Of Area', OneOnOnes: 'One On Ones',
  Punching: 'Punching (Tendency)', RushingOut: 'Rushing Out (Tendency)',
  JumpingReach: 'Jumping Reach', NaturalFitness: 'Natural Fitness'
};

const profileAttributeLabel = key => PROFILE_ATTRIBUTE_LABELS[key] ?? key;

function attributeValueClass(value) {
  if (typeof value !== 'number') return 'attr-val-low';
  if (value === 20) return 'attr-val-perfect';
  if (value >= 15) return 'attr-val-top';
  if (value >= 10) return 'attr-val-good';
  if (value >= 7) return 'attr-val-avg';
  return 'attr-val-low';
}

function getProfileAttributeColumns(isGoalkeeper) {
  const { Technical, Mental, Physical, Goalkeeping } = ATTR_GROUPS;
  if (isGoalkeeper) {
    return [
      [['การรักษาประตู', [
        ...Goalkeeping.slice(0, 4), 'FirstTouch', ...Goalkeeping.slice(4, 7),
        'Passing', ...Goalkeeping.slice(7)
      ]]],
      [['จิตใจ', Mental]],
      [['ความฟิต', Physical], ['เทคนิค', ['FreeKicks', 'PenaltyTaking', 'Technique']]]
    ];
  }
  return [
    [['เทคนิค', Technical.filter(key => !SET_PIECE_ATTRIBUTES.includes(key))],
      ['ลูกตั้งเตะ', SET_PIECE_ATTRIBUTES]],
    [['จิตใจ', Mental]],
    [['ความฟิต', Physical], ['การรักษาประตู', Goalkeeping, true]]
  ];
}

// Personality labels (Thai label with English term)
const PERSONALITY_MAP = {
  ambition: 'ความทะเยอทะยาน (Ambition)',
  loyalty: 'ความจงรักภักดี (Loyalty)',
  professionalism: 'ความเป็นมืออาชีพ (Professionalism)',
  pressure: 'การรับแรงกดดัน (Pressure)',
  sportsmanship: 'น้ำใจนักกีฬา (Sportsmanship)',
  temperament: 'อารมณ์ / ความนิ่ง (Temperament)',
  adaptability: 'การปรับตัว (Adaptability)',
  controversy: 'การสร้างความขัดแย้ง (Controversy)'
};

const PLAYER_HIDDEN_ATTRIBUTES = {
  Consistency: 'ความสม่ำเสมอ (Consistency)',
  ImportantMatches: 'การเล่นในเกมสำคัญ (Important Matches)',
  InjuryProneness: 'ความเสี่ยงบาดเจ็บ (Injury Proneness)',
  Versatility: 'การปรับเล่นหลายตำแหน่ง (Versatility)',
  Dirtiness: 'การเล่นตุกติก (Dirtiness)'
};

// Elements
const el = {
  infoManager: document.getElementById('info-manager'),
  infoClub: document.getElementById('info-club'),
  infoSave: document.getElementById('info-save'),
  infoDate: document.getElementById('info-date'),
  infoBaseline: document.getElementById('info-baseline'),
  btnScan: document.getElementById('btn-scan'),
  btnScanText: document.getElementById('btn-scan-text'),
  selectBaseline: document.getElementById('select-baseline'),
  comparisonSummary: document.getElementById('comparison-summary'),
  filterSearch: document.getElementById('filter-search'),
  btnClearSearch: document.getElementById('btn-clear-search'),
  posGroup: document.getElementById('pos-group'),
  minAge: document.getElementById('min-age'),
  maxAge: document.getElementById('max-age'),
  valAge: document.getElementById('val-age'),
  minCA: document.getElementById('min-ca'),
  maxCA: document.getElementById('max-ca'),
  valCA: document.getElementById('val-ca'),
  minPA: document.getElementById('min-pa'),
  maxPA: document.getElementById('max-pa'),
  valPA: document.getElementById('val-pa'),
  totalCount: document.getElementById('total-count'),
  currentPage: document.getElementById('current-page'),
  totalPages: document.getElementById('total-pages'),
  selectLimit: document.getElementById('select-limit'),
  tableBody: document.getElementById('table-body'),
  btnPrevPage: document.getElementById('btn-prev-page'),
  btnNextPage: document.getElementById('btn-next-page'),
  paginationText: document.getElementById('pagination-text'),
  modal: document.getElementById('player-modal'),
  modalClose: document.getElementById('modal-close-btn'),
  toast: document.getElementById('toast'),
  updateBanner: document.getElementById('update-banner'),
  updateBannerBadge: document.getElementById('update-banner-badge'),
  updateDesc: document.getElementById('update-banner-desc'),
  btnApplyUpdate: document.getElementById('btn-apply-update'),
  btnDownloadUpdate: document.getElementById('btn-download-update'),
  btnBannerReload: document.getElementById('btn-banner-reload'),
  btnDismissUpdate: document.getElementById('btn-dismiss-update'),
  btnCheckUpdate: document.getElementById('btn-check-update'),
  btnViewChangelog: document.getElementById('btn-view-changelog'),
  changelogModal: document.getElementById('changelog-modal'),
  changelogClose: document.getElementById('changelog-modal-close'),
  btnChangelogClose: document.getElementById('btn-changelog-close'),
  btnChangelogApply: document.getElementById('btn-changelog-apply'),
  btnChangelogDownload: document.getElementById('btn-changelog-download'),
  btnChangelogReload: document.getElementById('btn-changelog-reload'),
  changelogMeta: document.getElementById('changelog-meta'),
  changelogList: document.getElementById('changelog-list'),
  changelogStaleAlert: document.getElementById('changelog-stale-alert'),
  alertLoadedCommit: document.getElementById('alert-loaded-commit'),
  alertLatestCommit: document.getElementById('alert-latest-commit'),
  tacticalPitchSection: document.getElementById('tactical-pitch-section'),
  btnTogglePitch: document.getElementById('btn-toggle-pitch'),
  btnClosePitchPopover: document.getElementById('btn-close-pitch-popover'),
  btnToggleCompactPos: document.getElementById('btn-toggle-compact-pos'),
  compactPosStrip: document.getElementById('compact-pos-strip'),
  btnCompactClear: document.getElementById('btn-compact-clear'),
  pitchToggleIcon: document.getElementById('pitch-toggle-icon'),
  pitchFilterSummary: document.getElementById('pitch-filter-summary'),
  pitchFilterCount: document.getElementById('pitch-filter-count'),
  checkNatOnly: document.getElementById('check-nat-only'),
  btnClearPitch: document.getElementById('btn-clear-pitch'),

  // Navigation Tabs
  tabBtnPlayers: document.getElementById('tab-btn-players'),
  tabBtnStaff: document.getElementById('tab-btn-staff'),
  sectionPlayers: document.getElementById('section-players'),
  sectionStaff: document.getElementById('section-staff'),

  // Staff Filters
  filterStaffSearch: document.getElementById('filter-staff-search'),
  btnClearStaffSearch: document.getElementById('btn-clear-staff-search'),
  filterStaffRole: document.getElementById('filter-staff-role'),
  filterStaffStatus: document.getElementById('filter-staff-status'),
  filterStaffRep: document.getElementById('filter-staff-rep'),
  minStaffAge: document.getElementById('min-staff-age'),
  maxStaffAge: document.getElementById('max-staff-age'),
  valStaffAge: document.getElementById('val-staff-age'),
  minStaffCA: document.getElementById('min-staff-ca'),
  maxStaffCA: document.getElementById('max-staff-ca'),
  valStaffCA: document.getElementById('val-staff-ca'),
  minStaffPA: document.getElementById('min-staff-pa'),
  maxStaffPA: document.getElementById('max-staff-pa'),
  valStaffPA: document.getElementById('val-staff-pa'),

  // Staff Table
  staffTotalCount: document.getElementById('staff-total-count'),
  staffCurrentPage: document.getElementById('staff-current-page'),
  staffTotalPages: document.getElementById('staff-total-pages'),
  selectStaffLimit: document.getElementById('select-staff-limit'),
  staffTableBody: document.getElementById('staff-table-body'),
  btnStaffPrevPage: document.getElementById('btn-staff-prev-page'),
  btnStaffNextPage: document.getElementById('btn-staff-next-page'),
  staffPaginationText: document.getElementById('staff-pagination-text'),

  // Staff Detail Modal
  staffModal: document.getElementById('staff-modal'),
  staffModalClose: document.getElementById('staff-modal-close-btn'),
  staffModalName: document.getElementById('staff-modal-name'),
  staffModalRole: document.getElementById('staff-modal-role'),
  staffModalClub: document.getElementById('staff-modal-club'),
  staffModalNat: document.getElementById('staff-modal-nat'),
  staffModalAge: document.getElementById('staff-modal-age'),
  staffModalHeaderStats: document.getElementById('staff-modal-header-stats'),
  staffModalStarsBlock: document.getElementById('staff-modal-stars-block'),
  staffModalStars: document.getElementById('staff-modal-stars'),
  staffModalCA: document.getElementById('staff-modal-ca'),
  staffModalPA: document.getElementById('staff-modal-pa'),
  staffModalAttrsContainer: document.getElementById('staff-modal-attrs-container'),
  staffModalPersonalityGrid: document.getElementById('staff-modal-personality-grid'),

  // Copy Buttons
  btnCopyPlayerName: document.getElementById('btn-copy-player-name'),
  btnCopyStaffName: document.getElementById('btn-copy-staff-name')
};

let latestUpdateData = null;
let currentPlayerName = '';
let playerProjectionRequest;
let currentStaffName = '';
const shortlist = createShortlist({
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value)
});
const serverShortlists = new Map();
const pendingShortlistChanges = new Set();

async function requestShortlist(ref, change, signal) {
  const response = await fetch('/api/shortlist?ref=' + encodeURIComponent(ref), {
    signal,
    ...(change && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-FM27-Shortlist': '1' },
      body: JSON.stringify(change)
    })
  });
  if (!response.ok) throw new Error('Shortlist HTTP ' + response.status);
  return response.json();
}

function readShortlist(ref) {
  try {
    return serverShortlists.get(ref) ?? shortlist.read(ref);
  } catch {
    return [];
  }
}

function setShortlistStar(button, saved) {
  const label = saved ? 'นำออกจาก Shortlist' : 'เพิ่มใน Shortlist';
  button.textContent = saved ? '★' : '☆';
  button.setAttribute('aria-pressed', String(saved));
  button.setAttribute('aria-label', label);
  button.title = label;
}

async function toggleShortlistStar(event, button) {
  event.stopPropagation();
  const { ref, playerId } = button.dataset;
  if (!ref || ref !== state.refCode || el.btnScan.disabled) {
    showToast('รอให้ Tracker โหลดข้อมูลเซฟปัจจุบันก่อน', true);
    return;
  }
  const key = ref;
  if (pendingShortlistChanges.has(key)) return;
  pendingShortlistChanges.add(key);
  try {
    const legacy = shortlist.read(ref);
    if (!serverShortlists.has(ref) && legacy.length) {
      await requestShortlist(ref, { action: 'seed', ids: legacy });
    }
    const result = await requestShortlist(ref, { action: 'toggle', id: Number(playerId) });
    serverShortlists.set(ref, result.ids);
    const saved = result.ids.includes(Number(playerId));
    document.querySelectorAll('.shortlist-star[data-player-id]').forEach(star => {
      if (star.dataset.ref === ref && star.dataset.playerId === playerId) setShortlistStar(star, saved);
    });
    if (state.preset === 'shortlist') loadPlayers();
  } catch {
    showToast('บันทึก Shortlist ไม่สำเร็จ', true);
  } finally {
    pendingShortlistChanges.delete(key);
  }
}
let playerListRequest;
let staffListRequest;

// Initialize
async function saveProfileImage(button) {
  const card = button.closest('.player-modal-card');
  const name = card.querySelector('.modal-player-name').textContent.trim();
  const filename = name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '').slice(0, 100);
  button.disabled = true;

  try {
    const canvas = await window.html2canvas(card, {
      backgroundColor: null,
      scale: 2,
      logging: false,
      scrollX: 0,
      scrollY: 0,
      async onclone(documentCopy, clonedCard) {
        const modal = clonedCard.closest('.modal-overlay');
        modal.style.display = 'block';
        modal.style.padding = '0';
        clonedCard.style.margin = '0';
        clonedCard.style.height = 'auto';
        clonedCard.style.boxShadow = 'none';
        clonedCard.classList.remove('player-profile-compact');
        for (const section of [clonedCard, ...clonedCard.querySelectorAll('.player-modal-overview, .player-modal-details')]) {
          section.style.flex = 'none';
          section.style.height = 'auto';
          section.style.maxHeight = 'none';
          section.style.overflow = 'visible';
          section.scrollTop = 0;
        }
        clonedCard.querySelectorAll('details:not([open]) > :not(summary)').forEach(element => element.remove());
        clonedCard.querySelectorAll('summary').forEach(summary => { summary.style.listStyle = 'none'; });
        for (const input of clonedCard.querySelectorAll('.toggle-switch input')) {
          const track = documentCopy.createElement('span');
          const dot = track.appendChild(documentCopy.createElement('span'));
          track.className = 'profile-image-switch';
          track.toggleAttribute('data-checked', input.checked);
          dot.className = 'profile-image-switch-dot';
          input.replaceWith(track);
        }
        for (const select of clonedCard.querySelectorAll('.form-select')) {
          const label = documentCopy.createElement('span');
          label.className = `${select.className} profile-image-select`;
          label.style.width = `${select.getBoundingClientRect().width}px`;
          label.textContent = select.selectedOptions[0]?.textContent ?? '';
          label.insertAdjacentHTML('beforeend', '<svg class="profile-image-chevron" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" fill="none" stroke="#a7b8cb" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>');
          select.replaceWith(label);
        }
        await Promise.all([...clonedCard.querySelectorAll('.nationality-flag')].map(async flag => {
          const source = new Image();
          source.src = flag.src;
          try {
            await source.decode();
          } catch {
            flag.remove();
            return;
          }
          const raster = documentCopy.createElement('canvas');
          raster.width = 32;
          raster.height = 24;
          raster.getContext('2d').drawImage(source, 0, 0, 32, 24);
          flag.loading = 'eager';
          flag.src = raster.toDataURL();
        }));
      }
    });
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Could not encode profile PNG');

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `FM27-${filename || 'profile'}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('ดาวน์โหลดรูปโปรไฟล์แล้ว');
  } catch (error) {
    console.error('Could not save profile image:', error);
    showToast('บันทึกรูปโปรไฟล์ไม่สำเร็จ', true);
  } finally {
    button.disabled = false;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-save-profile-image]').forEach(button => {
    button.addEventListener('click', () => saveProfileImage(button));
  });
  initHistorySaves();
  document.querySelectorAll('.pos-btn, .compact-pos-pill, .pitch-btn, .pitch-preset-btn').forEach(button => {
    const group = getPositionGroup(button.dataset.pos || button.dataset.presetPos);
    if (group) button.dataset.positionGroup = group;
  });
  initEventListeners();
  initMoneySettings();
  loadStatus().then(loadPlayers);
  checkForUpdates(true); // check quietly in background
  setInterval(() => {
    if (latestUpdateData?.isGit === true) checkForUpdates(true);
  }, 60000);
  setInterval(() => {
    if (latestUpdateData?.isGit !== true) checkForUpdates(true);
  }, 10 * 60 * 1000);
});

function getPositionGroup(position = '') {
  const code = position.trim().toUpperCase();
  if (code === 'GK') return 'gk';
  if (['DEF', 'DC', 'DL', 'DR', 'WB', 'WBL', 'WBR', 'SW'].includes(code)) return 'def';
  if (['MID', 'DM', 'MC', 'ML', 'MR', 'AM', 'AMC', 'AML', 'AMR'].includes(code)) return 'mid';
  if (['ATT', 'ST', 'FC'].includes(code)) return 'att';
  return '';
}

function renderPositionBadges(positions, naturalPositions = []) {
  return (positions || '').split(',').map(position => position.trim()).filter(Boolean)
    .map(position => {
      const natural = naturalPositions.includes(position);
      const marker = natural ? ' <span role="img" aria-label="ตำแหน่งถนัดโดยธรรมชาติ">◆</span>' : '';
      return `<span class="badge badge-pos" data-position-group="${getPositionGroup(position)}"${natural ? ' data-natural-position title="ตำแหน่งถนัดโดยธรรมชาติ"' : ''}>${escapeHtml(position)}${marker}</span>`;
    })
    .join('') || '–';
}

function renderProfilePitch(positions, naturalPositions = []) {
  const available = new Set([...(positions || '').split(',').map(code => code.trim()).filter(Boolean), ...naturalPositions]);
  const rows = [
    [['ST', 'กองหน้า']],
    [['AML', 'ตัวรุกฝั่งซ้าย'], ['AMC', 'กองกลางตัวรุก'], ['AMR', 'ตัวรุกฝั่งขวา']],
    [['ML', 'กองกลางฝั่งซ้าย'], ['MC', 'กองกลางตัวกลาง'], ['MR', 'กองกลางฝั่งขวา']],
    [['WBL', 'วิงแบ็กซ้าย'], ['DM', 'กองกลางตัวรับ'], ['WBR', 'วิงแบ็กขวา']],
    [['DL', 'แบ็กซ้าย'], ['DC', 'เซ็นเตอร์แบ็ก'], ['DR', 'แบ็กขวา']],
    [['GK', 'ผู้รักษาประตู']]
  ];
  const dots = rows.map((row, index) => row.map(([code, label], column) => {
    const level = available.has(code) ? 'available' : 'none';
    const status = level === 'available' ? 'ตำแหน่งที่เล่นได้' : 'ไม่พบข้อมูลตำแหน่งนี้';
    return `<span class="profile-position" data-position="${code}" data-level="${level}" style="left:${row.length === 1 ? 50 : 18 + column * 32}%;top:${12 + index * 15}%" title="${label} · ${status}"><i aria-hidden="true"></i>${code}</span>`;
  }).join('')).join('');
  const description = rows.flat().filter(([code]) => available.has(code))
    .map(([, label]) => label).join(' · ') || 'ไม่มีข้อมูลตำแหน่ง';
  return `<div class="profile-position-pitch" role="img" aria-label="${description}">
    <svg viewBox="0 0 160 210" aria-hidden="true"><rect x="7" y="7" width="146" height="196" rx="2"/><path d="M7 105h146M45 7v31h70V7M45 203v-31h70v31M64 7v13h32V7M64 203v-13h32v13"/><circle cx="80" cy="105" r="22"/></svg>
    ${dots}</div>`;
}

function createSearchDropdown(id, onChange, emptyResult = 'ไม่พบสัญชาติ') {
  const summary = document.getElementById(id);
  const allLabel = summary.textContent;
  const dropdown = summary.parentElement;
  const search = dropdown.querySelector('input');
  const options = dropdown.querySelector('.nationality-options');
  let names = [];
  let selected = '';
  const normalize = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

  function render() {
    const term = normalize(search.value);
    const matches = term ? names.filter(name => normalize(name).includes(term)) : ['', ...names];
    options.replaceChildren();
    for (const name of matches) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = name || allLabel;
      button.setAttribute('aria-pressed', String(name === selected));
      button.addEventListener('click', () => {
        control.value = name;
        control.exact = true;
        dropdown.open = false;
        summary.focus();
        onChange();
      });
      options.append(button);
    }
    if (!matches.length) options.textContent = emptyResult;
  }

  dropdown.addEventListener('toggle', () => {
    if (!dropdown.open) return;
    search.value = '';
    render();
    search.focus();
  });
  search.addEventListener('input', render);
  dropdown.addEventListener('keydown', event => {
    if (event.key === 'Escape' && dropdown.open) {
      event.preventDefault();
      dropdown.open = false;
      summary.focus();
    } else if (event.target === search && event.key === 'Enter') {
      event.preventDefault();
      options.querySelector('button')?.click();
    } else if (event.key === 'ArrowDown' && event.target !== summary) {
      event.preventDefault();
      (event.target === search ? options.firstElementChild : event.target.nextElementSibling)?.focus();
    } else if (event.target.matches('.nationality-options button') && event.key === 'ArrowUp') {
      event.preventDefault();
      (event.target.previousElementSibling ?? search).focus();
    }
  });
  document.addEventListener('click', event => {
    if (dropdown.open && !dropdown.contains(event.target)) dropdown.open = false;
  });
  const control = {
    exact: true,
    get value() { return selected; },
    set value(value) {
      selected = value;
      summary.textContent = value || allLabel;
    },
    setOptions(values) {
      if (values.length === names.length && values.every((name, index) => name === names[index])) return;
      names = values;
      if (dropdown.open) render();
    },
    focus() { summary.focus(); }
  };
  return control;
}

const nationalityInput = createSearchDropdown('filter-nationality', () => {
  clearNationality.disabled = !nationalityInput.value;
  state.page = 1;
  loadPlayers();
});
const clearNationality = document.getElementById('clear-nationality');
const footFilter = document.getElementById('filter-foot');
const playerTeamSide = document.getElementById('filter-player-team-side');
const playerClubFilter = createSearchDropdown('filter-player-club', () => {
  state.page = 1;
  loadPlayers();
}, 'ไม่พบสโมสร');
const playerGrowthSort = document.getElementById('player-growth-sort');
const playerComparisonHeading = document.getElementById('player-ca-comparison-heading');
const footLabels = new Map(Array.from(footFilter.options, option => [option.value, option.textContent]));
let attributeFilters = new Map();
const hiddenFilterLabels = { ...PERSONALITY_MAP, ...PLAYER_HIDDEN_ATTRIBUTES };
const hiddenFilterGroup = 'ลักษณะนิสัยและค่าพลังแฝง';
const selectedDivisions = new Set();
const maxSelectedDivisions = 12;
const divisionSelectionStatus = document.getElementById('division-selection-status');
const myDivisionFilter = document.getElementById('filter-my-division');
const manualDivisionFilters = document.getElementById('manual-division-filters');
const myDivisionStatus = document.getElementById('my-division-status');
let myDivision = null;
const divisionSearch = document.getElementById('filter-division-search');
const divisionOptions = document.getElementById('division-options');
let availableDivisions = [];

function updateDivisionSelection() {
  const count = selectedDivisions.size;
  divisionSelectionStatus.textContent = count === maxSelectedDivisions
    ? `เลือกครบ ${maxSelectedDivisions} ลีกแล้ว`
    : count ? `เลือกแล้ว ${count} จาก ${maxSelectedDivisions} ลีก` : `เลือกได้สูงสุด ${maxSelectedDivisions} ลีก`;
  for (const input of divisionOptions.querySelectorAll('input')) {
    input.disabled = !input.checked && count >= maxSelectedDivisions;
  }
}

function renderDivisionOptions() {
  const query = divisionSearch.value.trim().toLowerCase();
  const matches = availableDivisions.filter(name => name.toLowerCase().includes(query));
  divisionOptions.replaceChildren(...matches.map(name => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = selectedDivisions.has(name);
    input.addEventListener('change', () => {
      if (input.checked) selectedDivisions.add(name);
      else selectedDivisions.delete(name);
      updateDivisionSelection();
      state.page = 1;
      loadPlayers();
    });
    label.append(input, name);
    return label;
  }));
  if (!matches.length) divisionOptions.textContent = 'ไม่พบลีก / ดิวิชัน';
  updateDivisionSelection();
}
const transferFilters = new Map([
  ['maxValue', document.getElementById('filter-max-value')],
  ['maxWage', document.getElementById('filter-max-wage')],
  ['transferStatus', document.getElementById('filter-transfer-status')],
  ['contractMonths', document.getElementById('filter-contract-months')]
]);
const transferLabels = new Map(Array.from(transferFilters.get('transferStatus').options, option => [option.value, option.textContent]));

// FM27 Pre-Game Editor → Database → Currencies, per pound sterling.
const displayCurrencies = {
  GBP: { symbol: '£', rate: 1 },
  USD: { symbol: 'US$', rate: 1.348 },
  EUR: { symbol: '€', rate: 1.164 },
  THB: { symbol: '฿', rate: 44.8 }
};
const wagePeriods = {
  week: { factor: 1, label: 'สัปดาห์' },
  month: { factor: 52 / 12, label: 'เดือน' },
  year: { factor: 52, label: 'ปี' }
};
let displayCurrency = displayCurrencies.GBP;
let displayWagePeriod = wagePeriods.week;
const convertedMoneyFilters = new WeakMap();

function displayMoney(value, wage = false) {
  return value * displayCurrency.rate * (wage ? displayWagePeriod.factor : 1);
}

function setMoneyFilterValue(field, base) {
  const display = base === '' ? '' : String(Math.round(displayMoney(Number(base), field.dataset.moneyFilter === 'wage')));
  field.value = formatMoneyFilter(display);
  field.setCustomValidity('');
  convertedMoneyFilters.set(field, { display, base });
}

function initMoneySettings() {
  const currency = document.getElementById('display-currency');
  const period = document.getElementById('display-wage-period');
  const fields = [...document.querySelectorAll('[data-money-filter]')];
  const apply = () => {
    displayCurrency = displayCurrencies[currency.value];
    displayWagePeriod = wagePeriods[period.value];
    for (const label of document.querySelectorAll('[data-money-label]')) {
      const unit = label.hasAttribute('data-wage-unit') ? `/${displayWagePeriod.label}` : '';
      label.textContent = `${label.dataset.moneyLabel} (${displayCurrency.symbol}${unit})`;
    }
    for (const label of document.querySelectorAll('[data-table-wage-unit]')) {
      label.textContent = `${label.dataset.tableWageUnit || 'ต่อ'}${displayWagePeriod.label}`;
    }
  };
  const savedCurrency = localStorage.getItem('fm27.display-currency');
  const savedPeriod = localStorage.getItem('fm27.display-wage-period');
  if (Object.hasOwn(displayCurrencies, savedCurrency)) currency.value = savedCurrency;
  if (Object.hasOwn(wagePeriods, savedPeriod)) period.value = savedPeriod;
  apply();
  const refresh = () => {
    const limits = fields.map(getTransferFilterValue);
    apply();
    fields.forEach((field, index) => setMoneyFilterValue(field, limits[index]));
    localStorage.setItem('fm27.display-currency', currency.value);
    localStorage.setItem('fm27.display-wage-period', period.value);
    loadPlayers();
    if (stateStaff.total || el.tabBtnStaff.classList.contains('active')) loadStaff();
    if (!squadSection.hidden) {
      const activeView = squadBoard.querySelector('.squad-view-switch [aria-pressed="true"]')?.getAttribute('aria-controls');
      loadSquadAnalysis().then(() => {
        if (activeView && !squadSection.hidden) squadBoard.querySelector(`[aria-controls="${activeView}"]`)?.click();
      });
    }
  };
  currency.addEventListener('change', refresh);
  period.addEventListener('change', refresh);
}

function getTransferFilterValue(field) {
  if (field.hasAttribute('data-money-filter')) {
    const raw = field.value.replaceAll(',', '').trim();
    const amount = Number(raw);
    const converted = convertedMoneyFilters.get(field);
    if (converted?.display === raw) return converted.base;
    if (!/^\d+$/.test(raw) || !Number.isSafeInteger(amount) || amount <= 0) return '';
    const base = Math.floor(amount / displayMoney(1, field.dataset.moneyFilter === 'wage'));
    return base > 0 ? String(base) : '';
  }
  return field.validity.valid ? field.value : '';
}

function formatMoneyFilter(value) {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function initSkillChecklist({ dialogId, prefix, groupsByName, getFilters, onApply }) {
  const dialog = document.getElementById(dialogId);
  const form = document.getElementById(prefix + "-form");
  const search = document.getElementById(prefix + "-search");
  const groups = document.getElementById(prefix + "-rows");
  const empty = document.getElementById(prefix + "-empty");
  const entries = [];

  for (const [group, keys] of Object.entries(groupsByName)) {
    const hiddenGroup = dialogId === 'attribute-filters' && group === hiddenFilterGroup;
    const section = document.createElement(hiddenGroup ? 'details' : 'section');
    const heading = document.createElement(hiddenGroup ? 'summary' : 'h3');
    heading.textContent = group;
    section.append(heading);
    const items = keys.map(([key, name]) => {
      const row = document.createElement('div');
      row.className = 'attribute-filter-row';
      const minimum = document.createElement('input');
      Object.assign(minimum, { type: 'number', className: 'form-input', min: '1', max: '20', step: '1', required: true });
      minimum.setAttribute('aria-label', `ค่าขั้นต่ำ ${name}`);
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.addEventListener('change', () => { minimum.disabled = !checkbox.checked; });
      const label = document.createElement('label');
      label.append(checkbox, name);
      const canLimitMaximum = hiddenGroup && ['InjuryProneness', 'Dirtiness', 'controversy'].includes(key);
      const bound = canLimitMaximum ? document.createElement('select') : null;
      if (bound) {
        bound.className = 'form-select';
        bound.setAttribute('aria-label', `เกณฑ์ ${name}`);
        bound.add(new Option('ขั้นสูงสุด', 'max'));
        bound.add(new Option('ขั้นต่ำ', 'min'));
        bound.addEventListener('change', () => {
          minimum.setAttribute('aria-label', `ค่า${bound.selectedOptions[0].textContent} ${name}`);
        });
        checkbox.addEventListener('change', () => { bound.disabled = !checkbox.checked; });
        row.classList.add('hidden-filter-limit-row');
      }
      row.append(label);
      if (bound) row.append(bound);
      row.append(minimum);
      section.append(row);
      return { key, name: name.toLowerCase(), row, checkbox, minimum, bound };
    });
    entries.push({ section, items, hiddenGroup });
    groups.append(section);
  }

  function filterList() {
    const query = search.value.trim().toLowerCase();
    for (const { section, items, hiddenGroup } of entries) {
      for (const { row, name } of items) row.hidden = !name.includes(query);
      section.hidden = items.every(({ row }) => row.hidden);
      if (hiddenGroup && query && !section.hidden) section.open = true;
    }
    empty.hidden = entries.some(({ section }) => !section.hidden);
  }

  function restore(filters) {
    for (const { items, section, hiddenGroup } of entries) {
      if (hiddenGroup) section.open = items.some(({ key }) => filters.has(key + ':min') || filters.has(key + ':max'));
      for (const { key, checkbox, minimum, bound } of items) {
        const maximum = hiddenGroup && filters.has(key + ':max');
        const filterKey = hiddenGroup ? key + (maximum ? ':max' : ':min') : key;
        checkbox.checked = filters.has(filterKey);
        minimum.disabled = !checkbox.checked;
        minimum.value = filters.get(filterKey) ?? (bound ? 8 : 15);
        if (bound) {
          bound.value = checkbox.checked && !maximum ? 'min' : 'max';
          bound.disabled = !checkbox.checked;
          bound.dispatchEvent(new Event('change'));
        }
      }
    }
    search.value = '';
    filterList();
    groups.scrollTop = 0;
  }


  document.getElementById('cancel-' + dialogId).addEventListener('click', () => dialog.close());
  document.getElementById('clear-' + dialogId).addEventListener('click', () => {
    restore(new Map());
    search.focus();
  });
  search.addEventListener('input', filterList);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const selected = entries.flatMap(({ items, hiddenGroup }) => items.filter(({ checkbox }) => checkbox.checked)
      .map(({ key, minimum, bound }) => [hiddenGroup ? key + ':' + (bound?.value ?? 'min') : key, minimum]));
    const invalid = selected.find(([, input]) => !input.validity.valid);
    if (invalid) {
      search.value = '';
      filterList();
      const input = invalid[1];
      const section = input.closest('details');
      if (section) section.open = true;
      input.reportValidity();
      return;
    }
    dialog.close();
    onApply(new Map(selected.map(([key, input]) => [key, input.valueAsNumber])));
  });
  return () => {
    restore(getFilters());
    dialog.showModal();
    search.focus();
  };
}

const staffWage = document.getElementById('staff-max-wage');
const staffTeamSide = document.getElementById('filter-staff-team-side');
const staffClubFilter = createSearchDropdown('filter-staff-club', refreshStaffFilters, 'ไม่พบสโมสร');
const staffNationalityFilter = createSearchDropdown('filter-staff-nationality', refreshStaffFilters);
const staffPreferredRole = document.getElementById('filter-staff-preferred-role');
const staffTraining = document.getElementById('staff-training');
const staffTrainingStars = document.getElementById('staff-training-stars');
const staffGroupLabels = { coaching: 'การฝึกสอน (Coaching)', mental: 'จิตวิทยา (Mental)', scouting: 'การสรรหา (Scouting)', medical: 'การแพทย์และวิทยาศาสตร์กีฬา (Medical)' };
let staffSkills = new Map();
let staffOptions;
let showStaffSkills;

async function loadStaffOptions() {
  if (staffOptions) return;
  const response = await fetch('/api/staff/filter-options');
  if (!response.ok) throw new Error('โหลดรายการทักษะไม่สำเร็จ');
  const data = await response.json();
  if (staffOptions) return;
  staffOptions = data;
  for (const [key, label] of Object.entries(data.training)) staffTraining.add(new Option(label, key));
  showStaffSkills = initSkillChecklist({
    dialogId: 'staff-skills', prefix: 'staff-skill',
    groupsByName: Object.fromEntries(Object.entries(data.skills).map(([group, keys]) => [staffGroupLabels[group], keys])),
    getFilters: () => staffSkills,
    onApply: filters => { staffSkills = filters; refreshStaffFilters(); }
  });
}

function refreshStaffFilters() {
  stateStaff.page = 1;
  loadStaff();
}

function filterChip(label, remove, focusTarget) {
  const chip = document.createElement('button');
  chip.textContent = label;
  chip.type = 'button';
  chip.setAttribute('aria-label', `เอาตัวกรอง ${label} ออก`);
  const mark = document.createElement('span');
  mark.setAttribute('aria-hidden', 'true');
  mark.textContent = ' ×';
  chip.append(mark);
  chip.addEventListener('click', () => {
    remove();
    focusTarget.focus({ preventScroll: true });
  });
  return chip;
}

function getStaffExtraFilters() {
  const params = new URLSearchParams();
  const filters = [];
  const add = (label, remove) => filters.push([label, remove]);
  const club = staffClubFilter.value.trim();
  if (club) {
    params.set(staffClubFilter.exact ? 'clubExact' : 'club', club);
    add(`สโมสร ${club}`, () => {
      staffClubFilter.value = '';
      refreshStaffFilters();
    });
  }
  const nationality = staffNationalityFilter.value.trim();
  if (nationality) {
    params.set('nationality', nationality);
    add(`สัญชาติ ${nationality}`, () => {
      staffNationalityFilter.value = '';
      refreshStaffFilters();
    });
  }
  if (staffTeamSide.value) {
    params.set('teamSide', staffTeamSide.value);
    add(staffTeamSide.selectedOptions[0].textContent, () => {
      staffTeamSide.value = '';
      refreshStaffFilters();
    });
  }
  if (stateStaff.q.trim()) add(`ค้นหา “${stateStaff.q.trim()}”`, () => el.btnClearStaffSearch.click());
  if (stateStaff.excludeMyClub) {
    params.set('excludeMyClub', '1');
    add('นอกสโมสรเรา', () => { stateStaff.excludeMyClub = false; refreshStaffFilters(); });
  }
  const wage = Number(getTransferFilterValue(staffWage));
  if (wage) {
    params.set('maxWage', wage);
    add(`ค่าเหนื่อย ≤ ${formatWage(wage, '–', true)}`, () => {
      setMoneyFilterValue(staffWage, '');
      refreshStaffFilters();
    });
  }
  if (staffTrainingStars.value) {
    params.set('training', staffTraining.value);
    params.set('minTrainingStars', staffTrainingStars.value);
    add(`${staffTraining.selectedOptions[0].textContent} ≥ ${staffTrainingStars.value} ดาว`, () => {
      staffTraining.value = '';
      staffTrainingStars.value = '';
      refreshStaffFilters();
    });
  }
  const skills = new Map(Object.values(staffOptions?.skills ?? {}).flat());
  for (const [key, minimum] of staffSkills) {
    params.append('skill', `${key}:${minimum}`);
    const label = (skills.get(key) || key).split(' (')[0];
    add(`${label} ≥ ${minimum}`, () => { staffSkills.delete(key); refreshStaffFilters(); });
  }
  const staffSkillsBtn = document.getElementById('open-staff-skills');
  if (staffSkillsBtn) staffSkillsBtn.textContent = staffSkills.size ? `ทักษะทีมงาน (${staffSkills.size})` : 'ทักษะทีมงาน';
  const presetRole = { five_star: 'cat:coaching', hoyd: 'hoyd', diamond_scout: 'scout', god_physio: 'physio' }[stateStaff.preset];
  const presetStatus = stateStaff.preset === 'free_agents' ? 'unemployed' : null;
  if (stateStaff.preset !== 'all') {
    const preset = document.querySelector(`[data-staff-preset="${CSS.escape(stateStaff.preset)}"]`);
    if (preset) add(preset.textContent.trim(), () => {
      const resetRole = presetRole && el.filterStaffRole.value === presetRole;
      if (stateStaff.status === presetStatus) {
        stateStaff.status = el.filterStaffStatus.value = 'any';
      }
      stateStaff.preset = 'all';
      document.querySelectorAll('[data-staff-preset]').forEach(button =>
        button.classList.toggle('active', button.dataset.staffPreset === 'all'));
      if (resetRole) {
        stateStaff.category = stateStaff.role = el.filterStaffRole.value = 'all';
        if (stateStaff.sort === 'roleSkill') {
          stateStaff.sort = 'ca';
          stateStaff.order = 'desc';
          updateStaffSortHeaders();
        }
      }
      refreshStaffFilters();
    });
  }
  for (const id of ['filter-staff-role', 'filter-staff-status', 'filter-staff-rep']) {
    const select = document.getElementById(id);
    if ((select === el.filterStaffRole && select.value === presetRole) ||
        (select === el.filterStaffStatus && select.value === presetStatus)) continue;
    if (select.selectedIndex > 0) add(select.selectedOptions[0].textContent.trim(), () => {
      select.selectedIndex = 0;
      if (select === el.filterStaffRole) {
        stateStaff.role = stateStaff.category = 'all';
        if (stateStaff.sort === 'roleSkill') {
          stateStaff.sort = 'ca';
          stateStaff.order = 'desc';
          updateStaffSortHeaders();
        }
        refreshStaffFilters();
      } else select.dispatchEvent(new Event('change'));
    });
  }
  for (const [label, key, defaultMin, defaultMax] of [
    ['อายุ', 'Age', 15, 80], ['CA', 'CA', 1, 200], ['PA', 'PA', 1, 200]
  ]) {
    const min = stateStaff['min' + key], max = stateStaff['max' + key];
    if (min === defaultMin && max === defaultMax) continue;
    const text = `${label} ${min}–${max}`;
    add(text, () => {
      stateStaff['min' + key] = defaultMin;
      stateStaff['max' + key] = defaultMax;
      syncStaffRanges();
      refreshStaffFilters();
    });
  }
  const preferredRoleAvailable = stateStaff.role !== 'all';
  document.getElementById('staff-preferred-role-option').hidden = !preferredRoleAvailable;
  if (!preferredRoleAvailable) staffPreferredRole.checked = false;
  if (staffPreferredRole.checked) {
    params.set('includePreferredRole', '1');
    add('รวมคนที่สนใจทำตำแหน่งนี้', () => { staffPreferredRole.checked = false; refreshStaffFilters(); });
  }
  const canReset = filters.length || document.getElementById('saved-staff-search').dataset.selected || stateStaff.sort !== 'ca' || stateStaff.order !== 'desc';
  document.getElementById('clear-staff-extras').disabled = !canReset;
  const summary = document.getElementById('staff-active-filters');
  document.getElementById('staff-filter-summary').hidden = !filters.length;
  summary.replaceChildren(...filters.map(([label, remove]) => filterChip(label, remove, el.filterStaffSearch)));
  return params;
}

function initSavedFilters(scope, capture, restore, refreshSummary, savedSearchKey) {
  const savedSearchMenu = document.getElementById(`saved-${scope}-search`);
  const savedSearchLabel = document.getElementById(`saved-${scope}-search-label`);
  const savedSearchList = document.getElementById(`saved-${scope}-search-list`);
  const saveSearchButton = document.getElementById(`save-${scope}-search`);
  let savedSearches = new Map();
  async function requestSavedSearches(change) {
    const response = await fetch('/api/saved-searches?scope=' + scope, change ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-FM27-Saved-Searches': '1' },
      body: JSON.stringify(change)
    } : undefined);
    if (!response.ok) throw new Error('Saved searches request failed');
    savedSearches = new Map(await response.json());
    renderSavedSearches();
  }
  function selectSavedSearch(name = '') {
    savedSearchMenu.dataset.selected = name;
    savedSearchLabel.textContent = name || 'เลือกฟิลเตอร์';
  }
  function renderSavedSearches() {
    savedSearchList.replaceChildren();
    if (!savedSearches.size) {
      const empty = document.createElement('li');
      empty.textContent = 'ยังไม่มีฟิลเตอร์ที่บันทึกไว้';
      savedSearchList.append(empty);
    }
    for (const name of savedSearches.keys()) {
      const row = document.createElement('li');
      const pick = document.createElement('button');
      pick.type = 'button';
      pick.className = 'btn btn-secondary btn-sm';
      pick.textContent = name;
      pick.addEventListener('click', () => applySavedSearch(name));
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'btn btn-clear-filters btn-sm';
      remove.textContent = 'ลบ';
      remove.setAttribute('aria-label', `ลบฟิลเตอร์ ${name}`);
      remove.addEventListener('click', async () => {
        if (!confirm(`ลบฟิลเตอร์ “${name}” หรือไม่?`)) return;
        remove.disabled = true;
        try {
          await requestSavedSearches({ action: 'delete', name });
          if (savedSearchMenu.dataset.selected === name) selectSavedSearch();
          refreshSummary();
          savedSearchLabel.focus();
        } catch {
          remove.disabled = false;
          showToast('ลบฟิลเตอร์ไม่สำเร็จ', true);
        }
      });
      row.append(pick, remove);
      savedSearchList.append(row);
    }
  }
  saveSearchButton.disabled = true;
  requestSavedSearches().then(async () => {
    if (!savedSearchKey) return;
    const entries = JSON.parse(localStorage.getItem(savedSearchKey) ?? '[]');
    if (!entries.length) return;
    await requestSavedSearches({ action: 'import', entries });
    localStorage.removeItem(savedSearchKey);
  }).catch(() => showToast('โหลดหรือย้ายฟิลเตอร์เดิมไม่สำเร็จ', true))
    .finally(() => { saveSearchButton.disabled = false; });
  saveSearchButton.addEventListener('click', async () => {
    const name = prompt('ตั้งชื่อฟิลเตอร์')?.trim();
    if (!name) return;
    if (savedSearches.has(name) && !confirm(`บันทึกทับฟิลเตอร์ “${name}” หรือไม่?`)) return;
    const value = capture();
    saveSearchButton.disabled = true;
    try {
      await requestSavedSearches({ action: 'save', name, value });
      selectSavedSearch(name);
      refreshSummary();
      showToast(`บันทึกฟิลเตอร์ “${name}” แล้ว`);
    } catch {
      showToast('บันทึกฟิลเตอร์ไม่สำเร็จ', true);
    } finally {
      saveSearchButton.disabled = false;
    }
  });
  async function applySavedSearch(name) {
    const saved = savedSearches.get(name);
    if (!saved) return;
    savedSearchMenu.open = false;
    savedSearchLabel.focus();
    try {
      await restore(saved);
      selectSavedSearch(name);
      refreshSummary();
    } catch {
      showToast('ใช้ฟิลเตอร์ไม่สำเร็จ', true);
    }
  }
  return selectSavedSearch;
}

function initEventListeners() {
  const managerDialog = document.getElementById('manager-confirmation');
  const managerForm = document.getElementById('manager-confirmation-form');
  const managerError = document.getElementById('manager-confirmation-error');
  document.getElementById('open-manager-confirmation').onclick = () => {
    managerForm.reset();
    managerForm.elements.managerQuery.value = state.suggestedManagerName || '';
    const date = managerForm.elements.gameDate;
    date.required = state.managerDateRequired;
    document.getElementById('manager-confirmation-date').hidden = !date.required;
    managerError.textContent = '';
    managerDialog.showModal();
  };
  document.getElementById('cancel-manager-confirmation').onclick = () => managerDialog.close();
  managerForm.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = event.submitter;
    submit.disabled = true;
    managerError.textContent = '';
    try {
      const response = await fetch('/api/confirm-unemployed-manager', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-FM27-Confirm-Manager': '1' },
        body: JSON.stringify({
          scanId: state.scanId,
          managerQuery: managerForm.elements.managerQuery.value,
          gameDate: managerForm.elements.gameDate.value
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      managerDialog.close();
      await loadStatus();
      await loadPlayers();
    } catch (error) {
      managerError.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });
  for (const field of document.querySelectorAll('[data-money-filter]')) {
    field.addEventListener('keydown', event => {
      const caret = field.selectionStart;
      if (caret !== field.selectionEnd) return;
      if (event.key === 'Backspace' && field.value[caret - 1] === ',') field.setSelectionRange(caret - 1, caret - 1);
      if (event.key === 'Delete' && field.value[caret] === ',') field.setSelectionRange(caret + 1, caret + 1);
    });
    field.addEventListener('input', () => {
      convertedMoneyFilters.delete(field);
      field.setCustomValidity('');
      const digits = field.value.replaceAll(',', '');
      if (!/^\d*$/.test(digits)) return;
      const beforeCaret = field.value.slice(0, field.selectionStart).replaceAll(',', '').length;
      const formatted = formatMoneyFilter(digits);
      if (field.value === formatted) return;
      field.value = formatted;
      let caret = 0;
      for (let remaining = beforeCaret; remaining > 0; caret++) {
        if (formatted[caret] !== ',') remaining--;
      }
      field.setSelectionRange(caret, caret);
    });
    const format = () => {
      const raw = getTransferFilterValue(field);
      field.setCustomValidity(field.value.trim() && !raw ? 'กรอกจำนวนเต็มตั้งแต่ 1 ขึ้นไป' : '');
      if (raw) field.value = formatMoneyFilter(field.value.replaceAll(',', '').trim());
      if (!field.value.trim()) field.value = '';
    };
    field.addEventListener('change', format);
    field.addEventListener('blur', format);
  }
  const firstTeam = document.getElementById('player-first-team');
  firstTeam.addEventListener('change', () => {
    state.firstTeam = firstTeam.checked;
    state.page = 1;
    loadPlayers();
  });
  const roleSelect = document.getElementById('player-role');
  roleSelect.addEventListener('change', () => {
    state.role = roleSelect.value;
    state.sort = state.role ? 'roleScore' : 'ca';
    state.order = 'desc';
    updatePlayerSortHeaders();
    state.page = 1;
    loadPlayers();
  });
  const rangeFields = ['minAge', 'maxAge', 'minCA', 'maxCA', 'minPA', 'maxPA'];
  const searchFields = [...rangeFields, 'q', 'pos', 'role', 'natOnly', 'preset', 'trend', 'sort', 'order', 'excludeMyClub', 'firstTeam'];
  const selectSavedSearch = initSavedFilters('player', () => ({
      filters: Object.fromEntries(searchFields.map(field => [field, state[field]])),
      positions: [...state.selectedPitchPositions],
      attributes: [...attributeFilters],
      divisions: [...selectedDivisions],
      myDivision: myDivisionFilter.checked,
      nationality: nationalityInput.value.trim(),
      foot: footFilter.value,
      teamSide: playerTeamSide.value,
      club: playerClubFilter.value.trim(),
      clubExact: playerClubFilter.exact,
      transfer: [...transferFilters].map(([key, field]) => [key, getTransferFilterValue(field)])
    }), saved => {
    clearTimeout(debounceTimer);
    for (const field of searchFields) state[field] = saved.filters[field];
    if (state.sort === 'deltaCA' || state.sort === 'growthPercent') playerGrowthSort.value = state.sort;
    state.page = 1;
    state.selectedPitchPositions = new Set(saved.positions);
    attributeFilters = new Map(saved.attributes);
    selectedDivisions.clear();
    for (const division of saved.divisions) selectedDivisions.add(division);
    myDivisionFilter.checked = saved.myDivision;
    manualDivisionFilters.disabled = saved.myDivision;
    divisionSearch.value = '';
    renderDivisionOptions();
    nationalityInput.value = saved.nationality ?? '';
    clearNationality.disabled = !nationalityInput.value;
    footFilter.value = saved.foot;
    playerTeamSide.value = saved.teamSide ?? '';
    playerClubFilter.value = saved.club ?? '';
    playerClubFilter.exact = saved.clubExact === true;
    const transfer = new Map(saved.transfer);
    for (const [key, field] of transferFilters) {
      const value = String(transfer.get(key) ?? '');
      if (field.hasAttribute('data-money-filter')) setMoneyFilterValue(field, value);
      else field.value = value;
      field.setCustomValidity('');
    }
    el.filterSearch.value = state.q;
    el.btnClearSearch.style.display = state.q ? 'inline-flex' : 'none';
    if (el.checkNatOnly) el.checkNatOnly.checked = state.natOnly;
    for (const field of rangeFields) el[field].value = state[field];
    el.valAge.textContent = `${state.minAge} - ${state.maxAge}`;
    el.valCA.textContent = `${state.minCA} - ${state.maxCA}`;
    el.valPA.textContent = `${state.minPA} - ${state.maxPA}`;
    document.querySelectorAll('[data-preset]').forEach(button => {
      button.classList.toggle('active', button.dataset.preset === state.preset);
    });
    updatePitchUI();
    updatePlayerSortHeaders();
    loadPlayers();
  }, updatePlayerFilterSummary, 'fm27.player-searches.v1');
  const staffFields = [...rangeFields, 'q', 'category', 'role', 'status', 'rep', 'preset', 'sort', 'order', 'excludeMyClub'];
  const selectSavedStaffFilter = initSavedFilters('staff', () => ({
    filters: Object.fromEntries(staffFields.map(field => [field, stateStaff[field]])),
    skills: [...staffSkills],
    preferredRole: staffPreferredRole.checked,
    training: staffTraining.value,
    stars: staffTrainingStars.value,
    teamSide: staffTeamSide.value,
    club: staffClubFilter.value.trim(),
    clubExact: staffClubFilter.exact,
    nationality: staffNationalityFilter.value.trim(),
    wage: getTransferFilterValue(staffWage)
  }), async saved => {
    await loadStaffOptions();
    clearTimeout(debounceStaffTimer);
    for (const field of staffFields) stateStaff[field] = saved.filters[field];
    stateStaff.excludeMyClub = stateStaff.excludeMyClub === true;
    staffTeamSide.value = saved.teamSide ?? '';
    staffClubFilter.value = saved.club ?? '';
    staffClubFilter.exact = saved.clubExact === true;
    staffNationalityFilter.value = saved.nationality ?? '';
    if (stateStaff.sort === 'coachStars') stateStaff.sort = 'roleSkill';
    el.filterStaffSearch.value = stateStaff.q;
    el.btnClearStaffSearch.style.display = stateStaff.q ? 'inline-flex' : 'none';
    el.filterStaffRole.value = stateStaff.category === 'all' ? stateStaff.role : 'cat:' + stateStaff.category;
    el.filterStaffStatus.value = stateStaff.status;
    el.filterStaffRep.value = stateStaff.rep;
    staffPreferredRole.checked = saved.preferredRole === true;
    staffTraining.value = ['gkHandling', 'gkShotStop'].includes(saved.training) ? 'goalkeeping' : saved.training;
    staffTrainingStars.value = saved.stars;
    setMoneyFilterValue(staffWage, String(saved.wage ?? ''));
    staffSkills = new Map(saved.skills);
    for (const button of document.querySelectorAll('.staff-preset-btn')) {
      button.classList.toggle('active', button.dataset.staffPreset === stateStaff.preset);
    }
    syncStaffRanges();
    refreshStaffFilters();
  }, getStaffExtraFilters);
  const headerNav = document.querySelector('.header-nav-tabs');
  const appHeader = document.querySelector('.app-header');
  const headerStatus = appHeader.querySelector('.header-status');
  const narrowHeader = matchMedia('(max-width: 600px)');
  const nationalityFilter = document.querySelector('.player-nationality-filter');
  const playerFilterGrid = nationalityFilter.parentElement;
  const advancedFilterGrid = document.querySelector('#player-advanced-filters .player-extra-filter-grid');
  const staffFilterGrid = document.querySelector('.staff-filter-grid');
  const staffSecondaryFilters = staffFilterGrid.querySelectorAll('.staff-secondary-filter');
  const staffAdvancedGrid = document.querySelector('#staff-advanced-filters .staff-extra-grid');
  const placeResponsiveControls = () => {
    if (narrowHeader.matches) {
      appHeader.after(headerNav);
      advancedFilterGrid.prepend(nationalityFilter);
      staffAdvancedGrid.prepend(...staffSecondaryFilters);
    } else {
      headerStatus.before(headerNav);
      playerFilterGrid.append(nationalityFilter);
      staffFilterGrid.append(...staffSecondaryFilters);
    }
  };
  narrowHeader.addEventListener('change', placeResponsiveControls);
  placeResponsiveControls();
  const christmasThemeBtn = document.getElementById('btn-theme-christmas');
  if (christmasThemeBtn) {
    const applyTheme = enabled => {
      if (enabled) document.documentElement.dataset.theme = 'christmas';
      else delete document.documentElement.dataset.theme;
      christmasThemeBtn.setAttribute('aria-pressed', String(enabled));
      try { localStorage.setItem('fm27_theme', enabled ? 'christmas' : ''); } catch {}
    };
    let savedTheme = '';
    try { savedTheme = localStorage.getItem('fm27_theme') || ''; } catch {}
    applyTheme(savedTheme === 'christmas');
    christmasThemeBtn.addEventListener('click', () => {
      applyTheme(document.documentElement.dataset.theme !== 'christmas');
    });
  }
  for (const modal of [el.modal, el.staffModal]) modal.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const controls = [...modal.querySelectorAll('button, a[href], select, input, summary, [tabindex]')]
      .filter(control => control.tabIndex >= 0 && !control.disabled && control.getClientRects().length);
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  });
  staffPreferredRole.addEventListener('change', () => {
    stateStaff.page = 1;
    loadStaff();
  });
  myDivisionFilter.addEventListener('change', () => {
    manualDivisionFilters.disabled = myDivisionFilter.checked;
    state.page = 1;
    loadPlayers();
  });
  divisionSearch.addEventListener('input', renderDivisionOptions);
  document.getElementById('clear-divisions').addEventListener('click', () => {
    selectedDivisions.clear();
    divisionSearch.value = '';
    renderDivisionOptions();
    state.page = 1;
    loadPlayers();
  });
  const showPlayerSkills = initSkillChecklist({
    dialogId: 'attribute-filters', prefix: 'attribute-filter',
    groupsByName: {
      [hiddenFilterGroup]: Object.entries(hiddenFilterLabels),
      ...Object.fromEntries(Object.entries(ATTR_GROUPS).map(([group, keys]) =>
        [group, keys.map(key => [key, `${PLAYER_ATTRIBUTE_THAI[key]} (${key})`])]))
    },
    getFilters: () => attributeFilters,
    onApply: filters => { attributeFilters = filters; state.page = 1; loadPlayers(); }
  });
  document.getElementById('open-attribute-filters').addEventListener('click', showPlayerSkills);
  document.getElementById('open-staff-skills').addEventListener('click', async () => {
    try { await loadStaffOptions(); showStaffSkills(); }
    catch { showToast('โหลดรายการทักษะทีมงานไม่สำเร็จ', true); }
  });
  for (const field of [staffTraining, staffTrainingStars, staffWage, staffTeamSide]) {
    field.addEventListener('change', () => {
      if (!field.reportValidity()) return;
      refreshStaffFilters();
    });
  }
  function resetStaffFilters(preset, replacementRole, { nationality = '', club = '' } = {}) {
    selectSavedStaffFilter();
    clearTimeout(debounceStaffTimer);
    stateStaff.q = '';
    el.filterStaffSearch.value = '';
    el.btnClearStaffSearch.style.display = 'none';
    staffWage.value = '';
    staffTeamSide.value = '';
    staffClubFilter.value = club;
    staffClubFilter.exact = true;
    staffNationalityFilter.value = nationality;
    staffWage.setCustomValidity('');
    staffTraining.value = '';
    staffTrainingStars.value = '';
    staffSkills.clear();
    document.querySelectorAll('.staff-preset-btn').forEach(button => {
      button.classList.toggle('active', button.dataset.staffPreset === preset);
    });
    applyStaffPreset(preset);
    if (replacementRole) {
      const rolePicker = el.filterStaffRole;
      if (![...rolePicker.options].some(option => option.value === replacementRole.role)) {
        rolePicker.add(new Option(replacementRole.label, replacementRole.role));
      }
      rolePicker.value = replacementRole.role;
      stateStaff.role = replacementRole.role;
      stateStaff.excludeMyClub = true;
      stateStaff.sort = 'roleSkill';
      updateStaffSortHeaders();
    }
    el.filterStaffSearch.focus();
    refreshStaffFilters();
  }
  document.getElementById('clear-staff-extras').addEventListener('click', () => resetStaffFilters('all'));
  for (const field of transferFilters.values()) {
    field.addEventListener('change', () => {
      if (!field.reportValidity()) return;
      state.page = 1;
      loadPlayers();
    });
  }
  footFilter.addEventListener('change', () => {
    state.page = 1;
    loadPlayers();
  });
  playerTeamSide.addEventListener('change', () => {
    state.page = 1;
    loadPlayers();
  });
  document.getElementById('clear-player-filters').addEventListener('click', () => {
    playerGrowthSort.value = 'deltaCA';
    resetPlayerFilters();
  });
  document.getElementById('tab-btn-squad').addEventListener('click', () => switchTab('squad'));
  squadBoard.addEventListener('click', event => {
    const replacement = event.target.closest('[data-staff-replacement]');
    if (replacement) {
      switchTab('staff');
      resetStaffFilters('all', { role: replacement.dataset.staffReplacement, label: replacement.dataset.roleLabel });
      return;
    }
    const staffProfile = event.target.closest('[data-squad-staff-profile]');
    if (staffProfile) {
      if (!el.btnScan.disabled) openStaffModal(Number(staffProfile.dataset.squadStaffProfile), staffProfile);
      return;
    }
    if (event.target.closest('[data-squad-staff]')) {
      switchTab('staff');
      resetStaffFilters('myclub');
      return;
    }
    const profile = event.target.closest('[data-squad-player]');
    if (profile) {
      if (!el.btnScan.disabled) openPlayerModal(Number(profile.dataset.squadPlayer), undefined, squadBoard.dataset.scanId, profile.dataset.profileRole, profile.dataset.profilePosition);
      return;
    }
    const button = event.target.closest('[data-squad-scout]');
    if (!button) return;
    switchTab('players');
    resetPlayerFilters(button.dataset.squadScout, button.dataset.scoutRole);
  });
  function resetPlayerFilters(scoutPositions = '', scoutRole = '', { nationality = '', club = '' } = {}) {
    clearTimeout(debounceTimer);
    selectSavedSearch();
    Object.assign(state, { q: '', pos: scoutPositions || 'ALL', role: scoutRole, natOnly: false, baseline: '', sort: scoutRole ? 'roleScore' : 'ca', order: 'desc', page: 1 });
    state.excludeMyClub = Boolean(scoutPositions);
    state.selectedPitchPositions = new Set(scoutPositions ? scoutPositions.split(',') : []);
    attributeFilters.clear();
    myDivisionFilter.checked = false;
    manualDivisionFilters.disabled = false;
    selectedDivisions.clear();
    divisionSearch.value = '';
    renderDivisionOptions();
    footFilter.value = '';
    playerTeamSide.value = '';
    playerClubFilter.value = club;
    playerClubFilter.exact = true;
    for (const field of transferFilters.values()) {
      field.value = '';
      field.setCustomValidity('');
    }
    nationalityInput.value = nationality;
    clearNationality.disabled = !nationality;
    el.filterSearch.value = '';
    el.btnClearSearch.style.display = 'none';
    if (el.checkNatOnly) el.checkNatOnly.checked = false;
    if (el.selectBaseline) el.selectBaseline.value = '';
    updateComparisonSummary();
    document.querySelectorAll('[data-preset]').forEach(button => {
      button.classList.toggle('active', button.dataset.preset === 'all');
    });
    applyPreset('all');
    updatePitchUI();
    el.filterSearch.focus();
    loadPlayers();
  }
  el.modal.addEventListener('click', event => {
    const button = event.target.closest('[data-profile-nationality], [data-profile-club]');
    if (!button) return;
    closePlayerModal();
    switchTab('players');
    resetPlayerFilters('', '', { nationality: button.dataset.profileNationality, club: button.dataset.profileClub });
  });
  el.staffModal.addEventListener('click', event => {
    const button = event.target.closest('[data-profile-nationality], [data-profile-club]');
    if (!button) return;
    closeStaffModal();
    switchTab('staff', false);
    resetStaffFilters('all', null, { nationality: button.dataset.profileNationality, club: button.dataset.profileClub });
  });
  for (const id of ['btn-career-details', 'btn-player-advanced-filters', 'btn-staff-advanced-filters']) {
    const button = document.getElementById(id);
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    button.addEventListener('click', () => {
      const expanded = panel.hidden;
      panel.hidden = !expanded;
      button.setAttribute('aria-expanded', String(expanded));
    });
  }
  clearNationality.addEventListener('click', () => {
    nationalityInput.value = '';
    clearNationality.disabled = true;
    state.page = 1;
    loadPlayers();
    nationalityInput.focus();
  });
  // Copy Name Buttons
  if (el.btnCopyPlayerName) {
    el.btnCopyPlayerName.addEventListener('click', (e) => {
      e.stopPropagation();
      const name = currentPlayerName || (document.getElementById('modal-name')?.textContent || '');
      copyToClipboard(name, el.btnCopyPlayerName);
    });
  }

  if (el.btnCopyStaffName) {
    el.btnCopyStaffName.addEventListener('click', (e) => {
      e.stopPropagation();
      const name = currentStaffName || (el.staffModalName?.textContent || '');
      copyToClipboard(name, el.btnCopyStaffName);
    });
  }

  // Search
  el.filterSearch.addEventListener('input', (e) => {
    state.q = e.target.value;
    el.btnClearSearch.style.display = state.q ? 'block' : 'none';
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      state.page = 1;
      loadPlayers();
    }, 250);
  });

  el.btnClearSearch.addEventListener('click', () => {
    el.filterSearch.value = '';
    state.q = '';
    el.btnClearSearch.style.display = 'none';
    state.page = 1;
    loadPlayers();
  });

  // Presets
  const playerPresetButtons = document.querySelectorAll('button[data-preset]');
  document.getElementById('player-development-preset').addEventListener('change', event => {
    applyPreset(event.target.value);
    state.page = 1;
    loadPlayers();
  });
  playerPresetButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      applyPreset(btn.dataset.preset);
      state.page = 1;
      loadPlayers();
    });
  });

  // Generic Position Pills (ALL, GK, DEF, MID, ATT)
  if (el.posGroup) {
    el.posGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.pos-btn');
      if (!btn) return;
      const targetPos = btn.dataset.pos;
      if (targetPos === 'ALL') {
        state.selectedPitchPositions.clear();
        state.pos = 'ALL';
      } else if (targetPos === 'GK') {
        state.selectedPitchPositions = new Set(['GK']);
        state.pos = 'GK';
      } else if (targetPos === 'DEF') {
        state.selectedPitchPositions = new Set(['DL', 'DC', 'DR', 'WBL', 'WBR']);
        state.pos = 'DL,DC,DR,WBL,WBR';
      } else if (targetPos === 'MID') {
        state.selectedPitchPositions = new Set(['ML', 'MC', 'MR', 'DM', 'AML', 'AMC', 'AMR']);
        state.pos = 'ML,MC,MR,DM,AML,AMC,AMR';
      } else if (targetPos === 'ATT') {
        state.selectedPitchPositions = new Set(['ST']);
        state.pos = 'ST';
      }
      updatePitchUI();
      state.page = 1;
      loadPlayers();
    });
  }

  // Interactive Tactical Pitch Position Buttons
  document.querySelectorAll('.pitch-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const pos = btn.dataset.pos;
      if (state.selectedPitchPositions.has(pos)) {
        state.selectedPitchPositions.delete(pos);
      } else {
        state.selectedPitchPositions.add(pos);
      }

      if (state.selectedPitchPositions.size === 0) {
        state.pos = 'ALL';
      } else {
        state.pos = Array.from(state.selectedPitchPositions).join(',');
      }

      updatePitchUI();
      state.page = 1;
      loadPlayers();
    });
  });

  // Pitch Presets (ALL, ATT, AM, MID, WB, DEF, GK)
  document.querySelectorAll('.pitch-preset-btn').forEach(btn => {
    if (btn.id === 'btn-clear-pitch') return;
    btn.addEventListener('click', () => {
      const preset = btn.dataset.presetPos;
      if (preset === 'ALL') {
        state.selectedPitchPositions.clear();
        state.pos = 'ALL';
      } else if (preset === 'ATT') {
        state.selectedPitchPositions = new Set(['ST']);
        state.pos = 'ST';
      } else if (preset === 'AM') {
        state.selectedPitchPositions = new Set(['AML', 'AMC', 'AMR']);
        state.pos = 'AML,AMC,AMR';
      } else if (preset === 'MID') {
        state.selectedPitchPositions = new Set(['ML', 'MC', 'MR', 'DM']);
        state.pos = 'ML,MC,MR,DM';
      } else if (preset === 'WB') {
        state.selectedPitchPositions = new Set(['WBL', 'WBR']);
        state.pos = 'WBL,WBR';
      } else if (preset === 'DEF') {
        state.selectedPitchPositions = new Set(['DL', 'DC', 'DR']);
        state.pos = 'DL,DC,DR';
      } else if (preset === 'GK') {
        state.selectedPitchPositions = new Set(['GK']);
        state.pos = 'GK';
      }
      updatePitchUI();
      state.page = 1;
      loadPlayers();
    });
  });

  // Clear Pitch Filter Button
  if (el.btnClearPitch) {
    el.btnClearPitch.addEventListener('click', () => {
      state.selectedPitchPositions.clear();
      state.pos = 'ALL';
      updatePitchUI();
      state.page = 1;
      loadPlayers();
    });
  }

  // Toggle Collapse/Expand Pitch Section (Popover)
  if (el.btnTogglePitch && el.tacticalPitchSection) {
    el.btnTogglePitch.addEventListener('click', (e) => {
      e.stopPropagation();
      const isCollapsed = el.tacticalPitchSection.classList.toggle('collapsed');
      if (el.pitchToggleIcon) {
        el.pitchToggleIcon.textContent = isCollapsed ? '▼' : '▲';
      }
      if (el.btnTogglePitch) {
        el.btnTogglePitch.classList.toggle('active', !isCollapsed);
      }
    });
  }

  // Close Pitch Popover Button
  if (el.btnClosePitchPopover && el.tacticalPitchSection) {
    el.btnClosePitchPopover.addEventListener('click', () => {
      el.tacticalPitchSection.classList.add('collapsed');
      if (el.pitchToggleIcon) el.pitchToggleIcon.textContent = '▼';
      if (el.btnTogglePitch) el.btnTogglePitch.classList.remove('active');
    });
  }

  // Toggle Compact Position Strip
  if (el.btnToggleCompactPos && el.compactPosStrip) {
    el.btnToggleCompactPos.addEventListener('click', () => {
      const isHidden = el.compactPosStrip.style.display === 'none';
      el.compactPosStrip.style.display = isHidden ? 'flex' : 'none';
      el.btnToggleCompactPos.classList.toggle('active', isHidden);
    });
  }

  // Compact Position Strip Button Clicks
  document.querySelectorAll('.compact-pos-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      const pos = btn.dataset.pos;
      if (state.selectedPitchPositions.has(pos)) {
        state.selectedPitchPositions.delete(pos);
      } else {
        state.selectedPitchPositions.add(pos);
      }
      if (state.selectedPitchPositions.size === 0) {
        state.pos = 'ALL';
      } else {
        state.pos = Array.from(state.selectedPitchPositions).join(',');
      }
      updatePitchUI();
      state.page = 1;
      loadPlayers();
    });
  });

  // Clear Compact Position Filter
  if (el.btnCompactClear) {
    el.btnCompactClear.addEventListener('click', () => {
      state.selectedPitchPositions.clear();
      state.pos = 'ALL';
      updatePitchUI();
      state.page = 1;
      loadPlayers();
    });
  }

  // Natural Positions Only Checkbox Toggle
  if (el.checkNatOnly) {
    el.checkNatOnly.addEventListener('change', (e) => {
      state.natOnly = e.target.checked;
      state.page = 1;
      loadPlayers();
    });
  }

  // Inputs
  const bindRange = (minInput, maxInput, stateMinKey, stateMaxKey, valEl) => {
    const update = () => {
      let min = parseInt(minInput.value, 10);
      let max = parseInt(maxInput.value, 10);
      if (min > max) [min, max] = [max, min];
      state[stateMinKey] = min;
      state[stateMaxKey] = max;
      valEl.textContent = `${min} - ${max}`;
      clearTimeout(debounceTimer);
      state.page = 1;
      loadPlayers();
    };
    minInput.addEventListener('change', update);
    maxInput.addEventListener('change', update);
  };

  bindRange(el.minAge, el.maxAge, 'minAge', 'maxAge', el.valAge);
  bindRange(el.minCA, el.maxCA, 'minCA', 'maxCA', el.valCA);
  bindRange(el.minPA, el.maxPA, 'minPA', 'maxPA', el.valPA);

  // Baseline Snapshot Selector (if present)
  if (el.selectBaseline) {
    el.selectBaseline.addEventListener('change', (e) => {
      state.baseline = e.target.value;
      updateComparisonSummary();
      state.page = 1;
      loadPlayers();
    });
  }

  // Limit
  el.selectLimit.addEventListener('change', (e) => {
    state.limit = parseInt(e.target.value, 10);
    state.page = 1;
    loadPlayers();
  });

  // Pagination
  el.btnPrevPage.addEventListener('click', () => {
    if (state.page > 1) {
      state.page--;
      loadPlayers();
    }
  });

  el.btnNextPage.addEventListener('click', () => {
    if (state.page < state.totalPages) {
      state.page++;
      loadPlayers();
    }
  });

  // Table Column Sort
  playerGrowthSort.addEventListener('change', () => {
    if (state.sort !== playerComparisonHeading.dataset.sort) state.order = 'desc';
    state.sort = playerGrowthSort.value;
    state.page = 1;
    updatePlayerSortHeaders();
    loadPlayers();
  });
  updatePlayerSortHeaders();
  document.querySelectorAll('#players-table th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const sortKey = th.dataset.sort;
      if (state.sort === sortKey) {
        state.order = state.order === 'asc' ? 'desc' : 'asc';
      } else {
        state.sort = sortKey;
        state.order = ['name', 'club', 'askingPriceEstimate'].includes(sortKey) ? 'asc' : 'desc';
      }

      updatePlayerSortHeaders();

      state.page = 1;
      loadPlayers();
    });
  });

  // Scan Button
  el.btnScan.addEventListener('click', triggerScan);

  // Update System Listeners
  if (el.btnCheckUpdate) {
    el.btnCheckUpdate.addEventListener('click', () => checkForUpdates(false));
  }
  if (el.btnBannerReload) {
    el.btnBannerReload.addEventListener('click', () => {
      window.location.reload();
    });
  }
  if (el.btnChangelogReload) {
    el.btnChangelogReload.addEventListener('click', () => {
      window.location.reload();
    });
  }
  if (el.btnDismissUpdate) {
    el.btnDismissUpdate.addEventListener('click', () => {
      el.updateBanner.style.display = 'none';
    });
  }
  if (el.btnApplyUpdate) {
    el.btnApplyUpdate.addEventListener('click', applyUpdate);
  }
  if (el.btnViewChangelog) {
    el.btnViewChangelog.addEventListener('click', () => {
      openChangelogModal(latestUpdateData);
    });
  }
  if (el.changelogClose) {
    el.changelogClose.addEventListener('click', () => {
      el.changelogModal.style.display = 'none';
    });
  }
  if (el.btnChangelogClose) {
    el.btnChangelogClose.addEventListener('click', () => {
      el.changelogModal.style.display = 'none';
    });
  }
  if (el.btnChangelogApply) {
    el.btnChangelogApply.addEventListener('click', () => {
      el.changelogModal.style.display = 'none';
      applyUpdate();
    });
  }
  if (el.changelogModal) {
    el.changelogModal.addEventListener('click', (e) => {
      if (e.target === el.changelogModal) {
        el.changelogModal.style.display = 'none';
      }
    });
  }

  // Modal Close
  el.modalClose.addEventListener('click', closePlayerModal);

  el.modal.addEventListener('click', (e) => {
    if (e.target === el.modal) {
      closePlayerModal();
    }
  });

  // Close pitch popover when clicking outside
  document.addEventListener('click', (e) => {
    if (el.tacticalPitchSection && !el.tacticalPitchSection.classList.contains('collapsed')) {
      if (!el.tacticalPitchSection.contains(e.target) && (!el.btnTogglePitch || !el.btnTogglePitch.contains(e.target))) {
        el.tacticalPitchSection.classList.add('collapsed');
        if (el.pitchToggleIcon) el.pitchToggleIcon.textContent = '▼';
        if (el.btnTogglePitch) el.btnTogglePitch.classList.remove('active');
      }
    }
  });

  // Global Escape key to close modals and popovers
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') {
      if (el.tacticalPitchSection && !el.tacticalPitchSection.classList.contains('collapsed')) {
        el.tacticalPitchSection.classList.add('collapsed');
        if (el.pitchToggleIcon) el.pitchToggleIcon.textContent = '▼';
        if (el.btnTogglePitch) el.btnTogglePitch.classList.remove('active');
      }
      if (el.staffModal && el.staffModal.style.display !== 'none') {
        closeStaffModal();
      }
      if (el.modal && el.modal.style.display !== 'none') {
        closePlayerModal();
      }
      if (el.changelogModal && el.changelogModal.style.display !== 'none') {
        el.changelogModal.style.display = 'none';
      }
    }
  });

  // ==========================================================================
  // Staff Scouting Event Listeners
  // ==========================================================================

  // Tab Switcher
  if (el.tabBtnPlayers && el.tabBtnStaff) {
    el.tabBtnPlayers.addEventListener('click', () => switchTab('players'));
    el.tabBtnStaff.addEventListener('click', () => switchTab('staff'));
  }

  // Staff Search
  if (el.filterStaffSearch) {
    el.filterStaffSearch.addEventListener('input', (e) => {
      stateStaff.q = e.target.value;
      if (el.btnClearStaffSearch) {
        el.btnClearStaffSearch.style.display = stateStaff.q ? 'block' : 'none';
      }
      clearTimeout(debounceStaffTimer);
      debounceStaffTimer = setTimeout(() => {
        stateStaff.page = 1;
        loadStaff();
      }, 250);
    });
  }

  if (el.btnClearStaffSearch) {
    el.btnClearStaffSearch.addEventListener('click', () => {
      el.filterStaffSearch.value = '';
      stateStaff.q = '';
      el.btnClearStaffSearch.style.display = 'none';
      stateStaff.page = 1;
      loadStaff();
    });
  }

  // Staff Presets
  document.querySelectorAll('.staff-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.staff-preset-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const preset = btn.dataset.staffPreset;
      applyStaffPreset(preset);
      stateStaff.page = 1;
      loadStaff();
    });
  });

  // Staff Dropdowns (Role, Status, Reputation)
  if (el.filterStaffRole) {
    el.filterStaffRole.addEventListener('change', async (e) => {
      const val = e.target.value;
      if (val.startsWith('cat:')) {
        stateStaff.category = val.replace('cat:', '');
        stateStaff.role = 'all';
      } else if (val === 'all') {
        stateStaff.category = 'all';
        stateStaff.role = 'all';
      } else {
        stateStaff.category = 'all';
        stateStaff.role = val;
      }
      if (stateStaff.role !== 'all') {
        try {
          await loadStaffOptions();
          const keys = staffOptions?.roleKeys?.[stateStaff.role] ?? [];
          staffSkills = new Map(keys.map(key => [key, 15]));
        } catch {
          staffSkills.clear();
        }
      } else {
        staffSkills.clear();
      }
      stateStaff.sort = stateStaff.role === 'all' ? 'ca' : 'roleSkill';
      stateStaff.order = 'desc';
      updateStaffSortHeaders();
      stateStaff.page = 1;
      loadStaff();
    });
  }

  if (el.filterStaffStatus) {
    el.filterStaffStatus.addEventListener('change', (e) => {
      stateStaff.status = e.target.value;
      stateStaff.page = 1;
      loadStaff();
    });
  }

  if (el.filterStaffRep) {
    el.filterStaffRep.addEventListener('change', (e) => {
      stateStaff.rep = e.target.value;
      stateStaff.page = 1;
      loadStaff();
    });
  }

  // Staff Range Sliders
  function bindStaffRangeInput(minInput, maxInput, displayEl, stateMinKey, stateMaxKey) {
    if (!minInput || !maxInput) return;
    const update = () => {
      let min = parseInt(minInput.value, 10);
      let max = parseInt(maxInput.value, 10);
      if (min > max) { [min, max] = [max, min]; minInput.value = min; maxInput.value = max; }
      stateStaff[stateMinKey] = min;
      stateStaff[stateMaxKey] = max;
      if (displayEl) displayEl.textContent = `${min} - ${max}`;
      stateStaff.page = 1;
      loadStaff();
    };
    minInput.addEventListener('change', update);
    maxInput.addEventListener('change', update);
  }

  bindStaffRangeInput(el.minStaffAge, el.maxStaffAge, el.valStaffAge, 'minAge', 'maxAge');
  bindStaffRangeInput(el.minStaffCA, el.maxStaffCA, el.valStaffCA, 'minCA', 'maxCA');
  bindStaffRangeInput(el.minStaffPA, el.maxStaffPA, el.valStaffPA, 'minPA', 'maxPA');

  // Staff Table Page Limit
  if (el.selectStaffLimit) {
    el.selectStaffLimit.addEventListener('change', (e) => {
      stateStaff.limit = parseInt(e.target.value, 10);
      stateStaff.page = 1;
      loadStaff();
    });
  }

  // Staff Table Pagination
  if (el.btnStaffPrevPage) {
    el.btnStaffPrevPage.addEventListener('click', () => {
      if (stateStaff.page > 1) {
        stateStaff.page--;
        loadStaff();
      }
    });
  }

  if (el.btnStaffNextPage) {
    el.btnStaffNextPage.addEventListener('click', () => {
      if (stateStaff.page < stateStaff.totalPages) {
        stateStaff.page++;
        loadStaff();
      }
    });
  }

  // Staff Table Column Sorting
  document.querySelectorAll('th[data-staff-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const sortKey = th.dataset.staffSort;
      if (stateStaff.sort === sortKey) {
        stateStaff.order = stateStaff.order === 'asc' ? 'desc' : 'asc';
      } else {
        stateStaff.sort = sortKey;
        stateStaff.order = ['name', 'club', 'role', 'wageEstimate'].includes(sortKey) ? 'asc' : 'desc';
      }

      updateStaffSortHeaders();

      stateStaff.page = 1;
      loadStaff();
    });
  });

  // Staff Detail Modal Close
  if (el.staffModalClose) {
    el.staffModalClose.addEventListener('click', () => {
      closeStaffModal();
    });
  }

  if (el.staffModal) {
    el.staffModal.addEventListener('click', (e) => {
      if (e.target === el.staffModal) {
        closeStaffModal();
      }
    });
  }
}

function updatePlayerSortHeaders() {
  playerComparisonHeading.dataset.sort = playerGrowthSort.value;
  document.querySelectorAll('#players-table th[data-sort]').forEach(th => {
    const active = th.dataset.sort === state.sort;
    th.classList.remove('active-sort', 'asc', 'desc');
    if (active) {
      th.classList.add('active-sort', state.order);
      th.setAttribute('aria-sort', state.order === 'asc' ? 'ascending' : 'descending');
    } else {
      th.removeAttribute('aria-sort');
    }
  });
}

function updatePlayerFilterSummary() {
  const filters = [];
  const add = (label, remove) => filters.push([label, remove]);
  const refresh = () => { state.page = 1; loadPlayers(); };
  if (state.role) add(state.role, () => {
    const role = document.getElementById('player-role');
    role.value = '';
    role.dispatchEvent(new Event('change'));
  });
  if (state.q.trim()) add(`ค้นหา “${state.q.trim()}”`, () => el.btnClearSearch.click());
  if (state.pos !== 'ALL') {
    for (const code of state.pos.split(',')) {
      const label = document.querySelector(`.pitch-btn[data-pos="${code}"] .pitch-btn-label`)?.textContent.trim() || code;
      add(`ตำแหน่ง ${label}`, () => {
        state.selectedPitchPositions.delete(code);
        state.pos = state.pos.split(',').filter(position => position !== code).join(',') || 'ALL';
        if (state.pos === 'ALL') {
          state.natOnly = false;
          el.checkNatOnly.checked = false;
        }
        updatePitchUI();
        refresh();
      });
    }
  }
  if (state.natOnly) add('ตำแหน่งถนัดเท่านั้น', () => {
    el.checkNatOnly.checked = false;
    state.natOnly = false;
    refresh();
  });
  if (footFilter.value) add('เท้าถนัด '+footLabels.get(footFilter.value), () => {
    footFilter.value = '';
    refresh();
  });
  if (playerTeamSide.value) add(playerTeamSide.selectedOptions[0].textContent, () => {
    playerTeamSide.value = '';
    refresh();
  });
  if (playerClubFilter.value.trim()) add(`สโมสร ${playerClubFilter.value.trim()}`, () => {
    playerClubFilter.value = '';
    refresh();
  });
  for (const [term, value] of attributeFilters) {
    const [key, bound] = term.split(':');
    add(`${bound ? hiddenFilterLabels[key] : key} ${bound === 'max' ? '≤' : '≥'} ${value}`, () => {
      attributeFilters.delete(term);
      refresh();
    });
  }
  if (myDivisionFilter.checked) add(myDivision ? `ลีกทีมที่คุม · ${myDivision}` : 'ลีกทีมที่คุม · ไม่พบข้อมูลลีก', () => {
    myDivisionFilter.checked = false;
    myDivisionFilter.dispatchEvent(new Event('change'));
  });
  else for (const division of selectedDivisions) add(`ลีก ${division}`, () => {
    selectedDivisions.delete(division);
    renderDivisionOptions();
    refresh();
  });
  for (const [key, field] of transferFilters) {
    const value = getTransferFilterValue(field);
    if (!value) continue;
    const label = key === 'maxValue' ? `มูลค่า ≤ ${formatCurrency(Number(value), true)}`
      : key === 'maxWage' ? `ค่าเหนื่อย ≤ ${formatWage(Number(value), '–', true)}`
      : key === 'transferStatus' ? transferLabels.get(value) : `สัญญาหมดภายใน ${value} เดือน`;
    add(label, () => {
      if (field.dataset.moneyFilter) setMoneyFilterValue(field, '');
      else field.value = '';
      refresh();
    });
  }
  const wonderkids = state.preset === 'wonderkids';
  if (state.excludeMyClub) add('นักเตะนอกทีม', () => { state.excludeMyClub = false; refresh(); });
  if (nationalityInput.value.trim()) add(`สัญชาติ ${nationalityInput.value.trim()}`, () => clearNationality.click());
  if (state.preset && state.preset !== 'all') {
    const preset = document.querySelector(`[data-preset="${CSS.escape(state.preset)}"]`)
      ?? document.querySelector('#player-development-preset option:checked');
    if (preset) add(preset.textContent.trim(), () => {
      const { minAge, maxAge, minPA, maxPA } = state;
      if (state.preset === 'growth' && state.sort === playerGrowthSort.value) {
        state.sort = 'ca';
        state.order = 'desc';
        updatePlayerSortHeaders();
      }
      Object.assign(state, { preset: 'all', firstTeam: false, trend: '' });
      const age = wonderkids && minAge === 15 && maxAge === 21 ? [15, 45] : [minAge, maxAge];
      const pa = wonderkids && minPA === 150 && maxPA === 200 ? [1, 200] : [minPA, maxPA];
      for (const [key, [min, max]] of [['Age', age], ['PA', pa]]) {
        state['min' + key] = el['min' + key].value = min;
        state['max' + key] = el['max' + key].value = max;
        el['val' + key].textContent = `${min} - ${max}`;
      }
      refresh();
    });
  }
  if (state.preset === 'myclub' && state.firstTeam) add('เฉพาะชุดใหญ่', () => {
    state.firstTeam = false;
    refresh();
  });
  for (const [label, key, defaultMin, defaultMax, unit] of [
    ['อายุ', 'Age', 15, wonderkids ? 21 : 45, ' ปี'],
    ['CA', 'CA', 1, 200, ''], ['PA', 'PA', wonderkids ? 150 : 1, 200, '']
  ]) {
    const min = state['min' + key], max = state['max' + key];
    if (min === defaultMin && max === defaultMax) continue;
    const text = `${label} ${min}–${max}${unit}`;
    add(text, () => {
      el['min' + key].value = defaultMin;
      el['max' + key].value = defaultMax;
      el['max' + key].dispatchEvent(new Event('change'));
    });
  }
  if (state.baseline) add(`เทียบรอบ ${formatGameDate(state.baseline)}`, () => {
    el.selectBaseline.value = '';
    el.selectBaseline.dispatchEvent(new Event('change'));
  });
  const canReset = filters.length || state.sort !== 'ca' || state.order !== 'desc'
    || playerGrowthSort.value !== 'deltaCA'
    || document.getElementById('saved-player-search').dataset.selected;
  const summary = document.getElementById('player-filter-summary');
  summary.hidden = !filters.length;
  document.getElementById('clear-player-filters').disabled = !canReset;
  const attrBtn = document.getElementById('open-attribute-filters');
  if (attrBtn) attrBtn.textContent = attributeFilters.size ? `Attributes (${attributeFilters.size})` : 'Attributes';
  document.getElementById('player-filter-values').replaceChildren(...filters.map(([label, remove]) =>
    filterChip(label, remove, el.filterSearch)));
}

function applyPreset(preset) {
  const leavingWonderkids = state.preset === 'wonderkids' && preset !== 'wonderkids';
  if (preset === 'myclub') state.excludeMyClub = false;
  state.preset = preset;
  if (preset !== 'myclub') state.firstTeam = false;
  state.trend = '';
  if (preset === 'all' || leavingWonderkids) {
    state.minAge = 15; state.maxAge = 45;
    state.minPA = 1; state.maxPA = 200;
  }
  if (preset === 'all') {
    state.minCA = 1; state.maxCA = 200;
  } else if (preset === 'wonderkids') {
    state.minAge = 15; state.maxAge = 21;
    state.minPA = 150; state.maxPA = 200;
    state.sort = 'pa';
    state.order = 'desc';
  } else if (preset === 'explosive') {
    state.trend = 'explosive';
  } else if (preset === 'declining') {
    state.trend = 'declining';
  } else if (preset === 'growth') {
    state.sort = playerGrowthSort.value;
    state.order = 'desc';
  }
  updatePlayerSortHeaders();
  for (const field of ['minAge', 'maxAge', 'minCA', 'maxCA', 'minPA', 'maxPA']) {
    el[field].value = state[field];
  }
  el.valAge.textContent = `${state.minAge} - ${state.maxAge}`;
  el.valCA.textContent = `${state.minCA} - ${state.maxCA}`;
  el.valPA.textContent = `${state.minPA} - ${state.maxPA}`;
}

const squadSection = document.getElementById('section-squad');
const squadBoard = document.getElementById('squad-board');
const squadStatus = document.getElementById('squad-status');
let squadRequest;
let formationPreset = '4-2-3-1';
let formationPositions = [...squadFormation.formations[formationPreset]];
let formationRoles = Array(11).fill('');
let formationDraft = null;

function switchTab(tab, loadStaffResults = true) {
  for (const [key, button, section] of [
    ['players', el.tabBtnPlayers, el.sectionPlayers],
    ['staff', el.tabBtnStaff, el.sectionStaff],
    ['squad', document.getElementById('tab-btn-squad'), squadSection]
  ]) {
    button.classList.toggle('active', key === tab);
    if (key === tab) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
    section.style.display = key === 'squad' ? '' : key === tab ? 'block' : 'none';
  }
  squadSection.hidden = tab !== 'squad';
  if (tab === 'staff') {
    loadStaffOptions().catch(() => showToast('โหลดรายการตัวกรองทีมงานไม่สำเร็จ', true));
    if (loadStaffResults && stateStaff.total === 0) loadStaff();
  }
  if (tab === 'squad') loadSquadAnalysis();
}

async function loadSquadAnalysis() {
  squadRequest?.abort();
  const request = new AbortController();
  squadRequest = request;
  squadBoard.replaceChildren();
  squadStatus.textContent = 'กำลังวิเคราะห์ทีม…';
  try {
    const response = await fetch('/api/squad-analysis', { signal: request.signal });
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (request.signal.aborted) return;
    if (data.status !== 'ok') {
      squadStatus.textContent = {
        'no-club': 'ยังระบุสโมสรที่คุณคุมไม่ได้',
        'no-scan': 'กดโหลดข้อมูลเกมเพื่อเริ่มวิเคราะห์ทีม',
        'mixed-database': 'เลือกฐานนักเตะชายหรือหญิงให้ตรงกับทีมที่คุม แล้วโหลดข้อมูลใหม่เพื่อวิเคราะห์ทีม',
        empty: 'ยังไม่พบนักเตะของสโมสรนี้ในผลสแกน'
      }[data.status];
      if (data.status === 'empty') {
        squadBoard.innerHTML = renderSquadStaff(data.staffGroups, data.staffContracts);
        bindStaffContractHorizon(data.staffContracts);
      }
      return;
    }
    squadBoard.dataset.scanId = data.scanId ?? '';
    squadStatus.textContent = `${data.club} · ${data.hasSquadTypes ? 'ชุดใหญ่' : 'นักเตะทั้งหมดที่สแกนได้'} ${data.squadSize} คน · นับตามตำแหน่งหลัก`;
    const statuses = { empty: 'ขาดผู้เล่น', reinforce: 'ควรเสริม', strong: 'ตัวเลือกเพียงพอ' };
    const priorities = data.slots.filter(slot => slot.status !== 'strong');
    const shortPositions = priorities.filter(slot => slot.count < slot.target);
    const priority = priorities.find(slot => slot.status === 'empty') ??
      priorities.filter(slot => slot.status === 'reinforce').sort((a, b) => (b.target - b.count) - (a.target - a.count) || b.gap - a.gap)[0] ??
      priorities[0];
    squadBoard.innerHTML = `<nav class="squad-view-switch" aria-label="มุมมองวิเคราะห์ทีม">
      ${['ขุมกำลังตามตำแหน่ง', 'สัญญา', 'ปล่อยยืม', 'ดาวรุ่ง', 'ทีมงาน', 'ความพร้อมตามแผน'].map((label, index) =>
        `<button type="button" class="btn btn-secondary btn-sm" aria-pressed="${index === 0}" aria-controls="squad-view-${index}">${label}</button>`).join('')}
      </nav>
      <div id="squad-view-0">${renderLeagueCA(data.leagueCA, data.club)}<div class="squad-priority">
        <strong>${shortPositions.length ? 'ตำแหน่งที่มีผู้เล่นน้อยกว่าจำนวนแนะนำ' : priority ? 'ตำแหน่งที่ควรดู · ' + priority.label : 'มีตัวเลือกเพียงพอทุกตำแหน่ง'}</strong>
        <span>${shortPositions.length ? shortPositions.map(slot =>
          `${slot.label} มี ${slot.count} คน · แนะนำ ${slot.target} คน`).join(' / ') : priority ? statuses[priority.status] : ''}</span></div>
        <div class="squad-pitch" role="group" aria-label="ผังตำแหน่งและจุดที่ควรเสริม">
          <div class="squad-pitch-lines" aria-hidden="true"><i></i></div>
          ${data.slots.map(slot => `<span class="squad-pitch-slot" data-position="${slot.id}" data-status="${slot.status}"
            title="${slot.label} · ${statuses[slot.status]}">${slot.id}${['empty', 'reinforce'].includes(slot.status) ? ' <b aria-hidden="true">!</b>' : ''}<span class="visually-hidden"> ${slot.label} · ${statuses[slot.status]}</span></span>`).join('')}
        </div>
        <div class="squad-positions">${data.slots.map(slot => `
          <article class="squad-position" data-status="${slot.status}">
            <header><h3>${slot.label} <small>${slot.id}</small></h3><span>${statuses[slot.status]}</span></header>
            <p class="text-muted">${slot.count} คน · แนะนำ ${slot.target} คน${slot.gap !== null ? ' · ตัวหลักกับสำรองห่าง ' + slot.gap + ' CA' : ''}</p>
            <ol>${slot.players.map((player, index) => `<li><span>${index === 0 ? 'CA สูงสุด' : 'ตัวเลือก ' + (index + 1)}</span>${renderSquadPlayerName(player)}<b>${Number.isFinite(player.ca) ? player.ca : '–'}</b></li>`).join('') || '<li>ไม่พบผู้เล่นตำแหน่งหลักนี้</li>'}</ol>
            <button type="button" class="btn btn-secondary btn-sm" data-squad-scout="${slot.positions.join(',')}">ค้นหาผู้เล่นนอกทีม</button>
          </article>`).join('')}</div>
        <details class="squad-method"><summary>เกณฑ์การวิเคราะห์</summary><p>ขึ้น “ควรเสริม” เมื่อจำนวนผู้เล่นตามตำแหน่งหลักน้อยกว่าจำนวนแนะนำ หรือ CA ของสองอันดับแรกห่างกันตั้งแต่ 20 แต้ม จำนวนผู้เล่นที่แนะนำใช้เกณฑ์ทั่วไป</p></details>
      </div>
      <div id="squad-view-1" hidden>${renderSquadContractPlans(data.contractPlans ?? [])}</div>
      <div id="squad-view-2" hidden>${renderSquadLoans(data.loanedPlayers ?? [], data.loanComparisonDate)}</div>
      <div id="squad-view-3" hidden>${renderSquadProspects(data.prospects ?? [], data.hasSquadTypes)}</div>
      <div id="squad-view-4" hidden>${renderSquadStaff(data.staffGroups, data.staffContracts)}</div>
      <div id="squad-view-5" hidden></div>`;
    initFormationView(squadBoard.querySelector('#squad-view-5'), data);
    const views = [...squadBoard.querySelectorAll('.squad-view-switch button')];
    for (const button of views) button.addEventListener('click', () => {
      for (const item of views) {
        item.setAttribute('aria-pressed', String(item === button));
        document.getElementById(item.getAttribute('aria-controls')).hidden = item !== button;
      }
    });
    const horizon = squadBoard.querySelector('#squad-contract-horizon');
    if (horizon) horizon.addEventListener('change', () => {
      squadBoard.querySelector('#squad-contract-results').innerHTML =
        renderSquadContractRows(data.contractPlans.find(plan => String(plan.months) === horizon.value));
    });
    initSquadTableSort(squadBoard.querySelector('#squad-view-2'), data.loanedPlayers ?? [], renderSquadLoanRows);
    initSquadTableSort(squadBoard.querySelector('#squad-view-3'), data.prospects ?? [], renderSquadProspectRows);
    bindStaffContractHorizon(data.staffContracts);
  } catch (error) {
    if (!request.signal.aborted) squadStatus.textContent = 'โหลดผลวิเคราะห์ทีมไม่สำเร็จ';
  }
}

function initFormationView(view, { formationPlayers, hasSquadTypes }) {
  const { analyzeFormation, formationNeeds, formations, labels, positionRows, recommendFormations } = squadFormation;
  let selected = formationPositions.length - 1;
  let slots;
  const positionOptions = [...labels].filter(([position]) => position !== 'GK').map(([position, label]) =>
    `<option value="${position}">${label} (${position})</option>`).join('');
  view.innerHTML = `<div class="formation-toolbar">
    <label for="formation-preset">รูปแบบแผน</label>
    <select id="formation-preset" class="form-select">
      ${Object.keys(formations).map(name => `<option>${name}</option>`).join('')}
      <option value="custom">ปรับเอง</option>
      <optgroup id="formation-saved-options" label="แผนที่บันทึก" hidden></optgroup>
    </select>
    <button type="button" id="formation-plan-toggle" class="btn btn-secondary btn-sm" aria-expanded="false"
      aria-controls="formation-plan-panel">บันทึกแผน <span id="formation-plan-count" class="text-muted"></span></button>
    <button type="button" id="formation-recommend" class="btn btn-primary btn-sm" aria-expanded="false"
      aria-controls="formation-recommendations">แนะนำแผนจากขุมกำลัง</button>
    <p class="text-muted text-sm">เลือกช่องจากผังหรือรายชื่อเพื่อปรับตำแหน่ง</p>
  </div>
  <div class="formation-plan-store" id="formation-plan-panel" hidden>
    <form class="formation-toolbar" id="formation-plan-form">
      <label for="formation-plan-name">ชื่อแผน</label>
      <input type="text" id="formation-plan-name" class="form-input" maxlength="60" required
        placeholder="เช่น 3-5-2 เล่นริมเส้น">
      <button type="submit" id="formation-plan-save" class="btn btn-secondary btn-sm" disabled>บันทึกแผน</button>
      <button type="button" id="formation-plan-delete" class="btn btn-clear-filters btn-sm" disabled>ลบแผนที่เลือก</button>
    </form>
    <p class="text-muted text-sm" id="formation-plan-status" role="status"></p>
  </div>
  <section id="formation-recommendations" class="formation-recommendations" aria-label="แผนที่แนะนำจากขุมกำลัง" hidden></section>
  <p class="squad-priority formation-summary" role="status"></p>
  <div class="formation-grid">
    <div>
      <div class="formation-pitch" role="group" aria-label="ผังตำแหน่ง 11 คน"></div>
      <section class="squad-position formation-needs" aria-labelledby="formation-needs-title">
        <h3 id="formation-needs-title">ตำแหน่งที่ควรเสริม</h3>
        <div class="formation-needs-list"></div>
      </section>
    </div>
    <section class="squad-position formation-details" aria-labelledby="formation-list-title">
      <h3 id="formation-list-title">รายชื่อผู้เล่นตามแผน</h3>
      <div class="formation-slot-editor">
        <label id="formation-slot-title" for="formation-position"></label>
        <select id="formation-position" class="form-select"><option value="GK">ผู้รักษาประตู (GK)</option>${positionOptions}</select>
        <label for="formation-role">บทบาท</label>
        <select id="formation-role" class="form-select"></select>
      </div>
      <div class="formation-lineup-scroll">
        <table class="formation-lineup" aria-labelledby="formation-list-title">
          <thead><tr><th scope="col">ตำแหน่ง</th><th scope="col">ตัวจริง</th><th scope="col">สำรอง</th></tr></thead>
          <tbody></tbody>
        </table>
      </div>
      <div class="formation-shared-reserves"></div>
    </section>
  </div>
  <details class="squad-method"><summary>เกณฑ์การจัดทีม</summary>
    <p>จัดจาก${hasSquadTypes ? 'นักเตะชุดใหญ่' : 'นักเตะในสโมสรที่สแกนได้ เนื่องจากไม่พบข้อมูลแยกชุดใหญ่'} ให้ครบตำแหน่งมากที่สุดก่อน ช่องที่มีคะแนนบทบาทเทียบได้จะใช้คะแนนเต็ม 20 และให้ตำแหน่งธรรมชาติได้เปรียบ 1 แต้ม ช่องอื่นใช้ความถนัดตำแหน่งและ CA ตัวสำรองหนึ่งคนลงแทนได้ครั้งละหนึ่งช่อง</p>
  </details>`;
  const preset = view.querySelector('#formation-preset');
  const positionPicker = view.querySelector('#formation-position');
  const rolePicker = view.querySelector('#formation-role');
  const pitch = view.querySelector('.formation-pitch');
  const lineup = view.querySelector('.formation-lineup tbody');
  const shared = view.querySelector('.formation-shared-reserves');
  const savedOptions = view.querySelector('#formation-saved-options');
  const planName = view.querySelector('#formation-plan-name');
  const planStatus = view.querySelector('#formation-plan-status');
  const savePlan = view.querySelector('#formation-plan-save');
  const deletePlan = view.querySelector('#formation-plan-delete');
  const planToggle = view.querySelector('#formation-plan-toggle');
  const planPanel = view.querySelector('#formation-plan-panel');
  const draftOption = preset.querySelector('option[value="custom"]');
  const recommend = view.querySelector('#formation-recommend');
  const recommendations = view.querySelector('#formation-recommendations');
  const savedPrefix = 'saved:';
  if (formationPreset.startsWith(savedPrefix)) planName.value = formationPreset.slice(savedPrefix.length);
  let savedPlans = new Map();
  let planReady = false;
  let savingPlan = false;
  let suggestedPlans;

  function currentPlanLabel() {
    if (formationPreset.startsWith(savedPrefix)) return formationPreset.slice(savedPrefix.length);
    if (formationPreset !== 'custom') return formationPreset;
    if (!formationDraft) return 'ปรับเอง';
    return `${formationDraft.name} · ${formationDraft.recommended ? 'แนะนำ' : 'ปรับแล้ว'}`;
  }

  function editCurrentPlan() {
    const name = formationDraft?.name ?? (formationPreset !== 'custom' ? currentPlanLabel() : '');
    formationDraft = name ? { name, recommended: false } : null;
    formationPreset = 'custom';
  }

  function renderPlanControls() {
    const name = planName.value.trim();
    const full = savedPlans.size >= 5 && !savedPlans.has(name);
    view.querySelector('#formation-plan-count').textContent = planReady ? `(${savedPlans.size}/5)` : '';
    savePlan.disabled = !planReady || savingPlan || !name || full;
    deletePlan.disabled = !planReady || savingPlan || !formationPreset.startsWith(savedPrefix);
    deletePlan.hidden = !formationPreset.startsWith(savedPrefix);
    preset.disabled = savingPlan;
    planName.disabled = savingPlan;
    draftOption.textContent = formationPreset === 'custom' ? currentPlanLabel() : 'ปรับเอง';
    for (const button of recommendations.querySelectorAll('button[data-recommendation]')) {
      const plan = suggestedPlans[Number(button.dataset.recommendation)];
      const active = formationPreset === 'custom' && formationDraft?.recommended && formationDraft.name === plan.name;
      button.disabled = savingPlan;
      button.setAttribute('aria-pressed', String(Boolean(active)));
      button.setAttribute('aria-label', active ? `กำลังใช้แผน ${plan.name}` : `ลองแผน ${plan.name}`);
      button.textContent = active ? 'กำลังใช้' : 'ลองแผนนี้';
    }
  }

  async function requestPlans(change) {
    const response = await fetch('/api/formation-presets', change ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-FM27-Formation-Presets': '1' },
      body: JSON.stringify(change)
    } : undefined);
    const data = await response.json();
    if (!response.ok || !Array.isArray(data)) throw new Error(data.error || 'โหลดหรือบันทึกแผนไม่สำเร็จ');
    if (!view.isConnected) return false;
    savedPlans = new Map(data.map(plan => [plan.name, plan]));
    savedOptions.replaceChildren(...data.map(plan => new Option(plan.name, savedPrefix + plan.name)));
    savedOptions.hidden = data.length === 0;
    planReady = true;
    if (formationPreset.startsWith(savedPrefix) && !savedPlans.has(formationPreset.slice(savedPrefix.length))) {
      formationPreset = 'custom';
    }
    preset.value = formationPreset;
    renderPlanControls();
    return true;
  }

  function renderSelection() {
    for (const button of view.querySelectorAll('button[data-slot]')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.slot) === selected));
    }
    const { position, role, sharedReserves } = slots[selected];
    view.querySelector('#formation-slot-title').textContent = `ปรับตำแหน่งช่อง ${selected + 1} · ${position}`;
    positionPicker.value = position;
    positionPicker.disabled = position === 'GK';
    positionPicker.options[0].disabled = position !== 'GK';
    rolePicker.replaceChildren(new Option('ไม่กำหนดบทบาท', ''),
      ...playerRoles.options(position).map(role => new Option(role, role)));
    rolePicker.value = formationRoles[selected];
    shared.innerHTML = sharedReserves.length ? `<p>ตัวสำรองที่แชร์กับช่องอื่น</p>
      <ul>${sharedReserves.map(player => `<li>${renderSquadPlayerName(player, role, position)} <small class="text-muted">ช่อง ${player.slot + 1} · ${player.position}</small></li>`).join('')}</ul>` : '';
  }

  function update(suggestedPlan) {
    slots = suggestedPlan?.slots ?? analyzeFormation(formationPositions, formationPlayers ?? [], formationRoles);
    preset.value = formationPreset;
    const filled = slots.filter(slot => slot.starter).length;
    const natural = slots.filter(slot => slot.starter?.natural).length;
    const reserves = slots.filter(slot => slot.reserve).length;
    view.querySelector('.formation-summary').textContent = `${currentPlanLabel()} · ตัวจริง ${filled}/11 · ตำแหน่งธรรมชาติ ${natural}/11 · สำรองแยก ${reserves}/11`;
    const needs = formationNeeds(slots);
    const needsBySlot = new Map(needs.map(item => [item.index, item.reason]));
    view.querySelector('.formation-needs-list').innerHTML = needs.length ? `<ul>${needs.map(({ index, reason }) => {
      const { position, role } = slots[index];
      const slotLabel = `${position} ${index + 1}`;
      const scoutLabel = `ค้นหาผู้เล่นนอกทีม · ${slotLabel}${role ? ` · ${role}` : ''}`;
      return `<li><button type="button" class="btn btn-secondary btn-sm" data-slot="${index}">${slotLabel}</button>
        <span>${escapeHtml(reason)}</span>
        <button type="button" class="btn btn-secondary btn-sm" data-squad-scout="${position}" data-scout-role="${escapeHtml(role || '')}" aria-label="${escapeHtml(scoutLabel)}">ค้นหาผู้เล่นนอกทีม</button></li>`;
    }).join('')}</ul>` : '<p class="text-muted">มีตัวเลือกเพียงพอสำหรับแผนนี้ตามเกณฑ์ Tracker</p>';
    pitch.innerHTML = positionRows.map(row => {
      const columns = row.length === 1 ? [null, row[0], null] : row;
      return `<div class="formation-pitch-row">${columns.map(column => `<div>${slots.map((slot, index) => {
        if (slot.position !== column?.[0]) return '';
        const warning = needsBySlot.get(index);
        const status = escapeHtml(warning || 'มีตัวจริงและสำรอง');
        return `<button type="button" data-slot="${index}" data-alert="${Boolean(warning)}"
          aria-label="ช่อง ${index + 1} · ${column[1]} · ${status}" title="${status}">${slot.position}${warning ? ' <span aria-hidden="true">!</span>' : ''}</button>`;
      }).join('')}</div>`).join('')}</div>`;
    }).join('');
    const playerCell = (player, missing, role, position) => player
      ? `${renderSquadPlayerName(player, role, position)}<small>${player.natural ? '' : player.naturalKnown ? 'ตำแหน่งรอง · ' : 'เล่นได้ · '}CA ${Number.isFinite(player.ca) ? player.ca : '–'}${role
        ? ' · บทบาท ' + (Number.isFinite(player.roleScore) ? player.roleScore.toFixed(1) + '/20' : '–') : ''}</small>`
      : `<small>${missing}</small>`;
    lineup.innerHTML = slots.map(({ position, role, starter, reserve, sharedReserves }, index) => `<tr>
      <th scope="row"><button type="button" data-slot="${index}" aria-label="ช่อง ${index + 1} · ${labels.get(position)}">${position} <small>${index + 1}</small></button>
        ${role ? `<small class="formation-row-role">${escapeHtml(role)}</small>` : ''}</th>
      <td>${playerCell(starter, 'ขาดตัวจริง', role, position)}${
        Number.isFinite(starter?.roleScore) && Number.isFinite(reserve?.roleScore) && reserve.roleScore > starter.roleScore
          ? `<small class="text-muted">${starter.natural && !reserve.natural ? 'ตัวจริงถนัดตำแหน่งนี้ · ' : ''}จัดจากความเหมาะสมทั้ง 11 ตำแหน่ง</small>` : ''
      }</td>
      <td>${playerCell(reserve, sharedReserves.length ? 'ใช้สำรองร่วม' : '–', role, position)}</td>
    </tr>`).join('');
    renderSelection();
    renderPlanControls();
  }

  planToggle.addEventListener('click', () => {
    planPanel.hidden = !planPanel.hidden;
    planToggle.setAttribute('aria-expanded', String(!planPanel.hidden));
    if (!planPanel.hidden) planName.focus();
  });
  recommend.addEventListener('click', () => {
    recommendations.hidden = !recommendations.hidden;
    recommend.setAttribute('aria-expanded', String(!recommendations.hidden));
    if (recommendations.hidden || suggestedPlans) return;
    suggestedPlans = recommendFormations(formationPlayers ?? []);
    recommendations.innerHTML = suggestedPlans.length ? `
      <p class="text-muted text-sm">เทียบจากตำแหน่งที่ลงได้ ความพร้อมของสำรอง และคะแนนบทบาท</p>
      <ol class="formation-recommendation-list">${suggestedPlans.map(({ name, filled, natural, reserves, roleAverage, rolesScored, slots, needs }, index) => {
        const firstNeed = needs[0];
        const concern = firstNeed ? `${labels.get(slots[firstNeed.index].position)} · ${firstNeed.reason}` : 'มีตัวเลือกเพียงพอตามเกณฑ์ Tracker';
        return `<li class="squad-position">
          <h3>${name}</h3>
          <p>ตัวจริง ${filled}/11 · ตำแหน่งธรรมชาติ ${natural} · สำรองแยก ${reserves}/11</p>
          ${roleAverage === null ? '' : `<p class="text-muted">บทบาทเฉลี่ย ${roleAverage.toFixed(1)}/20 · ประเมินได้ ${rolesScored} คน</p>`}
          <p class="text-muted">${escapeHtml(concern)}</p>
          <button type="button" class="btn btn-secondary btn-sm" data-recommendation="${index}" aria-label="ลองแผน ${name}">ลองแผนนี้</button>
        </li>`;
      }).join('')}</ol>` : '<p class="text-muted" role="status">ยังไม่มีข้อมูลผู้เล่นสำหรับแนะนำแผน</p>';
    renderPlanControls();
  });
  recommendations.addEventListener('click', event => {
    const button = event.target.closest('button[data-recommendation]');
    if (!button || savingPlan) return;
    const plan = suggestedPlans[Number(button.dataset.recommendation)];
    formationPreset = 'custom';
    formationDraft = { name: plan.name, recommended: true };
    formationPositions = plan.slots.map(slot => slot.position);
    formationRoles = plan.slots.map(slot => slot.role);
    planName.value = '';
    planStatus.textContent = '';
    selected = plan.needs[0]?.index ?? 0;
    update(plan);
  });
  view.addEventListener('click', event => {
    const tile = event.target.closest('button[data-slot]');
    if (!tile) return;
    selected = Number(tile.dataset.slot);
    renderSelection();
  });
  preset.addEventListener('change', () => {
    if (preset.value === 'custom') {
      editCurrentPlan();
      update();
      return;
    }
    formationPreset = preset.value;
    formationDraft = null;
    if (formationPreset.startsWith(savedPrefix)) {
      const saved = savedPlans.get(formationPreset.slice(savedPrefix.length));
      formationPositions = [...saved.positions];
      formationRoles = [...saved.roles];
      planName.value = saved.name;
    } else if (formationPreset !== 'custom') {
      formationPositions = [...formations[formationPreset]];
      formationRoles = Array(11).fill('');
      planName.value = '';
    }
    update();
  });
  positionPicker.addEventListener('change', () => {
    formationPositions[selected] = positionPicker.value;
    if (!playerRoles.options(positionPicker.value).includes(formationRoles[selected])) formationRoles[selected] = '';
    editCurrentPlan();
    update();
  });
  rolePicker.addEventListener('change', () => {
    formationRoles[selected] = rolePicker.value;
    editCurrentPlan();
    update();
  });
  planName.addEventListener('input', renderPlanControls);
  view.querySelector('#formation-plan-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (savePlan.disabled) return;
    const name = planName.value.trim();
    if (savedPlans.has(name) && !confirm(`บันทึกทับแผน “${name}” หรือไม่?`)) return;
    savingPlan = true;
    renderPlanControls();
    try {
      const positions = [...formationPositions];
      const roles = [...formationRoles];
      if (!await requestPlans({ action: 'save', name, positions, roles })) return;
      if (positions.every((pos, i) => pos === formationPositions[i] && roles[i] === formationRoles[i])) {
        formationPreset = savedPrefix + name;
        formationDraft = null;
      }
      planStatus.textContent = `บันทึกแผน “${name}” แล้ว`;
      update();
    } catch (error) { planStatus.textContent = error.message; }
    finally { savingPlan = false; renderPlanControls(); }
  });
  deletePlan.addEventListener('click', async () => {
    if (deletePlan.disabled) return;
    const name = formationPreset.slice(savedPrefix.length);
    if (!confirm(`ลบแผน “${name}” หรือไม่?`)) return;
    savingPlan = true;
    renderPlanControls();
    try {
      if (!await requestPlans({ action: 'delete', name })) return;
      planName.value = '';
      planStatus.textContent = `ลบแผน “${name}” แล้ว`;
      update();
    } catch (error) { planStatus.textContent = error.message; }
    finally { savingPlan = false; renderPlanControls(); }
  });
  update();
  requestPlans().catch(error => { planStatus.textContent = error.message; });
}

function renderSquadStaff(groups = {}, contracts) {
  const categories = [
    ['coaching', 'ฝึกสอน'],
    ['recruitment', 'สรรหา'],
    ['medical', 'แพทย์และวิทยาศาสตร์กีฬา']
  ];
  const total = categories.flatMap(([key]) => groups[key] ?? []).reduce((sum, role) => sum + role.count, 0);
  return `<section aria-labelledby="squad-staff-title">
    <header class="squad-staff-header">
      <div><h3 id="squad-staff-title">ทีมงานทีมเรา</h3><span class="text-muted text-sm">พบ ${total} คนจากผลสแกน</span></div>
      <button type="button" class="btn btn-secondary btn-sm" data-squad-staff>ดูรายชื่อทีมงาน</button>
    </header>
    <div class="squad-staff-grid">${categories.map(([key, label]) => {
      const roles = groups[key] ?? [];
      const count = roles.reduce((sum, role) => sum + role.count, 0);
      return `<article class="squad-staff-card">
        <header><h4>${label}</h4><strong>${count} คน</strong></header>
        ${roles.length ? `<ul>${roles.map(role => `<li><span>${escapeHtml(role.name)}</span><b>${role.count}</b></li>`).join('')}</ul>`
          : '<p class="text-muted text-sm">ไม่พบในผลสแกน</p>'}
      </article>`;
    }).join('')}</div>
    <section class="squad-prospects" aria-labelledby="staff-contract-plan-title">
      <div class="squad-view-heading">
        <h3 id="staff-contract-plan-title">วางแผนสัญญาและหาคนแทน</h3>
        ${contracts ? '<label>สัญญาหมดภายใน <select id="squad-staff-horizon" class="form-select form-select-sm"><option value="6">6 เดือน</option><option value="12">12 เดือน</option></select></label>' : ''}
      </div>
      ${contracts ? `<div id="squad-staff-contract-results">${renderStaffContractPlan(contracts, '6')}</div>`
        : '<p class="text-muted">ต้องมีวันที่ในเกมและสโมสรที่กำลังคุมเพื่อวางแผนสัญญา</p>'}
    </section>
  </section>`;
}

function renderStaffContractPlan(contracts, horizon) {
  const rows = contracts.expiring.filter(person => horizon === '12' || person.end <= contracts.sixMonthCutoff);
  return `<p class="text-muted">${rows.length} คนจะหมดสัญญา${contracts.unknown ? ` · ${contracts.unknown} คนไม่ทราบวันหมดสัญญา` : ''}</p>
    ${rows.length ? `<div class="table-wrapper"><table class="data-table">
      <thead><tr><th scope="col">ทีมงาน</th><th scope="col">ตำแหน่ง</th><th scope="col">สัญญาหมด</th><th scope="col">ค่าเหนื่อย</th><th scope="col">ตัวแทน</th></tr></thead>
      <tbody>${rows.map(person => `<tr>
        <td><button type="button" class="player-name player-name-button" data-squad-staff-profile="${Number(person.id)}">${escapeHtml(person.name)}</button></td>
        <td>${escapeHtml(person.role)}</td><td>${formatGameDate(person.end)}</td>
        <td>${formatWage(person.wage, '–', true)}</td>
        <td><button type="button" class="btn btn-secondary btn-sm" aria-label="หาคนแทน ${escapeHtml(person.name)}" data-staff-replacement="${escapeHtml(person.roleId)}"
          data-role-label="${escapeHtml(person.role)}">หาคนแทน</button></td>
      </tr>`).join('')}</tbody></table></div>` : '<p>ไม่มีทีมงานหมดสัญญาในช่วงนี้</p>'}`;
}

function bindStaffContractHorizon(contracts) {
  const horizon = squadBoard.querySelector('#squad-staff-horizon');
  if (horizon) horizon.addEventListener('change', () => {
    squadBoard.querySelector('#squad-staff-contract-results').innerHTML = renderStaffContractPlan(contracts, horizon.value);
  });
}

function renderSquadPlayerName(player, role = '', position = '') {
  const name = escapeHtml(player.name);
  return Number.isSafeInteger(player.id) && player.id > 0
    ? `<button type="button" class="player-name player-name-button" data-squad-player="${player.id}" data-profile-role="${escapeHtml(role)}" data-profile-position="${escapeHtml(position)}">${name}</button>`
    : `<strong>${name}</strong>`;
}

function renderSquadSortHeadings(columns) {
  return columns.map(([key, label]) =>
    `<th scope="col"><button type="button" class="table-sort-button" data-squad-sort="${key}">${label}</button></th>`).join('');
}

function initSquadTableSort(view, rows, renderRows) {
  const headings = [...view.querySelectorAll('button[data-squad-sort]')].map(button => button.closest('th'));
  const tbody = view.querySelector('tbody');
  const textOrder = new Intl.Collator('th', { sensitivity: 'base' });
  for (const heading of headings) heading.querySelector('button').addEventListener('click', event => {
    const key = event.currentTarget.dataset.squadSort;
    const previous = heading.getAttribute('aria-sort');
    const ascending = previous ? previous === 'descending' : !['ca', 'pa', 'caPa', 'caChange'].includes(key);
    const direction = ascending ? 1 : -1;

    function compareNumber(a, b, allowZeroOrLower = false) {
      const knownA = Number.isFinite(a) && (allowZeroOrLower || a > 0);
      const knownB = Number.isFinite(b) && (allowZeroOrLower || b > 0);
      return Number(knownB) - Number(knownA) ||
        direction * ((knownA ? a : 0) - (knownB ? b : 0));
    }

    const sorted = [...rows].sort((a, b) => {
      if (key === 'caPa') return compareNumber(a.ca, b.ca) || compareNumber(a.pa, b.pa);
      if (['age', 'ca', 'pa', 'caChange'].includes(key)) return compareNumber(a[key], b[key], key === 'caChange');
      const textA = a[key] || '';
      const textB = b[key] || '';
      return Number(!textA) - Number(!textB) || direction * textOrder.compare(textA, textB);
    });
    for (const other of headings) other.removeAttribute('aria-sort');
    heading.setAttribute('aria-sort', ascending ? 'ascending' : 'descending');
    tbody.innerHTML = renderRows(sorted);
  });
}

function renderLeagueCA(league, club) {
  if (!league) {
    return '<p class="squad-priority text-muted">CA เฉลี่ยชุดใหญ่ · ข้อมูลชุดใหญ่ในลีกยังไม่พอจัดอันดับ</p>';
  }
  const own = league.teams.find(team => team.club === club);
  const rank = own && league.teams.length > 1 ? `อันดับ ${own.rank} จาก ${league.teams.length} ทีม` : 'ข้อมูลยังไม่พอเทียบอันดับ';
  const rows = [...league.teams, ...league.unrankedClubs.map(club => ({ club }))];
  return `<details class="league-ca-card">
    <summary aria-label="CA เฉลี่ยชุดใหญ่ ${own?.average.toFixed(2) ?? 'ไม่ระบุ'} · ${rank} · ดูตารางลีก">
      <span><strong>CA เฉลี่ยชุดใหญ่</strong><small>${escapeHtml(league.division)}</small></span>
      <span><strong>${own?.average.toFixed(2) ?? '–'}</strong><small>${rank}</small></span>
    </summary>
    <div class="league-ca-body">
    <p class="text-muted">จัดอันดับได้ ${league.teams.length} จาก ${league.observedClubs} สโมสรที่พบในการสแกน · ใช้ CA ของนักเตะชุดใหญ่</p>
    <div class="table-wrapper"><table class="data-table" aria-label="อันดับ CA เฉลี่ยชุดใหญ่ในลีก">
      <thead><tr><th scope="col">อันดับ</th><th scope="col">สโมสร</th><th scope="col">CA เฉลี่ย</th><th scope="col">นักเตะที่ใช้คำนวณ</th></tr></thead>
      <tbody>${rows.map(team => `<tr${team.club === club ? ' class="league-ca-own"' : ''}><td>${team.rank ?? '–'}</td>
        <th scope="row">${escapeHtml(team.club)}${team.club === club ? ' · ทีมเรา' : ''}</th>
        <td>${team.average?.toFixed(2) ?? 'ข้อมูลไม่พอ'}</td><td>${team.count ?? '–'}</td></tr>`).join('')}</tbody>
    </table></div></div></details>`;
}

function renderSquadLoans(players, comparisonDate) {
  return `<section class="squad-prospects" aria-labelledby="squad-loans-title">
    <h3 id="squad-loans-title">นักเตะปล่อยยืมและแผนกลับทีม</h3>
    <p class="text-muted">${players.length} คนที่มีสโมสรเราเป็นต้นสังกัดและอยู่กับทีมอื่นในรอบสแกนนี้
      ${comparisonDate ? ` · เทียบ CA กับรอบ ${formatGameDate(comparisonDate)}` : ' · ยังไม่มีรอบก่อนหน้าสำหรับเทียบ CA'}</p>
    ${players.length ? `<div class="table-wrapper"><table class="data-table">
      <thead><tr>
        ${renderSquadSortHeadings([['name', 'นักเตะ'], ['currentClub', 'สโมสรปัจจุบัน'], ['position', 'ตำแหน่งหลัก'],
          ['caPa', 'CA / PA'], ['caChange', 'CA เทียบรอบก่อน']])}
        <th scope="col">เมื่อกลับทีม</th></tr></thead>
      <tbody>${renderSquadLoanRows(players)}</tbody></table></div>` : '<p>ไม่พบนักเตะที่ปล่อยยืมจากข้อมูลรอบนี้</p>'}
  </section>`;
}

function renderSquadLoanRows(players) {
  return players.map(player => {
    const { depth, caChange } = player;
    const benchmark = depth?.benchmark;
    const notes = [];
    if (depth && depth.count < depth.target) notes.push(`ชุดใหญ่มี ${depth.count} คน · แนะนำ ${depth.target} คน`);
    if (benchmark?.ca > 0 && player.ca > 0) {
      const gap = player.ca - benchmark.ca;
      notes.push(`CA ${gap === 0 ? 'เท่ากับ' : (gap > 0 ? 'สูงกว่า ' : 'ต่ำกว่า ') + Math.abs(gap) + ' แต้ม ·'} ${escapeHtml(benchmark.name)}`);
    }
    return `<tr><td>${renderSquadPlayerName(player)}<br><span class="text-muted">${Number(player.age) || '–'} ปี</span></td>
      <td>${escapeHtml(player.currentClub)}${player.div ? `<br><span class="text-muted">${escapeHtml(player.div)}</span>` : ''}</td>
      <td>${escapeHtml(player.position || '–')}</td><td>${Number(player.ca) || '–'} / ${Number(player.pa) || '–'}</td>
      <td>${caChange == null ? 'ไม่มีข้อมูลเทียบ' : (caChange > 0 ? '+' : '') + caChange + ' CA'}</td>
      <td>${notes.join('<br>') || '–'}</td></tr>`;
  }).join('');
}

function renderSquadContractPlans(plans) {
  return `<section class="squad-prospects" aria-labelledby="squad-contract-title">
    <div class="squad-view-heading">
      <h3 id="squad-contract-title">วางแผนสัญญาและหาตัวแทน</h3>
      ${plans.length ? `<select id="squad-contract-horizon" class="form-select form-select-sm" aria-label="ช่วงวางแผนสัญญา">
        ${plans.map(plan => `<option value="${plan.months}">อีก ${plan.months} เดือน</option>`).join('')}
      </select>` : ''}
    </div>
    <p class="text-muted">นับตามตำแหน่งหลักจากรอบสแกน สมมติว่านักเตะไม่ต่อสัญญา คนที่ไม่ทราบวันหมดสัญญาแสดงแยกจากจำนวนที่ยืนยันได้</p>
    ${plans.length ? `<div id="squad-contract-results">${renderSquadContractRows(plans[0])}</div>`
      : '<p>ยังไม่ทราบวันที่ในเกมจากรอบสแกนนี้</p>'}
  </section>`;
}

function renderSquadContractRows(plan) {
  return `<p class="text-muted">ถึง ${formatGameDate(plan.cutoff)}</p>
    ${plan.slots.length ? `<div class="table-wrapper"><table class="data-table">
      <thead><tr><th scope="col">ตำแหน่ง</th><th scope="col">เหลือหลังครบกำหนด</th><th scope="col">สัญญาครบกำหนด</th><th scope="col">ตัวเลือกทดแทน</th></tr></thead>
      <tbody>${plan.slots.map(slot => `<tr>
        <td>${escapeHtml(slot.label)}</td>
        <td><strong>${slot.remaining} จาก ${slot.count} คน</strong> · แนะนำ ${slot.target} คน${slot.unknown ? `<br><span class="text-muted">ไม่ทราบวันหมดสัญญา ${slot.unknown} คน</span>` : ''}</td>
        <td>${slot.expiring.map(player => `<div>${renderSquadPlayerName(player)} · ${formatGameDate(player.end)} · ${formatWage(player.wage, 'ไม่ระบุค่าเหนื่อย', true)}</div>`).join('') || '–'}</td>
        <td>${slot.replacements.map(player => `<div>${renderSquadPlayerName(player)} · อายุ ${player.age} · CA ${Number(player.ca) || '–'} / PA ${Number(player.pa) || '–'}</div>`).join('')}
          ${slot.expiring.length && slot.remaining < slot.target ? `<button type="button" class="btn btn-secondary btn-sm" data-squad-scout="${slot.positions.join(',')}">ค้นหาผู้เล่นนอกทีม</button>` : '–'}
        </td></tr>`).join('')}</tbody></table></div>` : '<p>ไม่มีตำแหน่งที่พบสัญญาครบกำหนดหรือไม่ทราบวันหมดสัญญาในช่วงนี้</p>'}`;
}

function renderSquadProspects(prospects, hasSquadTypes) {
  const content = prospects.length ? `
    <div class="table-wrapper">
      <table class="data-table">
        <thead><tr>
          ${renderSquadSortHeadings([['name', 'นักเตะ'], ['age', 'อายุ'], ['label', 'ตำแหน่งหลัก'], ['ca', 'CA'], ['pa', 'PA']])}
          <th scope="col">เทียบกับชุดใหญ่</th>
        </tr></thead>
        <tbody>${renderSquadProspectRows(prospects)}</tbody>
      </table>
    </div>` : `<p>${hasSquadTypes ? 'ยังไม่พบดาวรุ่งที่เข้าเกณฑ์เทียบกับชุดใหญ่' : 'ยังแยกผู้เล่นชุดใหญ่จากข้อมูลสแกนรอบนี้ไม่ได้'}</p>`;
  return `<section class="squad-prospects" aria-labelledby="squad-prospects-title">
    <h3 id="squad-prospects-title">ดาวรุ่งที่มีพรสวรรค์</h3>
    <p class="text-muted">เฉพาะผู้เล่นนอกชุดใหญ่อายุไม่เกิน 21 ปี เทียบกับ CA อันดับ 1 และ 2 ของชุดใหญ่ในกลุ่มตำแหน่งเดียวกัน</p>
    ${content}
  </section>`;
}

function renderSquadProspectRows(prospects) {
  return prospects.map(prospect => {
    const notes = [];
    if (prospect.nearBackup) notes.push(`${prospect.ca >= prospect.reserveCA ? 'CA ถึงระดับ' : 'CA ใกล้ระดับ'} ${escapeHtml(prospect.reserveName)} (CA ${prospect.reserveCA})`);
    if (prospect.starterPotential) notes.push(`PA ถึง CA ของ ${escapeHtml(prospect.starterName)} (CA ${prospect.starterCA})`);
    return `<tr><td>${renderSquadPlayerName(prospect)}</td><td>${Number(prospect.age) || '–'}</td>
      <td>${escapeHtml(prospect.label || '–')}</td><td>${Number(prospect.ca) || '–'}</td><td>${Number(prospect.pa) || '–'}</td>
      <td>${notes.join(' · ')}</td></tr>`;
  }).join('');
}

function applyStaffPreset(preset) {
  stateStaff.excludeMyClub = false;
  staffPreferredRole.checked = false;
  stateStaff.preset = preset;
  stateStaff.category = 'all';
  stateStaff.role = 'all';
  stateStaff.status = 'any';
  stateStaff.rep = 'any';
  stateStaff.minAge = 15; stateStaff.maxAge = 80;
  stateStaff.minCA = 1; stateStaff.maxCA = 200;
  stateStaff.minPA = 1; stateStaff.maxPA = 200;
  stateStaff.sort = 'ca';
  stateStaff.order = 'desc';

  if (preset === 'five_star') {
    stateStaff.category = 'coaching';
    stateStaff.sort = 'roleSkill';
    stateStaff.order = 'desc';
    if (el.filterStaffRole) el.filterStaffRole.value = 'cat:coaching';
    if (el.filterStaffStatus) el.filterStaffStatus.value = 'any';
  } else if (preset === 'hoyd') {
    stateStaff.role = 'hoyd';
    stateStaff.sort = 'ca';
    if (el.filterStaffRole) el.filterStaffRole.value = 'hoyd';
    if (el.filterStaffStatus) el.filterStaffStatus.value = 'any';
  } else if (preset === 'diamond_scout') {
    stateStaff.role = 'scout';
    stateStaff.sort = 'ca';
    if (el.filterStaffRole) el.filterStaffRole.value = 'scout';
    if (el.filterStaffStatus) el.filterStaffStatus.value = 'any';
  } else if (preset === 'god_physio') {
    stateStaff.role = 'physio';
    stateStaff.sort = 'ca';
    if (el.filterStaffRole) el.filterStaffRole.value = 'physio';
    if (el.filterStaffStatus) el.filterStaffStatus.value = 'any';
  } else if (preset === 'free_agents') {
    stateStaff.status = 'unemployed';
    if (el.filterStaffRole) el.filterStaffRole.value = 'all';
    if (el.filterStaffStatus) el.filterStaffStatus.value = 'unemployed';
  } else {
    // all
    if (el.filterStaffRole) el.filterStaffRole.value = 'all';
    if (el.filterStaffStatus) el.filterStaffStatus.value = 'any';
  }

  if (el.filterStaffRep) el.filterStaffRep.value = 'any';

  syncStaffRanges();
}

function syncStaffRanges() {
  if (el.minStaffAge) el.minStaffAge.value = stateStaff.minAge;
  if (el.maxStaffAge) el.maxStaffAge.value = stateStaff.maxAge;
  if (el.valStaffAge) el.valStaffAge.textContent = `${stateStaff.minAge} - ${stateStaff.maxAge}`;
  if (el.minStaffCA) el.minStaffCA.value = stateStaff.minCA;
  if (el.maxStaffCA) el.maxStaffCA.value = stateStaff.maxCA;
  if (el.valStaffCA) el.valStaffCA.textContent = `${stateStaff.minCA} - ${stateStaff.maxCA}`;
  if (el.minStaffPA) el.minStaffPA.value = stateStaff.minPA;
  if (el.maxStaffPA) el.maxStaffPA.value = stateStaff.maxPA;
  if (el.valStaffPA) el.valStaffPA.textContent = `${stateStaff.minPA} - ${stateStaff.maxPA}`;
  updateStaffSortHeaders();
}

function updateStaffSortHeaders() {
  document.querySelector('[data-staff-sort="roleSkill"] button').textContent =
    stateStaff.role === 'all' ? 'ทักษะหลัก / ดาว' : 'คะแนนบทบาท';
  document.querySelectorAll('th[data-staff-sort]').forEach(th => {
    const active = th.dataset.staffSort === stateStaff.sort;
    th.classList.toggle('active-sort', active);
    th.classList.toggle('asc', active && stateStaff.order === 'asc');
    th.classList.toggle('desc', active && stateStaff.order === 'desc');
    if (active) th.setAttribute('aria-sort', stateStaff.order === 'asc' ? 'ascending' : 'descending');
    else th.removeAttribute('aria-sort');
  });
}

const activeAutoCompactLabel = document.getElementById('active-history-auto-setting');
const activeAutoCompactToggle = document.getElementById('active-history-auto-compact');
let activeAutoCompactSave;

async function loadStatus() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();
    const databaseLabel = document.getElementById('loaded-player-database');
    const database = data.meta?.playerDatabase;
    const databaseName = { men: 'ชาย', women: 'หญิง', both: 'ชายและหญิง' }[database];
    databaseLabel.hidden = !databaseName;
    databaseLabel.textContent = databaseName
      ? `ฐานที่เปิดอยู่ · นักเตะ${databaseName}${database === 'both' ? ' · เลือกฐานเดียวเพื่อดูนักเตะทีมเราและวิเคราะห์ทีม' : ''}`
      : '';
    activeAutoCompactSave = typeof data.historyAutoCompact === 'boolean'
      ? { refCode: data.refCode, autoCompact: data.historyAutoCompact } : null;
    activeAutoCompactLabel.hidden = !activeAutoCompactSave;
    activeAutoCompactToggle.checked = activeAutoCompactSave?.autoCompact ?? false;
    activeAutoCompactToggle.disabled = false;
    const buildLabel = document.getElementById('header-build');
    if (buildLabel && data.build?.version) {
      const { version, commit } = data.build;
      buildLabel.textContent = commit ? `v${version} · ${commit}` : `v${version}`;
      buildLabel.hidden = false;
    }
    if (!state.loadedCommit && data.currentCommit) {
      state.loadedCommit = data.currentCommit;
    }
    if (data.justUpdated) {
      showToast(`🎉 อัปเดตเป็นเวอร์ชันล่าสุดให้เรียบร้อยแล้ว! (${data.justUpdated.newCommit})`);
      setTimeout(() => {
        checkForUpdates(false, true);
      }, 700);
    }
    if (data.meta) {
      state.myClub = data.meta.myClub || 'ไม่ระบุ';
      state.gameDate = data.meta.gameDate || '';
      state.scanId = data.meta.scanId || '';
      state.refCode = data.refCode || '';
      el.infoClub.textContent = state.myClub;
      el.infoDate.textContent = formatGameDate(state.gameDate) || 'ไม่ทราบวันที่';
      if (el.infoManager) el.infoManager.textContent = data.meta.manager || data.meta.suggestedManagerName ||
        (data.meta.managerPending ? 'ต้องยืนยันกุนซือ' : 'ไม่ระบุ');
      if (!data.meta.myClub && (data.meta.suggestedManagerName || data.meta.managerConfirmedManually || (data.meta.manager && data.refCode?.startsWith('#')))) {
        el.infoClub.textContent = 'ว่างงาน';
      }
      state.managerDateRequired = data.meta.gameDateSource !== 'memory';
      state.suggestedManagerName = data.meta.suggestedManagerName;
      const confirmation = document.getElementById('open-manager-confirmation');
      confirmation.hidden = !data.meta.managerPending && !data.meta.datePending;
      confirmation.textContent = data.meta.datePending ? 'อัปเดตวันที่ในเกม'
        : data.meta.suggestedManagerName ? 'ระบุวันที่ในเกม' : 'ยืนยันกุนซือและวันที่';
      document.getElementById('manager-confirmation-title').textContent = data.meta.suggestedManagerName
        ? 'ระบุวันที่ในเกม' : 'ยืนยันกุนซือและวันที่ในเกม';
      document.getElementById('manager-confirmation-choices').replaceChildren(
        ...(data.meta.managerChoices ?? []).map(choice => new Option(`${choice.name} · ${formatSaveRefCode(choice.ref)}`, choice.id))
      );

      const dateBadgeEl = document.getElementById('date-badge');
      const isEstimated = data.meta.gameDateEstimated === true || data.meta.gameDateSource === 'derived';
      dateBadgeEl.querySelector('.pill-label').textContent = isEstimated
        ? 'วันที่ในเกม (ประมาณ):' : 'วันที่ในเกม:';
      document.getElementById('date-disclaimer').style.display = isEstimated ? 'inline' : 'none';
    }

    if (el.infoSave) {
      el.infoSave.textContent = data.meta?.managerPending && data.meta.suggestedManagerName
        ? 'รอระบุวันที่ในเกม'
        : formatSaveRefCode(data.refCode);
    }

    // Update baseline info badge in header
    if (el.infoBaseline) {
      if (data.historyStartDate && (data.snapshots?.length > 1 || data.historyStartDate !== data.snapshots?.[0]?.gameDate)) {
        const earliest = data.historyStartDate;
        el.infoBaseline.textContent = `${formatGameDate(earliest)} (วันเริ่มบันทึกข้อมูล)`;
      } else if (data.snapshots && data.snapshots.length === 1) {
        el.infoBaseline.textContent = `รอบแรก (${formatGameDate(data.snapshots[0].gameDate)})`;
      } else {
        el.infoBaseline.textContent = 'ยังไม่มีประวัติเปรียบเทียบ';
      }
    }

    // Populate snapshots dropdown if present (backwards compatibility)
    if (el.selectBaseline) {
      state.baseline = '';
      if (data.snapshots && data.snapshots.length > 0) {
        el.selectBaseline.innerHTML = '';
        data.snapshots.forEach((snap, idx) => {
          const opt = document.createElement('option');
          opt.value = snap.gameDate;
          const isCurrent = snap.gameDate === state.gameDate;
          opt.textContent = `${formatGameDate(snap.gameDate)} (${snap.totalPlayers.toLocaleString()} คน)${isCurrent ? ' [รอบปัจจุบัน]' : ''}`;
          if (data.snapshots.length > 1 && idx === 0) {
            opt.selected = true;
            state.baseline = snap.gameDate;
          } else if (data.snapshots.length === 1) {
            opt.selected = true;
            state.baseline = snap.gameDate;
          }
          el.selectBaseline.appendChild(opt);
        });
        updateComparisonSummary();
      } else {
        el.selectBaseline.innerHTML = '<option value="">(ยังไม่มีประวัติรอบก่อนหน้า)</option>';
        if (el.comparisonSummary) {
          el.comparisonSummary.textContent = 'ยังไม่มีประวัติรอบก่อนหน้า (รอบแรกจะถูกบันทึกอัตโนมัติ)';
        }
      }
    }
  } catch (err) {
    console.error('Failed to load status:', err);
  }
}

function formatGameDate(date) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
  return parts ? `${parts[3]}/${parts[2]}/${parts[1]}` : '';
}

function formatBirthDate(year, dayOfYear) {
  if (!Number.isInteger(year) || year < 1000 || year > 9999) return '';
  if (!Number.isInteger(dayOfYear) || dayOfYear < 1 || dayOfYear > 366) return String(year);
  const date = new Date(Date.UTC(year, 0, dayOfYear));
  return date.getUTCFullYear() === year ? formatGameDate(date.toISOString().slice(0, 10)) : String(year);
}

function updateComparisonSummary() {
  if (!el.comparisonSummary) return;
  if (!state.baseline) {
    el.comparisonSummary.textContent = 'แสดงข้อมูลรอบปัจจุบัน (ยังไม่ได้เทียบรอบก่อน)';
    return;
  }
  if (state.baseline === state.gameDate) {
    el.comparisonSummary.innerHTML = `กำลังเปรียบเทียบกับรอบปัจจุบัน (<span class="text-accent font-semibold">${formatGameDate(state.baseline)}</span>)`;
  } else {
    el.comparisonSummary.innerHTML = `กำลังเปรียบเทียบพัฒนาการ: <span class="text-accent font-semibold">${formatGameDate(state.baseline)}</span> ➔ <span class="text-green font-semibold">${formatGameDate(state.gameDate)}</span>`;
  }
}

function updatePitchUI() {
  const pitchButtons = document.querySelectorAll('.pitch-btn');
  const count = state.selectedPitchPositions.size;

  if (count === 0) {
    pitchButtons.forEach(btn => {
      btn.classList.remove('active', 'dimmed');
    });
    if (el.pitchFilterSummary) {
      el.pitchFilterSummary.textContent = 'ทุกตำแหน่ง (ALL)';
    }
    document.querySelectorAll('.pitch-preset-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.presetPos === 'ALL');
    });
    document.querySelectorAll('.pos-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.pos === 'ALL');
    });
  } else {
    const labels = [];
    pitchButtons.forEach(btn => {
      const pos = btn.dataset.pos;
      if (state.selectedPitchPositions.has(pos)) {
        btn.classList.add('active');
        btn.classList.remove('dimmed');
        const labelSpan = btn.querySelector('.pitch-btn-label');
        labels.push(labelSpan ? labelSpan.textContent : pos);
      } else {
        btn.classList.remove('active');
        btn.classList.add('dimmed');
      }
    });

    if (el.pitchFilterSummary) {
      el.pitchFilterSummary.textContent = labels.join(', ');
    }

    // Check if matches preset
    const selectedArr = Array.from(state.selectedPitchPositions).sort();
    const isGK = selectedArr.length === 1 && selectedArr[0] === 'GK';
    const isST = selectedArr.length === 1 && selectedArr[0] === 'ST';
    const isAM = selectedArr.length === 3 && selectedArr.join(',') === 'AMC,AML,AMR';
    const isMID = selectedArr.length === 4 && selectedArr.join(',') === 'DM,MC,ML,MR';
    const isWB = selectedArr.length === 2 && selectedArr.join(',') === 'WBL,WBR';
    const isDEF = selectedArr.length === 3 && selectedArr.join(',') === 'DC,DL,DR';

    document.querySelectorAll('.pitch-preset-btn').forEach(b => {
      const p = b.dataset.presetPos;
      b.classList.toggle('active', 
        (p === 'GK' && isGK) ||
        (p === 'ATT' && isST) ||
        (p === 'AM' && isAM) ||
        (p === 'MID' && isMID) ||
        (p === 'WB' && isWB) ||
        (p === 'DEF' && isDEF)
      );
    });

    document.querySelectorAll('.pos-btn').forEach(b => {
      const p = b.dataset.pos;
      b.classList.toggle('active', 
        (p === 'GK' && isGK) ||
        (p === 'ATT' && isST)
      );
    });
  }

  // Update compact pos strip pills
  document.querySelectorAll('.compact-pos-pill').forEach(b => {
    b.classList.toggle('active', state.selectedPitchPositions.has(b.dataset.pos));
  });
}

async function loadPlayers() {
  document.getElementById('player-first-team-option').hidden = state.preset !== 'myclub';
  document.getElementById('player-first-team').checked = state.firstTeam === true;
  const developmentPreset = document.getElementById('player-development-preset');
  developmentPreset.value = ['explosive', 'declining', 'growth'].includes(state.preset) ? state.preset : '';
  developmentPreset.classList.toggle('active', Boolean(developmentPreset.value));
  for (const button of document.querySelectorAll('button[data-preset]')) {
    button.classList.toggle('active', button.dataset.preset === state.preset);
  }
  const roles = playerRoles.optionsForSelection(state.pos);
  const roleSelect = document.getElementById('player-role');
  if (!roles.includes(state.role)) {
    state.role = '';
    if (state.sort === 'roleScore') {
      state.sort = 'ca';
      state.order = 'desc';
      updatePlayerSortHeaders();
    }
  }
  if (roleSelect.dataset.position !== state.pos) {
    roleSelect.replaceChildren(new Option('ทุกบทบาท', ''), ...roles.map(role => new Option(role, role)));
    roleSelect.dataset.position = state.pos;
  }
  roleSelect.value = state.role;
  document.getElementById('player-role-filter').hidden = !roles.length;
  const highlights = playerRoles.highlights(state.role);
  const attributeNames = keys => keys.map(profileAttributeLabel).join(', ');
  document.getElementById('player-role-help').textContent = highlights
    ? 'ใช้ Key และค่าที่ต้องการจาก FM27 โดย Tracker เฉลี่ยคะแนนเต็ม 20'
    : 'เลือกบทบาทเพื่อเรียงตามค่าพลังที่ Tracker ใช้ประเมิน';
  document.getElementById('player-role-criteria').hidden = !highlights;
  document.getElementById('player-role-key').textContent = highlights ? `Key · ${attributeNames(highlights.key)}` : '';
  document.getElementById('player-role-preferred').textContent = highlights ? `ค่าที่ต้องการ · ${attributeNames(highlights.preferred)}` : '';
  playerListRequest?.abort();
  const request = new AbortController();
  playerListRequest = request;
  el.tableBody.setAttribute('aria-busy', 'true');

  const params = new URLSearchParams({
    page: state.page,
    limit: state.limit,
    sort: state.sort,
    order: state.order,
    minAge: state.minAge,
    maxAge: state.maxAge,
    minCA: state.minCA,
    maxCA: state.maxCA,
    minPA: state.minPA,
    maxPA: state.maxPA,
    pos: state.pos
  });

  if (state.baseline) params.set('baseline', state.baseline);
  if (state.role) params.set('role', state.role);

  if (state.q) params.set('q', state.q);
  if (footFilter.value) params.set('foot', footFilter.value);
  if (playerTeamSide.value) params.set('teamSide', playerTeamSide.value);
  if (playerClubFilter.value) params.set(playerClubFilter.exact ? 'clubExact' : 'club', playerClubFilter.value);
  for (const [key, value] of attributeFilters) params.append(key.includes(':') ? 'hiddenAttribute' : 'attribute', key+':'+value);
  if (myDivisionFilter.checked) params.set('myDivision', '1');
  else for (const division of selectedDivisions) params.append('division', division);
  for (const [key, field] of transferFilters) {
    const value = getTransferFilterValue(field);
    if (value) params.set(key, value);
  }
  if (state.excludeMyClub) params.set('excludeMyClub', '1');
  if (nationalityInput.value) params.set('nationality', nationalityInput.value);
  if (state.trend) params.set('trend', state.trend);
  if (state.natOnly) params.set('natOnly', '1');
  if (state.preset === 'wonderkids') params.set('wonderkids', '1');
  if (state.preset === 'myclub') {
    params.set('myClub', '1');
    if (state.firstTeam) params.set('firstTeam', '1');
  }
  updatePlayerFilterSummary();
  try {
    const ref = state.refCode;
    if (ref?.startsWith('#') && !serverShortlists.has(ref)) {
      try {
        let result = await requestShortlist(ref, null, request.signal);
        const legacy = shortlist.read(ref);
        if (!result.exists && legacy.length) {
          result = await requestShortlist(ref, { action: 'seed', ids: legacy }, request.signal);
        }
        if (!request.signal.aborted && !pendingShortlistChanges.has(ref)) serverShortlists.set(ref, result.ids);
      } catch (error) {
        if (request.signal.aborted) return;
        if (state.preset === 'shortlist') showToast('โหลด Shortlist ไม่สำเร็จ', true);
      }
    }
    if (state.preset === 'shortlist') {
      params.set('shortlistRef', ref || '');
      params.set('shortlistIds', readShortlist(ref).join(','));
    }
    const res = await fetch(`/api/players?${params.toString()}`, { signal: request.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (request.signal.aborted) return;
    nationalityInput.setOptions(data.nationalities ?? []);
    playerClubFilter.setOptions(data.clubs ?? []);

    myDivision = data.myDivision ?? null;
    myDivisionStatus.textContent = myDivision ? `ลีกทีมที่คุม · ${myDivision}` : (data.meta?.myClub
      ? 'ไม่พบข้อมูลลีกของทีมที่คุมจากรอบสแกนนี้'
      : 'ยังไม่มีทีมที่คุมจากรอบสแกนนี้');
    const divisions = data.divisions || [];
    if (divisions.length !== availableDivisions.length || divisions.some((name, i) => name !== availableDivisions[i])) {
      availableDivisions = divisions;
      const stale = [...selectedDivisions].filter(name => !divisions.includes(name));
      for (const name of stale) selectedDivisions.delete(name);
      renderDivisionOptions();
      if (stale.length) {
        state.page = 1;
        return loadPlayers();
      }
    }

    state.total = data.total || 0;
    state.totalPages = data.totalPages || 1;
    state.page = data.page || 1;

    el.totalCount.textContent = state.total.toLocaleString();
    if (el.pitchFilterCount) {
      el.pitchFilterCount.textContent = `(พบ ${state.total.toLocaleString()} คน)`;
    }
    el.currentPage.textContent = state.page;
    el.totalPages.textContent = state.totalPages;
    el.paginationText.textContent = `หน้า ${state.page} / ${state.totalPages}`;

    el.btnPrevPage.disabled = state.page <= 1;
    el.btnNextPage.disabled = state.page >= state.totalPages;

    const comparisonDate = data.baselineDate && data.baselineDate !== state.gameDate ? data.baselineDate : '';
    playerComparisonHeading.querySelector('button').textContent = comparisonDate ? 'CA เทียบรอบที่เลือก' : 'CA เทียบรอบแรก';
    document.getElementById('player-comparison-basis').textContent = comparisonDate
      ? `เทียบ CA กับรอบ ${formatGameDate(comparisonDate)}`
      : 'เทียบ CA กับรอบแรกที่พบนักเตะแต่ละคน';
    renderTable(data.players || [], comparisonDate, data.refCode);
  } catch (err) {
    if (request.signal.aborted) return;
    console.error('Failed to load players:', err);
    el.tableBody.innerHTML = `<tr><td colspan="12" class="text-center py-8 text-red">${listLoadError('นักเตะ')}</td></tr>`;
  } finally {
    if (playerListRequest === request) {
      playerListRequest = null;
      el.tableBody.removeAttribute('aria-busy');
    }
  }
}

const trendIndicators = {
  explosive: '↑↑',
  developing: '↑',
  peak: '↗',
  plateau: '↔',
  stable: '→',
  declining: '↓'
};

function renderPlayerTrend(trend) {
  const code = Object.hasOwn(trendIndicators, trend?.code) ? trend.code : 'stable';
  return `<span class="player-trend" data-trend="${code}"><span class="player-trend-arrow" aria-hidden="true">${trendIndicators[code]}</span>${escapeHtml(trend?.label || 'คงที่')}</span>`;
}

const transferInterestLabels = new Map([
  ['high', 'สูง'], ['medium', 'ปานกลาง'], ['low', 'ต่ำ']
]);

function listLoadError(label) {
  return `โหลดรายชื่อ${label}ไม่สำเร็จ ลองเปลี่ยนตัวกรองเพื่อโหลดอีกครั้ง`;
}

function noFilterMatches(label) {
  return `ไม่พบ${label}ที่ตรงกับเงื่อนไข ลองเอาตัวกรองออกจากแถบเหนือผลค้นหา`;
}

function renderTable(players, comparisonDate, refCode) {
  if (players.length === 0) {
    const message = state.preset === 'shortlist' && !readShortlist(refCode).length
      ? 'ยังไม่มีนักเตะใน Shortlist ของเซฟนี้ กดดาวข้างชื่อนักเตะเพื่อเพิ่ม'
      : noFilterMatches('นักเตะ');
    el.tableBody.innerHTML = `<tr><td colspan="12" class="text-center py-8 text-muted">${message}</td></tr>`;
    return;
  }

  const canSave = refCode?.startsWith('#');
  const savedIds = new Set(readShortlist(refCode));
  const rows = players.map(p => {
    const originDate = comparisonDate || p.firstSeenDate || '';
    const originLabel = formatGameDate(originDate) || 'รอบแรกที่พบ';
    let growthBadge = '';
    if (p.isFirstScan) {
      growthBadge = `<span class="badge badge-growth-neutral text-muted" title="สแกนครั้งแรก (ยังไม่มีประวัติรอบเปรียบเทียบ)">- (รอบแรก)</span>`;
    } else if (p.isNew) {
      if (p.isNewgen) {
        growthBadge = `<span class="badge badge-growth-new" title="เพิ่งพบครั้งแรกในรอบนี้ (เด็กเกิดใหม่ / Youth Intake)">เกิดใหม่</span>`;
      } else {
        growthBadge = `<span class="badge badge-growth-neutral badge-growth-first-seen" title="เพิ่งพบครั้งแรกในฐานข้อมูล (อายุ ${p.age || '-'} ปี)">พบครั้งแรก</span>`;
      }
    } else if (p.deltaCA > 0) {
      const tooltip = `เติบโต +${p.deltaCA} CA เทียบกับ ${originLabel} (เดิม ${p.prevCA || '-'})`;
      growthBadge = `<span class="badge badge-growth-up" title="${tooltip}">+${p.deltaCA} CA (+${p.growthPercent}%)</span>`;
    } else if (p.deltaCA < 0) {
      const tooltip = `ลดลง ${p.deltaCA} CA เทียบกับ ${originLabel} (เดิม ${p.prevCA || '-'})`;
      growthBadge = `<span class="badge badge-growth-down" title="${tooltip}">${p.deltaCA} CA (${p.growthPercent}%)</span>`;
    } else {
      growthBadge = `<span class="badge badge-growth-neutral" title="ค่าพลังคงที่เมื่อเทียบกับ ${originLabel}">คงที่ (0 CA)</span>`;
    }

    const valueStr = formatCurrency(p.value);
    const wageStr = formatWage(p.wage);

    return `
      <tr data-ref="${escapeHtml(refCode || '')}" data-profile-role="${escapeHtml(state.role)}" data-profile-position="${escapeHtml(state.pos)}" onclick="openPlayerModal(${p.id}, this.dataset.ref, undefined, this.dataset.profileRole, this.dataset.profilePosition)">
        <td class="col-name sticky-col">
          <div class="shortlist-name">
            ${canSave ? `<button type="button" class="shortlist-star" data-player-id="${Number(p.id)}" data-ref="${escapeHtml(refCode)}" onclick="toggleShortlistStar(event, this)"></button>` : ''}
            <div class="player-name-cell">
              <button type="button" class="player-name player-name-button">${escapeHtml(p.name)}</button>
              ${Number.isFinite(p.roleScore) ? `<span class="text-accent text-xs" title="ความเหมาะกับบทบาท">${p.roleScore.toFixed(1)}/20</span>` : ''}
              <span class="nat-badge text-muted text-xs">${renderPrimaryNationality(p.nat)}</span>
            </div>
          </div>
        </td>
        <td class="text-center font-medium">${p.age}</td>
        <td class="text-center"><span class="player-positions">${renderPositionBadges(p.pos)}</span></td>
        <td class="player-table-secondary"><span class="text-club">${escapeHtml(p.club || '-')}</span></td>
        <td class="text-center font-semibold">${p.ca}</td>
        <td class="text-center text-secondary">${p.pa}</td>
        <td class="text-center player-table-secondary">${renderPlayerTrend(p.trend)}</td>
        <td class="text-right">${growthBadge}</td>
        <td class="text-center text-secondary player-table-secondary">${transferInterestLabels.get(p.transferInterest) ?? '–'}</td>
        <td class="text-right text-secondary font-mono player-table-secondary player-value-cell" title="${formatCurrency(p.value, true)}">${valueStr}</td>
        <td class="text-right text-secondary font-mono player-table-secondary player-fee-cell" title="${formatMoneyRange(p.askingPriceEstimate, value => formatCurrency(value, true))}">${formatMoneyRange(p.askingPriceEstimate)}</td>
        <td class="text-right text-muted font-mono player-table-secondary weekly-wage-cell">${wageStr}</td>
      </tr>
    `;
  });

  el.tableBody.innerHTML = rows.join('');
  el.tableBody.querySelectorAll('.shortlist-star').forEach(button => {
    setShortlistStar(button, savedIds.has(Number(button.dataset.playerId)));
  });
}

let playerProfileReturn = null;
let playerProfileOpener = null;
let staffProfileOpener = null;
let staffProfileRequest;

function closePlayerModal() {
  playerProjectionRequest?.abort();
  const restore = playerProfileReturn;
  playerProfileReturn = null;
  el.modal.style.display = 'none';
  if (restore) void restore();
  else playerProfileOpener?.focus();
  playerProfileOpener = null;
}

function updatePlayerAttributeHighlights() {
  const role = document.getElementById('modal-summary-role').value;
  const highlights = playerRoles.highlights(role);
  const key = new Set(highlights?.key);
  const preferred = new Set(highlights?.preferred);
  const legend = document.getElementById('modal-attribute-role-legend');
  legend.hidden = !highlights;
  document.getElementById('modal-attribute-role-name').textContent = role;
  for (const row of document.querySelectorAll('#modal-attrs-grid [data-attribute]')) {
    const attribute = row.dataset.attribute;
    const level = key.has(attribute) ? 'key' : preferred.has(attribute) ? 'preferred' : '';
    if (level) row.dataset.roleHighlight = level;
    else delete row.dataset.roleHighlight;
    const description = level === 'key' ? 'Key' : level === 'preferred' ? 'ค่าที่ต้องการ' : '';
    row.title = [PLAYER_ATTRIBUTE_THAI[attribute] ?? attribute, description].filter(Boolean).join(' · ');
  }
}

function renderProfileRoleReview(player, naturalPositions, selectedRole, selectedPosition) {
  const section = document.getElementById('modal-role-review');
  const select = document.getElementById('modal-summary-role');
  const scoreLabel = document.getElementById('modal-role-score');
  const strengths = document.getElementById('modal-role-strengths');
  const concerns = document.getElementById('modal-role-concerns');
  const positions = [...naturalPositions, ...(player.pos || '').split(',').map(position => position.trim())];
  const roles = [...new Set(positions.flatMap(position => playerRoles.options(position)))];
  const attrs = player.attrs;
  const scores = new Map(roles.map(role => [role, playerRoles.score(attrs, role)]));
  const highestScoringRole = options => options.reduce((best, role) => (scores.get(role) ?? 0) > (scores.get(best) ?? 0) ? role : best, '');
  const bestRole = highestScoringRole(roles);
  document.getElementById('modal-best-role').hidden = !bestRole;
  document.getElementById('modal-best-role-value').textContent = bestRole ? `${bestRole} · ${scores.get(bestRole).toFixed(1)}/20` : '';

  select.onchange = null;
  select.replaceChildren(...roles.map(role => new Option(role, role)));
  section.hidden = roles.length === 0;
  if (section.hidden) return;
  const positionRoles = playerRoles.options(selectedPosition).filter(role => scores.has(role));
  select.value = scores.has(selectedRole) ? selectedRole : highestScoringRole(positionRoles) || positionRoles[0] || bestRole || roles[0];

  function renderList(list, entries, emptyMessage) {
    list.innerHTML = entries.length ? entries.slice(0, 3).map(({ key, value, primary }) => `
      <li title="${escapeHtml(PLAYER_ATTRIBUTE_THAI[key] ?? key)}">
        <span>${escapeHtml(profileAttributeLabel(key))} <small>${primary ? 'Key' : 'ค่าที่ต้องการ'}</small></span>
        <span class="attr-val ${attributeValueClass(value)}">${value}</span>
      </li>`).join('') : `<li class="text-muted">${emptyMessage}</li>`;
  }

  function update() {
    const { key, preferred } = playerRoles.highlights(select.value);
    const entries = [...key, ...preferred].map((attribute, index) => ({
      key: attribute, value: attrs?.[attribute], primary: index < key.length
    })).filter(({ value }) => playerRoles.isKnownAttribute(value));
    const score = scores.get(select.value);
    scoreLabel.textContent = score === null ? 'ข้อมูลไม่ครบสำหรับคิดคะแนนบทบาท' : `คะแนน Tracker ${score.toFixed(1)}/20`;
    renderList(strengths, entries.filter(({ value }) => value >= 15).sort((a, b) => b.value - a.value),
      entries.length ? 'ไม่พบค่าพลังตั้งแต่ 15 ขึ้นไป' : 'ไม่มีข้อมูลค่าพลังสำหรับบทบาทนี้');
    renderList(concerns, entries.filter(({ value }) => value <= 9).sort((a, b) => a.value - b.value),
      entries.length ? 'ไม่พบค่าพลังต่ำกว่า 10' : 'ไม่มีข้อมูลค่าพลังสำหรับบทบาทนี้');
    updatePlayerAttributeHighlights();
  }
  select.onchange = update;
  update();
}

async function openPlayerModal(id, expectedRef, expectedScanId, selectedRole, selectedPosition) {
  const opener = document.activeElement;
  document.getElementById('modal-hidden-stats').open = false;
  try {
    const res = await fetch(`/api/player/${id}`);
    if (!res.ok) throw new Error('Player not found');
    const { player, preferredFoot, reputationLabel, contractEnd, askingPriceEstimate, transferStatuses = [], trend, refCode, scanId, profileComparisons } = await res.json();
    if (expectedRef && (refCode !== expectedRef || state.refCode !== expectedRef || el.btnScan.disabled)) return;
    if (expectedScanId && (scanId !== expectedScanId || el.btnScan.disabled)) return;
    playerProjectionRequest?.abort();
    document.getElementById('btn-compare-player').onclick = () => openPlayerComparison(player, refCode, scanId);
    document.getElementById('btn-player-replacement').onclick = () =>
      openPlayerReplacement(player, refCode, scanId, document.getElementById('modal-summary-role').value, selectedPosition);
    const star = document.getElementById('modal-shortlist');
    star.hidden = !refCode?.startsWith('#');
    star.dataset.ref = refCode || '';
    star.dataset.playerId = player.id;
    star.onclick = event => toggleShortlistStar(event, star);
    setShortlistStar(star, readShortlist(refCode).includes(Number(player.id)));

    currentPlayerName = (typeof player.fullName === 'string' && player.fullName.trim()) || player.name;
const COPY_NAME_BUTTON_HTML = '<span class="copy-icon" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5V3.5a1.5 1.5 0 0 0-1.5-1.5H3.5A1.5 1.5 0 0 0 2 3.5V9a1.5 1.5 0 0 0 1.5 1.5h2"/></svg></span> <span class="copy-label">คัดลอกชื่อ</span>';

    if (el.btnCopyPlayerName) {
      el.btnCopyPlayerName.classList.remove('copied');
      el.btnCopyPlayerName.innerHTML = COPY_NAME_BUTTON_HTML;
    }

    document.getElementById('modal-name').textContent = player.name;
    const playerId = document.getElementById('modal-player-id');
    playerId.hidden = player.id == null;
    playerId.textContent = player.id == null ? '' : `ID ${player.id}`;
    const naturalPositions = Array.isArray(player.posNat) ? player.posNat : [];
    document.getElementById('modal-pos').innerHTML = renderPositionBadges(player.pos, naturalPositions);
    document.getElementById('modal-position-pitch').innerHTML = renderProfilePitch(player.pos, naturalPositions);
    document.getElementById('modal-positions').open = !window.matchMedia('(max-width: 600px)').matches;
    const club = player.club?.trim();
    document.getElementById('modal-club').innerHTML = club ? renderProfileClub(club) : 'ไร้สังกัด';
    const teamSide = document.getElementById('modal-team-side');
    teamSide.textContent = `${club ? 'ทีม' : 'นักเตะ'}${player.gender === 1 ? 'หญิง' : 'ชาย'}`;
    teamSide.hidden = false;
    const ownerClub = typeof player.ownerClub === 'string' ? player.ownerClub.trim() : '';
    const division = typeof player.div === 'string' ? player.div.trim() : '';
    const ownerClubLabel = document.getElementById('modal-owner-club');
    const divisionLabel = document.getElementById('modal-division');
    ownerClubLabel.hidden = !ownerClub || ownerClub === club;
    ownerClubLabel.textContent = ownerClubLabel.hidden ? '' : `ต้นสังกัด ${ownerClub}`;
    divisionLabel.hidden = !division;
    divisionLabel.textContent = division ? `ลีก ${division}` : '';
    document.getElementById('modal-club-details').hidden = ownerClubLabel.hidden && divisionLabel.hidden;
    document.getElementById('modal-nat').innerHTML = renderPrimaryNationality(player.nat, true);
    const birthDate = formatBirthDate(player.birthYear, player.birthDoy);
    document.getElementById('modal-age').textContent = `${player.age} ปี (เกิด ${birthDate || '-'})`;
    const height = document.getElementById('modal-height');
    height.hidden = !Number.isInteger(player.height) || player.height <= 0;
    height.textContent = height.hidden ? '' : `${player.height} ซม.`;
    document.getElementById('modal-reputation').textContent = reputationLabel ?? 'ไม่ระบุ';
    document.getElementById('modal-value').textContent = formatCurrency(player.value);
    document.getElementById('modal-asking-price').textContent = formatMoneyRange(askingPriceEstimate);
    const foot = footLabels.get(preferredFoot);
    document.getElementById('modal-foot').textContent = preferredFoot === 'both'
      ? 'ถนัดทั้งสองเท้า' : foot ? `ถนัดเท้า${foot}` : 'ไม่ระบุเท้าถนัด';
    document.getElementById('modal-wage').textContent = formatWage(player.wage, 'ไม่ระบุ');
    document.getElementById('modal-contract-end').textContent = formatGameDate(contractEnd) || 'ไม่ระบุ';
    document.getElementById('modal-transfer-status').textContent = transferStatuses.map(status => transferLabels.get(status)).filter(Boolean).join(' · ') || '–';
    document.getElementById('modal-ca').textContent = player.ca;
    document.getElementById('modal-pa').textContent = player.pa;

    const { previous, firstCA, firstAttributes } = profileComparisons ?? {};
    const progression = document.getElementById('modal-ca-progression');
    const formatDelta = round => {
      const delta = player.ca - round.ca;
      const sign = delta > 0 ? '+' : delta < 0 ? '−' : '';
      const percentage = (Math.abs(delta) / round.ca * 100).toFixed(2);
      return `${sign}${Math.abs(delta)} CA (${sign}${percentage}%)`;
    };
    const hasCA = round => Number.isFinite(round?.ca) && round.ca > 0 && Number.isFinite(player.ca);
    const recent = hasCA(previous);
    progression.hidden = false;
    progression.dataset.direction = recent && player.ca > previous.ca ? 'up' : recent && player.ca < previous.ca ? 'down' : 'steady';
    document.getElementById('modal-ca-range').textContent = recent ? `${previous.ca} → ${player.ca}` : '';
    document.getElementById('modal-ca-basis').textContent = recent
      ? `เทียบกับรอบก่อนหน้า · ${formatGameDate(previous.date)}`
      : 'ยังไม่มี CA จากรอบก่อนหน้า';
    document.getElementById('modal-ca-change').textContent = recent ? formatDelta(previous) : 'ไม่มีข้อมูลเทียบ';
    document.getElementById('modal-ca-first').textContent = hasCA(firstCA)
      ? `ตั้งแต่เริ่มบันทึก · ${formatGameDate(firstCA.date)} · CA ${firstCA.ca} → ${player.ca} · ${formatDelta(firstCA)}`
      : 'ตั้งแต่เริ่มบันทึก · ไม่มีข้อมูลเทียบ';

    // Render Development Forecast Box
    const forecastBox = document.getElementById('modal-forecast-box');
    if (forecastBox) {
      const tr = trend || { label: 'คงที่', reason: 'รักษามาตรฐานค่าพลัง' };
      forecastBox.innerHTML = `
        <strong class="forecast-label">${escapeHtml(tr.label)}</strong>
        <p class="forecast-desc">${escapeHtml(tr.reason)}</p>
      `;
    }

    renderProfileRoleReview(player, naturalPositions, selectedRole, selectedPosition);

    // Render Attributes
    const attrs = player.attrs || {};
    const attrsGrid = document.getElementById('modal-attrs-grid');
    const isGoalkeeper = (player.pos || '').split(',').some(position => position.trim() === 'GK');
    const mode = document.getElementById('modal-attribute-mode');
    const baselineLabel = document.getElementById('modal-attribute-baseline');
    const projectionToggle = document.getElementById('modal-pa-projection');
    const projectionStatus = document.getElementById('modal-pa-projection-status');
    const projectionKey = document.getElementById('modal-attribute-projection-key');
    let projection;
    const renderProjectionStatus = () => {
      if (!projectionToggle.checked) {
        projectionStatus.textContent = '';
      } else if (!projection) {
        projectionStatus.textContent = 'กำลังประเมินค่าพลัง…';
      } else if (projection.status === 'ok') {
        projectionStatus.textContent = `CA ปัจจุบัน ${projection.currentCA} → CA ประมาณ ${projection.estimatedCA} · PA เป้าหมาย ${projection.targetCA} · คำนวณตามน้ำหนักของตำแหน่งหลัก`;
      } else {
        projectionStatus.textContent = projection.status === 'error'
          ? 'โหลดค่าประมาณการไม่สำเร็จ ลองปิดแล้วเปิดอีกครั้ง'
          : 'ข้อมูลยังไม่พอสำหรับประเมินค่าพลังเมื่อถึง PA';
      }
    };
    const renderAttributes = () => {
      const round = mode.value === 'first' ? firstAttributes : previous;
      const showProjection = projectionToggle.checked;
      const previousAttributes = showProjection ? null : round?.attributes;
      const projectedAttributes = showProjection && projection?.status === 'ok' ? projection.attributes : null;
      const goalkeepingOpen = attrsGrid.querySelector('.player-goalkeeping')?.open;
      mode.closest('.attribute-comparison-controls').hidden = showProjection;
      baselineLabel.hidden = showProjection;
      projectionKey.hidden = !projectedAttributes;
      baselineLabel.textContent = previousAttributes
        ? `เทียบกับรอบ ${formatGameDate(round.date)}`
        : `ไม่มีข้อมูลเทียบ${round ? ' · ' + formatGameDate(round.date) : ''}`;
      renderProjectionStatus();
      attrsGrid.innerHTML = getProfileAttributeColumns(isGoalkeeper).map(groups => {
        const cards = groups.map(([catName, list, collapsible]) => {
          const rows = list.map(attr => {
            const val = attrs[attr] != null ? attrs[attr] : '-';
            const colorClass = attributeValueClass(val);
            const previous = previousAttributes?.[attr];
            let baseline = '';
            let change = '';
            const projected = projectedAttributes?.[attr];
            if (Number.isInteger(projected) && projected >= 1 && projected <= 20) {
              const cost = projection.costs?.[attr];
              const tooltip = Number.isFinite(cost)
                ? `เพิ่ม 1 แต้ม ใช้ประมาณ ${cost.toFixed(2)} CA`
                : 'คงค่าพลังปัจจุบัน';
              change = `<span class="text-muted" aria-hidden="true">→</span><span class="attr-val ${attributeValueClass(projected)}" aria-label="ค่าประมาณ ${projected}" title="${tooltip}">${projected}</span>`;
            } else if (Number.isFinite(previous) && Number.isFinite(val)) {
              baseline = `<span class="attribute-previous" title="ค่าจากรอบที่เลือก">${previous}</span><span class="text-muted" aria-hidden="true">→</span>`;
              const delta = val - previous;
              const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'steady';
              const arrow = delta > 0 ? '↑' : delta < 0 ? '↓' : '→';
              const description = delta === 0 ? `คงที่ที่ ${val}` : `${delta > 0 ? 'เพิ่ม' : 'ลด'}จาก ${previous} เป็น ${val}`;
              change = `<span class="attribute-change" data-direction="${direction}" role="img" aria-label="${description}" title="${description}">${arrow}</span>`;
            }
            return `
              <div class="attr-row" data-attribute="${attr}">
                <span class="attr-name">${profileAttributeLabel(attr)}</span>
                <span class="attribute-result">${baseline}<span class="attr-val ${colorClass}">${val}</span>${change}</span>
              </div>
            `;
          }).join('');

          if (collapsible) {
            return `<details class="attr-column player-goalkeeping"><summary class="attr-column-title">${catName}</summary>${rows}</details>`;
          }
          return `
            <div class="attr-column">
              <div class="attr-column-title">${catName}</div>
              ${rows}
            </div>
          `;
        }).join('');
        return `<div class="profile-attribute-column">${cards}</div>`;
      }).join('');
      if (goalkeepingOpen) attrsGrid.querySelector('.player-goalkeeping').open = true;
      updatePlayerAttributeHighlights();
    };
    attrsGrid.replaceChildren();
    mode.value = 'previous';
    mode.onchange = renderAttributes;
    projectionToggle.checked = false;
    projectionToggle.onchange = async () => {
      playerProjectionRequest?.abort();
      if (projection?.status === 'error') projection = undefined;
      renderAttributes();
      if (!projectionToggle.checked || projection) return;

      const request = new AbortController();
      playerProjectionRequest = request;
      try {
        const response = await fetch(`/api/player/${encodeURIComponent(id)}/pa-projection`, { signal: request.signal });
        if (!response.ok) throw new Error('Projection unavailable');
        const result = await response.json();
        if (request.signal.aborted) return;
        if (result.playerId !== Number(player.id) || result.refCode !== refCode || result.scanId !== scanId) {
          throw new Error('Projection belongs to another scan');
        }
        projection = result;
      } catch {
        if (!request.signal.aborted) projection = { status: 'error' };
      }
      if (!request.signal.aborted) renderAttributes();
    };
    renderAttributes();

    // Personality Stats
    const pGrid = document.getElementById('modal-personality-grid');
    const personalityStats = Object.fromEntries(Object.keys(PERSONALITY_MAP).map(key => [key, player[key]]));
    const hiddenStats = Object.fromEntries(Object.keys(PLAYER_HIDDEN_ATTRIBUTES)
      .filter(key => Number.isInteger(attrs[key]) && attrs[key] >= 1 && attrs[key] <= 20)
      .map(key => [key, attrs[key]]));
    for (const key of ['leftFoot', 'rightFoot']) {
      const score = player[key];
      if (Number.isInteger(score) && score >= 1 && score <= 20) hiddenStats[key] = score;
    }
    pGrid.innerHTML = renderPersonalityGrid(personalityStats);
    document.getElementById('modal-hidden-grid').innerHTML = renderPersonalityGrid(hiddenStats) ||
      '<p class="text-muted">ไม่มีข้อมูลค่าพลังแฝง</p>';

    if (el.modal.style.display === 'none') playerProfileOpener = opener;
    const details = el.modal.querySelector('.player-modal-details');
    el.modal.classList.remove('player-profile-compact');
    el.modal.style.display = 'flex';
    el.modalClose.focus({ preventScroll: true });
    details.scrollTop = 0;
    details.onscroll = () => {
      const compact = el.modal.classList.contains('player-profile-compact');
      el.modal.classList.toggle('player-profile-compact', details.scrollTop >= (compact ? 12 : 32));
    };
    el.modal.querySelector('.player-modal-overview').scrollTop = 0;
    return true;
  } catch (err) {
    showToast(`เกิดข้อผิดพลาดในการเปิดข้อมูลนักเตะ: ${err.message}`, true);
  }
}

const compareDialog = document.getElementById('player-compare');
const compareSearch = document.getElementById('compare-search');
const compareOptions = document.getElementById('compare-options');
const compareStatus = document.getElementById('compare-status');
const comparePicker = document.getElementById('compare-picker');
const compareResults = document.getElementById('compare-results');
let comparisonSource;
let comparisonRequest;
let comparisonTimer;

function showComparisonPicker() {
  clearTimeout(comparisonTimer);
  comparisonRequest?.abort();
  compareResults.hidden = true;
  comparePicker.hidden = false;
  compareSearch.value = '';
  compareOptions.replaceChildren();
  compareStatus.textContent = '';
  document.getElementById('compare-my-club').checked = false;
  compareSearch.focus();
  if (comparisonSource.kind === 'staff') searchComparisonPlayers('');
}

function openPlayerComparison(player, refCode, scanId) {
  if (el.btnScan.disabled || (state.scanId && state.scanId !== scanId)) {
    showToast('กรุณาเปิดโปรไฟล์นักเตะอีกครั้งหลังโหลดข้อมูล', true);
    return;
  }
  comparisonSource = { player, refCode, scanId, kind: 'player' };
  document.getElementById('compare-title').textContent = 'เปรียบเทียบนักเตะ';
  compareSearch.placeholder = 'พิมพ์ชื่อนักเตะ';
  document.getElementById('compare-club-filter').hidden = true;
  document.getElementById('compare-legend').hidden = false;
  document.getElementById('compare-first').textContent = `เทียบกับ ${player.name}`;
  compareDialog.showModal();
  showComparisonPicker();
}

function openStaffComparison(staff, refCode, scanId) {
  if (el.btnScan.disabled || state.scanId !== scanId || state.refCode !== refCode) {
    showToast('กรุณาเปิดโปรไฟล์ทีมงานอีกครั้งหลังโหลดข้อมูล', true);
    return;
  }
  comparisonSource = { player: staff, refCode, scanId, kind: 'staff' };
  document.getElementById('compare-title').textContent = 'เปรียบเทียบทีมงาน';
  document.getElementById('compare-first').textContent = `เทียบกับ ${staff.name}`;
  document.getElementById('compare-club-filter').hidden = false;
  document.getElementById('compare-my-club').disabled = !state.myClub || state.myClub === 'ไม่ระบุ';
  document.getElementById('compare-legend').hidden = false;
  compareSearch.placeholder = 'พิมพ์ชื่อทีมงาน';
  compareDialog.showModal();
  showComparisonPicker();
}

document.getElementById('compare-my-club').onchange = () => compareSearch.dispatchEvent(new Event('input'));

document.getElementById('compare-close').onclick = () => compareDialog.close();
document.getElementById('compare-change').onclick = showComparisonPicker;
compareDialog.addEventListener('close', () => {
  clearTimeout(comparisonTimer);
  comparisonRequest?.abort();
});

compareSearch.addEventListener('input', () => {
  clearTimeout(comparisonTimer);
  comparisonRequest?.abort();
  compareOptions.replaceChildren();
  const q = compareSearch.value.trim();
  compareStatus.textContent = q ? 'กำลังค้นหา…' : '';
  if (q || comparisonSource.kind === 'staff') comparisonTimer = setTimeout(() => searchComparisonPlayers(q), 180);
});

async function searchComparisonPlayers(q) {
  const request = comparisonRequest = new AbortController();
  try {
    const params = new URLSearchParams({ q, sort: 'name', order: 'asc', limit: '10' });
    const isStaff = comparisonSource.kind === 'staff';
    if (isStaff && document.getElementById('compare-my-club').checked) params.set('preset', 'myclub');
    const response = await fetch(`/api/${isStaff ? 'staff' : 'players'}?${params}`, { signal: request.signal });
    if (!response.ok) throw new Error('ค้นหาคู่เทียบไม่สำเร็จ');
    const result = await response.json();
    if (request.signal.aborted || !compareDialog.open) return;
    if (result.refCode !== comparisonSource.refCode || result.meta?.scanId !== comparisonSource.scanId) {
      throw new Error('ข้อมูลเซฟเปลี่ยนแล้ว กรุณาเปิดโปรไฟล์ใหม่');
    }
    const matches = (result.staff ?? result.players).filter(player => player.id !== comparisonSource.player.id);
    compareStatus.textContent = matches.length ? '' : 'ไม่พบคู่เทียบ ลองระบุชื่อให้เจาะจงขึ้น';
    compareOptions.replaceChildren(...matches.map(player => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-secondary';
      button.textContent = [player.name, player.club, player.roleTh ?? player.pos].filter(Boolean).join(' · ');
      button.onclick = () => selectComparisonPlayer(player.id);
      item.append(button);
      return item;
    }));
  } catch (error) {
    if (!request.signal.aborted) compareStatus.textContent = error.message;
  }
}

async function selectComparisonPlayer(id) {
  comparisonRequest?.abort();
  const request = comparisonRequest = new AbortController();
  compareStatus.textContent = 'กำลังโหลดค่าพลัง…';
  try {
    const isStaff = comparisonSource.kind === 'staff';
    const response = await fetch(`/api/${isStaff ? 'staff' : 'player'}/${id}`, { signal: request.signal });
    if (!response.ok) throw new Error('โหลดข้อมูลคู่เทียบไม่สำเร็จ');
    const { player, staff, refCode, scanId } = await response.json();
    if (request.signal.aborted || !compareDialog.open) return;
    if (refCode !== comparisonSource.refCode || scanId !== comparisonSource.scanId) {
      throw new Error('ข้อมูลเซฟเปลี่ยนแล้ว กรุณาเปิดโปรไฟล์ใหม่');
    }
    if (isStaff) renderStaffComparison(comparisonSource.player, staff);
    else renderPlayerComparison(comparisonSource.player, player);
    comparePicker.hidden = true;
    compareResults.hidden = false;
    document.getElementById('compare-change').focus();
  } catch (error) {
    if (!request.signal.aborted) compareStatus.textContent = error.message;
  }
}

function renderPlayerComparison(left, right) {
  document.getElementById('compare-left').textContent = left.name;
  document.getElementById('compare-right').textContent = right.name;
  const row = (label, a, b, highlight = false, format = String) => {
    const comparable = highlight && Number.isFinite(a) && Number.isFinite(b);
    const difference = comparable ? Math.abs(a - b) : 0;
    const cell = (value, wins) => {
      const delta = wins && difference > 0 ? `<small class="compare-difference">+${difference}</small>` : '';
      return `<td${wins ? ' class="compare-higher" aria-label="' + escapeHtml(format(value)) + ' สูงกว่า"' : ''}>${value == null || value === '' ? '—' : escapeHtml(format(value))}${delta}</td>`;
    };
    const tooltip = PLAYER_ATTRIBUTE_THAI[label] ? ` title="${PLAYER_ATTRIBUTE_THAI[label]}"` : '';
    return `<tr${tooltip}>${cell(a, comparable && a > b)}<th scope="row">${escapeHtml(label)}</th>${cell(b, comparable && b > a)}</tr>`;
  };
  const group = title => `<tr class="compare-group"><th colspan="3">${title}</th></tr>`;
  document.getElementById('compare-rows').innerHTML = [
    row('อายุ', left.age, right.age),
    row('ตำแหน่ง', left.pos, right.pos),
    row('CA', left.ca, right.ca, true),
    row('PA', left.pa, right.pa, true),
    row('มูลค่า', left.value, right.value, false, formatCurrency),
    row(`ค่าเหนื่อยต่อ${displayWagePeriod.label}`, left.wage, right.wage, false, formatWage),
    ...Object.entries(ATTR_GROUPS).flatMap(([title, attrs]) => [
      group(title),
      ...attrs.map(attr => row(attr, left.attrs?.[attr], right.attrs?.[attr], true))
    ])
  ].join('');
}

function renderStaffComparison(left, right) {
  document.getElementById('compare-left').textContent = left.name;
  document.getElementById('compare-right').textContent = right.name;
  document.getElementById('compare-rows').innerHTML = buildStaffComparisonRows(left, right).map(row => {
    if (row.group) return `<tr class="compare-group"><th colspan="3">${escapeHtml(row.group)}</th></tr>`;
    const comparable = row.highlight && Number.isFinite(row.a) && Number.isFinite(row.b);
    const difference = comparable ? Math.abs(row.a - row.b) : 0;
    const format = value => row.stars ? `★ ${value.toFixed(1)}` : row.wage ? formatWage(value) : String(value);
    const cell = (value, other) => {
      const higher = comparable && value > other;
      const delta = higher ? `<small class="compare-difference">+${row.stars ? difference.toFixed(1) : difference}</small>` : '';
      return `<td${higher ? ' class="compare-higher"' : ''}>${value == null || value === '' ? '—' : escapeHtml(format(value))}${delta}</td>`;
    };
    const label = row.wage ? `ค่าเหนื่อยต่อ${displayWagePeriod.label}` : row.label;
    return `<tr>${cell(row.a, row.b)}<th scope="row">${escapeHtml(label)}</th>${cell(row.b, row.a)}</tr>`;
  }).join('');
}

async function triggerScan() {
  if (compareDialog.open) compareDialog.close();
  el.btnScan.disabled = true;
  const databaseSelect = document.getElementById('scan-database');
  databaseSelect.disabled = true;
  const scanStatus = document.getElementById('header-scan-status');
  scanStatus.classList.remove('text-red');
  el.btnScanText.textContent = 'กำลังโหลดข้อมูล…';
  scanStatus.textContent = 'กำลังตรวจจับเซฟและอ่านข้อมูลจาก FM27';

  try {
    const res = await fetch(`/api/scan?database=${encodeURIComponent(databaseSelect.value)}`, { method: 'POST' });
    const data = await res.json();
    if (data.ok) {
      playerListRequest?.abort();
      serverShortlists.clear();
      const pCount = (data.playersCount || 0).toLocaleString();
      const sCount = (data.staffCount || 0).toLocaleString();
      const sec = (data.elapsed / 1000).toFixed(1);
      const staffMsg = data.staffCount ? ` และทีมงาน ${sCount} คน` : '';
      const refMsg = data.refCode ? ` [เซฟ: ${formatSaveRefCode(data.refCode)}]` : '';
      scanStatus.textContent = data.historySaveFailed
        ? 'โหลดข้อมูลเกมแล้ว แต่บันทึกรอบเปรียบเทียบไม่สำเร็จ'
        : `โหลดข้อมูลแล้ว · นักเตะ ${pCount} คน${staffMsg} · ${sec} วินาที${refMsg}`;
      await loadStatus();
      await loadPlayers();
      if (!squadSection.hidden) await loadSquadAnalysis();
      if (el.sectionStaff && el.sectionStaff.style.display !== 'none') {
        await loadStaff();
      }
    } else {
      scanStatus.classList.add('text-red');
      scanStatus.textContent = data.error || 'โหลดข้อมูลไม่สำเร็จ ตรวจว่า FM27 เปิดเซฟอยู่แล้วลองอีกครั้ง';
    }
  } catch (err) {
    scanStatus.classList.add('text-red');
    scanStatus.textContent = 'เชื่อมต่อ Tracker ไม่สำเร็จ ลองโหลดอีกครั้ง หากยังเจอปัญหาให้เปิด Tracker ใหม่';
  } finally {
    el.btnScan.disabled = false;
    databaseSelect.disabled = false;
    el.btnScanText.textContent = 'โหลดข้อมูลเกม (FM27)';
  }
}

function initHistorySaves() {
  const dialog = document.getElementById('history-saves');
  const list = document.getElementById('history-saves-list');
  const status = document.getElementById('history-saves-status');
  const formatSize = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 1 });
  const endpoint = '/api/history-saves';
  const previewDialog = document.getElementById('compact-history');
  const previewSummary = document.getElementById('compact-history-summary');
  const previewDetails = document.getElementById('compact-history-details');
  const previewDates = document.getElementById('compact-history-dates');
  const confirmCompact = document.getElementById('confirm-compact-history');
  const cancelCompact = document.getElementById('cancel-compact-history');
  let changing = false;
  let loadId = 0;
  let previewRequest = 0;
  let pendingPreview;

  const sizeLabel = bytes => {
    if (bytes >= 1048576) return formatSize.format(bytes / 1048576) + ' MB';
    if (bytes >= 1024) return formatSize.format(bytes / 1024) + ' KB';
    return formatSize.format(bytes) + ' B';
  };
  const changeHistory = async change => {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-FM27-History-Saves': '1' },
      body: JSON.stringify(change)
    });
    if (!response.ok) throw new Error((await response.json()).error);
  };

  function bindAutoCompaction(toggle, getSave, notify) {
    toggle.addEventListener('change', async () => {
      const save = getSave();
      if (!save) return;
      const enabled = toggle.checked;
      const displayRef = formatSaveRefCode(save.refCode);
      if (changing || (enabled && !confirm('เปิดลบรอบบันทึกที่ไม่ได้ใช้อัตโนมัติสำหรับ ' + displayRef +
        ' หรือไม่?\nเมื่อบันทึกรอบใหม่ Tracker จะเก็บสองรอบล่าสุดแบบเต็มและย่อรอบเก่า ข้อมูลเต็มที่ย่อแล้วกู้คืนจาก Tracker ไม่ได้'))) {
        toggle.checked = save.autoCompact;
        return;
      }
      changing = true;
      toggle.disabled = true;
      try {
        await changeHistory({ action: 'auto-compact', refCode: save.refCode, enabled });
        save.autoCompact = enabled;
        notify((enabled ? 'เปิด' : 'ปิด') + 'ลบรอบบันทึกที่ไม่ได้ใช้อัตโนมัติสำหรับ ' + displayRef + ' แล้ว');
      } catch (error) {
        if (getSave() === save) toggle.checked = save.autoCompact;
        notify(error.message || 'บันทึกการตั้งค่าไม่สำเร็จ', true);
      } finally {
        changing = false;
        if (getSave() === save) toggle.disabled = false;
      }
    });
  }

  bindAutoCompaction(activeAutoCompactToggle, () => activeAutoCompactSave, showToast);

  async function openCompactionPreview(refCode) {
    if (changing) return;
    const requestId = ++previewRequest;
    pendingPreview = null;
    const displayRef = formatSaveRefCode(refCode);
    previewSummary.textContent = 'กำลังประเมินพื้นที่ของ ' + displayRef + '…';
    previewDetails.hidden = true;
    confirmCompact.disabled = true;
    previewDialog.showModal();
    try {
      const response = await fetch(endpoint + '?ref=' + encodeURIComponent(refCode));
      if (!response.ok) throw new Error((await response.json()).error);
      const preview = await response.json();
      if (!previewDialog.open || requestId !== previewRequest) return;
      if (!preview.canCompact) {
        previewSummary.textContent = displayRef + ' · ไม่มีรอบเก่าที่ลดขนาดแล้วคืนพื้นที่ได้';
        return;
      }
      previewSummary.textContent = displayRef + (preview.bytes == null ? ' · ไม่มีค่าประมาณพื้นที่ในโหมดนี้' :
        ' · คืนพื้นที่ประมาณ ' + sizeLabel(preview.bytes));
      previewDates.replaceChildren(...preview.dates.map(date => {
        const item = document.createElement('li');
        item.textContent = formatGameDate(date);
        return item;
      }));
      previewDetails.hidden = false;
      pendingPreview = { refCode, token: preview.token };
      confirmCompact.disabled = false;
    } catch (error) {
      if (requestId === previewRequest) previewSummary.textContent = error.message || 'โหลดข้อมูลลดขนาดไม่สำเร็จ';
    }
  }

  previewDialog.addEventListener('cancel', event => { if (changing) event.preventDefault(); });
  confirmCompact.addEventListener('click', async () => {
    if (changing || !pendingPreview) return;
    const { refCode, token } = pendingPreview;
    changing = true;
    confirmCompact.disabled = cancelCompact.disabled = true;
    try {
      await changeHistory({ action: 'compact', refCode, token });
      previewDialog.close();
      if (refCode === state.refCode) {
        await loadStatus();
        await loadPlayers();
      }
      await loadSaves('ลดขนาดประวัติ ' + formatSaveRefCode(refCode) + ' แล้ว');
    } catch (error) {
      previewSummary.textContent = error.message || 'ลดขนาดประวัติไม่สำเร็จ';
    } finally {
      changing = false;
      cancelCompact.disabled = false;
      if (!previewDialog.open) dialog.querySelector('[autofocus]').focus();
    }
  });

  async function loadSaves(message = '') {
    const requestId = ++loadId;
    list.replaceChildren();
    status.textContent = 'กำลังโหลดประวัติเซฟ…';
    try {
      const response = await fetch(endpoint);
      if (!response.ok) throw new Error('Load failed');
      const { saves, activeRef } = await response.json();
      if (requestId !== loadId) return;
      status.textContent = message || (saves.length ? '' : 'ยังไม่มีประวัติเซฟที่ระบุรหัสได้');
      for (const save of saves) {
        const row = document.createElement('li');
        const details = document.createElement('div');
        const displayRef = formatSaveRefCode(save.refCode);
        const identity = [displayRef, save.manager, save.club].filter(Boolean).join(' · ');
        const roundCount = save.rounds.toLocaleString('th-TH') + ' รอบ';
        const size = save.bytes == null ? '' : ' · ขนาดประวัติ ' + sizeLabel(save.bytes);
        const compactedCount = save.rounds - save.fullRounds;
        const compacted = compactedCount > 0 ? ' · ย่อแล้ว ' + compactedCount + ' รอบ' : '';
        details.innerHTML = '<strong>' + escapeHtml(identity) + '</strong><p class="text-muted text-sm">' +
          escapeHtml(roundCount + ' · รอบล่าสุด ' + formatGameDate(save.lastDate) + size + compacted) + '</p>';
        row.append(details);
        const actions = document.createElement('div');
        actions.className = 'history-save-actions';
        if (save.fullRounds > 2) {
          const compact = document.createElement('button');
          compact.type = 'button';
          compact.className = 'btn btn-secondary btn-sm';
          compact.textContent = 'ลดขนาดประวัติ';
          compact.setAttribute('aria-label', 'ลดขนาดประวัติ ' + displayRef);
          compact.addEventListener('click', () => openCompactionPreview(save.refCode));
          actions.append(compact);
        }
        if (save.refCode === activeRef) {
          const active = document.createElement('span');
          active.className = 'text-muted text-sm';
          active.textContent = 'กำลังใช้งาน';
          actions.append(active);
        } else {
          const remove = document.createElement('button');
          remove.type = 'button';
          remove.className = 'btn btn-clear-filters btn-sm';
          remove.textContent = 'ลบประวัติ';
          remove.setAttribute('aria-label', 'ลบประวัติ ' + displayRef);
          remove.addEventListener('click', async () => {
            if (changing || !confirm('ลบประวัติเซฟ ' + displayRef + ' จำนวน ' + roundCount + ' หรือไม่?\nประวัติที่ลบจะกู้คืนจาก Tracker ไม่ได้')) return;
            changing = true;
            remove.disabled = true;
            try {
              await changeHistory({ refCode: save.refCode, rounds: save.rounds });
              await loadSaves('ลบประวัติ ' + displayRef + ' แล้ว');
            } catch (error) {
              await loadSaves(error.message || 'ลบประวัติเซฟไม่สำเร็จ');
            } finally {
              changing = false;
              if (dialog.open) dialog.querySelector('[autofocus]').focus();
            }
          });
          actions.append(remove);
        }
        row.append(actions);
        list.append(row);
      }
    } catch {
      if (requestId === loadId) status.textContent = 'โหลดประวัติเซฟไม่สำเร็จ';
    }
  }

  document.getElementById('open-history-saves').addEventListener('click', () => {
    dialog.showModal();
    if (!changing) loadSaves();
  });
}

let toastTimer;
function showToast(msg, isError = false) {
  clearTimeout(toastTimer);
  document.getElementById('toast-announcement').textContent = msg;
  el.toast.textContent = msg;
  el.toast.style.borderColor = isError ? 'var(--stat-red)' : 'var(--accent-purple)';
  el.toast.hidden = false;
  toastTimer = setTimeout(() => {
    el.toast.hidden = true;
    document.getElementById('toast-announcement').textContent = '';
  }, 4000);
}

function copyToClipboard(text, btnEl) {
  if (!text) return;
  const originalHtml = btnEl ? btnEl.innerHTML : '';

  const onSuccess = () => {
    if (btnEl) {
      btnEl.classList.add('copied');
      btnEl.innerHTML = `<span class="copy-icon" aria-hidden="true">✓</span> <span class="copy-label">คัดลอกแล้ว</span>`;
      setTimeout(() => {
        btnEl.classList.remove('copied');
        btnEl.innerHTML = originalHtml;
      }, 1600);
    }
    showToast(`📋 คัดลอก "${text}" ไปยังคลิปบอร์ดแล้ว (นำไปวางค้นหาใน FM27 ได้เลย)`);
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(onSuccess).catch(() => fallbackCopy(text, onSuccess));
  } else {
    fallbackCopy(text, onSuccess);
  }
}

function fallbackCopy(text, callback) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    if (callback) callback();
  } catch (err) {
    console.error('Fallback copy failed:', err);
  }
  document.body.removeChild(ta);
}

function formatSaveRefCode(refCode) {
  if (refCode === 'UNIDENTIFIED') return 'ยังระบุเซฟไม่ได้';
  return refCode?.replace(/^#[^-]+-([0-9a-f]{6})$/i, '#FM-$1') || '-';
}

function formatWage(value, fallback = '–', showUnit = false) {
  if (!Number.isFinite(value) || value <= 0) return fallback;
  const suffix = showUnit ? `/${displayWagePeriod.label}` : '';
  return `${displayCurrency.symbol}${Math.round(displayMoney(value, true)).toLocaleString()}${suffix}`;
}

function formatCurrency(value, full = false) {
  if (value == null || value === 0) return '-';
  const amount = displayMoney(value);
  if (!full && amount >= 1000000000) return `${displayCurrency.symbol}${Number((amount / 1000000000).toFixed(2))}B`;
  if (!full && amount >= 1000000) return `${displayCurrency.symbol}${Number((amount / 1000000).toFixed(1))}M`;
  if (!full && amount >= 1000) return `${displayCurrency.symbol}${(amount / 1000).toFixed(0)}K`;
  return `${displayCurrency.symbol}${Math.round(amount).toLocaleString()}`;
}

function formatMoneyRange(range, format = formatCurrency) {
  if (!range) return '–';
  const low = format(range.low);
  const high = format(range.high);
  return low === high ? low : `${low}–${high}`;
}

function renderProfileClub(club) {
  const label = escapeHtml(club);
  return `<button type="button" class="profile-filter-button"
    data-profile-club="${label}" aria-label="กรองสโมสร ${label}">${label}</button>`;
}

function renderPrimaryNationality(value, clickable = false) {
  const primary = Array.isArray(value) ? value.find(name => typeof name === 'string' && name.trim()) : value;
  const name = typeof primary === 'string' ? primary.trim() : '';
  if (!name) return '–';
  const key = name.toLowerCase();
  const code = Object.hasOwn(nationalityFlagCodes, key) ? nationalityFlagCodes[key] : '';
  const flag = code ? `<img class="nationality-flag" src="/vendor/flag-icons/flags/4x3/${code}.svg"
    width="16" height="12" alt="" decoding="async" loading="lazy">` : '';
  const label = escapeHtml(name);
  if (clickable) {
    return `<button type="button" class="nationality-item profile-filter-button"
      data-profile-nationality="${label}" aria-label="กรองสัญชาติ ${label}">${flag}${label}</button>`;
  }
  return `<span class="nationality-item">${flag}${label}</span>`;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showUpdateDownload(link, data) {
  const url = data.isGit === false && data.hasUpdate ? data.downloadUrl : '';
  link.style.display = url ? 'inline-flex' : 'none';
  if (url) link.href = url;
  else link.removeAttribute('href');
}

function showUpdateInstall(button, data) {
  const visible = data.hasUpdate && (data.isGit || data.canInstall);
  button.style.display = visible ? 'inline-flex' : 'none';
  button.textContent = data.canInstall ? 'อัปเดตและเปิดใหม่' : 'อัปเดตทันที';
}

async function checkForUpdates(silent = false, isCelebration = false) {
  if (!silent && el.btnCheckUpdate) {
    el.btnCheckUpdate.disabled = true;
    el.btnCheckUpdate.textContent = 'กำลังเช็กอัปเดต';
  }

  try {
    const res = await fetch('/api/check-update');
    if (!res.ok) {
      throw new Error('เซิร์ฟเวอร์ในเครื่องยังเป็นเวอร์ชันเดิม กรุณาปิดแล้วเปิดโปรแกรมใหม่');
    }
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    latestUpdateData = data;
    showUpdateDownload(el.btnDownloadUpdate, data);

    const currentCommit = data.currentCommit || '';
    const latestCommit = data.latestCommit || currentCommit;

    // Detect if window UI is older than what's on disk, or if remote GitHub has new commits
    const isDiskAheadOfUI = Boolean(state.loadedCommit && currentCommit && state.loadedCommit !== currentCommit);
    const isRemoteAheadOfDisk = Boolean(data.hasUpdate);

    if (isCelebration) {
      openChangelogModal(data, true);
      return;
    }

    if (isRemoteAheadOfDisk) {
      // Case 1: Remote GitHub has an unpulled update
      const summaryText = data.latestMessage ? `: <strong class="text-white">${escapeHtml(data.latestMessage)}</strong>` : '';
      if (el.updateBannerBadge) {
        el.updateBannerBadge.textContent = 'อัปเดตใหม่';
        el.updateBannerBadge.className = 'update-badge';
      }
      if (data.isGit === false) el.updateDesc.textContent = data.message;
      else el.updateDesc.innerHTML = `ตรวจพบเวอร์ชันใหม่บน GitHub (${latestCommit})${summaryText}`;
      showUpdateInstall(el.btnApplyUpdate, data);
      if (el.btnBannerReload) el.btnBannerReload.style.display = 'none';
      el.updateBanner.style.display = 'block';

      if (!silent) {
        showToast(`🚀 ตรวจพบเวอร์ชันใหม่บน GitHub!`);
        openChangelogModal(data);
      }
    } else if (isDiskAheadOfUI) {
      // Case 2: Code on disk has been updated, but this browser window was loaded earlier
      if (el.updateBannerBadge) {
        el.updateBannerBadge.textContent = 'ต้องรีโหลดหน้าจอ';
        el.updateBannerBadge.className = 'update-badge badge-warning';
      }
      el.updateDesc.innerHTML = `ตรวจพบเวอร์ชันใหม่พร้อมใช้งาน (หน้าต่างเปิดค้างไว้ที่ <code>${state.loadedCommit}</code> ➔ ล่าสุด <code>${currentCommit}</code>) กรุณากดปุ่มเพื่ออัปเดตการแสดงผล`;
      if (el.btnApplyUpdate) el.btnApplyUpdate.style.display = 'none';
      if (el.btnBannerReload) el.btnBannerReload.style.display = 'inline-flex';
      el.updateBanner.style.display = 'block';

      if (!silent) {
        showToast(`⚡ หน้าต่างนี้ยังเป็นเวอร์ชันเดิม กรุณากดปุ่ม 🔄 รีโหลดหน้าจอ เพื่อเริ่มใช้งาน`);
        openChangelogModal(data);
      }
    } else {
      // Case 3: Fully up to date
      el.updateBanner.style.display = 'none';
      if (!silent) {
        showToast(data.message || '✅ โปรแกรมของคุณเป็นเวอร์ชันล่าสุดแล้ว');
        openChangelogModal(data);
      }
    }
  } catch (err) {
    if (!silent) showToast(`❌ ตรวจสอบอัปเดตไม่สำเร็จ: ${err.message}`, true);
  } finally {
    if (!silent && el.btnCheckUpdate) {
      el.btnCheckUpdate.disabled = false;
      el.btnCheckUpdate.textContent = 'เช็กอัปเดต';
    }
  }
}

function openChangelogModal(data, isCelebration = false) {
  if (!el.changelogModal || !data) return;

  const currentCommit = data.currentCommit || '';
  const latestCommit = data.latestCommit || currentCommit;
  const isNew = data.hasUpdate;
  const isUiStale = !isCelebration && Boolean(state.loadedCommit && latestCommit && state.loadedCommit !== latestCommit);

  if (data.isGit === false) {
    const version = `เวอร์ชันปัจจุบัน v${data.currentVersion}`;
    el.changelogMeta.textContent = isNew ? `${version} · ${data.message}` : version;
  } else if (isCelebration) {
    el.changelogMeta.innerHTML = `🎉 ยินดีต้อนรับสู่เวอร์ชันใหม่ &bull; Commit ล่าสุด: <strong class="text-green">${latestCommit}</strong>`;
  } else {
    el.changelogMeta.innerHTML = isNew 
      ? `มีเวอร์ชันใหม่รอให้อัปเดต &bull; Commit เป้าหมาย: <strong class="text-accent">${latestCommit}</strong>`
      : `เวอร์ชันปัจจุบัน: v${data.currentVersion || '1.0.0'} &bull; Commit ล่าสุด: <strong class="text-green">${latestCommit}</strong>`;
  }

  // Display Celebration or Stale UI Alert Box
  if (el.changelogStaleAlert) {
    if (isCelebration) {
      el.changelogStaleAlert.className = 'changelog-alert-box success';
      el.changelogStaleAlert.innerHTML = `
        <span class="alert-icon">✨</span>
        <div class="alert-text">
          <strong>อัปเดตเวอร์ชันล่าสุดให้เรียบร้อยแล้ว:</strong> แอปได้ดึงฟีเจอร์และปรับปรุงล่าสุดจาก GitHub ให้คุณอัตโนมัติเรียบร้อยแล้ว สามารถดูรายการที่เพิ่มเข้ามาด้านล่างนี้ได้เลยครับ!
        </div>
      `;
      el.changelogStaleAlert.style.display = 'flex';
    } else if (isUiStale) {
      el.changelogStaleAlert.className = 'changelog-alert-box';
      el.changelogStaleAlert.innerHTML = `
        <span class="alert-icon">⚠️</span>
        <div class="alert-text">
          <strong>หน้าต่างนี้ยังเป็นเวอร์ชันก่อนหน้า:</strong> โหลดไว้ที่ <code>${state.loadedCommit}</code> แต่เวอร์ชันล่าสุดคือ <code>${latestCommit}</code><br>
          กรุณากดปุ่ม <strong>🔄 รีโหลดหน้าจอ (Reload UI)</strong> ด้านล่างเพื่ออัปเดตการแสดงผลทันที
        </div>
      `;
      el.changelogStaleAlert.style.display = 'flex';
    } else {
      el.changelogStaleAlert.style.display = 'none';
    }
  }

  if (data.changes && data.changes.length > 0) {
    el.changelogList.innerHTML = data.changes.map(c => `
      <li class="changelog-item">
        <span>${escapeHtml(c)}</span>
      </li>
    `).join('');
  } else {
    el.changelogList.innerHTML = `<li class="changelog-item text-muted">ไม่มีประวัติการเปลี่ยนแปลงระบุไว้</li>`;
  }

  if (el.btnChangelogClose) {
    el.btnChangelogClose.hidden = !isCelebration;
  }

  showUpdateInstall(el.btnChangelogApply, data);
  showUpdateDownload(el.btnChangelogDownload, data);
  if (el.btnChangelogReload) {
    el.btnChangelogReload.style.display = data.isGit !== false && isUiStale ? 'inline-flex' : 'none';
  }

  el.changelogModal.style.display = 'flex';
}

async function installReleaseUpdate() {
  const buttons = [el.btnApplyUpdate, el.btnChangelogApply];
  buttons.forEach(button => { button.disabled = true; });
  el.btnApplyUpdate.textContent = 'กำลังดาวน์โหลดและตรวจไฟล์';
  showToast('กำลังดาวน์โหลดและตรวจไฟล์อัปเดต');
  try {
    const response = await fetch('/api/install-release', {
      method: 'POST', headers: { 'X-FM27-Install': '1' }
    });
    const result = await response.json();
    if (!response.ok || !result.updateId) throw new Error(result.error || 'เริ่มติดตั้งไม่ได้');

    const isSetup = result.installMode === 'setup';
    el.btnApplyUpdate.textContent = isSetup ? 'รออนุมัติจาก Windows' : 'กำลังเปิด Tracker ใหม่';
    if (isSetup) showToast('อนุมัติหน้าต่าง Windows เพื่อเริ่มติดตั้ง');
    const deadline = Date.now() + (isSetup ? 300000 : 90000);
    while (Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      const state = await fetch('/api/update-state', {
        cache: 'no-store', signal: AbortSignal.timeout(2000)
      }).then(res => res.json()).catch(() => null);
      if (state?.updateId !== result.updateId) continue;
      if (state.rolledBack) throw new Error(isSetup
        ? 'Setup ติดตั้งไม่สำเร็จหรือถูกยกเลิก กรุณาลองอีกครั้ง'
        : 'รุ่นใหม่เปิดไม่ได้ ระบบคืนไฟล์โปรแกรมเดิมแล้ว');
      window.location.reload();
      return;
    }
    throw new Error('ยังเชื่อมต่อ Tracker ไม่ได้ กรุณาลองเปิดโปรแกรมจากตัวเปิดเดิม');
  } catch (error) {
    showToast(`ติดตั้งอัปเดตไม่สำเร็จ (${error.message})`, true);
  } finally {
    buttons.forEach(button => { button.disabled = false; });
    el.btnApplyUpdate.textContent = 'อัปเดตและเปิดใหม่';
  }
}

async function applyUpdate() {
  if (!confirm('ต้องการเริ่มการอัปเดตโปรแกรมเป็นเวอร์ชันล่าสุดทันทีใช่หรือไม่?')) return;
  if (latestUpdateData?.canInstall) return installReleaseUpdate();

  el.btnApplyUpdate.disabled = true;
  el.btnApplyUpdate.textContent = 'กำลังดาวน์โหลดและอัปเดตไฟล์...';
  showToast('⏳ กำลังดึงไฟล์อัปเดตจาก GitHub กรุณารอสักครู่...');

  try {
    const res = await fetch('/api/apply-update', { method: 'POST' });
    const data = await res.json().catch(() => null);

    if (res.ok && data?.ok) {
      showToast('✅ อัปเดตไฟล์สำเร็จเรียบร้อยแล้ว! กำลังรีโหลดหน้าต่างโปรแกรมใน 2 วินาที...');
      setTimeout(() => {
        window.location.reload();
      }, 2000);
    } else {
      showToast(data?.error || `❌ อัปเดตไม่สำเร็จ (HTTP ${res.status})`, true);
      el.btnApplyUpdate.disabled = false;
      el.btnApplyUpdate.textContent = 'ลองใหม่อีกครั้ง';
    }
  } catch (err) {
    showToast(`❌ เกิดข้อผิดพลาดในการเชื่อมต่อ: ${err.message}`, true);
    el.btnApplyUpdate.disabled = false;
    el.btnApplyUpdate.textContent = 'ลองใหม่อีกครั้ง';
  }
}

// ==========================================================================
// Staff Data Loading & Rendering
// ==========================================================================

async function loadStaff() {
  if (!el.staffTableBody) return;
  staffListRequest?.abort();
  const request = new AbortController();
  staffListRequest = request;
  el.staffTableBody.setAttribute('aria-busy', 'true');

  try {
    const params = new URLSearchParams({
      page: stateStaff.page,
      limit: stateStaff.limit,
      sort: stateStaff.sort,
      order: stateStaff.order,
      minAge: stateStaff.minAge,
      maxAge: stateStaff.maxAge,
      minCA: stateStaff.minCA,
      maxCA: stateStaff.maxCA,
      minPA: stateStaff.minPA,
      maxPA: stateStaff.maxPA
    });

    if (stateStaff.q) params.set('q', stateStaff.q);
    if (stateStaff.category && stateStaff.category !== 'all') params.set('category', stateStaff.category);
    if (stateStaff.role && stateStaff.role !== 'all') params.set('role', stateStaff.role);
    if (stateStaff.status && stateStaff.status !== 'any') params.set('status', stateStaff.status);
    if (stateStaff.rep && stateStaff.rep !== 'any') params.set('rep', stateStaff.rep);
    if (stateStaff.preset && stateStaff.preset !== 'all') params.set('preset', stateStaff.preset);

    for (const [key, value] of getStaffExtraFilters()) params.append(key, value);
    const res = await fetch(`/api/staff?${params.toString()}`, { signal: request.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (request.signal.aborted) return;
    staffNationalityFilter.setOptions(data.nationalities ?? []);
    staffClubFilter.setOptions(data.clubs ?? []);

    stateStaff.total = data.total;
    stateStaff.totalPages = data.totalPages;

    if (el.staffTotalCount) el.staffTotalCount.textContent = data.total.toLocaleString();
    if (el.staffCurrentPage) el.staffCurrentPage.textContent = data.page;
    if (el.staffTotalPages) el.staffTotalPages.textContent = data.totalPages;
    if (el.staffPaginationText) el.staffPaginationText.textContent = `หน้า ${data.page} / ${data.totalPages}`;

    if (el.btnStaffPrevPage) el.btnStaffPrevPage.disabled = data.page <= 1;
    if (el.btnStaffNextPage) el.btnStaffNextPage.disabled = data.page >= data.totalPages;

    renderStaffTable(data.staff);
  } catch (err) {
    if (request.signal.aborted) return;
    console.error('Failed to load staff:', err);
    el.staffTableBody.innerHTML = `
      <tr>
        <td colspan="10" class="text-center py-8 text-red">
          ${listLoadError('ทีมงาน')}
        </td>
      </tr>
    `;
  } finally {
    if (staffListRequest === request) {
      staffListRequest = null;
      el.staffTableBody.removeAttribute('aria-busy');
    }
  }
}

function renderStaffTable(staffList) {
  if (!staffList || staffList.length === 0) {
    el.staffTableBody.innerHTML = `
      <tr>
        <td colspan="10" class="text-center py-8 text-muted">
          ${noFilterMatches('ทีมงาน')}
        </td>
      </tr>
    `;
    return;
  }

  el.staffTableBody.innerHTML = staffList.map(s => {
    // Role Badge & Category Class
    let catClass = 'badge-role-coaching';
    if (s.roleCategory === 'recruitment') {
      catClass = 'badge-role-recruitment';
    } else if (s.roleCategory === 'medical') {
      catClass = 'badge-role-medical';
    }

    // Club or Free Agent
    const clubHtml = s.isFreeAgent
      ? `<span class="badge-free">ว่างงาน</span>`
      : `<span class="text-club font-medium">${escapeHtml(s.club)}</span>`;

    // Skills & Stars column - tailored to role/category
    let skillHtml = '';
    const isScout = s.roleId === 'scout' || s.roleCategory === 'recruitment' || stateStaff.preset === 'diamond_scout' || stateStaff.role === 'scout';
    const isMedical = s.roleCategory === 'medical' || s.roleId === 'physio' || s.roleId === 'sports_scientist' || stateStaff.preset === 'god_physio' || stateStaff.role === 'physio';
    const isHoyd = s.roleId === 'hoyd' || stateStaff.preset === 'hoyd' || stateStaff.role === 'hoyd';

    if (Object.hasOwn(s, 'roleScore')) {
      skillHtml = Number.isFinite(s.roleScore) ? `<strong class="text-accent">${s.roleScore.toFixed(1)}/20</strong>`
        : '<span class="text-muted">ข้อมูลไม่พอ</span>';
    } else if (isScout) {
      skillHtml = `
        <div class="staff-mini-skills">
          <span class="skill-pill highlight" title="Judging Player Ability (ประเมินความสามารถ)">JPA: <strong>${s.keySkills?.jpa || 0}</strong></span>
          <span class="skill-pill highlight" title="Judging Player Potential (ประเมินศักยภาพ)">JPP: <strong>${s.keySkills?.jpp || 0}</strong></span>
        </div>
      `;
    } else if (isMedical) {
      skillHtml = `
        <div class="staff-mini-skills">
          <span class="skill-pill highlight" title="Physiotherapy (กายภาพบำบัด)">กายภาพ: <strong>${s.keySkills?.physiotherapy || 0}</strong></span>
          <span class="skill-pill highlight" title="Sports Science (วิทยาศาสตร์การกีฬา)">วิทย์กีฬา: <strong>${s.keySkills?.sportsScience || 0}</strong></span>
        </div>
      `;
    } else if (isHoyd) {
      skillHtml = `
        <div class="staff-mini-skills">
          <span class="skill-pill highlight" title="Working with Youngsters (พัฒนาเยาวชน)">เยาวชน: <strong>${s.keySkills?.youngsters || 0}</strong></span>
          <span class="skill-pill" title="JPP (ประเมินศักยภาพ)">JPP: <strong>${s.keySkills?.jpp || 0}</strong></span>
        </div>
      `;
    } else if (s.roleCategory === 'coaching') {
      skillHtml = `
        <div class="staff-stars" title="ดาวฝึกซ้อมโดยประมาณ: ${s.coachStarsFormatted} ดาว">
          <span class="stars-gold" aria-hidden="true">★</span>
          <span class="stars-val">${s.coachStarsFormatted}</span>
        </div>
      `;
    } else {
      skillHtml = '<span class="text-muted">–</span>';
    }

    // Wage
    const wageStr = formatWage(s.wage);

    return `
      <tr class="clickable-row staff-row" data-id="${s.id}">
        <td class="col-name sticky-col">
          <div class="player-name-cell">
            <button type="button" class="player-name player-name-button font-semibold text-white">${escapeHtml(s.name)}</button>
            <span class="nat-badge text-muted text-xs">${renderPrimaryNationality(s.nat)}</span>
          </div>
        </td>
        <td class="text-center font-medium">${s.age || '-'}</td>
        <td class="text-center">
          <span class="badge-role ${catClass}" title="${escapeHtml(s.roleEn)}">
            <span>${escapeHtml(s.roleTh)}</span>
          </span>
        </td>
        <td>${clubHtml}</td>
        <td class="text-center font-bold">${s.ca || '-'}</td>
        <td class="text-center text-secondary">${s.pa || '-'}</td>
        <td class="text-center">${skillHtml}</td>
        <td>
          <div class="rep-cell" title="ชื่อเสียง: ${escapeHtml(s.repLabel)}">
            <span class="text-xs text-muted">${escapeHtml((s.repLabel || '').split(' (')[0] || 'ไม่ระบุ')}</span>
          </div>
        </td>
        <td class="text-right text-sm text-muted font-mono weekly-wage-cell">${wageStr}</td>
        <td class="text-right text-sm text-secondary font-mono weekly-wage-cell">${formatMoneyRange(s.wageEstimate, formatWage)}</td>
      </tr>
    `;
  }).join('');

  // Attach row click listeners
  el.staffTableBody.querySelectorAll('.staff-row').forEach(row => {
    row.addEventListener('click', () => {
      const id = row.dataset.id;
      if (id) openStaffModal(id, row.querySelector('.player-name-button'));
    });
  });
}

function closeStaffModal() {
  staffProfileRequest?.abort();
  el.staffModal.style.display = 'none';
  staffProfileOpener?.focus();
  staffProfileOpener = null;
}

async function openStaffModal(id, opener = document.activeElement) {
  if (!el.staffModal) return;
  const teamSide = document.getElementById('staff-modal-team-side');
  teamSide.hidden = true;
  staffProfileRequest?.abort();
  const request = new AbortController();
  staffProfileRequest = request;
  if (el.staffModal.style.display === 'none') staffProfileOpener = opener;
  document.getElementById('staff-modal-hidden-stats').open = false;

  document.getElementById('btn-compare-staff').disabled = true;
  el.staffModalName.textContent = 'กำลังโหลดข้อมูล...';
  for (const field of [el.staffModalRole, el.staffModalClub, el.staffModalNat, el.staffModalAge, el.staffModalHeaderStats]) {
    field.textContent = '';
  }
  currentStaffName = '';
  if (el.btnCopyStaffName) el.btnCopyStaffName.disabled = true;
  const staffId = document.getElementById('staff-modal-id');
  staffId.hidden = true;
  staffId.textContent = '';
  el.staffModalAttrsContainer.innerHTML = '<div class="text-muted py-8 text-center" style="grid-column: 1/-1;">กำลังโหลดค่าพลังทีมงาน...</div>';
  el.staffModalPersonalityGrid.innerHTML = '';
  document.getElementById('staff-contract-section').hidden = true;
  document.getElementById('staff-training-section').hidden = true;
  document.getElementById('staff-role-review').hidden = true;
  document.getElementById('staff-attribute-role-legend').hidden = true;
  el.staffModal.style.display = 'flex';
  el.staffModal.classList.remove('player-profile-compact');
  const details = el.staffModal.querySelector('.player-modal-details');
  details.scrollTop = 0;
  details.onscroll = () => {
    const compact = el.staffModal.classList.contains('player-profile-compact');
    el.staffModal.classList.toggle('player-profile-compact', details.scrollTop >= (compact ? 12 : 32));
  };
  el.staffModalClose.focus({ preventScroll: true });

  try {
    const res = await fetch(`/api/staff/${id}`, { signal: request.signal });
    if (!res.ok) throw new Error('ไม่พบข้อมูลทีมงาน');
    const data = await res.json();
    if (request.signal.aborted) return;
    const s = data.staff || data;
    const compareButton = document.getElementById('btn-compare-staff');
    compareButton.onclick = () => openStaffComparison(s, data.refCode, data.scanId);
    compareButton.disabled = false;

    el.staffModalName.textContent = s.name;
    staffId.hidden = s.id == null;
    staffId.textContent = staffId.hidden ? '' : `ID ${s.id}`;
    currentStaffName = s.fullName?.trim() || s.name;
    if (el.btnCopyStaffName) {
      el.btnCopyStaffName.disabled = false;
      el.btnCopyStaffName.classList.remove('copied');
      el.btnCopyStaffName.innerHTML = '<span class="copy-icon" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5V3.5a1.5 1.5 0 0 0-1.5-1.5H3.5A1.5 1.5 0 0 0 2 3.5V9a1.5 1.5 0 0 0 1.5 1.5h2"/></svg></span> <span class="copy-label">คัดลอกชื่อ</span>';
    }
    el.staffModalNat.innerHTML = renderPrimaryNationality(s.nat, true);
    el.staffModalAge.textContent = [s.age ? `${s.age} ปี` : '', s.birthYear ? `(เกิด ${s.birthYear})` : ''].filter(Boolean).join(' ') || '–';
    if (el.staffModalCA) el.staffModalCA.textContent = s.ca || '-';
    if (el.staffModalPA) el.staffModalPA.textContent = s.pa || '-';

    // Role badge
    let catClass = 'badge-role-coaching';
    if (s.roleCategory === 'recruitment') {
      catClass = 'badge-role-recruitment';
    } else if (s.roleCategory === 'medical') {
      catClass = 'badge-role-medical';
    }
    el.staffModalRole.className = `badge ${catClass}`;
    el.staffModalRole.textContent = `${s.roleTh} (${s.roleEn})`;

    const club = s.club?.trim();
    el.staffModalClub.hidden = !club;
    el.staffModalClub.innerHTML = club ? renderProfileClub(club) : '';
    teamSide.textContent = s.teamSide === 'women' ? 'ทีมหญิง' : 'ทีมชาย';
    teamSide.hidden = !s.teamSide;

    const skills = s.keySkills ?? {};
    const specialties = {
      medical: [['กายภาพ', skills.physiotherapy], ['วิทย์กีฬา', skills.sportsScience]],
      recruitment: [['JPA', skills.jpa], ['JPP', skills.jpp]]
    };
    const leadStats = s.roleId === 'hoyd'
      ? [['ปั้นเยาวชน', skills.youngsters], ['JPP', skills.jpp]]
      : specialties[s.roleCategory] ?? (s.roleCategory === 'coaching' ? [['ดาวโค้ช', `★ ${s.coachStarsFormatted}`]] : []);
    const stats = [...leadStats, ['CA (ปัจจุบัน)', s.ca], ['PA (ศักยภาพ)', s.pa]];
    el.staffModalHeaderStats.innerHTML = stats.map(([label, value]) =>
      `<div class="ability-block"><div class="ability-label">${label}</div><div class="ability-number${label.startsWith('PA') ? ' text-secondary' : ''}">${escapeHtml(String(value || '–'))}</div></div>`).join('');

    const contract = [
      [`ค่าเหนื่อยต่อ${displayWagePeriod.label}`, formatWage(s.wage, 'ไม่ระบุ')],
      [`งบค่าเหนื่อย (ประมาณ/${displayWagePeriod.label})`, formatMoneyRange(s.wageEstimate, formatWage)],
      ['สถานะการจ้างงาน', s.isFreeAgent ? 'ว่างงาน' : 'มีสังกัด'],
      ['สัญญาหมด', formatGameDate(s.expires) || 'ไม่ระบุ'],
      ['ชื่อเสียง', s.worldRep > 0 || s.curRep > 0 ? s.repLabel.split(' (')[0] : 'ไม่ระบุ']
    ];
    document.getElementById('staff-contract-details').innerHTML = contract.map(([label, value]) =>
      `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`).join('');
    const training = Object.entries(s.trainingStars ?? {});
    const best = Math.max(...training.map(([, stars]) => stars ?? 0));
    const trainingLabels = s.trainingLabels ?? staffOptions?.training ?? {};
    const bestNames = training.filter(([, stars]) => stars === best).map(([key]) => trainingLabels[key] ?? key);
    document.getElementById('staff-training-best').textContent =
      bestNames.length ? `เด่นสุด · ${bestNames.join(' / ')} (★ ${best.toFixed(1)})` : 'ข้อมูลค่าพลังยังไม่พอประเมิน';
    document.getElementById('staff-training-ratings').innerHTML = training.map(([key, stars]) =>
      `<div class="${stars === best ? 'staff-training-best' : ''}"><dt>${escapeHtml(trainingLabels[key] ?? key)}</dt><dd>${stars === null
        ? `ข้อมูลไม่พอ${s.trainingMissing?.[key]?.length ? `<small class="text-muted">ขาด ${escapeHtml(s.trainingMissing[key].join(' · '))}</small>` : ''}`
        : `★ ${stars.toFixed(1)}`}</dd></div>`).join('');
    document.getElementById('staff-contract-section').hidden = false;
    document.getElementById('staff-training-section').hidden = !training.length;
    renderStaffRoleReview(s);

    // Personality
    if (s.personality) {
      el.staffModalPersonalityGrid.innerHTML = renderPersonalityGrid(s.personality);
    } else {
      el.staffModalPersonalityGrid.innerHTML = '<span class="text-muted text-sm">ไม่มีข้อมูลลักษณะนิสัยแฝง</span>';
    }
  } catch (err) {
    if (request.signal.aborted) return;
    console.error('Failed to load staff detail:', err);
    el.staffModalName.textContent = 'เกิดข้อผิดพลาด';
    el.staffModalAttrsContainer.innerHTML = `<div class="text-red py-8 text-center" style="grid-column: 1/-1;">${escapeHtml(err.message)}</div>`;
  }
}

function renderStaffRoleReview(staff) {
  const section = document.getElementById('staff-role-review');
  const select = document.getElementById('staff-profile-role');
  const scoreLabel = document.getElementById('staff-role-score');
  const strengths = document.getElementById('staff-role-strengths');
  const concerns = document.getElementById('staff-role-concerns');
  const legend = document.getElementById('staff-attribute-role-legend');
  const legendRole = document.getElementById('staff-attribute-role-name');
  const roles = staff.roleAnalysis ?? [];
  const defaultRole = roles.find(role => role.id === stateStaff.role) ?? roles.find(role => role.id === staff.roleId);
  select.replaceChildren(new Option('เลือกบทบาทเพื่อประเมิน', ''), ...roles.map(role => new Option(role.label, role.id)));
  select.value = defaultRole?.id ?? '';
  section.hidden = !roles.length;
  const groups = ['coaching', 'mental', 'scouting', 'medical'];
  const lead = { recruitment: 'scouting', medical: 'medical' }[staff.roleCategory] ?? 'coaching';
  const attributes = Object.values(staff.attrGroups ?? {}).flat();
  function renderList(list, entries, emptyMessage) {
    list.innerHTML = entries.length ? entries.map(item => `
      <li title="${escapeHtml(item.nameTh)}">
        <span>${escapeHtml(item.nameTh.split(' (')[0])} <small>Key</small></span>
        <span class="attr-val ${attributeValueClass(item.val)}">${item.val}</span>
      </li>`).join('') : `<li class="text-muted">${emptyMessage}</li>`;
  }
  function update() {
    const role = roles.find(item => item.id === select.value);
    const keys = new Set(role?.keys);
    const rated = attributes.filter(item => keys.has(item.key) && item.val >= 1 && item.val <= 20);
    scoreLabel.textContent = role
      ? (role.score == null ? 'ข้อมูลไม่ครบสำหรับคิดคะแนนบทบาท' : `คะแนน Tracker ${role.score.toFixed(1)}/20`)
      : 'เลือกบทบาทเพื่อประเมินจุดเด่น จุดที่ควรดู และไฮไลต์ทักษะสำคัญ';
    renderList(strengths, rated.filter(item => item.val >= 15).sort((a, b) => b.val - a.val),
      role ? 'ไม่พบทักษะตั้งแต่ 15 ขึ้นไป' : 'ยังไม่เลือกบทบาท');
    renderList(concerns, rated.filter(item => item.val <= 9).sort((a, b) => a.val - b.val),
      role ? 'ไม่พบทักษะต่ำกว่า 10' : 'ยังไม่เลือกบทบาท');
    legend.hidden = !role;
    legendRole.textContent = role?.label ?? '';
    el.staffModalAttrsContainer.innerHTML = [lead, ...groups.filter(group => group !== lead)]
      .map(group => renderAttrColumn(staffGroupLabels[group], staff.attrGroups?.[group], keys)).join('');
  }
  select.onchange = update;
  update();
}

function renderAttrColumn(title, attrs, keys) {
  if (!attrs || attrs.length === 0) return '';
  return `
    <div class="attr-column">
      <div class="attr-column-title">
        <span>${title}</span>
      </div>
      <div class="attr-list">
        ${attrs.map(a => {
          const val = a.val || 0;
          const valClass = attributeValueClass(val);
          const name = a.nameTh || a.name || '';
          const match = /^(.*) \(([^()]*)\)$/.exec(name);
          const isKey = keys.has(a.key);
          return `
            <div class="attr-row"${isKey ? ' data-role-highlight="key"' : ''} title="${escapeHtml([name, isKey ? 'Key' : ''].filter(Boolean).join(' · '))}">
              <span class="attr-name">${escapeHtml(match?.[1] ?? name)}${match ? `<span class="staff-attr-label-en">${escapeHtml(match[2])}</span>` : ''}</span>
              <span class="attr-val ${valClass}">${val > 0 ? val : '-'}</span>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderPersonalityGrid(pers) {
  if (!pers || typeof pers !== 'object') return '';
  return Object.entries(pers).map(([key, value]) => {
    const footLabel = { leftFoot: 'เท้าซ้าย (Left Foot)', rightFoot: 'เท้าขวา (Right Foot)' }[key];
    const label = footLabel || PERSONALITY_MAP[key] || PLAYER_HIDDEN_ATTRIBUTES[key] || key;
    const valid = Number.isInteger(value) && value >= 1 && value <= 20;
    const lowerIsBetter = ['controversy', 'InjuryProneness', 'Dirtiness'].includes(key);
    const higherIsBetter = (key in PERSONALITY_MAP || key in PLAYER_HIDDEN_ATTRIBUTES) && key !== 'ambition' && !lowerIsBetter;
    let description = 'ไม่มีข้อมูล';
    let colorClass = 'text-muted';
    if (valid) {
      description = footLabel ? 'ระดับความถนัดของเท้า'
        : key === 'ambition'
        ? 'ความทะเยอทะยานสูงอาจช่วยผลักดันความก้าวหน้า แต่ก็อาจอยากย้ายไปสโมสรที่ใหญ่กว่า'
        : lowerIsBetter ? 'ค่าต่ำเป็นผลดี' : higherIsBetter ? 'ค่าสูงเป็นผลดี' : 'ไม่มีเกณฑ์ประเมินสี';
      if (footLabel) {
        colorClass = `attr-val ${attributeValueClass(value)}`;
      } else if (higherIsBetter || lowerIsBetter) {
        const benefit = lowerIsBetter ? 21 - value : value;
        colorClass = benefit >= 15 ? 'text-green' : benefit <= 6 ? 'text-orange' : '';
        description += benefit >= 15 ? ' · เป็นผลดี' : benefit <= 6 ? ' · ควรระวัง' : ' · ค่ากลาง';
      }
    }
    return `
      <div class="personality-item" title="${escapeHtml(description)}">
        <span class="personality-name">${escapeHtml(label)}</span>
        <span class="personality-val font-bold ${colorClass}" aria-label="${escapeHtml(label)}: ${valid ? value : 'ไม่มีข้อมูล'} · ${escapeHtml(description)}">${valid ? value : '–'}</span>
      </div>
    `;
  }).join('');
}
