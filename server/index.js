const { getContractEnd, addContractMonths } = require('./contractDates');
const http = require('node:http');
const { createHash, randomUUID } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const url = require('node:url');
const { getLatestDump, runScan, getScannerStatus } = require('./scannerBridge');
const {
  saveSnapshot,
  listSnapshots,
  getSnapshot,
  getPriorCareerSnapshots,
  calculateDeltas,
  calculateFirstSeenDeltas,
  loadHistoryStore,
  listHistorySaves,
  deleteSaveHistory,
  previewHistoryCompaction,
  compactSaveHistory,
  setAutoHistoryCompaction,
  isAutoHistoryCompaction,
  computeSaveRefCode,
  resolveCareer,
  resolveEffectiveGameDate,
  confirmScanRoundDate
} = require('./historyEngine');
const { predictDevelopmentTrend } = require('./trendEngine');
const { checkForUpdates, applyUpdate, getLocalCommit, getLocalVersion } = require('./updaterEngine');
const startupVersion = getLocalVersion();
const runningBuild = getLocalCommit().then(commit => ({
  version: startupVersion,
  commit: commit === 'local' ? null : commit.slice(0, 7)
}));
const { stageUpdate, stageSetup, removeStage, startUpdateWorker } = require('./zipInstaller');
const { filterStaff, summarizeClubStaff, planStaffContracts, getStaffDetail, getReputationLabel, STAFF_SKILL_GROUPS, STAFF_ROLE_KEYS, TRAINING_LABELS } = require('./staffEngine');
const { analyzeSquad } = require('./squadAnalysis');
const { findReplacements } = require('./replacementEngine');
const { projectAttributesAtPA } = require('./paProjection');
const { estimateAskingPrice } = require('./askingPrice');
const { foldSearchText, getNationalities } = require('./searchText');
const { ATTRIBUTE_KEYS, decodeSnapshotAttributes } = require('./snapshotAttributes');
const { shortlist, validRef } = require('./shortlistStore');
const { savedSearches } = require('./savedSearchStore');
const playerRoles = require('../public/player-roles');
const { formationPresets } = require('./formationPresetStore');
const { validateFeedback, sendFeedback } = require('./feedback');
let feedbackBusy = false;
let feedbackLastSent = 0;

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const PROJECT_ROOT = path.dirname(__dirname);
const desktopInstallId = createHash('sha256')
  .update(PROJECT_ROOT.toUpperCase()).digest('hex').toUpperCase();
let zipUpdateInProgress = false;
let shuttingDownForUpdate = false;

// In-memory cache of current parsed dump
let cachedDump = null;
let cachedRefCode = null;
let cachedPlayersWithDeltas = null;
let currentBaselineDate = null;
let profileHistory;
let currentSaveKey = null;
let playerNationalities = [];
let playerClubs = [];
let playerDivisions = [];
let myDivision = null;
const hiddenPlayerAttributes = new Set(['Consistency', 'ImportantMatches', 'InjuryProneness', 'Versatility', 'Dirtiness']);
const playerPersonalityKeys = new Set(['ambition', 'loyalty', 'professionalism', 'pressure', 'sportsmanship', 'temperament', 'adaptability', 'controversy']);
const getPlayerDivision = player => player.club && typeof player.div === 'string' ? player.div.trim() : '';
const getClubOptions = people => [...new Set(people.map(person => person.club?.trim()).filter(Boolean))]
  .sort((a, b) => a.localeCompare(b));
const playerTeamSide = player => player.gender === 1 ? 'women' : 'men';
const divisionSidesByDump = new WeakMap();

