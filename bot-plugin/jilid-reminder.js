const BRIDGE_URL = 'https://hwcbhneelyhrsoioxuia.supabase.co/functions/v1/denia-bridge';
const POLL_MS = 30000;

let activeSock = null;
let activeSetting = null;
let pollTimer = null;
let polling = false;

function formatJid(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  const norm = digits.startsWith('0') ? '62' + digits.slice(1) : digits;
  if (norm.length < 8 || norm.length > 16) return '';
  return norm + '@s.whatsapp.net';
}

async function pollJilidReminders() {
  if (polling || !activeSock || !activeSetting) return;
  if (!activeSetting.jilidEnabled || !activeSetting.jilidToken) return;
  polling = true;
  try {
    const res = await fetch(BRIDGE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + activeSetting.jilidToken,
      },
      body: JSON.stringify({ action: 'poll' }),
    });
    if (!res.ok) return;
    const data = await res.json();
    const targetJid = formatJid(data.phone);
    if (!targetJid || !Array.isArray(data.messages)) return;
    for (const item of data.messages) {
      if (item && item.text) {
        await activeSock.sendMessage(targetJid, { text: String(item.text) });
      }
    }
  } catch {
    // Abaikan kesalahan jaringan sementara.
  } finally {
    polling = false;
  }
}

function ensurePoller() {
  if (pollTimer) return;
  pollTimer = setInterval(() => {
    pollJilidReminders();
  }, POLL_MS);
}

export default {
  command: ['jilidpasang', 'jilidcek', 'jilidmatikan'],
  category: 'owner',
  owner: true,
  async run(m, { sock, setting, command, text }) {
    activeSock = sock;
    activeSetting = setting;
    ensurePoller();

    if (command === 'jilidmatikan') {
      setting.jilidEnabled = false;
      return m.reply('Jembatan pengingat Jilid dimatikan.');
    }

    if (command === 'jilidpasang') {
      const token = String(text || '').trim();
      if (token.length < 16) {
        return m.reply('Format: .jilidpasang <token minimal 16 karakter dari aplikasi Jilid>');
      }
      setting.jilidToken = token;
      setting.jilidEnabled = true;
      await pollJilidReminders();
      return m.reply('Jilid terhubung. Bot mengecek pengingat jatuh tempo tiap 30 detik.');
    }

    if (!setting.jilidToken) {
      return m.reply('Belum terhubung. Ketik .jilidpasang <token dari Jilid>.');
    }
    try {
      const res = await fetch(BRIDGE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + setting.jilidToken,
        },
        body: JSON.stringify({ action: 'ping' }),
      });
      const data = await res.json();
      if (!res.ok) {
        return m.reply('Gagal cek Jilid: ' + (data.error || res.status));
      }
      return m.reply(
        'Jilid aktif. Nomor tujuan: ' +
          (data.phone || '-') +
          '. Status: ' +
          (setting.jilidEnabled ? 'Aktif' : 'Nonaktif')
      );
    } catch (err) {
      return m.reply('Gagal menghubungi server Jilid: ' + (err?.message || 'error'));
    }
  },
};
