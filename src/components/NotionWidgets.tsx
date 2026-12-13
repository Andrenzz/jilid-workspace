import React, { useEffect, useState } from 'react';
import { makeId } from '../lib/markdown';
import { COVER_PRESETS, resolveCoverStyle } from '../lib/visualPresets';
import type { GalleryCardItem } from '../types/workspace';

export const LiveClockWidget: React.FC = () => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const hour = now.getHours();
  const greeting =
    hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 18 ? 'Selamat sore' : 'Selamat malam';

  const pad = (n: number) => String(n).padStart(2, '0');
  const timeText = `${pad(hour)}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const dateText = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="notion-widget notion-widget--clock">
      <div className="notion-widget-meta">
        <span className="notion-widget-badge">🕒 Jam Langsung</span>
        <span className="account-sub">{greeting}</span>
      </div>
      <div className="notion-clock-time">{timeText}</div>
      <div className="notion-clock-date">{dateText}</div>
    </div>
  );
};

export const InlinePomodoroWidget: React.FC = () => {
  const [minutesPreset, setMinutesPreset] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const applyPreset = (minsVal: number) => {
    setRunning(false);
    setMinutesPreset(minsVal);
    setSecondsLeft(minsVal * 60);
  };

  return (
    <div className="notion-widget notion-widget--pomo">
      <div className="notion-widget-meta">
        <span className="notion-widget-badge">⏱️ Timer Fokus</span>
        <span className="account-sub">{running ? 'Sedang fokus...' : secondsLeft === 0 ? 'Sesi selesai' : 'Siap mulai'}</span>
      </div>
      <div className="notion-pomo-row">
        <span className="notion-pomo-time">
          {mins}:{secs}
        </span>
        <div className="notion-pomo-controls">
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => {
              if (secondsLeft === 0) setSecondsLeft(minutesPreset * 60);
              setRunning((r) => !r);
            }}
          >
            {running ? 'Jeda' : 'Mulai'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => applyPreset(minutesPreset)}
          >
            Reset
          </button>
        </div>
      </div>
      <div className="notion-pomo-presets">
        {[25, 15, 5].map((m) => (
          <button
            key={m}
            type="button"
            className={`btn btn-sm ${minutesPreset === m ? 'is-preset-active' : ''}`}
            onClick={() => applyPreset(m)}
          >
            {m}m
          </button>
        ))}
      </div>
    </div>
  );
};

interface GalleryBlockViewProps {
  items: GalleryCardItem[];
  editable?: boolean;
  onChange?: (items: GalleryCardItem[]) => void;
}

export const GalleryBlockView: React.FC<GalleryBlockViewProps> = ({
  items,
  editable = false,
  onChange,
}) => {
  const safeItems = items.length > 0 ? items : [];

  const updateItem = (id: string, patch: Partial<GalleryCardItem>) => {
    if (!onChange) return;
    onChange(safeItems.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id: string) => {
    if (!onChange) return;
    onChange(safeItems.filter((it) => it.id !== id));
  };

  const addItem = () => {
    if (!onChange) return;
    const presetCover = COVER_PRESETS[safeItems.length % COVER_PRESETS.length];
    onChange([
      ...safeItems,
      {
        id: makeId('crd'),
        icon: '✨',
        title: 'Kartu Baru',
        subtitle: 'Tulis ringkasan singkat di sini',
        tag: 'Umum',
        imageUrl: presetCover.url,
      },
    ]);
  };

  return (
    <div className="notion-gallery-wrap">
      <div className="notion-gallery-grid">
        {safeItems.map((card) => {
          const coverStyle = resolveCoverStyle(card.imageUrl || 'grad:terracotta');
          return (
            <article key={card.id} className="notion-gallery-card">
              <div className="notion-gallery-thumb" style={coverStyle}>
                {card.icon && <span className="notion-gallery-icon">{card.icon}</span>}
                {card.tag && <span className="notion-gallery-tag">{card.tag}</span>}
              </div>

              {editable ? (
                <div className="notion-gallery-body is-editable">
                  <div className="notion-gallery-edit-top">
                    <input
                      type="text"
                      className="field-control notion-card-icon-input"
                      value={card.icon || ''}
                      aria-label="Ikon kartu"
                      placeholder="✨"
                      onChange={(e) => updateItem(card.id, { icon: e.target.value })}
                    />
                    <input
                      type="text"
                      className="field-control"
                      value={card.title}
                      aria-label="Judul kartu"
                      placeholder="Judul kartu..."
                      onChange={(e) => updateItem(card.id, { title: e.target.value })}
                    />
                  </div>
                  <input
                    type="text"
                    className="field-control"
                    value={card.subtitle || ''}
                    aria-label="Subjudul kartu"
                    placeholder="Keterangan singkat..."
                    onChange={(e) => updateItem(card.id, { subtitle: e.target.value })}
                  />
                  <div className="notion-gallery-edit-foot">
                    <select
                      className="block-type-select"
                      aria-label="Gambar sampul kartu"
                      value={card.imageUrl || ''}
                      onChange={(e) => updateItem(card.id, { imageUrl: e.target.value })}
                    >
                      <option value="">Pilih Gambar / Latar...</option>
                      {COVER_PRESETS.map((c) => (
                        <option key={c.id} value={c.url}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => removeItem(card.id)}
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ) : (
                <div className="notion-gallery-body">
                  <h4>{card.title || 'Tanpa Judul'}</h4>
                  {card.subtitle && <p>{card.subtitle}</p>}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {editable && (
        <button type="button" className="btn btn-sm" onClick={addItem} style={{ marginTop: 10 }}>
          + Tambah Kartu Galeri
        </button>
      )}
    </div>
  );
};
