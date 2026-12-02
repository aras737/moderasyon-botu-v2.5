'use strict';
const fs = require('node:fs');
const path = require('node:path');

const dir = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
const file = path.join(dir, 'storage.json');
const UNSAFE_KEY = /^(?:__proto__|constructor|prototype)$/;

let state = emptyState();
let queue = Promise.resolve();
let driver = null;
let backend = 'file';
let durable = process.env.DATA_DIR_DURABLE === 'true';
const dirty = new Set();

function emptyState() {
  return { version: 3, guilds: Object.create(null) };
}
function isSafeKey(key) {
  return typeof key === 'string' && key.length > 0 && key.length <= 120 && !UNSAFE_KEY.test(key);
}
function strip(obj) {
  const out = Object.create(null);
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  for (const [key, value] of Object.entries(obj)) if (isSafeKey(key)) out[key] = value;
  return out;
}
function rehydrate(parsed) {
  const next = emptyState();
  const guilds = parsed && parsed.guilds && typeof parsed.guilds === 'object' ? parsed.guilds : {};
  for (const [id, data] of Object.entries(guilds)) {
    if (!isSafeKey(id) || !data || typeof data !== 'object') continue;
    next.guilds[id] = {
      settings: strip(data.settings),
      cases: Array.isArray(data.cases) ? data.cases.filter(row => row && typeof row === 'object').slice(-2000) : [],
      tickets: strip(data.tickets),
      tempRooms: strip(data.tempRooms)
    };
  }
  return next;
}
function loadFile() {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (!fs.existsSync(file)) return;
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!parsed || typeof parsed !== 'object' || !parsed.guilds || typeof parsed.guilds !== 'object') {
    throw new Error('Beklenen guilds alanı bulunamadı.');
  }
  state = rehydrate(parsed);
}
function guild(id) {
  const key = String(id ?? '');
  if (!isSafeKey(key)) throw new Error('Geçersiz kayıt anahtarı.');
  if (!Object.prototype.hasOwnProperty.call(state.guilds, key)) {
    state.guilds[key] = { settings: Object.create(null), cases: [], tickets: Object.create(null), tempRooms: Object.create(null) };
  }
  return state.guilds[key];
}
function touch(id) {
  dirty.add(String(id));
  return schedule();
}
async function writeFile() {
  await fs.promises.mkdir(dir, { recursive: true, mode: 0o700 });
  const tmp = file + '.' + process.pid + '.tmp';
  await fs.promises.writeFile(tmp, JSON.stringify(state, null, 2), { mode: 0o600 });
  await fs.promises.rename(tmp, file);
}
async function persist() {
  const ids = [...dirty];
  dirty.clear();
  try { await writeFile(); }
  catch (error) { console.error('[MARVEX] Dosyaya yazılamadı:', error.message); }
  if (!driver) return;
  try {
    for (const id of ids) {
      if (!Object.prototype.hasOwnProperty.call(state.guilds, id)) continue;
      await driver.saveGuild(id, state.guilds[id]);
    }
  } catch (error) {
    for (const id of ids) dirty.add(id);
    console.error('[MARVEX] Kalıcı yazma başarısız:', error.message);
    throw error;
  }
}
function schedule() {
  queue = queue.catch(() => {}).then(persist);
  return queue;
}
function get(id, key, fallback = null) {
  const value = guild(id).settings[key];
  return value === undefined ? fallback : value;
}
function getAll(id) { return guild(id); }
function set(id, key, value) {
  if (!isSafeKey(String(key))) throw new Error('Geçersiz ayar anahtarı.');
  guild(id).settings[key] = value;
  return touch(id);
}
function patch(id, values) {
  const target = guild(id).settings;
  for (const [key, value] of Object.entries(values || {})) if (isSafeKey(key)) target[key] = value;
  return touch(id);
}
function update(id, key, mutator) {
  if (typeof mutator !== 'function') throw new Error('Güncelleme fonksiyonu gerekli.');
  const data = guild(id);
  data.settings[key] = mutator(data.settings[key]);
  return touch(id).then(() => data.settings[key]);
}
function addCase(id, entry) {
  const data = guild(id);
  const next = data.cases.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1;
  const row = { ...entry, id: next, createdAt: new Date().toISOString() };
  data.cases.push(row);
  if (data.cases.length > 2000) data.cases.splice(0, data.cases.length - 2000);
  return touch(id).then(() => row);
}
function getCases(id, filter = {}) {
  return guild(id).cases.filter(row => Object.entries(filter).every(([key, value]) => row[key] === value)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
async function deleteCase(id, caseId, type) {
  const data = guild(id);
  const index = data.cases.findIndex(row => row.id === Number(caseId) && (!type || row.type === type));
  if (index < 0) return false;
  data.cases.splice(index, 1);
  await touch(id);
  return true;
}
async function updateCase(id, caseId, changes) {
  const row = guild(id).cases.find(item => item.id === Number(caseId));
  if (!row) return null;
  Object.assign(row, changes || {});
  await touch(id);
  return row;
}
async function flush() {
  await queue.catch(() => {});
  await schedule().catch(error => console.error('[MARVEX] Flush yazması başarısız:', error.message));
}
function getPersistence() { return { backend, durable: Boolean(durable) }; }
function sslConfig(url) {
  if (process.env.DATABASE_SSL === 'disable' || /localhost|127\.0\.0\.1/.test(url)) return false;
  return { rejectUnauthorized: process.env.DATABASE_SSL_STRICT === 'true' };
}
async function postgresDriver(url) {
  const { Pool } = require('pg');
  const pool = new Pool({ connectionString: url, max: 3, ssl: sslConfig(url), connectionTimeoutMillis: 8000 });
  pool.on('error', error => console.error('[MARVEX] PostgreSQL bağlantı hatası:', error.message));
  await pool.query(`CREATE TABLE IF NOT EXISTS marvex_guild (
    guild_id TEXT PRIMARY KEY,
    document JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  return {
    async loadAll() {
      const result = await pool.query('SELECT guild_id, document FROM marvex_guild');
      return result.rows.map(row => [row.guild_id, row.document]);
    },
    async saveGuild(id, doc) {
      await pool.query(
        `INSERT INTO marvex_guild (guild_id, document, updated_at) VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (guild_id) DO UPDATE SET document = EXCLUDED.document, updated_at = NOW()`,
        [id, JSON.stringify(doc)]
      );
    },
    async close() { await pool.end(); }
  };
}
function replaceFromRows(rows) {
  const parsed = { version: 3, guilds: {} };
  for (const [id, doc] of rows) parsed.guilds[id] = doc;
  state = rehydrate(parsed);
}
async function init() {
  if (!process.env.DATABASE_URL) {
    backend = 'file';
    durable = process.env.DATA_DIR_DURABLE === 'true';
    if (!durable) console.warn('[MARVEX] DATABASE_URL yok ve DATA_DIR_DURABLE=true değil. Dosya deposu Render ücretsiz planda yeniden başlatınca silinir.');
    return getPersistence();
  }
  try {
    driver = await postgresDriver(process.env.DATABASE_URL);
    const rows = await driver.loadAll();
    if (rows.length) replaceFromRows(rows);
    else {
      for (const [id, doc] of Object.entries(state.guilds)) await driver.saveGuild(id, doc);
    }
    backend = 'postgres';
    durable = true;
    console.log('[MARVEX] PostgreSQL hazır. Kayıt:', Object.keys(state.guilds).length);
  } catch (error) {
    driver = null;
    backend = 'file';
    durable = false;
    console.error('[MARVEX] PostgreSQL kullanılamıyor, uçucu dosya deposuna dönüldü:', error.message);
  }
  return getPersistence();
}
async function close() {
  await flush();
  if (driver?.close) await driver.close();
}
function attachDriver(next) {
  if (!next || typeof next.loadAll !== 'function' || typeof next.saveGuild !== 'function') throw new Error('Geçersiz depolama sürücüsü.');
  driver = next;
  backend = 'external';
  durable = true;
}
function debugResetMemory() {
  state = emptyState();
  dirty.clear();
}
async function loadFromDriver() {
  if (!driver) throw new Error('Sürücü yok.');
  replaceFromRows(await driver.loadAll());
}

try { loadFile(); }
catch (error) { throw new Error('MARVEX veri dosyası okunamadı: ' + error.message); }

module.exports = {
  get, set, patch, update, addCase, getCases, getAll, deleteCase, updateCase, flush,
  init, close, getPersistence, attachDriver, debugResetMemory, loadFromDriver
};
