import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createStore } from './db.mjs';
import { sendWhatsAppMessage } from './whatsapp.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_BODY_BYTES = 2 * 1024 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function readPackageVersion() {
  try {
    const pkgPath = path.join(__dirname, '..', 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
    return pkg.version || '1.0.0';
  } catch {
    return '1.0.0';
  }
}

function readVersionInfo(distDir) {
  const candidates = [
    path.join(distDir, 'version.json'),
    path.join(__dirname, '..', 'public', 'version.json'),
  ];
  for (const target of candidates) {
    try {
      const parsed = JSON.parse(fs.readFileSync(target, 'utf-8'));
      if (parsed && parsed.version) {
        return parsed;
      }
    } catch {
      // Ignore missing or unreadable version.json candidate.
    }
  }
  return {};
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function setCorsHeaders(req, res) {
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Ukuran permintaan melebihi batas 2MB.'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf-8')));
      } catch {
        reject(Object.assign(new Error('Format JSON tidak valid.'), { status: 400 }));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
}

function summarizeDeviceName(req, bodyDevice) {
  if (bodyDevice && typeof bodyDevice === 'string') return bodyDevice.trim().slice(0, 80);
  const ua = String(req.headers['user-agent'] || '');
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad/i.test(ua)) return 'iOS';
  if (/Electron/i.test(ua)) return 'Laptop Desktop';
  if (/Windows/i.test(ua)) return 'Browser Windows';
  if (/Mac/i.test(ua)) return 'Browser macOS';
  if (/Linux/i.test(ua)) return 'Browser Linux';
  return 'Perangkat Web';
}

function serveStaticFile(distDir, reqPath, res) {
  if (!distDir || !fs.existsSync(distDir)) return false;

  const cleanRel = decodeURIComponent(reqPath.split('?')[0]).replace(/^\/+/, '');
  const candidate = path.resolve(distDir, cleanRel || 'index.html');
  if (!candidate.startsWith(path.resolve(distDir))) {
    return false;
  }

  let filePath = candidate;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    if (path.extname(cleanRel)) return false;
    filePath = path.join(distDir, 'index.html');
  }
  if (!fs.existsSync(filePath)) return false;

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
  return true;
}

async function verifyGoogleIdToken(idToken, expectedClientId) {
  const res = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.sub) {
    throw new Error('Token Google tidak valid atau sudah kedaluwarsa.');
  }
  if (data.aud !== expectedClientId) {
    throw new Error('Token Google tidak cocok dengan GOOGLE_CLIENT_ID server ini.');
  }
  if (data.email_verified !== 'true' && data.email_verified !== true) {
    throw new Error('Email akun Google belum terverifikasi.');
  }
  return {
    sub: data.sub,
    email: data.email,
    name: data.name || data.email,
    avatarUrl: data.picture || '',
  };
}

