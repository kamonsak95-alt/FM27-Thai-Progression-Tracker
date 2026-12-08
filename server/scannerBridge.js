const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { getHistoryFilePath } = require('./historyEngine');
const { version } = require('../package.json');
const { readScanJson } = require('./readScanJson');

function resolveScannerPath() {
  if (process.env.FMSS_SCANNER && fs.existsSync(process.env.FMSS_SCANNER)) {
    return process.env.FMSS_SCANNER;
  }
  const bundledPath = path.join(__dirname, '..', 'bin', 'FMSuperScout.Scanner.exe');
  if (fs.existsSync(bundledPath)) {
    return bundledPath;
  }
  const defaultInstallPath = 'C:\\Program Files\\FMSuperScout\\FMSuperScout.Scanner.exe';
  if (fs.existsSync(defaultInstallPath)) {
    return defaultInstallPath;
  }
  return bundledPath;
}

const SCANNER_EXE = resolveScannerPath();
const DUMP_DIR = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'FMSuperScout');
const DUMP_FILE = path.join(DUMP_DIR, 'dump.json');
const SCAN_CONFIG = path.join(DUMP_DIR, 'scan-config.json');
let scanning = false;

function failureReason(error) {
  if (error instanceof SyntaxError) return 'INVALID_JSON';
  if (['ENOENT', 'EACCES', 'EPERM', 'EBUSY', 'ENOSPC', 'EIO', 'ERR_STRING_TOO_LONG', 'INVALID_STRUCTURE'].includes(error?.code)) return error.code;
  return 'UNKNOWN';
}

function logScanFailure(stage, reason, elapsed, exitCode = null) {
  try {
    const dir = path.dirname(getHistoryFilePath());
    const file = path.join(dir, 'scan-errors.log');
    let previous = [];
    if (fs.existsSync(file) && fs.statSync(file).size <= 16 * 1024) {
      previous = fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).slice(-19);
    }
    let dumpBytes = null;
    try {
      dumpBytes = fs.statSync(DUMP_FILE).size;
    } catch {
      // The dump may be missing or inaccessible.
    }
    const entry = { time: new Date().toISOString(), version, stage, reason, elapsedMs: elapsed, exitCode, dumpBytes };
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, [...previous, JSON.stringify(entry)].join('\n') + '\n');
  } catch {
    // Logging must not prevent Tracker from reporting the original failure.
  }
}

/**
 * Checks scanner availability and executable status
 */
function getScannerStatus() {
  const exists = fs.existsSync(SCANNER_EXE);
  const dumpExists = fs.existsSync(DUMP_FILE);
  let lastDumpTime = null;
  if (dumpExists) {
    try {
      lastDumpTime = fs.statSync(DUMP_FILE).mtime;
    } catch {
      // ignore
    }
  }
  return {
    scannerAvailable: exists,
    scannerPath: SCANNER_EXE,
    dumpAvailable: dumpExists,
    dumpPath: DUMP_FILE,
    lastDumpTime
  };
}

/**
 * Preserves rawGameDate and rawGameYear from scanner.
 * Effective game date resolution is handled centrally in historyEngine.resolveEffectiveGameDate.
 */
function normalizeGameDate(meta) {
  if (!meta || !meta.gameDate) return meta;

  if (!meta.rawGameDate) meta.rawGameDate = meta.gameDate;
  if (meta.gameYear !== undefined && meta.rawGameYear === undefined) {
    meta.rawGameYear = meta.gameYear;
  }

  return meta;
}

/**
 * Reads the latest dump.json from local AppData
 */
function getLatestDump() {
  if (!fs.existsSync(DUMP_FILE)) {
    return null;
  }
  try {
    const data = readScanJson(DUMP_FILE);
    if (!Array.isArray(data.players)) {
      const error = new Error('Scan JSON is missing a player list');
      error.code = 'INVALID_STRUCTURE';
      throw error;
    }

    // Normalize gameDate if anomalous
    if (data.meta) {
      normalizeGameDate(data.meta);
    }

    // Filter out FM memory stubs / placeholder entities without valid names (name: '?')
    data.players = data.players.filter(p => p && p.name && p.name.trim() && p.name.trim() !== '?');
    const women = data.players.some(player => player.gender === 1);
    const men = data.players.some(player => player.gender !== 1);
    data.meta ??= {};
    data.meta.playerDatabase = women ? (men ? 'both' : 'women') : (men ? 'men' : null);
    if (Array.isArray(data.staff)) {
      data.staff = data.staff.filter(s => s && s.name && s.name.trim() && s.name.trim() !== '?');
    }

    return data;
  } catch (err) {
    console.error('Error reading dump.json:', err.message);
    throw err;
  }
}

