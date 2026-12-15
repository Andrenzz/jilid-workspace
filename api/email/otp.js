import crypto from 'node:crypto';

function escHtml(raw) {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getOtpSecret() {
  return String(
    process.env.OTP_SIGNING_SECRET ||
      process.env.RESEND_API_KEY ||
      'jilid-local-otp-signing-secret'
  ).trim();
}

function signChallenge(payload) {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getOtpSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function safeEqualStr(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyChallenge(token, email, purpose, code) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getOtpSecret())
    .update(encoded)
    .digest('base64url');
  if (!safeEqualStr(sig, expectedSig)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return false;
    if (Number(parsed.exp || 0) < Date.now()) return false;
    if (String(parsed.email || '').toLowerCase() !== email) return false;
    if (String(parsed.purpose || '') !== purpose) return false;
    return safeEqualStr(String(parsed.code || ''), String(code || '').trim());
  } catch {
    return false;
  }
}

function buildOtpHtml({ name, code, purpose, device }) {
  const safeName = escHtml(name || 'Sahabat Jilid');
  const safeCode = escHtml(code);
  const safeDevice = escHtml(device || 'Aplikasi Jilid');
  const isRegister = purpose === 'register';
  const accent = isRegister ? '#A33B26' : '#1E5B45';
  const badge = isRegister ? 'Verifikasi Pendaftaran Baru' : 'Verifikasi Keamanan Masuk';
  const heading = isRegister ? 'Kode Verifikasi Pendaftaran Jilid' : 'Kode Verifikasi Masuk Jilid';
  const intro = isRegister
    ? `Halo <strong>${safeName}</strong>, masukkan 6 digit kode berikut untuk mengaktifkan akun Jilid Anda dan mulai sinkronisasi catatan lintas perangkat:`
    : `Halo <strong>${safeName}</strong>, ada permintaan masuk ke akun Jilid Anda dari <strong>${safeDevice}</strong>. Masukkan 6 digit kode verifikasi berikut:`;

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background:#F4EFE6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1D1A17;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F4EFE6;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#FFFFFF;border:1px solid #E5DDD0;border-radius:18px;overflow:hidden;box-shadow:0 12px 32px rgba(29,26,23,0.08);">
          <tr>
            <td style="padding:20px 24px;background:${accent};color:#FFFFFF;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="46" valign="middle">
                    <img src="https://jilid-workspace.vercel.app/icon-192.png" width="38" height="38" alt="Jilid" style="border-radius:10px;display:block;border:2px solid rgba(255,255,255,0.3);" />
                  </td>
                  <td valign="middle">
                    <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">${escHtml(badge)}</div>
                    <h1 style="margin:4px 0 0;font-size:20px;line-height:1.25;font-family:Georgia,serif;color:#FFFFFF;">${escHtml(heading)}</h1>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td>
              <img src="https://jilid-workspace.vercel.app/covers/kuliah.jpg" width="560" alt="Ruang Kerja Jilid" style="width:100%;max-height:132px;object-fit:cover;display:block;" />
            </td>
          </tr>
          <tr>
            <td style="padding:24px;font-size:15px;line-height:1.65;color:#2E2924;">
              <p style="margin:0 0 16px;">${intro}</p>
              <div style="margin:18px 0;padding:20px 16px;border-radius:14px;background:#FAF5EC;border:2px dashed ${accent};text-align:center;">
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:#7A7065;margin-bottom:6px;">Kode 6 Digit Anda</div>
                <span style="font-size:34px;font-weight:800;letter-spacing:0.26em;color:${accent};font-family:monospace;">${safeCode}</span>
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:14px 0 18px;background:#F9F6F0;border:1px solid #EAE1D3;border-radius:10px;">
                <tr>
                  <td style="padding:12px 14px;font-size:13px;color:#5A5147;">
                    <strong>Perangkat:</strong> ${safeDevice}<br />
                    <strong>Masa Berlaku:</strong> 10 menit (jangan bagikan kode ini kepada siapa pun).
                  </td>
                </tr>
              </table>
              <p style="margin:0;text-align:center;">
                <a href="https://jilid-workspace.vercel.app" style="display:inline-block;padding:12px 22px;border-radius:10px;background:${accent};color:#FFFFFF;font-weight:700;font-size:14px;text-decoration:none;">
                  Buka Ruang Kerja Jilid
                </a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 22px;background:#FAF6F0;border-top:1px solid #EAE1D3;font-size:12px;color:#7A7065;text-align:center;">
              <a href="https://jilid-workspace.vercel.app" style="color:${accent};font-weight:600;text-decoration:none;">Web App</a> &nbsp;·&nbsp;
              <a href="https://jilid-site.vercel.app" style="color:${accent};font-weight:600;text-decoration:none;">Website Resmi</a> &nbsp;·&nbsp;
              <a href="https://github.com/Andrenzz/jilid-workspace/releases/latest/download/Jilid-Android.apk" style="color:${accent};font-weight:600;text-decoration:none;">Unduh APK</a> &nbsp;·&nbsp;
              <a href="https://github.com/Andrenzz/jilid-workspace/releases/latest/download/Jilid-Setup-Windows.exe" style="color:${accent};font-weight:600;text-decoration:none;">Windows</a> &nbsp;·&nbsp;
              <a href="https://github.com/Andrenzz/jilid-workspace" style="color:${accent};font-weight:600;text-decoration:none;">GitHub</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Gunakan metode POST.' });
    return;
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const action = body.action === 'verify' ? 'verify' : 'send';
  const email = String(body.email || '').trim().toLowerCase();
  const purpose = body.purpose === 'register' ? 'register' : 'login';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ ok: false, error: 'Alamat email tidak valid.' });
    return;
  }

  if (action === 'verify') {
    const code = String(body.code || '').replace(/\s+/g, '');
    const challengeToken = String(body.challengeToken || '');
    if (!/^\d{6}$/.test(code) || !challengeToken) {
      res.status(400).json({ ok: false, error: 'Masukkan 6 digit kode verifikasi yang valid.' });
      return;
    }
    const ok = verifyChallenge(challengeToken, email, purpose, code);
    if (!ok) {
      res.status(400).json({ ok: false, error: 'Kode verifikasi salah atau sudah kedaluwarsa.' });
      return;
    }
    res.status(200).json({ ok: true, verified: true });
    return;
  }

  const resendKey = String(process.env.RESEND_API_KEY || '').trim();
  if (!resendKey) {
    res.status(200).json({
      ok: true,
      sent: false,
      configured: false,
      reason: 'email_provider_not_configured',
    });
    return;
  }

  const name = String(body.name || '').trim() || email.split('@')[0] || 'Sahabat Jilid';
  const device = String(body.device || 'Browser Web');
  const code = String(crypto.randomInt(100000, 999999));
  const challengeToken = signChallenge({
    email,
    purpose,
    code,
    exp: Date.now() + 10 * 60 * 1000,
  });

  const fromAddr = String(process.env.EMAIL_FROM || '').trim() || 'Jilid <onboarding@resend.dev>';
  const subject =
    purpose === 'register'
      ? `Kode Verifikasi Daftar Jilid: ${code}`
      : `Kode Verifikasi Masuk Jilid: ${code}`;
  const html = buildOtpHtml({ name, code, purpose, device });
  const text = `Kode verifikasi Jilid Anda: ${code} (berlaku 10 menit). Perangkat: ${device}. Jangan bagikan kode ini.`;
  const idempotencyKey = `jilid-otp-${purpose}-${email}-${Math.floor(Date.now() / 15000)}`;

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [email],
        subject,
        html,
        text,
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = String(data?.message || `HTTP ${r.status}`);
      const sandboxRestricted =
        r.status === 403 ||
        r.status === 422 ||
        msg.toLowerCase().includes('testing emails') ||
        msg.toLowerCase().includes('verify a domain');
      res.status(200).json({
        ok: true,
        sent: false,
        configured: true,
        sandboxRestricted,
        reason: msg,
      });
      return;
    }
    res.status(200).json({
      ok: true,
      sent: true,
      configured: true,
      provider: 'resend',
      id: data?.id || null,
      challengeToken,
      expiresInSeconds: 600,
    });
  } catch (err) {
    res.status(200).json({
      ok: true,
      sent: false,
      configured: true,
      reason: err instanceof Error ? err.message : 'Resend error',
    });
  }
}
