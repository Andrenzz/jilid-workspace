import React, { useEffect, useState } from 'react';
import {
  combineDateTimeMs,
  formatIndonesianDayDate,
  parseIndonesianReminder,
  toDateInputStr,
  toTimeInputStr,
} from '../lib/smartReminderParser';
import { TEMPLATES } from '../lib/templates';
import type { ReminderItem, ReminderRepeat, Sheet } from '../types/workspace';
import {
  BellIcon,
  CaptureIcon,
  DocIcon,
  PlusIcon,
  TableIcon,
  TemplateIcon,
} from './Icons';

interface HomeDashboardProps {
  userName: string | null;
  isSignedIn: boolean;
  waTargetPhone: string;
  reminders: ReminderItem[];
  sheets: Sheet[];
  onSaveQuickWaPhone: (phone: string) => Promise<void>;
  onCreateReminder: (payload: {
    title: string;
    notes: string;
    dueAt: number;
    repeatRule: ReminderRepeat;
    sendWhatsapp: boolean;
    saveToInbox: boolean;
  }) => Promise<void>;
  onUpdateReminder: (id: string, patch: Partial<ReminderItem>) => Promise<void>;
  onQuickAiNote: (prompt: string) => Promise<void>;
  onOpenSheet: (id: string) => void;
  onCreateDoc: () => void;
  onCreateDatabase: () => void;
  onOpenTemplates: () => void;
  onLoadStarter: () => void;
  onOpenTutorial: () => void;
  onOpenReminders: () => void;
  onOpenSync: () => void;
}

const PROMPT_CHIPS = [
  'Rapat tim besok jam 09:00',
  'Olahraga sore jam 17:15',
  'Bayar tagihan Senin jam 08:30',
];

