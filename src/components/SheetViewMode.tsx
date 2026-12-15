import React, { useState } from 'react';
import { highlightCodeLine, parseEmbedUrl } from '../lib/codeHighlight';
import type { Block, BlockComment, Sheet, SheetView } from '../types/workspace';
import { BlockCommentsDrawer } from './BlockCommentsDrawer';
import { GalleryBlockView, InlinePomodoroWidget, LiveClockWidget } from './NotionWidgets';

interface SheetViewModeProps {
  sheet: Sheet;
  allSheets: Sheet[];
  readOnly?: boolean;
  sheetComments?: BlockComment[];
  onChangeBlocks: (blocks: Block[]) => void;
  onEnterEdit: () => void;
  onOpenOrCreateWikiLink: (title: string) => void;
  onSwitchView: (view: SheetView) => void;
  onAddComment?: (blockId: string, content: string) => Promise<void> | void;
  onResolveComment?: (commentId: string, resolved: boolean) => Promise<void> | void;
  onDeleteComment?: (commentId: string) => Promise<void> | void;
  onAnnounce: (msg: string) => void;
}

function renderInlineRich(
  text: string,
  allSheets: Sheet[],
  onOpenOrCreateWikiLink: (title: string) => void
): React.ReactNode[] {
  const tokenRegex =
    /(@\[(?:Halaman|Tanggal|Teman):[^\]]+\]|\[\[[^\]]+\]\]|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|https?:\/\/[^\s)]+)/g;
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

    if (token.startsWith('@[') && token.endsWith(']')) {
      const inner = token.slice(2, -1);
      const colonIdx = inner.indexOf(':');
      const mKind = colonIdx >= 0 ? inner.slice(0, colonIdx) : 'Halaman';
      const mVal = colonIdx >= 0 ? inner.slice(colonIdx + 1) : inner;
      if (mKind === 'Halaman') {
        parts.push(
          <button
            key={key}
            type="button"
            className="read-mention-chip is-page"
            onClick={() => onOpenOrCreateWikiLink(mVal)}
          >
            @{mVal}
          </button>
        );
      } else {
        parts.push(
          <span key={key} className="read-mention-chip">
            {mKind === 'Tanggal' ? `📅 ${mVal}` : `@${mVal}`}
          </span>
        );
      }
    } else if (token.startsWith('[[') && token.endsWith(']]')) {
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
  readOnly = false,
  sheetComments = [],
  onChangeBlocks,
  onEnterEdit,
  onOpenOrCreateWikiLink,
  onSwitchView,
  onAddComment,
  onResolveComment,
  onDeleteComment,
  onAnnounce,
}) => {
  const [lightbox, setLightbox] = useState<{ url: string; caption: string } | null>(null);
  const [openCommentBlockId, setOpenCommentBlockId] = useState<string | null>(null);
  const blocks = sheet.blocks;

  const isAllEmpty =
    blocks.length === 0 ||
    blocks.every(
      (b) =>
        b.type !== 'divider' &&
        b.type !== 'image' &&
        b.type !== 'embed' &&
        b.type !== 'table' &&
        b.type !== 'gallery' &&
        b.type !== 'widget' &&
        !b.content.trim()
    );

  const updateBlockById = (id: string, patch: Partial<Block>) => {
    if (readOnly) return;
    onChangeBlocks(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const toggleTodoAt = (id: string, checked: boolean) => {
    updateBlockById(id, { checked });
  };

  const insertInlineTable = () => {
    if (readOnly) return;
    const newBlock: Block = {
      id: `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'table',
      content: '',
      tableHeaders: ['Kolom 1', 'Kolom 2', 'Kolom 3'],
      tableRows: [
        ['', '', ''],
        ['', '', ''],
      ],
    };
    onChangeBlocks([...blocks, newBlock]);
    onAnnounce('Tabel baru ditambahkan. Isi langsung sel atau tambah kolom/baris.');
  };

  const insertInlineTodo = () => {
    if (readOnly) return;
    const newBlock: Block = {
      id: `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'todo',
      content: 'Tugas baru',
      checked: false,
    };
    onChangeBlocks([...blocks, newBlock]);
    onAnnounce('Checklist baru ditambahkan.');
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
              disabled={readOnly}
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
              <code>{highlightCodeLine(block.content)}</code>
            </pre>
          </div>
        );
      case 'embed': {
        if (!block.embedUrl) return null;
        const parsed = parseEmbedUrl(block.embedUrl);
        if (!parsed.isValid) return null;
        return (
          <div key={block.id} id={`block-${block.id}`} className="read-embed-box">
            <div className="read-embed-label">{parsed.label}</div>
            <iframe
              src={parsed.embedUrl}
              title={block.content || parsed.label}
              className="read-embed-frame"
              allowFullScreen
              loading="lazy"
            />
          </div>
        );
      }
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
        const headers = block.tableHeaders || ['Kolom 1', 'Kolom 2', 'Kolom 3'];
        const rows = block.tableRows || [Array(headers.length).fill('')];
        if (readOnly) {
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

        return (
          <div key={block.id} id={`block-${block.id}`} className="block-table-editor is-wysiwyg">
            <div className="block-table-scroll">
              <table className="read-table wysiwyg-table">
                <thead>
                  <tr>
                    {headers.map((header, hi) => (
                      <th key={hi}>
                        <div className="wysiwyg-th-inner">
                          <input
                            type="text"
                            className="table-cell-input is-head"
                            value={header}
                            aria-label={`Judul kolom ${hi + 1}`}
                            onChange={(e) => {
                              const nextHeaders = [...headers];
                              nextHeaders[hi] = e.target.value;
                              updateBlockById(block.id, { tableHeaders: nextHeaders });
                            }}
                          />
                          {headers.length > 1 && (
                            <button
                              type="button"
                              className="wysiwyg-col-remove"
                              aria-label={`Hapus kolom ${hi + 1}`}
                              title="Hapus kolom"
                              onClick={() => {
                                const nextHeaders = headers.filter((_, idx) => idx !== hi);
                                const nextRows = rows.map((r) => r.filter((_, idx) => idx !== hi));
                                updateBlockById(block.id, {
                                  tableHeaders: nextHeaders,
                                  tableRows: nextRows,
                                });
                              }}
                            >
                              ×
                            </button>
                          )}
                        </div>
                      </th>
                    ))}
                    <th className="wysiwyg-add-col-cell">
                      <button
                        type="button"
                        className="wysiwyg-add-col-btn"
                        aria-label="Tambah kolom tabel"
                        title="Tambah kolom"
                        onClick={() => {
                          const nextHeaders = [...headers, `Kolom ${headers.length + 1}`];
                          const nextRows = rows.map((r) => [...r, '']);
                          updateBlockById(block.id, {
                            tableHeaders: nextHeaders,
                            tableRows: nextRows,
                          });
                        }}
                      >
                        +
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, ri) => (
                    <tr key={ri}>
                      {headers.map((_, ci) => (
                        <td key={ci}>
                          <input
                            type="text"
                            className="table-cell-input"
                            value={row[ci] || ''}
                            placeholder="..."
                            aria-label={`Sel baris ${ri + 1} kolom ${ci + 1}`}
                            onChange={(e) => {
                              const nextRows = rows.map((r) => [...r]);
                              if (!nextRows[ri]) nextRows[ri] = Array(headers.length).fill('');
                              nextRows[ri][ci] = e.target.value;
                              updateBlockById(block.id, { tableRows: nextRows });
                            }}
                          />
                        </td>
                      ))}
                      <td className="wysiwyg-row-action-cell">
                        {rows.length > 1 && (
                          <button
                            type="button"
                            className="wysiwyg-row-remove"
                            aria-label={`Hapus baris ${ri + 1}`}
                            title="Hapus baris"
                            onClick={() => {
                              const nextRows = rows.filter((_, idx) => idx !== ri);
                              updateBlockById(block.id, { tableRows: nextRows });
                            }}
                          >
                            ×
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="read-table-inline-bar">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  const nextRows = [...rows, Array(headers.length).fill('')];
                  updateBlockById(block.id, { tableRows: nextRows });
                }}
              >
                + Baris
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  const nextHeaders = [...headers, `Kolom ${headers.length + 1}`];
                  const nextRows = rows.map((r) => [...r, '']);
                  updateBlockById(block.id, { tableHeaders: nextHeaders, tableRows: nextRows });
                }}
              >
                + Kolom
              </button>
            </div>
          </div>
        );
      }
      default: {
        const trimmed = block.content.trim();
        if (!trimmed) return null;
        const inlineCheckbox = block.content.match(/^(\s*[-*]?\s*)\[([ xX])\]\s*(.*)$/);
        if (inlineCheckbox) {
          const isChecked = inlineCheckbox[2].toLowerCase() === 'x';
          const labelText = inlineCheckbox[3] || '(Tugas kosong)';
          return (
            <label
              key={block.id}
              id={`block-${block.id}`}
              className={`read-todo ${isChecked ? 'is-done' : ''}`}
            >
              <input
                type="checkbox"
                disabled={readOnly}
                checked={isChecked}
                onChange={(e) => {
                  const nextContent = `${inlineCheckbox[1]}[${e.target.checked ? 'x' : ' '}] ${inlineCheckbox[3]}`;
                  updateBlockById(block.id, { content: nextContent });
                }}
              />
              <span>{renderInlineRich(labelText, allSheets, onOpenOrCreateWikiLink)}</span>
            </label>
          );
        }
        return (
          <p key={block.id} id={`block-${block.id}`} className="read-p">
            {renderInlineRich(block.content, allSheets, onOpenOrCreateWikiLink)}
          </p>
        );
      }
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
      if (rendered) {
        const blkComments = sheetComments.filter((c) => c.blockId === b.id);
        const isOpen = openCommentBlockId === b.id;
        groupedNodes.push(
          <div key={`wrap_${b.id}`} className="read-block-comment-wrap">
            <div className="read-block-content-line">
              <div style={{ flex: 1, minWidth: 0 }}>{rendered}</div>
              {onAddComment && (
                <button
                  type="button"
                  className={`read-comment-trigger ${blkComments.length > 0 ? 'has-comments' : ''}`}
                  aria-label="Komentar blok"
                  title="Komentar pada blok ini"
                  onClick={() => setOpenCommentBlockId(isOpen ? null : b.id)}
                >
                  💬{blkComments.length > 0 ? ` ${blkComments.length}` : ''}
                </button>
              )}
            </div>
            {onAddComment && onResolveComment && onDeleteComment && (
              <BlockCommentsDrawer
                comments={blkComments}
                open={isOpen}
                onAdd={(txt) => onAddComment(b.id, txt)}
                onResolve={onResolveComment}
                onDelete={onDeleteComment}
              />
            )}
          </div>
        );
      }
      idx += 1;
    }
  }

  return (
    <div className="sheet-read-canvas">
      <div className="read-bar">
        <span className="read-mode-pill">Mode Baca</span>
        <span className="account-sub">
          Ketuk kotak ceklis untuk mencentang langsung atau isi tabel di sini.
        </span>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {!readOnly && (
            <>
              <button type="button" className="btn btn-sm" onClick={insertInlineTable}>
                + Tabel
              </button>
              <button type="button" className="btn btn-sm" onClick={insertInlineTodo}>
                + Ceklis
              </button>
            </>
          )}
          <button type="button" className="btn btn-sm btn-primary" onClick={onEnterEdit}>
            Edit Lembar
          </button>
        </div>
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
