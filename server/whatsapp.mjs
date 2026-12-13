const DEFAULT_FONNTE_URL = 'https://api.fonnte.com/send';
const REQUEST_TIMEOUT_MS = 10000;

export function normalizePhoneNumber(rawPhone) {
  let digits = String(rawPhone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith('8')) {
    digits = `62${digits}`;
  }
  return digits;
}

export function buildReminderMessage({ title, notes, dueAt }) {
  const timeText = new Date(dueAt).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const lines = [
    '*Pengingat Tugas Jilid*',
    `Tugas: ${title}`,
    `Jadwal: ${timeText}`,
  ];
  if (notes && String(notes).trim()) {
    lines.push(`Catatan: ${String(notes).trim()}`);
  }
  return lines.join('\n');
}

export async function sendWhatsAppMessage(
  settings,
  { title, notes, dueAt, reminderId = '', customText = '' }
) {
  const phone = normalizePhoneNumber(settings.targetPhone);
  if (!phone || phone.length < 8) {
    return { ok: false, error: 'Nomor WhatsApp tujuan tidak valid.' };
  }

  const provider = settings.provider || 'custom_webhook';
  const endpoint = String(settings.endpointUrl || '').trim() || (provider === 'fonnte' ? DEFAULT_FONNTE_URL : '');
  if (!endpoint) {
    return { ok: false, error: 'URL Endpoint Bot WhatsApp belum diisi.' };
  }

  const message = customText || buildReminderMessage({ title, notes, dueAt });
  const headers = { 'Content-Type': 'application/json' };
  let bodyPayload;

  if (provider === 'fonnte') {
    if (settings.apiToken) headers.Authorization = settings.apiToken;
    bodyPayload = { target: phone, message };
  } else if (provider === 'waha') {
    if (settings.apiToken) {
      headers['X-Api-Key'] = settings.apiToken;
      headers.Authorization = `Bearer ${settings.apiToken}`;
    }
    bodyPayload = {
      session: settings.sessionName || 'default',
      chatId: `${phone}@c.us`,
      text: message,
    };
  } else if (provider === 'meta_cloud') {
    if (settings.apiToken) headers.Authorization = `Bearer ${settings.apiToken}`;
    bodyPayload = {
      messaging_product: 'whatsapp',
      to: phone,
      type: 'text',
      text: { body: message },
    };
  } else {
    if (settings.apiToken) headers.Authorization = `Bearer ${settings.apiToken}`;
    bodyPayload = {
      phone,
      target: phone,
      message,
      title: title || '',
      notes: notes || '',
      dueAt: dueAt || Date.now(),
      reminderId,
      source: 'jilid',
    };
  }

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyPayload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const responseText = await res.text().catch(() => '');
    if (!res.ok) {
      return {
        ok: false,
        error: `Bot WhatsApp merespons HTTP ${res.status}: ${responseText.slice(0, 140) || 'Gagal'}`,
      };
    }
    return { ok: true, status: res.status };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal terhubung ke Bot WhatsApp.',
    };
  }
}
