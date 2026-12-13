const BRIDGE_URL = 'https://hwcbhneelyhrsoioxuia.supabase.co/functions/v1/denia-bridge';
const POLL_MS = 30000;

function formatJid(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  const norm = digits.startsWith('0') ? '62' + digits.slice(1) : digits;
  if (norm.length < 8 || norm.length > 16) return '';
  return norm + '@s.whatsapp.net';
}

function getAutoState() {
  if (!globalThis.__jilidAutoState) {
    globalThis.__jilidAutoState = {
      sock: null,
      setting: null,
      timer: null,
      polling: false,
    };
  }
  return globalThis.__jilidAutoState;
}

async function pollRemindersFromAutoState() {
  const state = getAutoState();
  if (state.polling || !state.sock || !state.setting) return;
  if (!state.setting.jilidEnabled || !state.setting.jilidToken) return;
  state.polling = true;
  try {
    const res = await fetch(BRIDGE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + state.setting.jilidToken,
      },
      body: JSON.stringify({ action: 'poll' }),
    });
    if (!res.ok) return;
    const data = await res.json();
    const targetJid = formatJid(data.phone);
    if (!targetJid || !Array.isArray(data.messages)) return;
    for (const item of data.messages) {
      if (item && item.text) {
        await state.sock.sendMessage(targetJid, { text: String(item.text) });
      }
    }
  } catch {
    // Abaikan kesalahan jaringan sementara.
  } finally {
    state.polling = false;
  }
}

export default {
  async run(m, { sock, setting }) {
    if (!setting || !setting.jilidEnabled || !setting.jilidToken) return;
    const state = getAutoState();
    state.sock = sock;
    state.setting = setting;
    if (!state.timer) {
      state.timer = setInterval(() => {
        pollRemindersFromAutoState();
      }, POLL_MS);
    }
  },
};