function formatScanError(stdout, stderr) {
  const output = `${stdout}\n${stderr}`;
  if (/\bfm\.exe draait, maar is niet te openen \(toegang geweigerd\b/i.test(output)) {
    return 'ตรวจพบ FM27 แต่ Windows ปฏิเสธการเข้าถึง กรุณาปิดเกมแล้วเปิดใหม่แบบปกติ (ไม่ใช้ Run as administrator) จากนั้นโหลดเซฟและลองสแกนอีกครั้ง';
  }
  if (/\bfm\.exe draait niet\b/i.test(output)) {
    return 'ยังไม่ได้เปิด FM27 กรุณาเปิดเกมและโหลดเซฟ แล้วกดโหลดข้อมูลเกมอีกครั้ง';
  }

  return 'สแกนข้อมูลเกมไม่สำเร็จ กรุณาตรวจว่าเปิด FM27 และโหลดเซฟแล้ว จากนั้นลองโหลดข้อมูลเกมอีกครั้ง';
}

/**
 * Executes a scan using the external C# scanner
 */
async function runScan(database = 'men') {
  if (!['men', 'women', 'both'].includes(database)) {
    return { ok: false, error: 'ตัวเลือกฐานนักเตะไม่ถูกต้อง' };
  }
  if (scanning) return { ok: false, error: 'กำลังโหลดข้อมูลเกมอยู่ กรุณารอให้เสร็จก่อน' };
  scanning = true;
  const config = JSON.stringify({ db: database });
  let previous;
  let written = false;
  try {
    fs.mkdirSync(DUMP_DIR, { recursive: true });
    try {
      previous = fs.readFileSync(SCAN_CONFIG);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    fs.writeFileSync(SCAN_CONFIG, config);
    written = true;
    return await scanGame(database);
  } catch (error) {
    logScanFailure('scan_config', failureReason(error), 0);
    return { ok: false, error: 'ตั้งค่าฐานนักเตะสำหรับสแกนไม่สำเร็จ กรุณาลองโหลดข้อมูลเกมอีกครั้ง' };
  } finally {
    try {
      if (written && fs.readFileSync(SCAN_CONFIG, 'utf8') === config) {
        if (previous === undefined) fs.unlinkSync(SCAN_CONFIG);
        else fs.writeFileSync(SCAN_CONFIG, previous);
      }
    } catch (error) {
      logScanFailure('scan_config_restore', failureReason(error), 0);
    } finally {
      scanning = false;
    }
  }
}

function scanGame(database) {
  return new Promise((resolve) => {
    if (!fs.existsSync(SCANNER_EXE)) {
      logScanFailure('scanner', 'EXECUTABLE_MISSING', 0);
      return resolve({
        ok: false,
        error: `ไม่พบตัวสแกนที่: ${SCANNER_EXE}`
      });
    }

    const start = Date.now();
    let stdout = '';
    let stderr = '';
    let startFailed = false;
    const previousDumpTime = fs.existsSync(DUMP_FILE) ? fs.statSync(DUMP_FILE).mtimeMs : null;

    const child = spawn(SCANNER_EXE, ['scan'], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });

    child.on('error', (err) => {
      startFailed = true;
      logScanFailure('scanner_start', failureReason(err), Date.now() - start);
      console.error('Scanner could not start:', err.message);
      resolve({
        ok: false,
        error: 'เปิดตัวสแกนไม่สำเร็จ กรุณาปิดแล้วเปิด Tracker ใหม่ จากนั้นลองโหลดข้อมูลเกมอีกครั้ง'
      });
    });

    child.on('close', (code) => {
      if (startFailed) return;
      const elapsed = Date.now() - start;
      if (code !== 0) {
        logScanFailure('scanner_exit', 'NONZERO_EXIT', elapsed, code);
        console.error('Scanner failed:', code, stderr.trim(), stdout.trim());
        return resolve({
          ok: false,
          code,
          error: formatScanError(stdout, stderr),
          elapsed
        });
      }

      // Check if dump was updated
      try {
        const dump = fs.existsSync(DUMP_FILE) && fs.statSync(DUMP_FILE).mtimeMs !== previousDumpTime
          ? getLatestDump() : null;
        if (!dump) {
          logScanFailure('dump_read', 'MISSING_DUMP', elapsed);
          return resolve({ ok: false, error: 'สแกนเสร็จแล้ว แต่เปิดไฟล์ผลสแกนไม่ได้ กรุณาลองโหลดข้อมูลเกมอีกครั้ง', elapsed });
        }
        const loadedDatabase = dump.meta.playerDatabase;
        if (!loadedDatabase || (database !== 'both' && loadedDatabase !== database)) {
          logScanFailure('dump_read', 'DATABASE_MISMATCH', elapsed);
          return resolve({ ok: false, error: 'ไม่พบนักเตะในฐานที่เลือก กรุณาตรวจฐานข้อมูลที่เปิดในเซฟ แล้วลองโหลดอีกครั้ง', elapsed });
        }
        resolve({
          ok: true,
          dump,
          elapsed,
          meta: dump?.meta || null,
          playersCount: dump?.players?.length || 0,
          staffCount: dump?.staff?.length || 0
        });
      } catch (err) {
        logScanFailure('dump_read', failureReason(err), elapsed);
        resolve({
          ok: false,
          error: 'สแกนเสร็จแล้ว แต่เปิดไฟล์ผลสแกนไม่ได้ กรุณาลองโหลดข้อมูลเกมอีกครั้ง',
          elapsed
        });
      }
    });
  });
}

module.exports = {
  getScannerStatus,
  getLatestDump,
  runScan,
  formatScanError,
  normalizeGameDate,
  SCANNER_EXE,
  DUMP_FILE
};