export function startServer(options = {}) {
  const port = options.port ?? Number(process.env.PORT || 8787);
  const host = options.host ?? (process.env.HOST || '0.0.0.0');
  const dbPath =
    options.dbPath ??
    (process.env.JILID_DB_PATH || path.join(__dirname, 'data', 'jilid.db'));
  const distDir = options.distDir ?? path.join(__dirname, '..', 'dist');
  const reminderTickMs = options.reminderTickMs ?? 5000;

  const store = createStore(dbPath);
  const wss = new WebSocketServer({ noServer: true });
  const userSockets = new Map();
  let processingReminders = false;

  function addSocket(userId, ws) {
    let set = userSockets.get(userId);
    if (!set) {
      set = new Set();
      userSockets.set(userId, set);
    }
    set.add(ws);
  }

  function removeSocket(userId, ws) {
    const set = userSockets.get(userId);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) userSockets.delete(userId);
  }

  function broadcastToUser(userId, payload, excludeDeviceId = '') {
    const set = userSockets.get(userId);
    if (!set) return;
    const message = JSON.stringify(payload);
    for (const client of set) {
      if (client.readyState === 1 && (!excludeDeviceId || client.deviceId !== excludeDeviceId)) {
        client.send(message);
      }
    }
  }

  async function processDueReminders() {
    if (processingReminders) return;
    processingReminders = true;
    try {
      const nowMs = Date.now();
      const dueList = store.getDueReminders(nowMs);
      for (const rem of dueList) {
        let waStatus = rem.sendWhatsapp ? 'skipped' : 'none';
        let waError = '';

        if (rem.sendWhatsapp) {
          const waCfg = store.getWaSettings(rem.userId, { includeRawToken: true });
          if (waCfg.enabled && waCfg.endpointUrl && waCfg.targetPhone) {
            const waResult = await sendWhatsAppMessage(waCfg, {
              title: rem.title,
              notes: rem.notes,
              dueAt: rem.dueAt,
              reminderId: rem.id,
            });
            waStatus = waResult.ok ? 'sent' : 'failed';
            waError = waResult.ok ? '' : waResult.error || 'Gagal mengirim pesan WhatsApp.';
          } else {
            waStatus = 'failed';
            waError = 'Bot WhatsApp belum diaktifkan atau nomor/URL belum lengkap.';
          }
        }

        const updated = store.markReminderTriggered(rem, { waStatus, waError, nowMs });
        broadcastToUser(rem.userId, {
          type: 'reminder:due',
          triggeredAt: nowMs,
          firedTitle: rem.title,
          firedNotes: rem.notes,
          waStatus,
          waError,
          reminder: updated,
        });
      }
    } finally {
      processingReminders = false;
    }
  }

  const server = http.createServer(async (req, res) => {
    setCorsHeaders(req, res);
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const googleClientId = process.env.GOOGLE_CLIENT_ID || '';
    const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET || '';
    const googleRedirectUri = process.env.GOOGLE_REDIRECT_URI || '';

    try {
      if (req.method === 'GET' && url.pathname === '/api/health') {
        sendJson(res, 200, { ok: true, service: 'jilid-sync', version: readPackageVersion() });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/app/version') {
        const baseInfo = readVersionInfo(distDir);
        const version = process.env.JILID_APP_VERSION || baseInfo.version || readPackageVersion();
        const buildNumber = Number(process.env.JILID_BUILD_NUMBER || baseInfo.buildNumber || 104);
        const nativeApkBuild = Number(
          process.env.JILID_NATIVE_APK_BUILD || baseInfo.nativeApkBuild || buildNumber
        );
        sendJson(res, 200, {
          ok: true,
          version,
          buildNumber,
          nativeApkBuild,
          releaseDate: process.env.JILID_RELEASE_DATE || baseInfo.releaseDate || '2026-12-14',
          changelog:
            process.env.JILID_RELEASE_NOTES ||
            baseInfo.changelog ||
            'Pembaruan resmi Jilid tanpa hapus data.',
          apkUrl: process.env.JILID_APK_URL || baseInfo.apkUrl || '',
          desktopUrl: process.env.JILID_DESKTOP_URL || baseInfo.desktopUrl || '',
          otaWebSupported: baseInfo.otaWebSupported ?? true,
        });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/auth/config') {
        sendJson(res, 200, {
          ok: true,
          googleEnabled: Boolean(googleClientId),
          googleClientId,
          googleRedirectEnabled: Boolean(googleClientId && googleClientSecret && googleRedirectUri),
        });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/auth/register') {
        const body = await readJsonBody(req);
        const result = store.registerUser({
          ...body,
          deviceName: summarizeDeviceName(req, body.deviceName),
        });
        if (!result.ok) {
          sendJson(res, result.status, { ok: false, error: result.error });
          return;
        }
        sendJson(res, 201, { ok: true, token: result.token, user: result.user });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/auth/login') {
        const body = await readJsonBody(req);
        const result = store.loginUser({
          ...body,
          deviceName: summarizeDeviceName(req, body.deviceName),
        });
        if (!result.ok) {
          sendJson(res, result.status, { ok: false, error: result.error });
          return;
        }
        sendJson(res, 200, { ok: true, token: result.token, user: result.user });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/auth/google') {
        if (!googleClientId) {
          sendJson(res, 503, {
            ok: false,
            error:
              'Masuk dengan Google belum diaktifkan di server ini. Atur variabel GOOGLE_CLIENT_ID pada server untuk mengaktifkannya.',
          });
          return;
        }
        const body = await readJsonBody(req);
        const idToken = String(body.idToken || '').trim();
        if (!idToken) {
          sendJson(res, 400, { ok: false, error: 'Token identitas Google wajib dikirim.' });
          return;
        }
        const profile = await verifyGoogleIdToken(idToken, googleClientId);
        const result = store.upsertGoogleUser({
          ...profile,
          deviceName: summarizeDeviceName(req, body.deviceName),
        });
        if (!result.ok) {
          sendJson(res, result.status, { ok: false, error: result.error });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          token: result.token,
          user: result.user,
          isNewUser: result.isNewUser,
        });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/auth/google/start') {
        if (!googleClientId || !googleClientSecret || !googleRedirectUri) {
          sendJson(res, 503, {
            ok: false,
            error:
              'Alur OAuth redirect Google membutuhkan GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, dan GOOGLE_REDIRECT_URI.',
          });
          return;
        }
        const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
        authUrl.searchParams.set('client_id', googleClientId);
        authUrl.searchParams.set('redirect_uri', googleRedirectUri);
        authUrl.searchParams.set('response_type', 'code');
        authUrl.searchParams.set('scope', 'openid email profile');
        authUrl.searchParams.set('prompt', 'select_account');
        res.writeHead(302, { Location: authUrl.toString() });
        res.end();
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/auth/google/callback') {
        if (!googleClientId || !googleClientSecret || !googleRedirectUri) {
          sendJson(res, 503, { ok: false, error: 'Konfigurasi Google OAuth belum lengkap.' });
          return;
        }
        const code = url.searchParams.get('code') || '';
        if (!code) {
          res.writeHead(302, { Location: '/?auth_error=google_cancelled' });
          res.end();
          return;
        }
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: googleClientId,
            client_secret: googleClientSecret,
            redirect_uri: googleRedirectUri,
            grant_type: 'authorization_code',
          }),
        });
        const tokenData = await tokenRes.json().catch(() => ({}));
        if (!tokenRes.ok || !tokenData.id_token) {
          res.writeHead(302, { Location: '/?auth_error=google_exchange_failed' });
          res.end();
          return;
        }
        const profile = await verifyGoogleIdToken(tokenData.id_token, googleClientId);
        const result = store.upsertGoogleUser({
          ...profile,
          deviceName: summarizeDeviceName(req, ''),
        });
        res.writeHead(302, {
          Location: `/?auth_token=${encodeURIComponent(result.token)}`,
        });
        res.end();
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/auth/logout') {
        const token = extractToken(req);
        store.logout(token);
        sendJson(res, 200, { ok: true });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/auth/me') {
        const user = store.authenticate(extractToken(req));
        if (!user) {
          sendJson(res, 401, { ok: false, error: 'Sesi tidak valid atau telah berakhir.' });
          return;
        }
        sendJson(res, 200, { ok: true, user });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/auth/profile') {
        const user = store.authenticate(extractToken(req));
        if (!user) {
          sendJson(res, 401, { ok: false, error: 'Sesi tidak valid.' });
          return;
        }
        const body = await readJsonBody(req);
        const result = store.updateProfile(user.id, body);
        if (!result.ok) {
          sendJson(res, result.status, { ok: false, error: result.error });
          return;
        }
        sendJson(res, 200, { ok: true, user: result.user });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/auth/password') {
        const user = store.authenticate(extractToken(req));
        if (!user) {
          sendJson(res, 401, { ok: false, error: 'Sesi tidak valid.' });
          return;
        }
        const body = await readJsonBody(req);
        const result = store.changePassword(user.id, body);
        if (!result.ok) {
          sendJson(res, result.status, { ok: false, error: result.error });
          return;
        }
        sendJson(res, 200, { ok: true, user: result.user });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/auth/sessions') {
        const token = extractToken(req);
        const user = store.authenticate(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: 'Sesi tidak valid.' });
          return;
        }
        const sessions = store.listSessions(user.id, token);
        sendJson(res, 200, { ok: true, sessions });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/auth/sessions/revoke-others') {
        const token = extractToken(req);
        const user = store.authenticate(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: 'Sesi tidak valid.' });
          return;
        }
        store.revokeOtherSessions(user.id, token);
        const sessions = store.listSessions(user.id, token);
        sendJson(res, 200, { ok: true, sessions });
        return;
      }

      // Reminders & WhatsApp Bot routes
      if (req.method === 'GET' && url.pathname === '/api/reminders') {
        const user = store.authenticate(extractToken(req));
        if (!user) {
          sendJson(res, 401, { ok: false, error: 'Silakan masuk untuk melihat pengingat server.' });
          return;
        }
        sendJson(res, 200, { ok: true, reminders: store.listReminders(user.id) });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/reminders') {
        const user = store.authenticate(extractToken(req));
        if (!user) {
          sendJson(res, 401, { ok: false, error: 'Silakan masuk untuk menyimpan pengingat.' });
          return;
        }
        const body = await readJsonBody(req);
        const result = store.createReminder(user.id, body);
        if (!result.ok) {
          sendJson(res, result.status, { ok: false, error: result.error });
          return;
        }
        sendJson(res, 201, { ok: true, reminder: result.reminder });
        return;
      }

      const remMatch = url.pathname.match(/^\/api\/reminders\/([^/]+)\/(update|delete|retry-wa)$/);
      if (req.method === 'POST' && remMatch) {
        const user = store.authenticate(extractToken(req));
        if (!user) {
          sendJson(res, 401, { ok: false, error: 'Sesi tidak valid.' });
          return;
        }
        const remId = decodeURIComponent(remMatch[1]);
        const action = remMatch[2];

        if (action === 'delete') {
          store.deleteReminder(user.id, remId);
          sendJson(res, 200, { ok: true });
          return;
        }

        if (action === 'retry-wa') {
          const rem = store.getReminder(user.id, remId);
          if (!rem) {
            sendJson(res, 404, { ok: false, error: 'Pengingat tidak ditemukan.' });
            return;
          }
          const waCfg = store.getWaSettings(user.id, { includeRawToken: true });
          const waResult = await sendWhatsAppMessage(waCfg, {
            title: rem.title,
            notes: rem.notes,
            dueAt: rem.dueAt,
            reminderId: rem.id,
          });
          const updated = store.updateReminder(user.id, remId, {
            waStatus: waResult.ok ? 'sent' : 'failed',
            waError: waResult.ok ? '' : waResult.error || 'Gagal mengirim pesan WhatsApp.',
            notifiedAt: Date.now(),
          });
          sendJson(res, waResult.ok ? 200 : 502, {
            ok: waResult.ok,
            reminder: updated.reminder,
            error: waResult.ok ? undefined : waResult.error,
          });
          return;
        }

        const body = await readJsonBody(req);
        const result = store.updateReminder(user.id, remId, body);
        if (!result.ok) {
          sendJson(res, result.status, { ok: false, error: result.error });
          return;
        }
        sendJson(res, 200, { ok: true, reminder: result.reminder });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/whatsapp/settings') {
        const user = store.authenticate(extractToken(req));
        if (!user) {
          sendJson(res, 401, { ok: false, error: 'Silakan masuk untuk melihat setelan Bot WA.' });
          return;
        }
        sendJson(res, 200, { ok: true, settings: store.getWaSettings(user.id) });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/whatsapp/settings') {
        const user = store.authenticate(extractToken(req));
        if (!user) {
          sendJson(res, 401, { ok: false, error: 'Silakan masuk untuk menyimpan setelan Bot WA.' });
          return;
        }
        const body = await readJsonBody(req);
        const settings = store.saveWaSettings(user.id, body);
        sendJson(res, 200, { ok: true, settings });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/whatsapp/test') {
        const user = store.authenticate(extractToken(req));
        if (!user) {
          sendJson(res, 401, { ok: false, error: 'Silakan masuk untuk menguji Bot WA.' });
          return;
        }
        const waCfg = store.getWaSettings(user.id, { includeRawToken: true });
        const result = await sendWhatsAppMessage(waCfg, {
          title: 'Uji Koneksi Bot WhatsApp Jilid',
          notes: 'Pesan uji ini memastikan nomor dan bot WhatsApp Anda terhubung.',
          dueAt: Date.now(),
        });
        if (!result.ok) {
          sendJson(res, 502, { ok: false, error: result.error });
          return;
        }
        sendJson(res, 200, { ok: true, status: result.status });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/sync/pull') {
        const user = store.authenticate(extractToken(req));
        if (!user) {
          sendJson(res, 401, { ok: false, error: 'Silakan masuk untuk menyinkronkan data.' });
          return;
        }
        const since = Number(url.searchParams.get('since') || '0');
        const data = store.pullSheets(user.id, since);
        sendJson(res, 200, { ok: true, ...data });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/sync/push') {
        const user = store.authenticate(extractToken(req));
        if (!user) {
          sendJson(res, 401, { ok: false, error: 'Silakan masuk untuk mengirim perubahan.' });
          return;
        }
        const body = await readJsonBody(req);
        const items = Array.isArray(body.items) ? body.items : [];
        const deviceId = String(body.deviceId || '');
        const result = store.pushSheets(user.id, items);
        if (result.accepted.length > 0) {
          broadcastToUser(
            user.id,
            {
              type: 'sync:delta',
              senderDeviceId: deviceId,
              items: result.accepted,
              serverTime: Date.now(),
            },
            deviceId
          );
        }
        sendJson(res, 200, {
          ok: true,
          serverTime: result.serverTime,
          acceptedIds: result.accepted.map((item) => item.id),
          conflicts: result.conflicts,
        });
        return;
      }

      if (url.pathname.startsWith('/api/')) {
        sendJson(res, 404, { ok: false, error: 'Endpoint tidak ditemukan.' });
        return;
      }

      if (req.method === 'GET' && serveStaticFile(distDir, url.pathname, res)) {
        return;
      }

      sendJson(res, 404, { ok: false, error: 'Berkas tidak ditemukan.' });
    } catch (err) {
      const status = err?.status || 500;
      sendJson(res, status, { ok: false, error: err?.message || 'Terjadi kesalahan server.' });
    }
  });

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (url.pathname !== '/ws') {
      socket.destroy();
      return;
    }

    const token = url.searchParams.get('token') || '';
    const deviceId = url.searchParams.get('deviceId') || '';
    const user = store.authenticate(token);
    if (!user) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.deviceId = deviceId;
      ws.isAlive = true;
      addSocket(user.id, ws);
      ws.send(JSON.stringify({ type: 'ws:ready', userId: user.id }));

      ws.on('pong', () => {
        ws.isAlive = true;
      });
      ws.on('close', () => {
        removeSocket(user.id, ws);
      });
    });
  });

  const pingInterval = setInterval(() => {
    for (const client of wss.clients) {
      if (!client.isAlive) {
        client.terminate();
        continue;
      }
      client.isAlive = false;
      client.ping();
    }
  }, 25000);

  const reminderInterval = setInterval(() => {
    processDueReminders().catch(() => {});
  }, reminderTickMs);

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const address = server.address();
      const boundPort = typeof address === 'object' && address ? address.port : port;
      resolve({
        port: boundPort,
        host,
        close() {
          clearInterval(pingInterval);
          clearInterval(reminderInterval);
          return new Promise((done) => {
            wss.close(() => {
              server.close(() => {
                store.close();
                done();
              });
            });
          });
        },
      });
    });
  });
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  startServer()
    .then(({ port, host }) => {
      console.log(`Jilid sync server running on http://${host}:${port}`);
    })
    .catch((err) => {
      console.error('Failed to start Jilid sync server:', err);
      process.exit(1);
    });
}
