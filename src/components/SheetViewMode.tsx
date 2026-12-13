import React, { useState } from 'react';
import type { Block, Sheet, SheetView } from '../types/workspace';
import { GalleryBlockView, InlinePomodoroWidget, LiveClockWidget } from './NotionWidgets';

interface SheetViewModeProps {
  sheet: Sheet;
  allSheets: Sheet[];
  onChangeBlocks: (blocks: Block[]) => void;
  onEnterEdit: () => void;
  onOpenOrCreateWikiLink: (title: string) => void;
  onSwitchView: (view: SheetView) => void;
  onAnnounce: (msg: string) => void;
}

function renderInlineRich(
  text: string,
  allSheets: Sheet[],
  onOpenOrCreateWikiLink: (title: string) => void
): React.ReactNode[] {
  const tokenRegex = /(\[\[[^\]]+\]\]|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|https?:\/\/[^\s)]+)/g;
  const parts: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    const key = `tok_${keyCounter++}`;

    if (token.startsWith('[[') && token.endsWith(']]')) {
      const target = token.slice(2, -2).trim();
      const exists = allSheets.some(
        (s) => s.deletedAt === null && s.title.trim().toLowerCase() === target.toLowerCase()
      );
      parts.push(
        <button
          key={key}
          type="button"
          className="read-wikilink"
          title={exists ? `Buka ${target}` : `Buat lembar ${target}`}
          onClick={() => onOpenOrCreateWikiLink(target)}
        >
          {target}
        </button>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(<em key={key}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={key} className="read-inline-code">
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      parts.push(
        <a key={key} href={token} target="_blank" rel="noopener noreferrer" className="read-ext-link">
          {token}
        </a>
      );
    }

    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts.length > 0 ? parts : [text];
}

export const SheetViewMode: React.FC<SheetViewModeProps> = ({
  sheet,
  allSheets,
  onChangeBlocks,
  onEnterEdit,
  onOpenOrCreateWikiLink,
  onSwitchView,
  onAnnounce,
}) => {
  const [lightbox, setLightbox] = useState<{ url: string; caption: string } | null>(null);
  const blocks = sheet.blocks;

  const isAllEmpty =
    blocks.length === 0 ||
    blocks.every(
      (b) =>
        b.type !== 'divider' &&
        b.type !== 'image' &&
        b.type !== 'table' &&
        b.type !== 'gallery' &&
        b.type !== 'widget' &&
        !b.content.trim()
    );

  const toggleTodoAt = (id: string, checked: boolean) => {
    onChangeBlocks(blocks.map((b) => (b.id === id ? { ...b, checked } : b)));
  };

  const renderSingleBlock = (block: Block) => {
    switch (block.type) {
      case 'h1':
        return (
          <h2 key={block.id} id={`block-${block.id}`} className="read-h1">
            {renderInlineRich(block.content, allSheets, onOpenOrCreateWikiLink)}
          </h2>
        );
      case 'h2':
        return (
          <h3 key={block.id} id={`block-${block.id}`} className="read-h2">
            {renderInlineRich(block.content, allSheets, onOpenOrCreateWikiLink)}
          </h3>
        );
      case 'h3':
        return (
          <h4 key={block.id} id={`block-${block.id}`} className="read-h3">
            {renderInlineRich(block.content, allSheets, onOpenOrCreateWikiLink)}
          </h4>
        );
      case 'todo':
        return (
          <label
            key={block.id}
            id={`block-${block.id}`}
            className={`read-todo ${block.checked ? 'is-done' : ''}`}
          >
            <input
              type="checkbox"
              checked={Boolean(block.checked)}
              onChange={(e) => toggleTodoAt(block.id, e.target.checked)}
            />
            <span>{renderInlineRich(block.content || '(Tugas kosong)', allSheets, onOpenOrCreateWikiLink)}</span>
          </label>
        );
      case 'callout':
        return (
          <div key={block.id} id={`block-${block.id}`} className="read-callout">
            {renderInlineRich(block.content, allSheets, onOpenOrCreateWikiLink)}
          </div>
        );
      case 'quote':
        return (
          <blockquote key={block.id} id={`block-${block.id}`} className="read-quote">
            {renderInlineRich(block.content, allSheets, onOpenOrCreateWikiLink)}
          </blockquote>
        );
      case 'code':
        return (
          <div key={block.id} id={`block-${block.id}`} className="read-code">
            <div className="read-code-head">
              <span>{block.language || 'teks'}</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(block.content);
                    onAnnounce('Blok kode disalin ke papan klip.');
                  } catch {
                    onAnnounce('Gagal menyalin kode.');
                  }
                }}
              >
                Salin
              </button>
            </div>
            <pre>
              <code>{block.content}</code>
            </pre>
          </div>
        );
      case 'toggle':
        return (
          <details key={block.id} id={`block-${block.id}`} className="read-toggle" open={!block.collapsed}>
            <summary>{renderInlineRich(block.content || 'Rincian', allSheets, onOpenOrCreateWikiLink)}</summary>
            <div className="read-toggle-body">
              {block.detail ? renderInlineRich(block.detail, allSheets, onOpenOrCreateWikiLink) : 'Belum ada rincian.'}
            </div>
          </details>
        );
      case 'divider':
        return <hr key={block.id} id={`block-${block.id}`} className="block-divider" />;
      case 'widget':
        return (
          <div key={block.id} id={`block-${block.id}`} className="read-widget-wrap">
            {block.widgetType === 'pomodoro' ? <InlinePomodoroWidget /> : <LiveClockWidget />}
          </div>
        );
      case 'gallery':
        return (
          <div key={block.id} id={`block-${block.id}`} className="read-gallery-wrap">
            <GalleryBlockView items={block.galleryItems || []} />
          </div>
        );
      case 'image':
        if (!block.imageUrl) return null;
        return (
          <figure key={block.id} id={`block-${block.id}`} className="read-figure">
            <button
              type="button"
              className="read-figure-btn"
              onClick={() =>
                setLightbox({
                  url: block.imageUrl || '',
                  caption: block.imageCaption || 'Pratinjau gambar',
                })
              }
            >
              <img src={block.imageUrl} alt={block.imageCaption || 'Gambar catatan'} loading="lazy" />
            </button>
            {block.imageCaption && <figcaption>{block.imageCaption}</figcaption>}
          </figure>
        );
      case 'table': {
        const headers = block.tableHeaders || ['Kolom 1', 'Kolom 2'];
        const rows = block.tableRows || [];
        return (
          <div key={block.id} id={`block-${block.id}`} className="read-table-wrap">
            <table className="read-table">
              <thead>
                <tr>
                  {headers.map((h, hi) => (
                    <th key={hi}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, ri) => (
                  <tr key={ri}>
                    {headers.map((_, ci) => (
                      <td key={ci}>
                        {renderInlineRich(String(r[ci] || ''), allSheets, onOpenOrCreateWikiLink)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      default:
        if (!block.content.trim()) return null;
        return (
          <p key={block.id} id={`block-${block.id}`} className="read-p">
            {renderInlineRich(block.content, allSheets, onOpenOrCreateWikiLink)}
          </p>
        );
    }
  };

  // Group consecutive bullet/number items into proper semantic lists
  const groupedNodes: React.ReactNode[] = [];
  let idx = 0;
  while (idx < blocks.length) {
    const b = blocks[idx];
    if (b.type === 'bullet' || b.type === 'number') {
      const listType = b.type;
      const items: Block[] = [];
      while (idx < blocks.length && blocks[idx].type === listType) {
        items.push(blocks[idx]);
        idx += 1;
      }
      const ListTag = listType === 'number' ? 'ol' : 'ul';
      groupedNodes.push(
        <ListTag key={`list_${items[0].id}`} className="read-list">
          {items.map((item) => (
            <li key={item.id} id={`block-${item.id}`}>
              {renderInlineRich(item.content, allSheets, onOpenOrCreateWikiLink)}
            </li>
          ))}
        </ListTag>
      );
    } else {
      const rendered = renderSingleBlock(b);
      if (rendered) groupedNodes.push(rendered);
      idx += 1;
    }
  }

  return (
    <div className="sheet-read-canvas">
      <div className="read-bar">
        <span className="read-mode-pill">Mode Baca</span>
        <span className="account-sub">
          Tampilan ringkas untuk membaca teks, daftar tugas, tabel, dan gambar.
        </span>
        <button type="button" className="btn btn-sm btn-primary" onClick={onEnterEdit}>
          Edit Lembar
        </button>
      </div>

      {isAllEmpty ? (
        <div className="read-empty">
          <p>Lembar ini belum berisi teks, tabel, atau gambar.</p>
          <button type="button" className="btn btn-primary" onClick={onEnterEdit}>
            Mulai Menulis di Mode Edit
          </button>
        </div>
      ) : (
        <article className="read-article">{groupedNodes}</article>
      )}

      {sheet.database.rows.length > 0 && (
        <section className="read-db-section" aria-label="Ringkasan data terlampir">
          <div className="read-db-head">
            <h3>Data Terlampir ({sheet.database.rows.length} baris)</h3>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-sm" onClick={() => onSwitchView('table')}>
                Buka Tabel
              </button>
              <button type="button" className="btn btn-sm" onClick={() => onSwitchView('board')}>
                Buka Papan
              </button>
            </div>
          </div>
          <div className="read-table-wrap">
            <table className="read-table">
              <thead>
                <tr>
                  {sheet.database.columns.map((col) => (
                    <th key={col.id}>{col.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sheet.database.rows.map((row) => (
                  <tr key={row.id}>
                    {sheet.database.columns.map((col) => {
                      const v = row.cells[col.id];
                      const display =
                        typeof v === 'boolean' ? (v ? 'Selesai' : 'Belum') : String(v ?? '');
                      return <td key={col.id}>{display}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {lightbox && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.caption}
          onClick={() => setLightbox(null)}
        >
          <div className="read-lightbox" onClick={(e) => e.stopPropagation()}>
            <img src={lightbox.url} alt={lightbox.caption} />
            <div className="read-lightbox-foot">
              <span>{lightbox.caption}</span>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => setLightbox(null)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
