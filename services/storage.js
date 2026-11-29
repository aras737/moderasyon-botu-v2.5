/**
 * MARVEX — JSON tabanlı kalıcı ayar deposu.
 *
 * - Veriler DATA_DIR/storage.json içinde tutulur (Render'da kalıcı disk için
 *   DATA_DIR=/var/data ayarlanır; yoksa ./data kullanılır).
 * - Yazma işlemleri kuyruğa alınıp küçük partiler hâlinde diske yazılır;
 *   flushQueuedLogs() bekleyen kayıtları anında zorlar.
 * - Bu modül discord.js'e bağımlı değildir; bağımsız test edilebilir.
 */
const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = process.env.DATA_DIR
    ? path.resolve(process.env.DATA_DIR)
    : path.join(__dirname, '..', 'data');
const STORAGE_FILE = path.join(DATA_DIR, 'storage.json');

const FLUSH_INTERVAL_MS = 2000;
const MAX_QUEUED_WRITES = 50;

let store = { guilds: {} };
let loaded = false;
let pendingGuilds = new Set();
let flushTimer = null;

function loadFromDisk() {
    if (loaded) return;

    try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        if (fs.existsSync(STORAGE_FILE)) {
            const raw = fs.readFileSync(STORAGE_FILE, 'utf8');
            const parsed = JSON.parse(raw);
            store = {
                guilds: parsed && typeof parsed.guilds === 'object' && parsed.guilds !== null
                    ? parsed.guilds
                    : {}
            };
        }
    } catch (error) {
        console.error('❌ [STORAGE] storage.json okunamadı; boş depo ile devam ediliyor:', error.message);
        store = { guilds: {} };
    }

    loaded = true;
}

function writeNow() {
    try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        const tempFile = STORAGE_FILE + '.tmp';
        fs.writeFileSync(tempFile, JSON.stringify(store, null, 2), 'utf8');
        fs.renameSync(tempFile, STORAGE_FILE);
        pendingGuilds.clear();
    } catch (error) {
        console.error('❌ [STORAGE] storage.json yazılamadı:', error.message);
        throw error;
    }
}

function scheduleFlush() {
    if (pendingGuilds.size >= MAX_QUEUED_WRITES) {
        writeNow();
        if (flushTimer) {
            clearInterval(flushTimer);
            flushTimer = null;
        }
        return;
    }

    if (!flushTimer) {
        flushTimer = setInterval(() => {
            if (pendingGuilds.size === 0) return;
            try {
                writeNow();
            } finally {
                if (flushTimer) {
                    clearInterval(flushTimer);
                    flushTimer = null;
                }
            }
        }, FLUSH_INTERVAL_MS);
        flushTimer.unref?.();
    }
}

function ensureGuild(guildId) {
    loadFromDisk();
    if (!store.guilds[guildId]) store.guilds[guildId] = { settings: {} };
    if (!store.guilds[guildId].settings) store.guilds[guildId].settings = {};
    return store.guilds[guildId];
}

/**
 * Sunucu için tek bir ayarı okur.
 * @param {string} guildId
 * @param {string} key
 * @param {*} [defaultValue]
 */
function getGuildSetting(guildId, key, defaultValue = null) {
    if (!guildId || !key) return defaultValue;
    loadFromDisk();
    const settings = store.guilds[guildId]?.settings;
    if (!settings || !(key in settings)) return defaultValue;
    return settings[key];
}

/**
 * Sunucu için tek bir ayarı yazar (kuyruklu).
 * @param {string} guildId
 * @param {string} key
 * @param {*} value
 */
function setGuildSetting(guildId, key, value) {
    if (!guildId || !key) return;
    const guild = ensureGuild(guildId);
    guild.settings[key] = value;
    pendingGuilds.add(guildId);
    scheduleFlush();
}

/**
 * Sunucunun tüm ayarlarını döndürür.
 * @param {string} guildId
 */
function getGuildSettings(guildId) {
    loadFromDisk();
    return store.guilds[guildId]?.settings || {};
}

/**
 * Sunucunun tüm kaydını siler (kuyruklu).
 * @param {string} guildId
 */
function deleteGuild(guildId) {
    if (!guildId) return;
    loadFromDisk();
    if (store.guilds[guildId]) {
        delete store.guilds[guildId];
        pendingGuilds.add(guildId);
        scheduleFlush();
    }
}

/**
 * Sunucuya özel veri (ticket kayıtları vb.) saklar/okur.
 * Ayarlardan ayrı tutulur; /datastore komutuyla yönetilir.
 */
function getGuildData(guildId, key, defaultValue = null) {
    if (!guildId || !key) return defaultValue;
    loadFromDisk();
    const data = store.guilds[guildId]?.data;
    if (!data || !(key in data)) return defaultValue;
    return data[key];
}

function setGuildData(guildId, key, value) {
    if (!guildId || !key) return;
    const guild = ensureGuild(guildId);
    if (!guild.data) guild.data = {};
    guild.data[key] = value;
    pendingGuilds.add(guildId);
    scheduleFlush();
}

/**
 * Bekleyen tüm yazmaları diske zorlar. Kapanış anında çağrılır.
 * @returns {number} Yazılan bekleyen sunucu sayısı
 */
function flushQueuedLogs() {
    loadFromDisk();
    if (pendingGuilds.size === 0) return 0;
    const count = pendingGuilds.size;
    writeNow();
    return count;
}

module.exports = {
    getGuildSetting,
    setGuildSetting,
    getGuildSettings,
    deleteGuild,
    getGuildData,
    setGuildData,
    flushQueuedLogs,
    STORAGE_FILE
};
