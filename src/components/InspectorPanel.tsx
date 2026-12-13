import React from 'react';
import { extractWikiLinks } from '../lib/markdown';
import type { Sheet, SheetSnapshot } from '../types/workspace';

interface InspectorPanelProps {
  sheet: Sheet;
  allSheets: Sheet[];
  isEncrypted: boolean;
  onSelectSheet: (id: string) => void;
  onCreateChildSheet: () => void;
  onFocusBlock: (blockId: string) => void;
  onSaveSnapshot: () => void;
  onRestoreSnapshot: (snapshot: SheetSnapshot) => void;
  onOpenLockModal: () => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  sheet,
  allSheets,
  isEncrypted,
  onSelectSheet,
  onCreateChildSheet,
  onFocusBlock,
  onSaveSnapshot,
  onRestoreSnapshot,
  onOpenLockModal,
}) => {
  const headings = sheet.blocks.filter(
    (b) => (b.type === 'h1' || b.type === 'h2' || b.type === 'h3') && b.content.trim()
  );

  const normalizedTitle = sheet.title.trim().toLowerCase();
  const backlinks = allSheets.filter((other) => {
    if (other.id === sheet.id || other.deletedAt !== null || !normalizedTitle) return false;
    return other.blocks.some((b) =>
      extractWikiLinks(b.content).some((link) => link.toLowerCase() === normalizedTitle)
    );
  });

  const children = allSheets.filter((s) => s.parentId === sheet.id && s.deletedAt === null);
  const charCount = sheet.blocks.reduce((sum, b) => sum + b.content.length, 0);
  const snapshots = sheet.snapshots || [];

  return (
    <aside className="inspector-panel" aria-label="Panel informasi lembar">
      <section className="inspector-box">
        <h2>Daftar Isi</h2>
        {headings.length === 0 ? (
          <p className="inspector-facts">Belum ada judul (H1, H2, atau H3) di naskah ini.</p>
        ) : (
          <ul className="inspector-links">
            {headings.map((h) => (
              <li key={h.id}>
                <button
                  type="button"
                  className="inspector-link-btn"
                  style={{
                    paddingLeft: h.type === 'h3' ? 20 : h.type === 'h2' ? 12 : 8,
                  }}
                  onClick={() => {
                    onFocusBlock(h.id);
                    document.getElementById(`block-${h.id}`)?.scrollIntoView({ block: 'center' });
                  }}
                >
                  {h.content}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="inspector-box">
        <h2>Tautan Balik</h2>
        {backlinks.length === 0 ? (
          <p className="inspector-facts">
            Belum ada lembar lain yang menyebut [[{sheet.title || 'Judul'}]].
          </p>
        ) : (
          <ul className="inspector-links">
            {backlinks.map((b) => (
              <li key={b.id}>
                <button
                  type="button"
                  className="inspector-link-btn"
                  onClick={() => onSelectSheet(b.id)}
                >
                  {b.title || 'Tanpa Judul'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="inspector-box">
        <h2>Sub-Lembar</h2>
        {children.length > 0 && (
          <ul className="inspector-links" style={{ marginBottom: 8 }}>
            {children.map((child) => (
              <li key={child.id}>
                <button
                  type="button"
                  className="inspector-link-btn"
                  onClick={() => onSelectSheet(child.id)}
                >
                  {child.title || 'Tanpa Judul'}
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="btn btn-sm" onClick={onCreateChildSheet}>
          + Tambah Sub-Lembar
        </button>
      </section>

      <section className="inspector-box">
        <h2>Riwayat Versi ({snapshots.length})</h2>
        <button type="button" className="btn btn-sm" onClick={onSaveSnapshot}>
          Simpan Titik Versi
        </button>
        {snapshots.length === 0 ? (
          <p className="inspector-facts" style={{ marginTop: 8 }}>
            Belum ada titik versi tersimpan. Simpan versi sebelum menyunting besar.
          </p>
        ) : (
          <ul className="inspector-links" style={{ marginTop: 8 }}>
            {snapshots.map((snap) => (
              <li key={snap.id} className="snapshot-row">
                <div className="snapshot-meta">
                  <strong>{snap.label}</strong>
                  <span>
                    {new Date(snap.createdAt).toLocaleString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    ({snap.blocks.length} blok)
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onRestoreSnapshot(snap)}
                >
                  Pulihkan
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="inspector-box">
        <h2>Privasi & Detail</h2>
        <div className="inspector-facts">
          <span>Jumlah blok: {sheet.blocks.length}</span>
          <span>Jumlah karakter: {charCount}</span>
          <span>Baris basis data: {sheet.database.rows.length}</span>
          <span>Waktu fokus tercatat: {sheet.focusMinutes || 0} menit</span>
          <span>
            Dibuat:{' '}
            {new Date(sheet.createdAt).toLocaleDateString('id-ID', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </span>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          style={{ marginTop: 10 }}
          onClick={onOpenLockModal}
        >
          {isEncrypted ? 'Atur Kunci AES-GCM' : 'Kunci Lembar dengan PIN'}
        </button>
      </section>
    </aside>
  );
};
