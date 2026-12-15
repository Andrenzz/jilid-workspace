import nodemailer from 'nodemailer';

function escHtml(raw) {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildFeatureGrid() {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;">
    <tr>
      <td width="33%" valign="top" style="padding:10px;background:#FAF5EC;border:1px solid #EAE1D3;border-radius:10px;">
        <div style="font-size:12px;font-weight:700;color:#A33B26;margin-bottom:4px;">115+ Template Visual</div>
        <div style="font-size:12px;line-height:1.45;color:#5A5147;">Catatan, tabel, papan kanban, kalender & foto sampul siap pakai.</div>
      </td>
      <td width="8"></td>
      <td width="33%" valign="top" style="padding:10px;background:#EEF6F1;border:1px solid #D3E6DA;border-radius:10px;">
        <div style="font-size:12px;font-weight:700;color:#1E5B45;margin-bottom:4px;">Alarm & Bot WA</div>
        <div style="font-size:12px;line-height:1.45;color:#415A4C;">Ketik jadwal bahasa alami lalu terima chat WA & alarm presisi.</div>
      </td>
      <td width="8"></td>
      <td width="33%" valign="top" style="padding:10px;background:#EFF4FB;border:1px solid #D4E0F3;border-radius:10px;">
        <div style="font-size:12px;font-weight:700;color:#1E4E8C;margin-bottom:4px;">Sinkron Real-Time</div>
        <div style="font-size:12px;line-height:1.45;color:#41516B;">Satu akun nyambung otomatis di Android APK, Windows & Browser.</div>
      </td>
    </tr>
  </table>`;
}

function buildEmailContent({
  name,
  email,
  type,
  device,
  timestampWib,
  version,
  highlights,
  apkUrl,
  desktopUrl,
}) {
  const safeName = escHtml(name || 'Sahabat Jilid');
  const safeEmail = escHtml(email);
  const safeDevice = escHtml(device || 'Browser / Aplikasi Jilid');
  const safeTime = escHtml(timestampWib);

  const webLink = 'https://jilid-workspace.vercel.app';
  const siteLink = 'https://jilid-site.vercel.app';
  const safeApkLink = apkUrl || 'https://github.com/Andrenzz/jilid-workspace/releases/latest/download/Jilid-Android.apk';
  const safeWinLink = desktopUrl || 'https://github.com/Andrenzz/jilid-workspace/releases/latest/download/Jilid-Setup-Windows.exe';
  const repoLink = 'https://github.com/Andrenzz/jilid-workspace';

  let accent = '#A33B26';
  let bannerImg = 'https://jilid-workspace.vercel.app/covers/harian.jpg';
  let subject = 'Info Masuk Akun Jilid Anda';
  let kicker = 'Ruang Kerja Jilid';
  let headline = 'Selamat Datang Kembali di Jilid';
  let lead = `Halo <strong>${safeName}</strong>, Anda baru saja masuk kembali ke akun Jilid (${safeEmail}) pada <strong>${safeTime}</strong> lewat <strong>${safeDevice}</strong>.`;
  let middleSection = '';
  let extraTip =
    'Sesi Anda tetap diingat pada perangkat tepercaya agar tidak perlu masuk ulang setiap kali membuka aplikasi.';
  let ctaLabel = 'Lanjut ke Beranda Jilid';
  let ctaUrl = webLink;
  let secondaryCtaHtml = `<a href="${siteLink}" style="display:inline-block;padding:11px 16px;border-radius:10px;background:#F4EFE6;color:#2E2924;border:1px solid #DFD5C5;font-weight:600;font-size:13px;text-decoration:none;margin-left:8px;">Unduh APK & Windows</a>`;

  if (type === 'register') {
    accent = '#A33B26';
    bannerImg = 'https://jilid-workspace.vercel.app/covers/harian.jpg';
    subject = 'Selamat Datang di Ruang Kerja Jilid!';
    kicker = 'Akun Baru Aktif';
    headline = 'Selamat Datang di Ruang Kerja Jilid!';
    lead = `Halo <strong>${safeName}</strong>, akun Jilid Anda (${safeEmail}) resmi aktif! Seluruh catatan, basis data, 115 template visual, obrolan teman, dan pengingat WhatsApp kini tersinkron lintas perangkat.`;
    middleSection = buildFeatureGrid();
    extraTip =
      'Tips mulai cepat: ketik jadwal pengingat di tab Tambah -> Pengingat AI, lalu buka tombol Lonceng kapan saja untuk melihat riwayat notifikasi & status WhatsApp.';
    ctaLabel = 'Buka Ruang Kerja Jilid';
  } else if (type === 'new_device') {
    accent = '#9A3412';
    bannerImg = 'https://jilid-workspace.vercel.app/covers/keuangan.jpg';
    subject = `Peringatan Keamanan: Login Perangkat Baru (${device || 'Perangkat Baru'})`;
    kicker = 'Peringatan Perangkat Baru';
    headline = 'Perangkat Baru Masuk ke Akun Jilid Anda';
    lead = `Halo <strong>${safeName}</strong>, sistem Jilid mendeteksi login baru pada akun <strong>${safeEmail}</strong>.`;
    middleSection = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:14px 0;background:#FFF7ED;border:1px solid #FED7AA;border-radius:12px;">
      <tr>
        <td style="padding:14px 16px;font-size:13px;line-height:1.7;color:#7C2D12;">
          <strong>Perangkat:</strong> ${safeDevice}<br />
          <strong>Waktu Login:</strong> ${safeTime}<br />
          <strong>Akun Terhubung:</strong> ${safeEmail}
        </td>
      </tr>
    </table>`;
    extraTip =
      'Jika ini memang Anda, abaikan pesan ini. Jika bukan Anda, segera ganti kata sandi akun lewat menu Profil -> Kata Sandi Akun di Jilid.';
    ctaLabel = 'Periksa Keamanan Akun';
  } else if (type === 'release_update') {
    const verLabel = escHtml(version || 'Terbaru');
    const items =
      Array.isArray(highlights) && highlights.length > 0
        ? highlights
        : [
            'Pusat Notifikasi khusus di tombol Lonceng dengan riwayat pengingat & status WA.',
            'Perbaikan reconnect otomatis Bot WhatsApp & Alarm Android presisi.',
            'Popup konfirmasi keluar full animasi + transisi & gulir halus 60fps.',
            'Verifikasi kode OTP & peringatan login perangkat baru lewat Resend.',
          ];
    accent = '#1E5B45';
    bannerImg = 'https://jilid-workspace.vercel.app/covers/kerja.jpg';
    subject = `Pembaruan Jilid v${version || 'Terbaru'} Kini Tersedia!`;
    kicker = `Rilis Jilid v${verLabel}`;
    headline = `Apa yang Baru di Jilid v${verLabel}`;
    lead = `Halo <strong>${safeName}</strong>, pembaruan aplikasi Jilid <strong>v${verLabel}</strong> sudah siap dipakai di Browser, Android APK, dan Windows Desktop tanpa menghapus data Anda.`;
    middleSection = `<div style="margin:14px 0;padding:14px 16px;background:#EEF6F1;border:1px solid #D3E6DA;border-radius:12px;">
      <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#1E5B45;margin-bottom:8px;">Fitur & Perbaikan Utama</div>
      <ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.6;color:#1F3529;">${items
        .map((item) => `<li style="margin-bottom:5px;">${escHtml(item)}</li>`)
        .join('')}</ul>
    </div>`;
    extraTip =
      'Pengguna Android APK dapat menekan tombol Perbarui Aplikasi Otomatis di banner aplikasi agar memasang versi terbaru tanpa kehilangan data.';
    ctaLabel = `Unduh Jilid v${verLabel}`;
    ctaUrl = siteLink;
    secondaryCtaHtml = `<a href="${webLink}" style="display:inline-block;padding:11px 16px;border-radius:10px;background:#F4EFE6;color:#2E2924;border:1px solid #DFD5C5;font-weight:600;font-size:13px;text-decoration:none;margin-left:8px;">Buka Versi Web</a>`;
  }

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escHtml(headline)}</title>
</head>
<body style="margin:0;padding:0;background:#F4EFE6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1D1A17;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F4EFE6;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#FFFFFF;border:1px solid #E5DDD0;border-radius:18px;overflow:hidden;box-shadow:0 12px 34px rgba(29,26,23,0.08);">
          <tr>
            <td style="padding:20px 24px;background:${accent};color:#FFFFFF;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="48" valign="middle">
                    <img src="https://jilid-workspace.vercel.app/icon-192.png" width="40" height="40" alt="Logo Jilid" style="border-radius:11px;display:block;border:2px solid rgba(255,255,255,0.32);" />
                  </td>
                  <td valign="middle">
                    <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">${escHtml(kicker)}</div>
                    <h1 style="margin:4px 0 0;font-size:21px;line-height:1.25;font-family:Georgia,serif;color:#FFFFFF;">${escHtml(headline)}</h1>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td>
              <img src="${escHtml(bannerImg)}" width="580" alt="Jilid Workspace" style="width:100%;max-height:156px;object-fit:cover;display:block;" />
            </td>
          </tr>
          <tr>
            <td style="padding:24px;font-size:15px;line-height:1.65;color:#2E2924;">
              <p style="margin:0 0 12px;">${lead}</p>
              ${middleSection}
              <div style="margin:16px 0;padding:12px 14px;border-radius:10px;background:#FAF6F0;border:1px solid #EAE1D3;font-size:13px;color:#5A5147;">
                ${escHtml(extraTip)}
              </div>
              <div style="margin:22px 0 6px;">
                <a href="${escHtml(ctaUrl)}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:${accent};color:#FFFFFF;font-weight:700;font-size:14px;text-decoration:none;">
                  ${escHtml(ctaLabel)}
                </a>
                ${secondaryCtaHtml}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 24px;background:#FAF6F0;border-top:1px solid #EAE1D3;font-size:12px;color:#7A7065;">
              <div style="margin-bottom:8px;">
                <a href="${webLink}" style="color:${accent};font-weight:700;text-decoration:none;">Buka Web App</a> &nbsp;·&nbsp;
                <a href="${siteLink}" style="color:${accent};font-weight:700;text-decoration:none;">Website Promosi</a> &nbsp;·&nbsp;
                <a href="${escHtml(safeApkLink)}" style="color:${accent};font-weight:700;text-decoration:none;">Unduh APK Android</a> &nbsp;·&nbsp;
                <a href="${escHtml(safeWinLink)}" style="color:${accent};font-weight:700;text-decoration:none;">Windows Setup</a> &nbsp;·&nbsp;
                <a href="${repoLink}" style="color:${accent};font-weight:700;text-decoration:none;">Repositori GitHub</a>
              </div>
              <div>Email otomatis dari Jilid Workspace · Disiapkan untuk produktivitas lintas perangkat.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `${headline} - Halo ${name || 'Sahabat Jilid'}, (${email}) ${device} pada ${timestampWib}. ${ctaUrl}`;
  return { subject, html, text };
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
  const rawType = String(body.type || 'login');
  const type =
    rawType === 'register' || rawType === 'new_device' || rawType === 'release_update'
      ? rawType
      : 'login';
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

  const { subject, html, text } = buildEmailContent({
    name,
    email,
    type,
    device,
    timestampWib,
    version: body.version ? String(body.version) : '',
    highlights: Array.isArray(body.highlights) ? body.highlights : [],
    apkUrl: body.apkUrl ? String(body.apkUrl) : '',
    desktopUrl: body.desktopUrl ? String(body.desktopUrl) : '',
  });

  const resendKey = String(process.env.RESEND_API_KEY || '').trim();
  const smtpUser = String(process.env.SMTP_USER || '').trim();
  const smtpPass = String(process.env.SMTP_PASS || '').trim();
  const fromAddr =
    String(process.env.EMAIL_FROM || '').trim() ||
    (smtpUser ? `Jilid Workspace <${smtpUser}>` : 'Jilid <onboarding@resend.dev>');

  if (resendKey) {
    try {
      const headers = {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `jilid-${type}-${email}-${String(body.version || Math.floor(Date.now() / 15000))}`,
      };
      const emailPayload = {
        from: fromAddr,
        to: [email],
        subject,
        html,
        text,
      };
      if (type === 'release_update') {
        emailPayload.headers = {
          'List-Unsubscribe': '<https://jilid-workspace.vercel.app>',
        };
      }

      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers,
        body: JSON.stringify(emailPayload),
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
          provider: 'resend',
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
      });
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
