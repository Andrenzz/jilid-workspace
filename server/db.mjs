import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const PBKDF2_ITERATIONS = 100000;
const DAY_MS = 24 * 60 * 60 * 1000;

function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, 32, 'sha256').toString('hex');
}

function ensureColumn(db, tableName, colName, alterSql) {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!columns.some((col) => col.name === colName)) {
    db.exec(alterSql);
  }
}

function mapUser(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: row.created_at,
    authProvider: row.auth_provider || 'local',
    avatarUrl: row.avatar_url || '',
  };
}

function mapReminder(row) {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    notes: row.notes || '',
    dueAt: Number(row.due_at),
    repeatRule: row.repeat_rule || 'none',
    status: row.status || 'pending',
    sendWhatsapp: Boolean(row.send_whatsapp),
    waStatus: row.wa_status || 'none',
    waError: row.wa_error || '',
    notifiedAt: row.notified_at ? Number(row.notified_at) : null,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function maskToken(token) {
  if (!token) return '';
  if (token.length <= 4) return '****';
  return `****${token.slice(-4)}`;
}

export function createStore(dbFilePath) {
  const dir = path.dirname(dbFilePath);
  fs.mkdirSync(dir, { recursive: true });

  const db = new DatabaseSync(dbFilePath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sheets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      parent_id TEXT,
      title TEXT NOT NULL,
      kind TEXT NOT NULL,
      pinned INTEGER NOT NULL DEFAULT 0,
      deleted_at INTEGER,
      payload_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      server_updated_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reminders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      due_at INTEGER NOT NULL,
      repeat_rule TEXT NOT NULL DEFAULT 'none',
      status TEXT NOT NULL DEFAULT 'pending',
      send_whatsapp INTEGER NOT NULL DEFAULT 1,
      wa_status TEXT NOT NULL DEFAULT 'none',
      wa_error TEXT NOT NULL DEFAULT '',
      notified_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS wa_settings (
      user_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 0,
      provider TEXT NOT NULL DEFAULT 'custom_webhook',
      endpoint_url TEXT NOT NULL DEFAULT '',
      api_token TEXT NOT NULL DEFAULT '',
      target_phone TEXT NOT NULL DEFAULT '',
      session_name TEXT NOT NULL DEFAULT 'default',
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sheets_user_sync
      ON sheets(user_id, server_updated_at);
    CREATE INDEX IF NOT EXISTS idx_sessions_user
      ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_reminders_due
      ON reminders(status, due_at);
    CREATE INDEX IF NOT EXISTS idx_reminders_user
      ON reminders(user_id, due_at);
  `);

  ensureColumn(db, 'users', 'google_sub', 'ALTER TABLE users ADD COLUMN google_sub TEXT');
  ensureColumn(db, 'users', 'avatar_url', "ALTER TABLE users ADD COLUMN avatar_url TEXT DEFAULT ''");
  ensureColumn(
    db,
    'users',
    'auth_provider',
    "ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'local'"
  );
  ensureColumn(
    db,
    'sessions',
    'device_name',
    "ALTER TABLE sessions ADD COLUMN device_name TEXT NOT NULL DEFAULT 'Perangkat Web'"
  );
  ensureColumn(
    db,
    'sessions',
    'last_seen_at',
    'ALTER TABLE sessions ADD COLUMN last_seen_at INTEGER NOT NULL DEFAULT 0'
  );
  db.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub ON users(google_sub) WHERE google_sub IS NOT NULL'
  );

  const stmtFindUserByEmail = db.prepare(
    'SELECT id, email, name, password_hash, salt, created_at, google_sub, avatar_url, auth_provider FROM users WHERE email = ?'
  );
  const stmtFindUserByGoogleSub = db.prepare(
    'SELECT id, email, name, password_hash, salt, created_at, google_sub, avatar_url, auth_provider FROM users WHERE google_sub = ?'
  );
  const stmtFindUserById = db.prepare(
    'SELECT id, email, name, password_hash, salt, created_at, google_sub, avatar_url, auth_provider FROM users WHERE id = ?'
  );
  const stmtInsertUser = db.prepare(
    'INSERT INTO users (id, email, name, password_hash, salt, created_at, google_sub, avatar_url, auth_provider) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const stmtUpdateUserProfile = db.prepare('UPDATE users SET name = ? WHERE id = ?');
  const stmtUpdateUserGoogleLink = db.prepare(
    'UPDATE users SET google_sub = ?, avatar_url = ?, auth_provider = ? WHERE id = ?'
  );
  const stmtUpdateUserPassword = db.prepare(
    'UPDATE users SET password_hash = ?, salt = ?, auth_provider = ? WHERE id = ?'
  );
  const stmtInsertSession = db.prepare(
    'INSERT INTO sessions (token, user_id, created_at, expires_at, device_name, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const stmtFindSession = db.prepare(
    'SELECT token, user_id, expires_at FROM sessions WHERE token = ?'
  );
  const stmtTouchSession = db.prepare('UPDATE sessions SET last_seen_at = ? WHERE token = ?');
  const stmtDeleteSession = db.prepare('DELETE FROM sessions WHERE token = ?');
  const stmtListSessions = db.prepare(
    'SELECT token, device_name, created_at, last_seen_at FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY last_seen_at DESC'
  );
  const stmtRevokeOtherSessions = db.prepare(
    'DELETE FROM sessions WHERE user_id = ? AND token != ?'
  );
  const stmtSelectSheetUpdatedAt = db.prepare(
    'SELECT updated_at FROM sheets WHERE id = ? AND user_id = ?'
  );
  const stmtUpsertSheet = db.prepare(`
    INSERT INTO sheets (
      id, user_id, parent_id, title, kind, pinned, deleted_at, payload_json, updated_at, server_updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      parent_id = excluded.parent_id,
      title = excluded.title,
      kind = excluded.kind,
      pinned = excluded.pinned,
      deleted_at = excluded.deleted_at,
      payload_json = excluded.payload_json,
      updated_at = excluded.updated_at,
      server_updated_at = excluded.server_updated_at
    WHERE sheets.user_id = excluded.user_id
  `);
  const stmtPullSheets = db.prepare(
    'SELECT payload_json, server_updated_at FROM sheets WHERE user_id = ? AND server_updated_at > ? ORDER BY server_updated_at ASC'
  );

  // Reminder statements
  const stmtListReminders = db.prepare(
    'SELECT * FROM reminders WHERE user_id = ? ORDER BY due_at ASC'
  );
  const stmtGetReminder = db.prepare('SELECT * FROM reminders WHERE id = ? AND user_id = ?');
  const stmtInsertReminder = db.prepare(`
    INSERT INTO reminders (
      id, user_id, title, notes, due_at, repeat_rule, status, send_whatsapp, wa_status, wa_error, notified_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const stmtUpdateReminder = db.prepare(`
    UPDATE reminders SET
      title = ?,
      notes = ?,
      due_at = ?,
      repeat_rule = ?,
      status = ?,
      send_whatsapp = ?,
      wa_status = ?,
      wa_error = ?,
      notified_at = ?,
      updated_at = ?
    WHERE id = ? AND user_id = ?
  `);
  const stmtDeleteReminder = db.prepare('DELETE FROM reminders WHERE id = ? AND user_id = ?');
  const stmtGetDueReminders = db.prepare(
    "SELECT * FROM reminders WHERE status = 'pending' AND due_at <= ? ORDER BY due_at ASC"
  );
  const stmtMarkNotified = db.prepare(`
    UPDATE reminders SET
      status = ?,
      due_at = ?,
      wa_status = ?,
      wa_error = ?,
      notified_at = ?,
      updated_at = ?
    WHERE id = ?
  `);

  // WhatsApp settings statements
  const stmtGetWaSettings = db.prepare('SELECT * FROM wa_settings WHERE user_id = ?');
  const stmtUpsertWaSettings = db.prepare(`
    INSERT INTO wa_settings (
      user_id, enabled, provider, endpoint_url, api_token, target_phone, session_name, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      enabled = excluded.enabled,
      provider = excluded.provider,
      endpoint_url = excluded.endpoint_url,
      api_token = excluded.api_token,
      target_phone = excluded.target_phone,
      session_name = excluded.session_name,
      updated_at = excluded.updated_at
  `);

  function createSessionForUser(userId, deviceName) {
    const now = Date.now();
    const token = crypto.randomBytes(32).toString('hex');
    const cleanDevice = String(deviceName || 'Perangkat Web').slice(0, 80);
    stmtInsertSession.run(token, userId, now, now + SESSION_TTL_MS, cleanDevice, now);
    return token;
  }

  function registerUser({ email, name, password, deviceName }) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(name || '').trim();
    const rawPassword = String(password || '');

    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      return { ok: false, status: 400, error: 'Alamat email tidak valid.' };
    }
    if (cleanName.length < 2) {
      return { ok: false, status: 400, error: 'Nama minimal 2 karakter.' };
    }
    if (rawPassword.length < 6) {
      return { ok: false, status: 400, error: 'Kata sandi minimal 6 karakter.' };
    }
    if (stmtFindUserByEmail.get(normalizedEmail)) {
      return { ok: false, status: 409, error: 'Email sudah terdaftar.' };
    }

    const now = Date.now();
    const userId = crypto.randomUUID();
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(rawPassword, salt);
    stmtInsertUser.run(userId, normalizedEmail, cleanName, passwordHash, salt, now, null, '', 'local');

    const token = createSessionForUser(userId, deviceName);
    const user = mapUser(stmtFindUserById.get(userId));
    return { ok: true, token, user };
  }

  function loginUser({ email, password, deviceName }) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');
    const row = stmtFindUserByEmail.get(normalizedEmail);
    if (!row) {
      return { ok: false, status: 401, error: 'Email atau kata sandi salah.' };
    }
    if (!row.password_hash || !row.salt) {
      return {
        ok: false,
        status: 401,
        error: 'Akun ini memakai masuk Google. Masuk lewat Google lalu atur kata sandi di menu Profil.',
      };
    }

    const expectedBuf = Buffer.from(row.password_hash, 'hex');
    const actualBuf = Buffer.from(hashPassword(rawPassword, row.salt), 'hex');
    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
      return { ok: false, status: 401, error: 'Email atau kata sandi salah.' };
    }

    const token = createSessionForUser(row.id, deviceName);
    return { ok: true, token, user: mapUser(row) };
  }

  function upsertGoogleUser({ sub, email, name, avatarUrl, deviceName }) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const cleanSub = String(sub || '').trim();
    const cleanName = String(name || normalizedEmail.split('@')[0] || 'Pengguna Google').trim();
    const cleanAvatar = String(avatarUrl || '').trim();

    if (!cleanSub || !normalizedEmail) {
      return { ok: false, status: 400, error: 'Token Google tidak berisi identitas lengkap.' };
    }

    let row = stmtFindUserByGoogleSub.get(cleanSub);
    let isNewUser = false;

    if (!row) {
      const existingByEmail = stmtFindUserByEmail.get(normalizedEmail);
      if (existingByEmail) {
        const nextProvider = existingByEmail.password_hash ? 'both' : 'google';
        stmtUpdateUserGoogleLink.run(cleanSub, cleanAvatar, nextProvider, existingByEmail.id);
        row = stmtFindUserById.get(existingByEmail.id);
      } else {
        isNewUser = true;
        const now = Date.now();
        const userId = crypto.randomUUID();
        stmtInsertUser.run(userId, normalizedEmail, cleanName, '', '', now, cleanSub, cleanAvatar, 'google');
        row = stmtFindUserById.get(userId);
      }
    }

    const token = createSessionForUser(row.id, deviceName);
    return { ok: true, token, user: mapUser(row), isNewUser };
  }

  function updateProfile(userId, { name }) {
    const cleanName = String(name || '').trim();
    if (cleanName.length < 2) {
      return { ok: false, status: 400, error: 'Nama minimal 2 karakter.' };
    }
    stmtUpdateUserProfile.run(cleanName, userId);
    const updated = stmtFindUserById.get(userId);
    return { ok: true, user: mapUser(updated) };
  }

  function changePassword(userId, { currentPassword, newPassword }) {
    const row = stmtFindUserById.get(userId);
    if (!row) return { ok: false, status: 404, error: 'Akun tidak ditemukan.' };

    const nextPass = String(newPassword || '');
    if (nextPass.length < 6) {
      return { ok: false, status: 400, error: 'Kata sandi baru minimal 6 karakter.' };
    }

    if (row.password_hash && row.salt) {
      const expectedBuf = Buffer.from(row.password_hash, 'hex');
      const actualBuf = Buffer.from(hashPassword(String(currentPassword || ''), row.salt), 'hex');
      if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
        return { ok: false, status: 401, error: 'Kata sandi saat ini salah.' };
      }
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(nextPass, salt);
    const nextProvider = row.google_sub ? 'both' : 'local';
    stmtUpdateUserPassword.run(passwordHash, salt, nextProvider, userId);

    return { ok: true, user: mapUser(stmtFindUserById.get(userId)) };
  }

  function authenticate(token) {
    if (!token) return null;
    const sess = stmtFindSession.get(token);
    if (!sess) return null;
    const now = Date.now();
    if (sess.expires_at < now) {
      stmtDeleteSession.run(token);
      return null;
    }
    stmtTouchSession.run(now, token);
    const user = stmtFindUserById.get(sess.user_id);
    if (!user) return null;
    return mapUser(user);
  }

  function listSessions(userId, currentToken) {
    const rows = stmtListSessions.all(userId, Date.now());
    return rows.map((row) => ({
      tokenPrefix: `${row.token.slice(0, 6)}...${row.token.slice(-4)}`,
      isCurrent: row.token === currentToken,
      deviceName: row.device_name || 'Perangkat Web',
      createdAt: row.created_at,
      lastSeenAt: row.last_seen_at || row.created_at,
    }));
  }

  function revokeOtherSessions(userId, currentToken) {
    stmtRevokeOtherSessions.run(userId, currentToken);
  }

  function logout(token) {
    if (token) stmtDeleteSession.run(token);
  }

  function pushSheets(userId, items) {
    const serverTime = Date.now();
    const accepted = [];
    const conflicts = [];
    let stamp = serverTime;

    for (const item of items) {
      if (!item || typeof item.id !== 'string' || !item.id.trim()) continue;
      const existing = stmtSelectSheetUpdatedAt.get(item.id, userId);
      const clientUpdatedAt = Number(item.updatedAt) || serverTime;
      if (existing && Number(existing.updated_at) > clientUpdatedAt) {
        conflicts.push(item.id);
        continue;
      }

      const normalized = {
        ...item,
        updatedAt: clientUpdatedAt,
        serverUpdatedAt: stamp,
      };
      stmtUpsertSheet.run(
        normalized.id,
        userId,
        normalized.parentId ?? null,
        String(normalized.title ?? 'Tanpa Judul'),
        normalized.kind === 'database' ? 'database' : 'doc',
        normalized.pinned ? 1 : 0,
        normalized.deletedAt ?? null,
        JSON.stringify(normalized),
        clientUpdatedAt,
        stamp
      );
      accepted.push(normalized);
      stamp += 1;
    }

    return { serverTime: Math.max(serverTime, stamp - 1), accepted, conflicts };
  }

  function pullSheets(userId, since = 0) {
    const rows = stmtPullSheets.all(userId, Number(since) || 0);
    const items = rows.map((row) => {
      const parsed = JSON.parse(row.payload_json);
      return { ...parsed, serverUpdatedAt: row.server_updated_at };
    });
    const maxStamp = rows.reduce(
      (max, row) => Math.max(max, Number(row.server_updated_at) || 0),
      Number(since) || 0
    );
    return {
      serverTime: Math.max(Date.now(), maxStamp),
      items,
    };
  }

  function listReminders(userId) {
    return stmtListReminders.all(userId).map(mapReminder);
  }

  function getReminder(userId, id) {
    const row = stmtGetReminder.get(id, userId);
    return row ? mapReminder(row) : null;
  }

  function createReminder(userId, payload) {
    const title = String(payload.title || '').trim();
    const notes = String(payload.notes || '').trim();
    const dueAt = Number(payload.dueAt);
    const repeatRule = ['none', 'daily', 'weekly'].includes(payload.repeatRule)
      ? payload.repeatRule
      : 'none';
    const sendWhatsapp = payload.sendWhatsapp !== false;

    if (!title) {
      return { ok: false, status: 400, error: 'Judul tugas wajib diisi.' };
    }
    if (!Number.isFinite(dueAt) || dueAt <= 0) {
      return { ok: false, status: 400, error: 'Waktu pengingat tidak valid.' };
    }

    const now = Date.now();
    const id = payload.id && typeof payload.id === 'string' ? payload.id : `rem_${crypto.randomUUID().slice(0, 8)}`;
    const waStatus = sendWhatsapp ? 'pending' : 'none';

    stmtInsertReminder.run(
      id,
      userId,
      title,
      notes,
      dueAt,
      repeatRule,
      'pending',
      sendWhatsapp ? 1 : 0,
      waStatus,
      '',
      null,
      now,
      now
    );

    return { ok: true, reminder: getReminder(userId, id) };
  }

  function updateReminder(userId, id, patch) {
    const existing = stmtGetReminder.get(id, userId);
    if (!existing) {
      return { ok: false, status: 404, error: 'Pengingat tidak ditemukan.' };
    }

    const nextTitle = patch.title !== undefined ? String(patch.title).trim() : existing.title;
    const nextNotes = patch.notes !== undefined ? String(patch.notes).trim() : existing.notes;
    const nextDueAt = patch.dueAt !== undefined ? Number(patch.dueAt) : Number(existing.due_at);
    const nextRepeat =
      patch.repeatRule && ['none', 'daily', 'weekly'].includes(patch.repeatRule)
        ? patch.repeatRule
        : existing.repeat_rule;
    const nextStatus =
      patch.status && ['pending', 'notified', 'done'].includes(patch.status)
        ? patch.status
        : existing.status;
    const nextSendWa =
      patch.sendWhatsapp !== undefined ? (patch.sendWhatsapp ? 1 : 0) : existing.send_whatsapp;
    const nextWaStatus =
      patch.waStatus !== undefined
        ? patch.waStatus
        : nextStatus === 'pending' && nextSendWa
        ? 'pending'
        : existing.wa_status;
    const nextWaError = patch.waError !== undefined ? String(patch.waError) : existing.wa_error;
    const nextNotifiedAt =
      patch.notifiedAt !== undefined ? patch.notifiedAt : existing.notified_at;
    const now = Date.now();

    stmtUpdateReminder.run(
      nextTitle || 'Tugas Tanpa Judul',
      nextNotes,
      nextDueAt,
      nextRepeat,
      nextStatus,
      nextSendWa,
      nextWaStatus,
      nextWaError,
      nextNotifiedAt,
      now,
      id,
      userId
    );

    return { ok: true, reminder: getReminder(userId, id) };
  }

  function deleteReminder(userId, id) {
    stmtDeleteReminder.run(id, userId);
  }

  function getDueReminders(nowMs) {
    return stmtGetDueReminders.all(nowMs).map(mapReminder);
  }

  function markReminderTriggered(reminder, { waStatus, waError, nowMs }) {
    let nextStatus = 'notified';
    let nextDueAt = reminder.dueAt;
    if (reminder.repeatRule === 'daily') {
      nextStatus = 'pending';
      nextDueAt = reminder.dueAt + DAY_MS;
    } else if (reminder.repeatRule === 'weekly') {
      nextStatus = 'pending';
      nextDueAt = reminder.dueAt + 7 * DAY_MS;
    }

    stmtMarkNotified.run(
      nextStatus,
      nextDueAt,
      waStatus,
      waError || '',
      nowMs,
      nowMs,
      reminder.id
    );
    return getReminder(reminder.userId, reminder.id);
  }

  function getWaSettings(userId, { includeRawToken = false } = {}) {
    const row = stmtGetWaSettings.get(userId);
    if (!row) {
      return {
        enabled: false,
        provider: 'custom_webhook',
        endpointUrl: '',
        hasToken: false,
        maskedToken: '',
        ...(includeRawToken ? { apiToken: '' } : {}),
        targetPhone: '',
        sessionName: 'default',
        updatedAt: 0,
      };
    }

    return {
      enabled: Boolean(row.enabled),
      provider: row.provider || 'custom_webhook',
      endpointUrl: row.endpoint_url || '',
      hasToken: Boolean(row.api_token),
      maskedToken: maskToken(row.api_token),
      ...(includeRawToken ? { apiToken: row.api_token || '' } : {}),
      targetPhone: row.target_phone || '',
      sessionName: row.session_name || 'default',
      updatedAt: Number(row.updated_at || 0),
    };
  }

  function saveWaSettings(userId, payload) {
    const existing = stmtGetWaSettings.get(userId);
    const provider = ['fonnte', 'waha', 'meta_cloud', 'custom_webhook'].includes(payload.provider)
      ? payload.provider
      : 'custom_webhook';
    const enabled = Boolean(payload.enabled);
    const endpointUrl = String(payload.endpointUrl || '').trim();
    const targetPhone = String(payload.targetPhone || '').trim();
    const sessionName = String(payload.sessionName || 'default').trim() || 'default';

    let nextToken = existing ? existing.api_token : '';
    if (payload.clearToken) {
      nextToken = '';
    } else if (typeof payload.apiToken === 'string' && payload.apiToken.trim()) {
      nextToken = payload.apiToken.trim();
    }

    const now = Date.now();
    stmtUpsertWaSettings.run(
      userId,
      enabled ? 1 : 0,
      provider,
      endpointUrl,
      nextToken,
      targetPhone,
      sessionName,
      now
    );

    return getWaSettings(userId, { includeRawToken: false });
  }

  return {
    registerUser,
    loginUser,
    upsertGoogleUser,
    updateProfile,
    changePassword,
    authenticate,
    listSessions,
    revokeOtherSessions,
    logout,
    pushSheets,
    pullSheets,
    listReminders,
    getReminder,
    createReminder,
    updateReminder,
    deleteReminder,
    getDueReminders,
    markReminderTriggered,
    getWaSettings,
    saveWaSettings,
    close() {
      db.close();
    },
  };
}
