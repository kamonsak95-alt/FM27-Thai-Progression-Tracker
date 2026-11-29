const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const stores = new WeakMap();
const loadedRounds = new WeakMap();

function databasePath(jsonPath) {
  const { dir, name } = path.parse(jsonPath);
  return path.join(dir, name + '.sqlite');
}

function transaction(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const value = work();
    db.exec('COMMIT');
    return value;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function readLegacy(jsonPath) {
  if (!fs.existsSync(jsonPath)) return { careers: [], snapshots: [] };
  const store = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  if (!Array.isArray(store.snapshots) || (store.careers != null && !Array.isArray(store.careers))) {
    throw new Error('Unexpected legacy history format');
  }
  return store;
}

function roundMetadata(round) {
  const metadata = {};
  for (const key of Object.keys(round)) {
    if (key !== 'players') metadata[key] = round[key];
  }
  return JSON.stringify(metadata);
}

function openHistory(jsonPath) {
  const db = new DatabaseSync(databasePath(jsonPath));
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    transaction(db, () => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS history_state (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          careers TEXT NOT NULL,
          revision INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS history_rounds (
          row_id INTEGER PRIMARY KEY AUTOINCREMENT,
          metadata TEXT NOT NULL,
          payload TEXT
        );
      `);
      if (db.prepare('SELECT id FROM history_state WHERE id = 1').get()) return;

      const legacy = readLegacy(jsonPath);
      const insert = db.prepare('INSERT INTO history_rounds (metadata, payload) VALUES (?, ?)');
      const read = db.prepare('SELECT metadata, payload FROM history_rounds WHERE row_id = ?');
      for (const round of legacy.snapshots) {
        const metadata = roundMetadata(round);
        const payload = round.players === undefined ? null : JSON.stringify(round.players);
        const { lastInsertRowid } = insert.run(metadata, payload);
        const verified = read.get(lastInsertRowid);
        if (verified.metadata !== metadata || verified.payload !== payload) throw new Error('History migration verification failed');
      }
      const { count } = db.prepare('SELECT count(*) AS count FROM history_rounds').get();
      if (count !== legacy.snapshots.length) throw new Error('History migration round count mismatch');
      db.prepare('INSERT INTO history_state VALUES (1, ?, 0)').run(JSON.stringify(legacy.careers ?? []));
    });
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

function loadSqliteHistory(jsonPath) {
  const db = openHistory(jsonPath);
  try {
    db.exec('BEGIN');
    const state = db.prepare('SELECT careers, revision FROM history_state WHERE id = 1').get();
    const rows = db.prepare('SELECT row_id, metadata FROM history_rounds ORDER BY row_id').all();
    db.exec('COMMIT');
    const snapshots = rows.map(({ row_id, metadata }) => {
      const snapshot = JSON.parse(metadata);
      const record = { rowId: row_id, metadata, changed: false };
      loadedRounds.set(snapshot, record);
      let players;
      let loaded = false;
      Object.defineProperty(snapshot, 'players', {
        enumerable: true,
        get() {
          if (!loaded) {
            const connection = new DatabaseSync(databasePath(jsonPath), { readOnly: true });
            try {
              const row = connection.prepare('SELECT payload FROM history_rounds WHERE row_id = ?').get(row_id);
              players = row?.payload == null ? undefined : JSON.parse(row.payload);
              loaded = true;
            } finally { connection.close(); }
          }
          return players;
        },
        set(value) {
          players = value;
          loaded = true;
          record.changed = true;
        }
      });
      return snapshot;
    });
    snapshots.sort((a, b) => a.gameDate.localeCompare(b.gameDate));
    const store = { careers: JSON.parse(state.careers), snapshots };
    stores.set(store, { revision: state.revision, careers: state.careers, rows: rows.map(row => row.row_id) });
    return store;
  } finally { db.close(); }
}

function saveSqliteHistory(jsonPath, store) {
  const original = stores.get(store);
  if (!original) throw new Error('History was not loaded from SQLite');
  const careers = JSON.stringify(store.careers);
  const rounds = store.snapshots.map(snapshot => ({ snapshot, record: loadedRounds.get(snapshot), metadata: roundMetadata(snapshot) }));
  const retained = new Set(rounds.map(round => round.record?.rowId));
  const deleted = original.rows.filter(id => !retained.has(id));
  const changed = rounds.filter(round => !round.record || round.record.changed || round.record.metadata !== round.metadata);
  if (!changed.length && !deleted.length && careers === original.careers) return true;

  const db = openHistory(jsonPath);
  try {
    const updates = transaction(db, () => {
      const revision = db.prepare('UPDATE history_state SET careers = ?, revision = revision + 1 WHERE id = 1 AND revision = ?');
      if (!revision.run(careers, original.revision).changes) throw new Error('History changed in another process');
      const remove = db.prepare('DELETE FROM history_rounds WHERE row_id = ?');
      const insert = db.prepare('INSERT INTO history_rounds (metadata, payload) VALUES (?, ?)');
      const updateMeta = db.prepare('UPDATE history_rounds SET metadata = ? WHERE row_id = ?');
      const update = db.prepare('UPDATE history_rounds SET metadata = ?, payload = ? WHERE row_id = ?');
      const records = changed.map(({ snapshot, record, metadata }) => {
        if (record && !record.changed) {
          updateMeta.run(metadata, record.rowId);
          return { snapshot, record, rowId: record.rowId, metadata };
        }
        const payload = snapshot.players === undefined ? null : JSON.stringify(snapshot.players);
        if (record) {
          update.run(metadata, payload, record.rowId);
          return { snapshot, record, rowId: record.rowId, metadata };
        }
        return { snapshot, record, rowId: Number(insert.run(metadata, payload).lastInsertRowid), metadata };
      });
      for (const id of deleted) remove.run(id);
      return records;
    });
    for (const { snapshot, record, rowId, metadata } of updates) {
      const current = record || { rowId };
      Object.assign(current, { metadata, changed: false });
      loadedRounds.set(snapshot, current);
    }
    Object.assign(original, { careers, revision: original.revision + 1, rows: store.snapshots.map(round => loadedRounds.get(round).rowId) });
    return true;
  } finally { db.close(); }
}

module.exports = { loadSqliteHistory, saveSqliteHistory };
