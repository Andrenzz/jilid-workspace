import React, { useEffect, useMemo, useState } from 'react';
import { t } from '../lib/i18n';
import {
  combineDateTimeMs,
  formatIndonesianDayDate,
  parseIndonesianReminder,
  toDateInputStr,
  toTimeInputStr,
} from '../lib/smartReminderParser';
import { TEMPLATE_CATEGORIES, TEMPLATES, type WorkspaceTemplate } from '../lib/templates';
import { resolveCoverStyle } from '../lib/visualPresets';
import type {
  AppLanguage,
  ReminderItem,
  ReminderRepeat,
} from '../types/workspace';
import { BellIcon, CaptureIcon, DocIcon, PlusIcon, TableIcon, TemplateIcon } from './Icons';

interface CreateHubViewProps {
  language: AppLanguage;
  waTargetPhone: string;
  reminders: ReminderItem[];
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
  onCreateDoc: () => void;
  onCreateDatabase: () => void;
  onUseTemplate: (tpl: WorkspaceTemplate) => void;
  onOpenAllTemplates: () => void;
  onOpenReminders: () => void;
  onOpenQuickCapture: () => void;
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

export const CreateHubView: React.FC<CreateHubViewProps> = ({
  language,
  waTargetPhone,
  reminders,
  onSaveQuickWaPhone,
  onCreateReminder,
  onUpdateReminder,
  onQuickAiNote,
  onCreateDoc,
  onCreateDatabase,
  onUseTemplate,
  onOpenAllTemplates,
  onOpenReminders,
  onOpenQuickCapture,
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

  const [tplCat, setTplCat] = useState<string>('Semua');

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

  const recommendedTemplates = useMemo(() => {
    const list =
      tplCat === 'Semua'
        ? TEMPLATES
        : TEMPLATES.filter((item) => item.category === tplCat);
    return list.slice(0, 12);
  }, [tplCat]);

  const activeReminders = [...reminders]
    .filter((r) => r.status !== 'done')
    .sort((a, b) => a.dueAt - b.dueAt)
    .slice(0, 4);

  return (
    <section className="create-hub-studio" aria-labelledby="create-hub-title">
      <div className="home-feed-head">
        <h1 id="create-hub-title">{t(language, 'createHubTitle')}</h1>
        <p className="home-feed-sub">{t(language, 'createHubSub')}</p>
      </div>

      <div className="create-quick-grid">
        <button type="button" className="create-quick-btn is-primary" onClick={onCreateDoc}>
          <PlusIcon size={18} />
          <span>{t(language, 'blankSheet')}</span>
        </button>
        <button type="button" className="create-quick-btn" onClick={onCreateDatabase}>
          <TableIcon size={18} />
          <span>{t(language, 'databaseLabel')}</span>
        </button>
        <button type="button" className="create-quick-btn" onClick={onOpenQuickCapture}>
          <CaptureIcon size={18} />
          <span>{t(language, 'quickCapture')}</span>
        </button>
        <button type="button" className="create-quick-btn" onClick={onOpenReminders}>
          <BellIcon size={18} />
          <span>{t(language, 'waBotLabel')} ({activeReminders.length})</span>
        </button>
      </div>

      <div className="home-ai-card">
        <div className="home-ai-head">
          <div className="home-ai-title-wrap">
            <DocIcon size={18} />
            <div>
              <h2>{t(language, 'quickAiTitle')}</h2>
              <p className="account-sub">{t(language, 'quickAiSub')}</p>
            </div>
          </div>

          <div className="modal-tabs" role="tablist" aria-label={t(language, 'quickAiTitle')}>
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
              {t(language, 'aiReminderTab')}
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
              {t(language, 'aiNoteTab')}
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
                <label htmlFor="home-ai-date">
                  Tanggal ({formatIndonesianDayDate(dateStr)})
                </label>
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

            <label className="check-inline">
              <input
                id="home-ai-wa"
                type="checkbox"
                checked={sendWhatsapp}
                onChange={(e) => setSendWhatsapp(e.target.checked)}
              />
              <span>
                Kirim peringatan ke WhatsApp{waTargetPhone ? ` (${waTargetPhone})` : ''}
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

      {activeReminders.length > 0 && (
        <article className="home-panel">
          <div className="home-panel-head">
            <h2>Pengingat Aktif ({activeReminders.length})</h2>
            <button type="button" className="btn btn-sm" onClick={onOpenReminders}>
              Kelola Semua
            </button>
          </div>
          <ul className="home-rem-list">
            {activeReminders.map((rem) => (
              <li key={rem.id} className="home-rem-item">
                <div className="home-rem-main">
                  <strong>{rem.title}</strong>
                  <span className="account-sub">
                    {new Date(rem.dueAt).toLocaleString('id-ID', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => onUpdateReminder(rem.id, { status: 'done' })}
                >
                  Selesai
                </button>
              </li>
            ))}
          </ul>
        </article>
      )}

      <section className="create-tpl-section" aria-label="Rekomendasi Template Visual">
        <div className="home-feed-section-row">
          <h2>{t(language, 'recommendedTemplates')} ({TEMPLATES.length})</h2>
          <button type="button" className="btn btn-sm" onClick={onOpenAllTemplates}>
            <TemplateIcon size={15} />
            <span>{t(language, 'viewAllTemplates')} {TEMPLATES.length}</span>
          </button>
        </div>

        <div className="home-filter-chips">
          {['Semua', ...TEMPLATE_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              className={`home-chip-pill ${tplCat === cat ? 'is-selected' : ''}`}
              onClick={() => setTplCat(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="create-tpl-grid">
          {recommendedTemplates.map((tpl) => (
            <div key={tpl.id} className="create-tpl-card">
              <div className="create-tpl-cover" style={resolveCoverStyle(tpl.coverUrl)}>
                <span className="home-note-icon-badge">{tpl.icon || '📄'}</span>
              </div>
              <div className="create-tpl-body">
                <span className="create-tpl-cat">{tpl.category}</span>
                <h3>{tpl.title}</h3>
                <p>{tpl.summary}</p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onUseTemplate(tpl)}
                >
                  {t(language, 'useTemplate')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </section>
  );
};
