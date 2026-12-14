import nodemailer from 'nodemailer';

function escHtml(raw) {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildEmailHtml({ name, email, type, device, timestampWib }) {
  const safeName = escHtml(name || 'Sahabat Jilid');
  const safeEmail = escHtml(email);
  const safeDevice = escHtml(device || 'Browser / Aplikasi Jilid');
  const safeTime = escHtml(timestampWib);
  const isRegister = type === 'register';

  const headline = isRegister
    ? 'Selamat Datang di Ruang Kerja Jilid!'
    : 'Selamat Datang Kembali di Jilid';

  const lead = isRegister
    ? `Halo ${safeName}, akun Jilid Anda (${safeEmail}) sudah aktif. Catatan, basis data, 115 template visual, obrolan teman, dan pengingat WhatsApp Anda kini tersimpan dan tersinkron lintas perangkat.`
    : `Halo ${safeName}, Anda baru saja masuk kembali ke akun Jilid (${safeEmail}) pada ${safeTime} lewat ${safeDevice}.`;

  const ctaLabel = isRegister ? 'Buka Ruang Kerja Jilid' : 'Lanjut ke Beranda Jilid';
  const extraTip = isRegister
    ? 'Tips cepat: ketik jadwal pengingat dengan bahasa sehari-hari di tab Tambah -> Fitur Cepat AI, atau atur foto profil, banner, dan 6 suara ciri khas di tab Profil.'
    : 'Sesi Anda tetap diingat pada perangkat tepercaya agar tidak perlu masuk ulang setiap kali membuka aplikasi.';

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escHtml(headline)}</title>
</head>
<body style="margin:0;padding:0;background:#F8F4EE;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1D1A17;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F8F4EE;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background:#FFFFFF;border:1px solid #E5DDD0;border-radius:16px;overflow:hidden;box-shadow:0 8px 28px rgba(29,26,23,0.06);">
          <tr>
            <td style="padding:22px 26px;background:#A33B26;color:#FFFFFF;">
              <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">Ruang Kerja Jilid</div>
              <h1 style="margin:6px 0 0;font-size:22px;line-height:1.25;font-family:Georgia,serif;">${escHtml(headline)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 26px;font-size:15px;line-height:1.65;color:#2E2924;">
              <p style="margin:0 0 14px;">${lead}</p>
              <div style="margin:18px 0;padding:12px 14px;border-radius:10px;background:#FAF6F0;border:1px solid #EAE1D3;font-size:13px;color:#5A5147;">
                ${escHtml(extraTip)}
              </div>
              <p style="margin:20px 0 6px;">
                <a href="https://jilid-workspace.vercel.app" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#A33B26;color:#FFFFFF;font-weight:700;font-size:14px;text-decoration:none;">
                  ${escHtml(ctaLabel)}
                </a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 26px;background:#FAF6F0;border-top:1px solid #EAE1D3;font-size:12px;color:#7A7065;">
              Email otomatis dari Jilid Workspace · https://jilid-site.vercel.app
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
  const email = String(body.email || '').trim().toLowerCase();
  const name = String(body.name || '').trim() || (email ? email.split('@')[0] : 'Sahabat Jilid');
  const type = body.type === 'register' ? 'register' : 'login';
  const device = String(body.device || 'Web Browser');

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ ok: false, error: 'Alamat email tidak valid.' });
    return;
  }

  const timestampWib = `${new Date().toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })} WIB`;

  const subject =
    type === 'register'
      ? 'Selamat Datang di Ruang Kerja Jilid!'
      : 'Info Masuk Akun Jilid Anda';

  const html = buildEmailHtml({ name, email, type, device, timestampWib });
  const text =
    type === 'register'
      ? `Halo ${name}, selamat datang di Jilid! Akun ${email} sudah aktif di https://jilid-workspace.vercel.app.`
      : `Halo ${name}, Anda baru saja masuk ke Jilid (${email}) pada ${timestampWib} lewat ${device}.`;

  const resendKey = String(process.env.RESEND_API_KEY || '').trim();
  const smtpUser = String(process.env.SMTP_USER || '').trim();
  const smtpPass = String(process.env.SMTP_PASS || '').trim();
  const fromAddr = String(process.env.EMAIL_FROM || '').trim() || (smtpUser ? `Jilid Workspace <${smtpUser}>` : 'Jilid <onboarding@resend.dev>');

  if (resendKey) {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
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
        res.status(200).json({
          ok: true,
          sent: false,
          configured: true,
          provider: 'resend',
          reason: data?.message || `HTTP ${r.status}`,
        });
        return;
      }
      res.status(200).json({ ok: true, sent: true, configured: true, provider: 'resend', id: data?.id || null });
      return;
    } catch (err) {
      res.status(200).json({
        ok: true,
        sent: false,
        configured: true,
        provider: 'resend',
        reason: err instanceof Error ? err.message : 'Resend error',
      });
      return;
    }
  }

  if (smtpUser && smtpPass) {
    try {
      const port = Number(process.env.SMTP_PORT || 465);
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port,
        secure: port === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      const info = await transporter.sendMail({
        from: fromAddr,
        to: email,
        subject,
        text,
        html,
      });
      res.status(200).json({
        ok: true,
        sent: true,
        configured: true,
        provider: 'smtp',
        id: info?.messageId || null,
      });
      return;
    } catch (err) {
      res.status(200).json({
        ok: true,
        sent: false,
        configured: true,
        provider: 'smtp',
        reason: err instanceof Error ? err.message : 'SMTP error',
      });
      return;
    }
  }

  res.status(200).json({
    ok: true,
    sent: false,
    configured: false,
    reason: 'email_provider_not_configured',
  });
}