const NOTE_CHIPS = [
  'Rencana belajar minggu ini, ringkas materi kuliah, latihan soal',
  'Daftar belanja mingguan dan menu makan keluarga',
];

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  userName,
  isSignedIn,
  waTargetPhone,
  reminders,
  sheets,
  onSaveQuickWaPhone,
  onCreateReminder,
  onUpdateReminder,
  onQuickAiNote,
  onOpenSheet,
  onCreateDoc,
  onCreateDatabase,
  onOpenTemplates,
  onLoadStarter,
  onOpenTutorial,
  onOpenReminders,
  onOpenSync,
}) => {
  const [aiTab, setAiTab] = useState<'reminder' | 'note'>('reminder');
  const [aiInput, setAiInput] = useState('');
  const [noteInput, setNoteInput] = useState('');

  const [title, setTitle] = useState('');
  const [dateStr, setDateStr] = useState(() => toDateInputStr(new Date(Date.now() + 15 * 60 * 1000)));
  const [timeStr, setTimeStr] = useState(() => toTimeInputStr(new Date(Date.now() + 15 * 60 * 1000)));
  const [repeatRule, setRepeatRule] = useState<ReminderRepeat>('none');
  const [sendWhatsapp, setSendWhatsapp] = useState(true);
  const [detectedParts, setDetectedParts] = useState<string[]>([]);
  const [quickPhoneDraft, setQuickPhoneDraft] = useState(waTargetPhone);

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setQuickPhoneDraft(waTargetPhone);
  }, [waTargetPhone]);

  const applyAiText = (raw: string) => {
    setAiInput(raw);
    if (!raw.trim()) {
      setTitle('');
      setDetectedParts([]);
      return;
    }
    const parsed = parseIndonesianReminder(raw);
    setTitle(parsed.title);
    setDateStr(parsed.dateStr);
    setTimeStr(parsed.timeStr);
    setRepeatRule(parsed.repeatRule);
    setDetectedParts(parsed.detectedParts);
  };

  const applyTimeOffset = (minutes: number) => {
    const d = new Date(Date.now() + minutes * 60 * 1000);
    setDateStr(toDateInputStr(d));
    setTimeStr(toTimeInputStr(d));
  };

  const applyClockTime = (hhmm: string) => {
    setTimeStr(hhmm);
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = title.trim() || aiInput.trim();
    if (!finalTitle) {
      setErrorMsg('Ketik kalimat jadwal atau isi apa yang ingin diingatkan.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const trimmedPhone = quickPhoneDraft.trim();
      if (sendWhatsapp && trimmedPhone && trimmedPhone !== waTargetPhone) {
        await onSaveQuickWaPhone(trimmedPhone);
      }
      const dueAt = combineDateTimeMs(dateStr, timeStr);
      await onCreateReminder({
        title: finalTitle,
        notes: aiInput.trim() && aiInput.trim() !== finalTitle ? aiInput.trim() : '',
        dueAt,
        repeatRule,
        sendWhatsapp,
        saveToInbox: true,
      });
      setAiInput('');
      setTitle('');
      setDetectedParts([]);
      setStatusMsg(
        `Pengingat "${finalTitle}" dijadwalkan untuk ${formatIndonesianDayDate(dateStr)} pukul ${timeStr}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menjadwalkan pengingat.');
    } finally {
      setBusy(false);
    }
  };

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = noteInput.trim();
    if (!clean) {
      setErrorMsg('Ketik topik atau daftar langkah catatan terlebih dahulu.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await onQuickAiNote(clean);
      setNoteInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat catatan otomatis.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveInlinePhone = async () => {
    const cleaned = quickPhoneDraft.trim();
    if (!cleaned) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await onSaveQuickWaPhone(cleaned);
      setStatusMsg(`Nomor WhatsApp tujuan ${cleaned} disimpan.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan nomor WhatsApp.');
    } finally {
      setBusy(false);
    }
  };

  const todayLabel = formatIndonesianDayDate(toDateInputStr(new Date()));
  const dayPreview = formatIndonesianDayDate(dateStr);
  const activeReminders = [...reminders]
    .filter((r) => r.status !== 'done')
    .sort((a, b) => a.dueAt - b.dueAt)
    .slice(0, 5);

  const recentSheets = [...sheets]
    .filter((s) => s.deletedAt === null)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 6);

  return (
    <section className="home-studio" aria-labelledby="home-greeting-title">
      <div className="home-hero-row">
        <div>
          <span className="home-date-label">{todayLabel}</span>
          <h1 id="home-greeting-title">
            {userName ? `Halo, ${userName}` : 'Beranda Ruang Kerja Jilid'}
          </h1>
          <p className="home-hero-sub">
            Jadwalkan pengingat chat WhatsApp secara instan dengan bahasa sehari-hari atau buat
            catatan baru dari sini.
          </p>
        </div>

        <div className="home-hero-actions">
          <button
            type="button"
            className={`wa-pill ${waTargetPhone ? 'is-ready' : ''}`}
            onClick={onOpenTutorial}
          >
            <BellIcon size={15} />
            <span>
              {waTargetPhone ? `WA Tujuan: ${waTargetPhone}` : 'Atur Nomor WhatsApp Tujuan'}
            </span>
          </button>

          <button type="button" className="btn btn-sm" onClick={onOpenTutorial}>
            Buka Tutorial
          </button>

          {!isSignedIn && (
            <button type="button" className="btn btn-sm btn-primary" onClick={onOpenSync}>
              Masuk / Daftar Akun
            </button>
          )}
        </div>
      </div>

      <div className="home-ai-card">
        <div className="home-ai-head">
          <div className="home-ai-title-wrap">
            <CaptureIcon size={18} />
            <div>
              <h2>Fitur Cepat AI</h2>
              <p className="account-sub">
                Ketik jadwal dalam bahasa Indonesia. Jam, menit, hari, dan tujuan langsung terisi
                otomatis.
              </p>
            </div>
          </div>

          <div className="modal-tabs" role="tablist" aria-label="Pilih mode Fitur Cepat AI">
            <button
              type="button"
              role="tab"
              aria-selected={aiTab === 'reminder'}
              className={`btn btn-sm ${aiTab === 'reminder' ? 'btn-primary' : ''}`}
              onClick={() => {
                setAiTab('reminder');
                setErrorMsg('');
              }}
            >
              Pengingat Cepat AI
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={aiTab === 'note'}
              className={`btn btn-sm ${aiTab === 'note' ? 'btn-primary' : ''}`}
              onClick={() => {
                setAiTab('note');
                setErrorMsg('');
              }}
            >
              Buat Catatan Cepat
            </button>
          </div>
        </div>

        {aiTab === 'reminder' ? (
          <form className="modal-form" onSubmit={handleScheduleSubmit}>
            <div className="field-group">
              <label htmlFor="home-ai-input">Tulis jadwal pengingat Anda</label>
              <input
                id="home-ai-input"
                type="text"
                className="field-control home-ai-prompt"
                value={aiInput}
                placeholder="Mis. Ingatkan bayar listrik besok jam 08:30"
                onChange={(e) => applyAiText(e.target.value)}
              />
              <div className="home-chip-row">
                {PROMPT_CHIPS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    className="btn btn-sm home-sample-chip"
                    onClick={() => applyAiText(sample)}
                  >
                    {sample}
                  </button>
                ))}
              </div>
              {detectedParts.length > 0 && (
                <div className="home-detected-row" aria-live="polite">
                  <span>Terbaca otomatis:</span>
                  {detectedParts.map((part) => (
                    <span key={part} className="tag-pill">
                      {part}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="home-ai-grid">
              <div className="field-group" style={{ gridColumn: '1 / -1' }}>
                <label htmlFor="home-ai-title">Apa yang diingatkan</label>
                <input
                  id="home-ai-title"
                  type="text"
                  className="field-control"
                  value={title}
                  placeholder="Isi judul pengingat"
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="home-ai-date">Hari &amp; Tanggal ({dayPreview})</label>
                <input
                  id="home-ai-date"
                  type="date"
                  className="field-control"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="home-ai-time">Jam &amp; Menit</label>
                <input
                  id="home-ai-time"
                  type="time"
                  className="field-control"
                  value={timeStr}
                  onChange={(e) => setTimeStr(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="home-ai-repeat">Ulangi</label>
                <select
                  id="home-ai-repeat"
                  className="field-control"
                  value={repeatRule}
                  onChange={(e) => setRepeatRule(e.target.value as ReminderRepeat)}
                >
                  <option value="none">Sekali saja</option>
                  <option value="daily">Setiap hari</option>
                  <option value="weekly">Setiap minggu</option>
                </select>
              </div>
            </div>

            <div className="home-chip-row">
              <button type="button" className="btn btn-sm" onClick={() => applyTimeOffset(10)}>
                +10 menit
              </button>
              <button type="button" className="btn btn-sm" onClick={() => applyTimeOffset(60)}>
                +1 jam
              </button>
              <button type="button" className="btn btn-sm" onClick={() => applyClockTime('08:00')}>
                08:00
              </button>
              <button type="button" className="btn btn-sm" onClick={() => applyClockTime('19:00')}>
                19:00
              </button>
            </div>

            <label className="check-inline">
              <input
                id="home-ai-wa"
                type="checkbox"
                checked={sendWhatsapp}
                onChange={(e) => setSendWhatsapp(e.target.checked)}
              />
              <span>
                Kirim chat peringatan ke WhatsApp
                {waTargetPhone ? ` (${waTargetPhone})` : ''}
              </span>
            </label>

            {sendWhatsapp && !waTargetPhone && (
              <div className="account-box">
                <label htmlFor="home-ai-wa-phone">Nomor WhatsApp Tujuan (belum diatur)</label>
                <div className="home-inline-wa-row">
                  <input
                    id="home-ai-wa-phone"
                    type="tel"
                    className="field-control"
                    value={quickPhoneDraft}
                    placeholder="081234567890"
                    onChange={(e) => setQuickPhoneDraft(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={busy || !quickPhoneDraft.trim()}
                    onClick={handleSaveInlinePhone}
                  >
                    Simpan Nomor
                  </button>
                </div>
              </div>
            )}

            {statusMsg && (
              <div role="status" className="alert-box alert-box--ok">
                {statusMsg}
              </div>
            )}

            {errorMsg && (
              <div role="alert" className="alert-box alert-box--err">
                {errorMsg}
              </div>
            )}

            <div className="home-ai-actions">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Menyimpan...' : 'Simpan & Jadwalkan Pengingat'}
              </button>
              <button type="button" className="btn btn-sm" onClick={onOpenReminders}>
                Setelan Bot WhatsApp
              </button>
            </div>
          </form>
        ) : (
          <form className="modal-form" onSubmit={handleNoteSubmit}>
            <div className="field-group">
              <label htmlFor="home-ai-note-input">Topik atau daftar hal yang ingin ditulis</label>
              <textarea
                id="home-ai-note-input"
                rows={3}
                className="field-control"
                value={noteInput}
                placeholder="Mis. Persiapan ujian akhir, rangkum bab 1 sampai 4, dan latihan soal"
                onChange={(e) => setNoteInput(e.target.value)}
              />
              <div className="home-chip-row">
                {NOTE_CHIPS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    className="btn btn-sm home-sample-chip"
                    onClick={() => setNoteInput(sample)}
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && (
              <div role="alert" className="alert-box alert-box--err">
                {errorMsg}
              </div>
            )}

            <div className="home-ai-actions">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                Buat Lembar Otomatis
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="home-lower-grid">
        <section className="home-panel" aria-labelledby="home-rem-title">
          <div className="home-panel-head">
            <h2 id="home-rem-title">Pengingat Aktif ({activeReminders.length})</h2>
            <button type="button" className="btn btn-sm" onClick={onOpenReminders}>
              Kelola Semua
            </button>
          </div>

          {activeReminders.length === 0 ? (
            <p className="account-sub">
              Belum ada pengingat aktif. Buat satu di Fitur Cepat AI di atas.
            </p>
          ) : (
            <ul className="home-rem-list">
              {activeReminders.map((rem) => {
                const d = new Date(rem.dueAt);
                const whenText = `${formatIndonesianDayDate(toDateInputStr(d))} · ${toTimeInputStr(d)}`;
                return (
                  <li key={rem.id} className="home-rem-item">
                    <div className="home-rem-main">
                      <strong>{rem.title}</strong>
                      <span className="account-sub">{whenText}</span>
                      {rem.sendWhatsapp && (
                        <>
                          <span className="tag-pill">
                            WA:{' '}
                            {rem.waStatus === 'sent'
                              ? 'Terkirim'
                              : rem.waStatus === 'failed'
                              ? 'Gagal'
                              : 'Siap kirim'}
                          </span>
                          {rem.waStatus === 'failed' && rem.waError && (
                            <span className="account-sub" style={{ color: 'var(--status-err)' }}>
                              {rem.waError}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                    <div className="home-rem-btns">
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          onUpdateReminder(rem.id, {
                            status: 'pending',
                            dueAt: Date.now() + 10 * 60 * 1000,
                            waStatus: rem.sendWhatsapp ? 'pending' : 'none',
                          })
                        }
                      >
                        Tunda 10m
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => onUpdateReminder(rem.id, { status: 'done' })}
                      >
                        Selesai
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="home-panel" aria-labelledby="home-sheets-title">
          <div className="home-panel-head">
            <h2 id="home-sheets-title">Lembar Terbaru &amp; Aksi Cepat</h2>
            <button type="button" className="btn btn-sm" onClick={onOpenTemplates}>
              <TemplateIcon size={14} />
              <span>{TEMPLATES.length} Template</span>
            </button>
          </div>

          <div className="home-quick-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenTemplates}>
              <TemplateIcon size={14} />
              <span>Jelajahi {TEMPLATES.length} Template</span>
            </button>
            <button type="button" className="btn btn-sm" onClick={onCreateDoc}>
              <PlusIcon size={14} />
              <span>Buat Lembar Kosong</span>
            </button>
            <button type="button" className="btn btn-sm" onClick={onCreateDatabase}>
              <TableIcon size={14} />
              <span>Buat Basis Data</span>
            </button>
            <button type="button" className="btn btn-sm" onClick={onLoadStarter}>
              <DocIcon size={14} />
              <span>Muat Panduan Singkat</span>
            </button>
          </div>

          {recentSheets.length === 0 ? (
            <p className="account-sub" style={{ marginTop: 12 }}>
              Belum ada lembar catatan. Pilih Buat Lembar Kosong atau Muat Panduan Singkat.
            </p>
          ) : (
            <ul className="home-sheet-list">
              {recentSheets.map((sheet) => (
                <li key={sheet.id}>
                  <button
                    type="button"
                    className="home-sheet-btn"
                    onClick={() => onOpenSheet(sheet.id)}
                  >
                    {sheet.icon ? (
                      <span aria-hidden="true">{sheet.icon}</span>
                    ) : sheet.kind === 'database' ? (
                      <TableIcon size={15} />
                    ) : (
                      <DocIcon size={15} />
                    )}
                    <span>{sheet.title || 'Tanpa Judul'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
};