function getStaffTeamSide(dump, club, division) {
  if (!club || typeof division !== 'string' || !division.trim()) return 'unknown';
  const key = division.trim();
  let divisions = divisionSidesByDump.get(dump);
  if (!divisions) {
    divisions = new Map();
    for (const player of dump.players) {
      const name = getPlayerDivision(player);
      if (!name) continue;
      const side = playerTeamSide(player);
      const known = divisions.get(name);
      divisions.set(name, !known || known === side ? side : 'unknown');
    }
    divisionSidesByDump.set(dump, divisions);
  }
  return divisions.get(key) ?? (/\bwomen['’]s\b/i.test(key) ? 'women' : 'unknown');
}

const PREFERRED_FEET = new Map([
  ['links', 'left'], ['left', 'left'],
  ['rechts', 'right'], ['right', 'right'],
  ['beide', 'both'], ['both', 'both']
]);

function getPreferredFoot(foot) {
  return typeof foot === 'string' ? PREFERRED_FEET.get(foot.trim().toLowerCase()) ?? null : null;
}

function getTransferStatuses(player) {
  const statuses = [];
  if (!player.club && Object.hasOwn(player, 'club')) statuses.push('free');
  if (player.listed === true) statuses.push('listed');
  if (player.loanListed === true) statuses.push('loan');
  if (player.setForRelease === true) statuses.push('release');
  return statuses;
}

function isUnemployedManagerCandidate(person) {
  return !person.club?.trim() && ['Manager', 'Staflid'].includes(person.job) &&
    Number.isSafeInteger(person.id) && person.id > 0 && person.age > 0;
}

function syncDumpWithCareer(dump) {
  if (!dump || !dump.meta) return;
  const store = loadHistoryStore();
  const { meta, staff } = dump;
  if (!meta.myClub && meta.generated) {
    const snapshot = store.snapshots.find(round => round.confirmedScan === meta.generated);
    const career = snapshot && store.careers.find(career => career.id === snapshot.careerId);
    const manager = career && staff?.find(person => person.id === career.managerId && isUnemployedManagerCandidate(person));
    if (manager) {
      Object.assign(meta, {
        manager: manager.name,
        rawGameDate: meta.gameDate,
        gameDate: snapshot.gameDate,
        gameDateSource: 'manual',
        gameDateConfirmed: true,
        managerConfirmedManually: true
      });
      return career.refCode;
    }
  }
  const reported = !meta.myClub && staff?.filter(person =>
    person.name.trim().toLowerCase() === meta.manager?.trim().toLowerCase());
  const trustedManager = reported?.length === 1 && isUnemployedManagerCandidate(reported[0]) ? reported[0] : null;
  const knownCareer = trustedManager && store.careers.find(career => career.managerId === trustedManager.id);
  if (knownCareer?.confirmedGameDate && meta.gameDateSource !== 'memory') {
    meta.rawGameDate = meta.gameDate;
    meta.gameDate = knownCareer.confirmedGameDate;
    meta.gameDateEstimated = true;
    meta.datePending = true;
    meta.suggestedManagerName = trustedManager.name;
    return;
  }
  if (!meta.myClub && !meta.managerConfirmedManually &&
      (!trustedManager || meta.gameDateSource !== 'memory')) {
    if (trustedManager) meta.suggestedManagerName = trustedManager.name;
    meta.manager = null;
    meta.managerPending = true;
    meta.managerChoices = store.careers.flatMap(career => {
      const person = staff?.find(person => person.id === career.managerId && isUnemployedManagerCandidate(person));
      return person ? [{ id: person.id, name: person.name, ref: career.refCode }] : [];
    });
    return;
  }
  const career = resolveCareer(store, dump.meta, dump.staff, '', true);
  resolveEffectiveGameDate(dump.meta, career, store, true);
  if (career && isAutoHistoryCompaction(career.refCode)) return career.refCode;
}

function getOrLoadDump() {
  if (!cachedDump) {
    if (process.env.FM27_FRESH_SCAN_ONLY === '1') return null;
    cachedDump = getLatestDump();
    if (cachedDump) {
      if (!cachedDump.meta) cachedDump.meta = {};
      cachedDump.meta.scanId = cachedDump.meta.scanId || `scan_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      cachedRefCode = syncDumpWithCareer(cachedDump) || computeSaveRefCode(cachedDump.meta, cachedDump.staff);
    }
    // Auto-save snapshot whenever we have valid data (no manual confirmation needed)
    if (cachedDump?.meta?.gameDate && !cachedDump.meta.datePending && !cachedDump.meta.managerConfirmedManually && cachedDump?.players) {
      saveSnapshot(
        cachedDump.meta.gameDate,
        cachedDump.players,
        cachedDump.meta.manager,
        cachedDump.meta.myClub,
        cachedRefCode,
        cachedDump.staff,
        undefined,
        cachedDump.meta.dateStatus === 'confirmed' ? cachedDump.meta.gameDate : undefined
      );
    }
  }
  return cachedDump;
}

function getProfileSnapshots(dump, store) {
  const { gameDate, manager, myClub } = dump.meta;
  if (profileHistory?.dump !== dump || profileHistory.gameDate !== gameDate || profileHistory.refCode !== cachedRefCode) {
    profileHistory = {
      dump, gameDate, refCode: cachedRefCode,
      snapshots: getPriorCareerSnapshots(gameDate, manager, myClub, cachedRefCode, store)
    };
  }
  return profileHistory.snapshots;
}

function getRecentTrend(player, previousRound) {
  const previousCA = previousRound?.players?.[player.id]?.ca;
  const deltaCA = Number.isFinite(previousCA) && previousCA > 0 && Number.isFinite(player.ca) && player.ca > 0
    ? player.ca - previousCA
    : 0;
  return predictDevelopmentTrend(player, deltaCA);
}

function findPreviousPlayerRound(snapshots, playerId) {
  return snapshots.findLast(round => !round.compacted && round.players?.[playerId]?.ca > 0);
}

const TRANSFER_INTEREST_RANK = { low: 1, medium: 2, high: 3 };

function estimateTransferInterest(player, meta) {
  if (!meta?.myClub || meta.playerDatabase === 'both' || player.club === meta.myClub) return null;
  const target = meta.myClubRep;
  const reference = player.club ? player.clubRep : player.worldRep;
  if (![target, reference].every(value => Number.isFinite(value) && value > 0)) return null;
  const gap = target - reference;
  if (gap >= 750) return 'high';
  if (gap <= -750) return 'low';
  return 'medium';
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify(data));
}

function serveStatic(req, res, pathname) {
  let safePath = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.join(PUBLIC_DIR, safePath);

  // Security check: must stay within PUBLIC_DIR
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
  }
}

const server = http.createServer(async (req, res) => {
  const host = req.headers.host || `localhost:${PORT}`;
  const parsedUrl = new URL(req.url, `http://${host}`);
  const pathname = parsedUrl.pathname;
  const query = Object.fromEntries(parsedUrl.searchParams.entries());

  if (shuttingDownForUpdate) {
    return sendJson(res, 503, { error: 'Tracker กำลังเปิดใหม่หลังอัปเดต' });
  }

  if (pathname === '/api/update-state') {
    res.setHeader('X-FM27-Desktop', process.env.FM27_DESKTOP_INSTALL || desktopInstallId);
    return sendJson(res, 200, {
      updateId: process.env.FM27_UPDATE_ID || null,
      rolledBack: process.env.FM27_UPDATE_ROLLBACK === '1'
    });
  }

  if (pathname === '/api/feedback') {
    res.setHeader('Cache-Control', 'no-store');
    const loopback = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    if (!loopback || !['localhost', '127.0.0.1', '[::1]'].includes(parsedUrl.hostname) ||
        (req.headers.origin && req.headers.origin !== parsedUrl.origin) ||
        (req.method === 'POST' && req.headers['x-fm27-feedback'] !== '1')) {
      return sendJson(res, 403, { error: 'เปิด Tracker บนเครื่องนี้เพื่อส่งข้อความ' });
    }
    if (req.method === 'GET') return sendJson(res, 200, { ...(await runningBuild), available: true });
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'ไม่รองรับคำขอนี้' });
    if (feedbackBusy || Date.now() - feedbackLastSent < 30000) return sendJson(res, 429, { error: 'กรุณารอ 30 วินาทีก่อนส่งข้อความถัดไป' });
    feedbackBusy = true;
    try {
      if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
        return sendJson(res, 415, { error: 'รูปแบบข้อความไม่ถูกต้อง' });
      }
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 16384) return sendJson(res, 413, { error: 'ข้อความมีขนาดใหญ่เกินไป' });
        chunks.push(chunk);
      }
      const input = validateFeedback(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      const result = await sendFeedback(input, await runningBuild);
      feedbackLastSent = Date.now();
      return sendJson(res, 200, result);
    } catch (error) {
      const invalid = error instanceof TypeError || error instanceof SyntaxError;
      return sendJson(res, invalid ? 400 : 502, { error: error instanceof SyntaxError ? 'รูปแบบข้อความไม่ถูกต้อง' : error.message });
    } finally { feedbackBusy = false; }
  }

  if (['/api/shortlist', '/api/saved-searches', '/api/history-saves', '/api/formation-presets'].includes(pathname) &&
      ['GET', 'POST'].includes(req.method)) {
    const isShortlist = pathname === '/api/shortlist';
    const isHistory = pathname === '/api/history-saves';
    const isFormation = pathname === '/api/formation-presets';
    const feature = isHistory ? 'ประวัติเซฟ' : isShortlist ? 'Shortlist' : isFormation ? 'แผนการเล่น' : 'ฟิลเตอร์';
    const header = 'x-fm27-' + pathname.slice('/api/'.length);
    const loopback = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    if (!loopback || !['localhost', '127.0.0.1', '[::1]'].includes(parsedUrl.hostname) ||
        (req.headers.origin && req.headers.origin !== parsedUrl.origin) ||
        (req.method === 'POST' && req.headers[header] !== '1')) {
      return sendJson(res, 403, { error: `เปิด Tracker บนเครื่องนี้เพื่อใช้ ${feature}` });
    }
    if (isShortlist && !validRef(query.ref)) return sendJson(res, 400, { error: 'ยังระบุเซฟไม่ได้' });
    try {
      let change;
      if (req.method === 'POST') {
        const chunks = [];
        let bytes = 0;
        for await (const chunk of req) {
          bytes += chunk.length;
          if (bytes > (isHistory ? 1024 : isFormation ? 4096 : isShortlist ? 65536 : 262144)) {
            sendJson(res, 413, { error: `รายการ ${feature} มีขนาดใหญ่เกินไป` });
            return;
          }
          chunks.push(chunk);
        }
        change = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!change || typeof change !== 'object') throw new TypeError('Invalid request');
      }
      if (isHistory) {
        getOrLoadDump();
        if (!change) {
          if (query.ref === undefined) return sendJson(res, 200, { saves: listHistorySaves(), activeRef: cachedRefCode });
          if (typeof query.ref !== 'string') throw new TypeError('Invalid history reference');
          const preview = previewHistoryCompaction(query.ref);
          return sendJson(res, preview ? 200 : 404, preview || { error: 'ไม่พบประวัติเซฟนี้' });
        }
        const { refCode, rounds, action, token, enabled } = change;
        if (action === 'auto-compact') {
          if (typeof refCode !== 'string' || typeof enabled !== 'boolean') throw new TypeError('Invalid auto compaction setting');
          const result = setAutoHistoryCompaction(refCode, enabled);
          if (result === 'missing') return sendJson(res, 409, { error: 'ยังไม่พบรหัสเซฟที่จะตั้งค่าลดขนาดอัตโนมัติ' });
          if (result === 'failed') return sendJson(res, 500, { error: 'บันทึกการตั้งค่าไม่สำเร็จ ลองตรวจพื้นที่ว่างในไดรฟ์ที่เก็บประวัติ' });
          return sendJson(res, 200, { ok: true });
        }
        const compact = action === 'compact';
        const validAction = compact ? typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)
          : (action === undefined || action === 'delete') && Number.isSafeInteger(rounds) && rounds > 0;
        if (typeof refCode !== 'string' || !validAction) throw new TypeError('Invalid history request');
        if (!compact && refCode === cachedRefCode) return sendJson(res, 409, { error: 'ลบประวัติเซฟที่กำลังใช้งานไม่ได้' });
        const result = compact ? compactSaveHistory(refCode, token) : deleteSaveHistory(refCode, rounds);
        if (result === 'missing' || result === 'changed' || result === 'unchanged') {
          return sendJson(res, 409, { error: 'ประวัติเซฟเปลี่ยนไป กรุณาเปิดรายการใหม่' });
        }
        if (result === 'failed') return sendJson(res, 500, {
          error: compact ? 'ลดขนาดประวัติไม่สำเร็จ ลองตรวจพื้นที่ว่างในไดรฟ์ที่เก็บประวัติ' : 'ลบประวัติเซฟไม่สำเร็จ'
        });
        cachedPlayersWithDeltas = null;
        profileHistory = null;
        return sendJson(res, 200, { ok: true });
      }
      if (isFormation) return sendJson(res, 200, formationPresets(change));
      return sendJson(res, 200, isShortlist ? shortlist(query.ref, change) : savedSearches(change, query.scope === 'staff'));
    } catch (error) {
      const invalid = error instanceof TypeError || error instanceof SyntaxError;
      if (isFormation && error instanceof RangeError) {
        return sendJson(res, 409, { error: 'บันทึกได้สูงสุด 5 แผน ลบแผนเดิมก่อนเพิ่มแผนใหม่' });
      }
      if (isFormation && invalid) return sendJson(res, 400, { error: 'ชื่อแผน ตำแหน่ง หรือบทบาทไม่ถูกต้อง' });
      return sendJson(res, invalid ? 400 : 500, { error: `อ่านหรือบันทึก ${feature} ไม่สำเร็จ` });
    }
  }

  if (pathname === '/api/install-release' && req.method === 'POST') {
    const localHost = ['localhost', '127.0.0.1', '[::1]'].includes(parsedUrl.hostname);
    const localClient = ['::1', '127.0.0.1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    if (!localHost || !localClient || req.headers['x-fm27-install'] !== '1' ||
        (req.headers.origin && req.headers.origin !== parsedUrl.origin)) {
      return sendJson(res, 403, { error: 'เปิด Tracker บนเครื่องนี้เพื่ออัปเดต' });
    }
    if (zipUpdateInProgress) return sendJson(res, 409, { error: 'กำลังติดตั้งอัปเดตอยู่' });
    zipUpdateInProgress = true;
    let staging;
    let stagingRoot = PROJECT_ROOT;
    try {
      const update = await checkForUpdates();
      if (!update.canInstall) throw new Error(update.error || 'รุ่นนี้ต้องดาวน์โหลดและติดตั้งด้วยตนเอง');
      const isSetup = update.installMode === 'setup';
      if (isSetup) stagingRoot = require('node:os').tmpdir();
      staging = isSetup ? await stageSetup(update) : await stageUpdate(PROJECT_ROOT, update);
      const updateId = randomUUID();
      const installer = startUpdateWorker(PROJECT_ROOT, staging, updateId, isSetup ? update.latestVersion : undefined);
      await once(installer, 'spawn');
      shuttingDownForUpdate = true;
      res.setHeader('Connection', 'close');
      res.once('finish', () => {
        server.close(() => {
          installer.disconnect();
          installer.unref();
          process.exit(0);
        });
        server.closeIdleConnections?.();
      });
      return sendJson(res, 202, { ok: true, updateId, installMode: update.installMode });
    } catch (error) {
      zipUpdateInProgress = false;
      if (staging) {
        try { removeStage(stagingRoot, staging); }
        catch (cleanupError) { console.error(cleanupError); }
      }
      return sendJson(res, 500, { error: error.message });
    }
  }

  // API Endpoints
  if (pathname === '/api/status') {
    const status = getScannerStatus();
    const dump = getOrLoadDump();
    let currentCommit = 'local';
    try {
      const commitHash = await getLocalCommit();
      currentCommit = commitHash ? commitHash.slice(0, 7) : 'local';
    } catch {}

    // Check if there is a pending .just_updated.json marker from prelaunch
    let justUpdated = null;
    const justUpdatedPath = path.join(__dirname, '..', 'data', '.just_updated.json');
    if (fs.existsSync(justUpdatedPath)) {
      try {
        const juData = JSON.parse(fs.readFileSync(justUpdatedPath, 'utf8'));
        if (Date.now() - juData.timestamp < 10 * 60 * 1000) {
          justUpdated = juData;
        }
        fs.unlinkSync(justUpdatedPath);
      } catch {}
    }

    const refCode = cachedRefCode;
    const history = listSnapshots(dump?.meta?.manager, dump?.meta?.myClub, refCode, dump?.meta?.gameDate, true);
    return sendJson(res, 200, {
      ...status,
      meta: dump?.meta || null,
      refCode,
      currentCommit,
      build: await runningBuild,
      justUpdated,
      totalPlayers: dump?.players?.length || 0,
      historyAutoCompact: refCode?.startsWith('#') && history.some(round => round.careerId)
        ? isAutoHistoryCompaction(refCode) : null,
      historyStartDate: history[0]?.gameDate ?? null,
      snapshots: history.filter(round => !round.compacted)
    });
  }

  if (pathname === '/api/scan' && req.method === 'POST') {
    runScan(query.database).then(({ dump, ...result }) => {
      let refCode = null;
      let historySaveFailed = false;
      if (result.ok) {
        cachedDump = dump;
        cachedRefCode = null;
        cachedPlayersWithDeltas = null;
        if (cachedDump) {
          if (!cachedDump.meta) cachedDump.meta = {};
          cachedDump.meta.scanId = `scan_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
          cachedDump.meta.gameDateConfirmed = false;
          cachedRefCode = syncDumpWithCareer(cachedDump) || computeSaveRefCode(cachedDump.meta, cachedDump.staff);
        }
        // Auto-save snapshot after every scan (no manual confirmation needed)
        if (cachedRefCode && cachedRefCode !== 'UNIDENTIFIED' && cachedDump?.meta?.gameDate &&
            !cachedDump.meta.datePending && !cachedDump.meta.managerConfirmedManually && cachedDump?.players) {
          historySaveFailed = !saveSnapshot(
            cachedDump.meta.gameDate,
            cachedDump.players,
            cachedDump.meta.manager,
            cachedDump.meta.myClub,
            cachedRefCode,
            cachedDump.staff,
            undefined,
            cachedDump.meta.dateStatus === 'confirmed' ? cachedDump.meta.gameDate : undefined
          );
        }
        refCode = cachedRefCode;
      }
      sendJson(res, result.ok ? 200 : 500, {
        ...result,
        refCode,
        historySaveFailed,
        meta: cachedDump?.meta || null
      });
    }).catch(err => {
      console.error('Could not process scan results:', err.message);
      sendJson(res, 500, { ok: false, error: 'ประมวลผลข้อมูลจากรอบสแกนไม่สำเร็จ กรุณาลองโหลดข้อมูลเกมอีกครั้ง' });
    });
    return;
  }

  if (pathname === '/api/snapshots') {
    const dump = getOrLoadDump();
    const refCode = cachedRefCode;
    return sendJson(res, 200, { snapshots: listSnapshots(dump?.meta?.manager, dump?.meta?.myClub, refCode, dump?.meta?.gameDate) });
  }

  if (pathname === '/api/confirm-unemployed-manager' && req.method === 'POST') {
    if (!['localhost', '127.0.0.1', '[::1]'].includes(parsedUrl.hostname) ||
        !['::1', '127.0.0.1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
        req.headers['x-fm27-confirm-manager'] !== '1' ||
        (req.headers.origin && req.headers.origin !== parsedUrl.origin)) {
      return sendJson(res, 403, { error: 'ยืนยันกุนซือจาก Tracker บนเครื่องนี้เท่านั้น' });
    }
    try {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 4096) return sendJson(res, 413, { error: 'คำขอยาวเกินไป' });
      }
      const { scanId, managerQuery, gameDate } = JSON.parse(body);
      const dump = getOrLoadDump();
      if (!(dump?.meta?.managerPending || dump?.meta?.datePending) || scanId !== dump.meta.scanId) {
        return sendJson(res, 409, { error: 'รอบสแกนเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่' });
      }
      const query = typeof managerQuery === 'string' ? managerQuery.trim().toLowerCase() : '';
      const matches = query ? (dump.staff ?? []).filter(person =>
        isUnemployedManagerCandidate(person) && (String(person.id) === query || person.name.trim().toLowerCase() === query)
      ) : [];
      if (matches.length !== 1) {
        return sendJson(res, 400, { error: 'ไม่พบกุนซือว่างงานที่ตรงกันคนเดียว ลองกรอก ID จากในเกม' });
      }
      const manager = matches[0];
      const choice = dump.meta.managerChoices?.find(choice => choice.id === manager.id);
      const date = dump.meta.gameDateSource === 'memory' ? dump.meta.gameDate : gameDate;
      if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          new Date(date).toJSON()?.slice(0, 10) !== date) {
        return sendJson(res, 400, { error: 'กรุณากรอกวันที่ในเกมให้ถูกต้อง' });
      }
      const meta = { ...dump.meta, manager: manager.name, rawGameDate: dump.meta.rawGameDate || dump.meta.gameDate,
        gameDateEstimated: false, gameDateSource: 'manual', managerPending: false, datePending: false, managerConfirmedManually: true };
      const result = confirmScanRoundDate(meta, date, dump.players, [manager], choice?.ref);
      if (!result?.snapshot) return sendJson(res, 409, { error: 'บันทึกรอบนี้เข้าประวัติเซฟไม่ได้' });
      dump.meta = meta;
      cachedRefCode = result.career.refCode;
      cachedPlayersWithDeltas = null;
      return sendJson(res, 200, { ok: true });
    } catch {
      return sendJson(res, 400, { error: 'ยืนยันข้อมูลรอบสแกนไม่สำเร็จ' });
    }
  }

  if ((pathname === '/api/confirm-date' || pathname === '/api/set-date') && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { gameDate, scanId, refCode } = JSON.parse(body || '{}');
        const date = typeof gameDate === 'string' ? gameDate.trim() : '';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date).toJSON()?.slice(0, 10) !== date) {
          return sendJson(res, 400, { ok: false, error: 'INVALID_DATE', message: 'กรุณาระบุวันที่ที่มีอยู่จริงในรูปแบบ YYYY-MM-DD' });
        }

        if (typeof scanId !== 'string' || !scanId.trim() || typeof refCode !== 'string' || !refCode.trim()) {
          return sendJson(res, 400, {
            ok: false,
            error: 'MISSING_SCAN_CONTEXT',
            message: 'ไม่พบรหัสรอบสแกนหรือรหัสเซฟ กรุณาโหลดข้อมูลเกมใหม่ก่อนยืนยันวันที่'
          });
        }

        const dump = getOrLoadDump();
        if (!dump || !dump.meta) {
          return sendJson(res, 404, { ok: false, error: 'NO_DUMP', message: 'ไม่พบข้อมูลการสแกนในระบบ' });
        }

        const activeRefCode = cachedRefCode;

        // Verification: ensure confirmation matches the active scan round and save
        if (scanId !== dump.meta.scanId) {
          return sendJson(res, 409, {
            ok: false,
            error: 'STALE_SCAN_ROUND',
            message: 'รอบการสแกนเปลี่ยนไปแล้ว คำยืนยันนี้ไม่ตรงกับรอบปัจจุบัน'
          });
        }

        if (refCode !== activeRefCode) {
          return sendJson(res, 409, {
            ok: false,
            error: 'CAREER_MISMATCH',
            message: 'เซฟเกมที่กำลังเปิดอยู่ไม่ตรงกับคำยืนยัน'
          });
        }

        const store = loadHistoryStore();
        const result = confirmScanRoundDate(
          store,
          dump.meta,
          date,
          dump.players || [],
          dump.staff || [],
          activeRefCode
        );

        if (!result?.snapshot) {
          return sendJson(res, 500, { ok: false, error: 'บันทึกประวัติไม่สำเร็จ' });
        }
        cachedPlayersWithDeltas = null;
        cachedRefCode = computeSaveRefCode(dump.meta, dump.staff);

        sendJson(res, 200, {
          ok: true,
          gameDate: result.gameDate,
          scanId: dump.meta.scanId,
          refCode: activeRefCode,
          snapshot: result.snapshot
        });
      } catch (e) {
        sendJson(res, 500, { ok: false, error: e.message });
      }
    });
    return;
  }

  if (pathname === '/api/check-update') {
    checkForUpdates().then(info => {
      sendJson(res, 200, info);
    }).catch(err => {
      sendJson(res, 500, { hasUpdate: false, error: err.message });
    });
    return;
  }

  if (pathname === '/api/apply-update' && req.method === 'POST') {
    applyUpdate().then(result => {
      sendJson(res, result.ok ? 200 : 500, result);
    }).catch(err => {
      sendJson(res, 500, { ok: false, error: err.message });
    });
    return;
  }

  if (pathname === '/api/squad-analysis') {
    const dump = getOrLoadDump();
    if (dump?.meta?.playerDatabase === 'both') {
      return sendJson(res, 200, { status: 'mixed-database' });
    }
    const previousRound = dump?.meta?.myClub ? getProfileSnapshots(dump).findLast(round => !round.compacted) : null;
    return sendJson(res, 200, {
      ...analyzeSquad(dump, previousRound),
      staffGroups: summarizeClubStaff(dump?.staff ?? [], dump?.meta?.myClub),
      staffContracts: planStaffContracts(dump?.staff ?? [], dump?.meta),
      scanId: dump?.meta?.scanId
    });
  }

  if (pathname === '/api/players') {
    const attributeFilters = new Map();
    for (const term of parsedUrl.searchParams.getAll('attribute')) {
      const match = /^([A-Za-z]+):([1-9]|1\d|20)$/.exec(term);
      if (!match || !ATTRIBUTE_KEYS.includes(match[1])) {
        return sendJson(res, 400, { error: 'ตัวกรอง Attributes ต้องเป็นค่าพลังที่รองรับและมีค่าขั้นต่ำ 1–20' });
      }
      const [, key, minimum] = match;
      attributeFilters.set(key, Math.max(Number(minimum), attributeFilters.get(key) ?? 0));
    }
    const hiddenFilters = [];
    for (const term of parsedUrl.searchParams.getAll('hiddenAttribute')) {
      const match = /^([A-Za-z]+):(min|max):([1-9]|1\d|20)$/.exec(term);
      if (!match || (!hiddenPlayerAttributes.has(match[1]) && !playerPersonalityKeys.has(match[1]))) {
        return sendJson(res, 400, { error: 'ตัวกรองค่าพลังแฝงต้องอยู่ในช่วง 1–20' });
      }
      hiddenFilters.push([match[1], match[2], Number(match[3])]);
    }
    const divisions = new Set(parsedUrl.searchParams.getAll('division').map(name => name.trim()).filter(Boolean));
    if (divisions.size > 12) {
      return sendJson(res, 400, { error: 'เลือกลีกได้สูงสุด 12 รายการ' });
    }
    const dump = getOrLoadDump();
    if (!dump || !dump.players) {
      return sendJson(res, 200, {
        meta: null,
        total: 0,
        nationalities: [],
        divisions: [],
        myDivision: null,
        players: []
      });
    }

    const baselineDate = typeof query.baseline === 'string' && dump.meta?.gameDate && query.baseline <= dump.meta.gameDate
      ? query.baseline : '';
    const refCode = cachedRefCode;
    const activeSaveKey = refCode || `${dump.meta?.manager || ''}__${dump.meta?.myClub || ''}`;
    if (baselineDate !== currentBaselineDate || activeSaveKey !== currentSaveKey || !cachedPlayersWithDeltas) {
      currentBaselineDate = baselineDate;
      currentSaveKey = activeSaveKey;
      const validPlayers = dump.players.filter(p => p && p.name && p.name.trim() && p.name.trim() !== '?');
      const nationalities = new Map();
      for (const player of validPlayers) {
        for (const name of getNationalities(player)) {
          const key = name.toLowerCase();
          if (!nationalities.has(key)) nationalities.set(key, name);
        }
      }
      playerNationalities = [...nationalities.values()].sort((a, b) => a.localeCompare(b));
      playerClubs = getClubOptions(validPlayers);
      playerDivisions = [...new Set(validPlayers.map(getPlayerDivision).filter(Boolean))].sort((a, b) => a.localeCompare(b));
      const club = dump.meta?.playerDatabase === 'both' ? null : dump.meta?.myClub?.trim();
      const roster = club ? validPlayers.filter(player => player.club === club) : [];
      const firstTeam = roster.filter(player => player.teamType === 0);
      const clubDivisions = [...new Set((firstTeam.length ? firstTeam : roster)
        .map(getPlayerDivision).filter(Boolean))];
      myDivision = clubDivisions.length === 1 ? clubDivisions[0] : null;
      let deltas;
      let store;
      const snap = baselineDate && baselineDate !== dump.meta?.gameDate
        ? getSnapshot(baselineDate, dump.meta?.manager, dump.meta?.myClub, refCode) : null;
      if (snap) {
        deltas = calculateDeltas(validPlayers, snap.players ?? {});
      } else {
        if (baselineDate !== dump.meta?.gameDate) currentBaselineDate = '';
        store = loadHistoryStore();
        deltas = calculateFirstSeenDeltas(
          validPlayers,
          store.snapshots,
          dump.meta?.gameDate,
          dump.meta?.manager,
          dump.meta?.myClub,
          refCode
        );
      }
      const previousRounds = getProfileSnapshots(dump, store);
      cachedPlayersWithDeltas = deltas.map(p => {
        const trend = getRecentTrend(p, findPreviousPlayerRound(previousRounds, p.id));
        return {
          ...p,
          trend,
          trendScore: trend.score,
          transferInterest: estimateTransferInterest(p, dump.meta)
        };
      });
    }

    let result = cachedPlayersWithDeltas;
    if (query.myDivision === '1') {
      result = myDivision ? result.filter(player => getPlayerDivision(player) === myDivision) : [];
    } else if (divisions.size) {
      result = result.filter(player => divisions.has(getPlayerDivision(player)));
    }
    if (hiddenFilters.length) {
      result = result.filter(player => hiddenFilters.every(([key, bound, threshold]) => {
        const value = playerPersonalityKeys.has(key) ? player[key] : player.attrs?.[key];
        return Number.isInteger(value) && value >= 1 && value <= 20 &&
          (bound === 'min' ? value >= threshold : value <= threshold);
      }));
    }
    const nationality = (query.nationality || '').trim().toLowerCase();
    if (nationality) {
      result = result.filter(player => getNationalities(player).some(name => name.toLowerCase() === nationality));
    }
    if (query.foot === 'left' || query.foot === 'right' || query.foot === 'both') {
      result = result.filter(player => getPreferredFoot(player.foot) === query.foot);
    }

    if (query.shortlistRef !== undefined) {
      const ids = new Set((query.shortlistIds || '').split(',').filter(id => /^[1-9]\d*$/.test(id)).map(Number));
      result = refCode.startsWith('#') && query.shortlistRef === refCode
        ? result.filter(player => ids.has(Number(player.id)))
        : [];
    }

    if (attributeFilters.size) {
      const terms = [...attributeFilters];
      result = result.filter(player => {
        const attributes = player.attrs;
        return attributes && terms.every(([key, minimum]) => {
          const value = attributes[key];
          return Number.isInteger(value) && value >= minimum && value <= 20;
        });
      });
    }

    if (query.transferStatus) result = result.filter(player => getTransferStatuses(player).includes(query.transferStatus));
    if (['men', 'women'].includes(query.teamSide)) {
      result = result.filter(player => playerTeamSide(player) === query.teamSide);
    }
    for (const [param, field] of [['maxValue', 'value'], ['maxWage', 'wage']]) {
      if (/^[1-9]\d*$/.test(query[param] ?? '') && Number.isSafeInteger(Number(query[param]))) {
        const limit = Number(query[param]);
        result = result.filter(player => Number.isFinite(player[field]) && player[field] > 0 && player[field] <= limit);
      }
    }
    if (query.contractMonths === '6' || query.contractMonths === '12') {
      const today = getContractEnd({ expires: dump.meta?.gameDate });
      const cutoff = today && addContractMonths(today, Number(query.contractMonths));
      result = cutoff ? result.filter(player => {
        const expires = getContractEnd(player);
        return expires && expires >= today && expires <= cutoff;
      }) : [];
    }

    // Search both the display name and the full name copied from the profile.
    const q = foldSearchText(query.q);
    const clubQuery = foldSearchText(query.club);
    if (clubQuery) result = result.filter(player => foldSearchText(player.club).includes(clubQuery));
    if (query.clubExact) result = result.filter(player => player.club?.trim() === query.clubExact);
    if (q) {
      result = result.filter(p => foldSearchText(p.name).includes(q) || foldSearchText(p.fullName).includes(q));
    }

    // Filter by Age
    const minAge = parseInt(query.minAge, 10);
    const maxAge = parseInt(query.maxAge, 10);
    if (!isNaN(minAge)) result = result.filter(p => p.age >= minAge);
    if (!isNaN(maxAge)) result = result.filter(p => p.age <= maxAge);

    // Filter by CA
    const minCA = parseInt(query.minCA, 10);
    const maxCA = parseInt(query.maxCA, 10);
    if (!isNaN(minCA)) result = result.filter(p => p.ca >= minCA);
    if (!isNaN(maxCA)) result = result.filter(p => p.ca <= maxCA);

    // Filter by PA
    const minPA = parseInt(query.minPA, 10);
    const maxPA = parseInt(query.maxPA, 10);
    if (!isNaN(minPA)) result = result.filter(p => p.pa >= minPA);
    if (!isNaN(maxPA)) result = result.filter(p => p.pa <= maxPA);

    // Filter by Position (Categories or specific positions e.g. DC, AML, ST, MC)
    const posQuery = (query.pos || '').trim();
    const natOnly = query.natOnly === '1';
    const role = query.role;
    const selectedPositions = posQuery.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    const rolePositions = role ? selectedPositions.filter(position => playerRoles.options(position).includes(role)) : [];
    if (posQuery && posQuery !== 'ALL') {
      const positions = rolePositions.length ? rolePositions : selectedPositions;
      if (positions.length > 0) {
        result = result.filter(p => {
          const pArr = p.posArr || (p.pos ? p.pos.split(',').map(s => s.trim().toUpperCase()) : []);
          const pNat = (p.posNat && p.posNat.length > 0) ? p.posNat : (pArr.length > 0 ? [pArr[0]] : []);
          const targetArr = natOnly ? pNat : pArr;
          return positions.some(sp => {
            if (sp === 'GK') return targetArr.includes('GK');
            if (sp === 'DEF') return targetArr.some(x => ['DC', 'DR', 'DL', 'WBL', 'WBR', 'SW'].includes(x));
            if (sp === 'MID') return targetArr.some(x => ['MC', 'MR', 'ML', 'DM', 'AMC', 'AML', 'AMR'].includes(x));
            if (sp === 'ATT' || sp === 'ST') return targetArr.some(x => ['ST', 'FC'].includes(x));
            return targetArr.includes(sp);
          });
        });
      }
    }

    // Filter by Trend
    const trendFilter = (query.trend || '').trim().toLowerCase();
    if (trendFilter) {
      result = result.filter(p => p.trend && p.trend.code === trendFilter);
    }

    // Wonderkids shortcut: age <= 21 and pa >= 150
    if (query.wonderkids === '1') {
      result = result.filter(p => p.age <= 21 && p.pa >= 150);
    }

    // My Club only
    if (query.excludeMyClub === '1' && dump.meta?.myClub && dump.meta?.playerDatabase !== 'both') {
      const club = dump.meta.myClub;
      result = result.filter(player => player.club !== club && player.ownerClub !== club);
    }
    if (query.myClub === '1' && dump.meta?.myClub) {
      result = dump.meta.playerDatabase === 'both' ? [] : result.filter(p => p.club === dump.meta.myClub);
    }
    if (query.myClub === '1' && query.firstTeam === '1') {
      result = dump.meta?.myClub ? result.filter(player => player.teamType === 0) : [];
    }

    if (rolePositions.length) {
      result = result.flatMap(player => {
        const roleScore = playerRoles.score(player.attrs, role);
        return roleScore === null ? [] : [{ ...player, roleScore }];
      });
    }

    // Sorting
    const sortBy = query.sort === 'roleScore' && !rolePositions.length ? 'ca'
      : query.sort || (rolePositions.length ? 'roleScore' : 'growthPercent');
    const order = query.order === 'asc' ? 1 : -1;
    const askingPrices = sortBy === 'askingPriceEstimate'
      ? new Map(result.map(player => [player, estimateAskingPrice(player, dump.meta)]))
      : null;

    result.sort((a, b) => {
      if (askingPrices) {
        const priceA = askingPrices.get(a);
        const priceB = askingPrices.get(b);
        return Number(!priceA) - Number(!priceB) || order * ((priceA?.low ?? 0) - (priceB?.low ?? 0)) || a.id - b.id;
      }
      if (sortBy === 'transferInterest') {
        const rankA = TRANSFER_INTEREST_RANK[a.transferInterest] ?? 0;
        const rankB = TRANSFER_INTEREST_RANK[b.transferInterest] ?? 0;
        return Number(!rankA) - Number(!rankB) || order * (rankA - rankB);
      }
      let va = a[sortBy];
      let vb = b[sortBy];
      if (va == null) va = -9999;
      if (vb == null) vb = -9999;
      if (typeof va === 'string') return order * va.localeCompare(vb);
      return order * (va - vb);
    });

    const totalCount = result.length;
    const limit = Math.min(200, Math.max(10, parseInt(query.limit, 10) || 50));
    const page = Math.min(Math.max(1, Math.ceil(totalCount / limit)), Math.max(1, parseInt(query.page, 10) || 1));
    const offset = (page - 1) * limit;

    const paginated = result.slice(offset, offset + limit).map(p => ({
      id: p.id,
      name: p.name,
      age: p.age,
      club: p.club,
      div: p.div,
      nat: p.nat,
      pos: p.pos,
      posArr: p.posArr || (p.pos ? p.pos.split(',').map(s => s.trim().toUpperCase()) : []),
      posNat: (p.posNat && p.posNat.length > 0) ? p.posNat : ((p.posArr && p.posArr.length > 0) ? [p.posArr[0]] : []),
      ca: p.ca,
      roleScore: p.roleScore,
      pa: p.pa,
      prevCA: p.prevCA,
      deltaCA: p.deltaCA,
      growthPercent: p.growthPercent,
      isNew: !!p.isNew,
      isNewgen: !!p.isNewgen,
      isFirstScan: !!p.isFirstScan,
      firstSeenDate: p.firstSeenDate || null,
      trend: p.trend,
      trendScore: p.trendScore,
      transferInterest: p.transferInterest,
      value: p.value,
      askingPriceEstimate: askingPrices ? askingPrices.get(p) : estimateAskingPrice(p, dump.meta),
      wage: p.wage
    }));

    return sendJson(res, 200, {
      meta: dump.meta,
      refCode,
      total: totalCount,
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit),
      baselineDate: currentBaselineDate,
      nationalities: playerNationalities,
      clubs: playerClubs,
      divisions: playerDivisions,
      myDivision,
      players: paginated
    });
  }

  if (pathname === '/api/replacements') {
    const dump = getOrLoadDump();
    if (!dump) return sendJson(res, 404, { error: 'ยังไม่มีข้อมูลสแกน' });
    if (query.refCode !== cachedRefCode || query.scanId !== String(dump.meta?.scanId ?? '')) {
      return sendJson(res, 409, { error: 'รอบสแกนเปลี่ยนแล้ว กรุณาเปิดโปรไฟล์ใหม่' });
    }
    const id = Number(query.id);
    const maxAge = query.maxAge === undefined ? 25 : Number(query.maxAge);
    const minCA = query.minCA === undefined ? undefined : Number(query.minCA);
    const minPA = query.minPA === undefined ? undefined : Number(query.minPA);
    const mode = query.mode ?? 'ready';
    const maxValue = query.maxValue === undefined ? null : Number(query.maxValue);
    if (!Number.isSafeInteger(id) || id <= 0 || !Number.isInteger(maxAge) || maxAge < 15 || maxAge > 99 ||
        (minCA !== undefined && (!Number.isInteger(minCA) || minCA < 1 || minCA > 200)) ||
        (minPA !== undefined && (!Number.isInteger(minPA) || minPA < 1 || minPA > 200)) ||
        !['ready', 'future'].includes(mode) || (maxValue !== null && (!Number.isFinite(maxValue) || maxValue < 0))) {
      return sendJson(res, 400, { error: 'ตรวจโหมด ช่วงอายุ CA/PA และมูลค่าอีกครั้ง' });
    }
    const source = dump.players.find(player => player.id === id);
    if (!source) return sendJson(res, 404, { error: 'ไม่พบต้นแบบในรอบสแกนนี้' });
    try {
      const result = findReplacements(dump.players, source, { position: query.position, role: query.role, mode, maxAge, minCA, minPA, maxValue });
      return sendJson(res, 200, { ...result, refCode: cachedRefCode, scanId: dump.meta?.scanId });
    } catch (error) {
      return sendJson(res, 400, { error: error.message });
    }
  }

  const projectionMatch = req.method === 'GET' && /^\/api\/player\/([^/]+)\/pa-projection$/.exec(pathname);
  if (projectionMatch) {
    const id = Number(projectionMatch[1]);
    if (!/^[1-9]\d*$/.test(projectionMatch[1]) || !Number.isSafeInteger(id)) {
      return sendJson(res, 400, { error: 'รหัสนักเตะไม่ถูกต้อง' });
    }
    const dump = getOrLoadDump();
    const player = dump?.players?.find(item => item.id === id);
    if (!player) return sendJson(res, 404, { error: 'ไม่พบข้อมูลนักเตะ' });

    const result = projectAttributesAtPA(player);
    return sendJson(res, 200, { ...result, playerId: id, refCode: cachedRefCode, scanId: dump.meta?.scanId });
  }

  // Player Detail Endpoint
  if (pathname.startsWith('/api/player/')) {
    const id = parseInt(pathname.split('/')[3], 10);
    const dump = getOrLoadDump();
    const player = dump?.players?.find(p => p.id === id);
    if (!player) {
      return sendJson(res, 404, { error: 'ไม่พบข้อมูลนักเตะ' });
    }

    const baseline = cachedPlayersWithDeltas?.find(p => p.id === id);
    const previousAttributes = decodeSnapshotAttributes(baseline?.previousAttributeValues);
    const snapshots = getProfileSnapshots(dump);
    const previous = findPreviousPlayerRound(snapshots, id);
    const firstCA = snapshots.find(round => round.players?.[id]?.ca > 0);
    const firstAttributes = snapshots.find(round => round.players?.[id]?.attributeValues);
    const comparison = round => {
      const saved = round?.players?.[id];
      return round ? { date: round.gameDate, ca: saved?.ca ?? null, attributes: decodeSnapshotAttributes(saved?.attributeValues) } : null;
    };
    return sendJson(res, 200, {
      player,
      preferredFoot: getPreferredFoot(player.foot),
      reputationLabel: Number.isInteger(player.worldRep) && player.worldRep >= 0 && player.worldRep <= 10000
        ? (player.worldRep < 1000 ? 'ไม่เป็นที่รู้จัก' : getReputationLabel(player.worldRep).label.split(' (')[0])
        : null,
      contractEnd: getContractEnd(player),
      askingPriceEstimate: estimateAskingPrice(player, dump.meta),
      transferStatuses: getTransferStatuses(player),
      refCode: cachedRefCode,
      scanId: dump.meta?.scanId,
      trend: getRecentTrend(player, previous),
      previousCA: baseline?.prevCA ?? null,
      comparisonDate: currentBaselineDate || baseline?.firstSeenDate || null,
      previousAttributes,
      profileComparisons: { previous: comparison(previous), firstCA: comparison(firstCA), firstAttributes: comparison(firstAttributes) },
      attributeBaselineDate: previousAttributes ? (baseline.attributeBaselineDate || currentBaselineDate) : null
    });
  }

  // Staff List Endpoint
  if (pathname === '/api/staff/filter-options') {
    return sendJson(res, 200, { skills: STAFF_SKILL_GROUPS, training: TRAINING_LABELS, roleKeys: STAFF_ROLE_KEYS });
  }
  if (pathname === '/api/staff') {
    const dump = getOrLoadDump();
    if (!dump || !dump.staff) {
      return sendJson(res, 200, {
        total: 0,
        page: 1,
        limit: 50,
        totalPages: 0,
        staff: []
      });
    }

    const query = Object.fromEntries(parsedUrl.searchParams.entries());
    const filterParams = {
      ...query,
      myClub: dump.meta?.playerDatabase === 'both' ? '' : dump.meta?.myClub || ''
    };
    const keys = new Set(Object.values(STAFF_SKILL_GROUPS).flat().map(([key]) => key));
    const skills = [];
    for (const term of parsedUrl.searchParams.getAll('skill')) {
      const [key, value, extra] = term.split(':');
      if (!keys.has(key) || extra !== undefined || !/^(?:[1-9]|1[0-9]|20)$/.test(value)) {
        return sendJson(res, 400, { error: 'ตัวกรองทักษะทีมงานไม่ถูกต้อง' });
      }
      skills.push([key, Number(value)]);
    }
    const matchesTeam = ['men', 'women', 'unknown'].includes(query.teamSide)
      ? person => getStaffTeamSide(dump, person.club, person.div) === query.teamSide
      : null;
    const result = filterStaff(dump.staff, filterParams, skills, matchesTeam);
    return sendJson(res, 200, {
      meta: dump.meta,
      refCode: cachedRefCode,
      nationalities: [...new Set(dump.staff.flatMap(getNationalities))].sort((a, b) => a.localeCompare(b)),
      clubs: getClubOptions(dump.staff),
      ...result
    });
  }

  // Staff Detail Endpoint
  if (pathname.startsWith('/api/staff/')) {
    const id = parseInt(pathname.split('/')[3], 10);
    const dump = getOrLoadDump();
    const detail = getStaffDetail(dump?.staff || [], id);
    if (!detail) {
      return sendJson(res, 404, { error: 'ไม่พบข้อมูลทีมงาน' });
    }
    const teamSide = getStaffTeamSide(dump, detail.club, detail.division);
    if (teamSide !== 'unknown') detail.teamSide = teamSide;
    return sendJson(res, 200, { staff: detail, refCode: cachedRefCode, scanId: dump.meta?.scanId });
  }

  // Fallback to static files
  serveStatic(req, res, pathname);
});

if (require.main === module) {
  process.on('uncaughtException', (err) => {
    console.error('[SERVER ERROR] Uncaught exception:', err);
  });
  process.on('unhandledRejection', (reason) => {
    console.error('[SERVER ERROR] Unhandled rejection:', reason);
  });
  server.on('error', (err) => {
    console.error('[SERVER ERROR] HTTP Server error:', err);
    if (process.env.FM27_DESKTOP_INSTALL) process.exit(['EACCES', 'EADDRINUSE'].includes(err.code) ? 73 : 1);
    if (process.send) process.exit(1);
  });

  server.listen(PORT, process.env.FM27_DESKTOP_INSTALL ? '127.0.0.1' : undefined, () => {
    if (process.send) process.send('fm27-ready');
    console.log(`=======================================================`);
    console.log(`⚽ FM27 Thai Progression Tracker & Scout Tool`);
    console.log(`🌐 Server running at: http://localhost:${PORT}`);
    console.log(`=======================================================`);
  });
}

module.exports = server;
