import React, { useEffect, useRef, useState } from 'react';
import { parseEmbedUrl } from '../lib/codeHighlight';
import { extractWikiLinks, makeId } from '../lib/markdown';
import type { Block, BlockComment, BlockType, Sheet, UserProfile } from '../types/workspace';
import { BlockCommentsDrawer } from './BlockCommentsDrawer';
import { GalleryBlockView, InlinePomodoroWidget, LiveClockWidget } from './NotionWidgets';

interface BlockEditorProps {
  blocks: Block[];
  allSheets: Sheet[];
  focusedBlockId: string | null;
  friendsList?: UserProfile[];
  sheetComments?: BlockComment[];
  onFocusBlock: (id: string) => void;
  onChangeBlocks: (blocks: Block[]) => void;
  onOpenOrCreateWikiLink: (title: string) => void;
  onAddComment?: (blockId: string, content: string) => Promise<void> | void;
  onResolveComment?: (commentId: string, resolved: boolean) => Promise<void> | void;
  onDeleteComment?: (commentId: string) => Promise<void> | void;
  onAnnounce: (msg: string) => void;
}

const BLOCK_OPTIONS: Array<{ type: BlockType; label: string; hint: string }> = [
  { type: 'paragraph', label: 'Paragraf', hint: 'teks biasa' },
  { type: 'h1', label: 'Judul Besar', hint: '# h1' },
  { type: 'h2', label: 'Subjudul', hint: '## h2' },
  { type: 'h3', label: 'Bagian Kecil', hint: '### h3' },
  { type: 'todo', label: 'Daftar Tugas', hint: '[] ceklis' },
  { type: 'bullet', label: 'Daftar Poin', hint: '- butir' },
  { type: 'number', label: 'Daftar Bernomor', hint: '1. urut' },
  { type: 'table', label: 'Tabel Langsung', hint: 'tabel data' },
  { type: 'image', label: 'Gambar / Foto', hint: 'foto / url' },
  { type: 'embed', label: 'Embed Media & PDF', hint: 'youtube / maps / figma / pdf' },
  { type: 'gallery', label: 'Galeri Kartu', hint: 'kartu visual' },
  { type: 'widget', label: 'Widget Jam & Fokus', hint: 'jam / 25:00' },
  { type: 'callout', label: 'Kotak Sorotan', hint: 'catatan' },
  { type: 'quote', label: 'Kutipan', hint: '> kutip' },
  { type: 'code', label: 'Blok Kode', hint: '``` kode' },
  { type: 'toggle', label: 'Bagian Lipat', hint: 'toggle' },
  { type: 'divider', label: 'Garis Pemisah', hint: '---' },
];

const QUICK_ADD_BUTTONS: Array<{ type: BlockType; icon: string; label: string }> = [
  { type: 'paragraph', icon: '¶', label: 'Teks' },
  { type: 'h2', icon: 'H', label: 'Judul' },
  { type: 'todo', icon: '☑', label: 'Ceklis' },
  { type: 'table', icon: '⊞', label: 'Tabel' },
  { type: 'image', icon: '🖼', label: 'Gambar' },
  { type: 'embed', icon: '▶', label: 'Embed Media' },
  { type: 'gallery', icon: '🗂', label: 'Galeri Kartu' },
  { type: 'widget', icon: '⏱', label: 'Jam & Fokus' },
  { type: 'callout', icon: '💡', label: 'Sorotan' },
  { type: 'toggle', icon: '▸', label: 'Lipatan' },
  { type: 'code', icon: '<>', label: 'Kode' },
  { type: 'divider', icon: '―', label: 'Pemisah' },
];

async function compressLocalImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (file.type === 'image/svg+xml') {
        resolve(dataUrl);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const maxW = 1200;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function autoResizeTextarea(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.max(el.scrollHeight, 28)}px`;
}

export const BlockEditor: React.FC<BlockEditorProps> = ({
  blocks,
  allSheets,
  focusedBlockId,
  friendsList = [],
  sheetComments = [],
  onFocusBlock,
  onChangeBlocks,
  onOpenOrCreateWikiLink,
  onAddComment,
  onResolveComment,
  onDeleteComment,
  onAnnounce,
}) => {
  const [slashBlockId, setSlashBlockId] = useState<string | null>(null);
  const [slashQuery, setSlashQuery] = useState('');
  const [slashIndex, setSlashIndex] = useState(0);
  const [mentionBlockId, setMentionBlockId] = useState<string | null>(null);
  const [mentionQuery, setMentionQuery] = useState('');
  const [openCommentBlockId, setOpenCommentBlockId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  useEffect(() => {
    for (const b of blocks) {
      autoResizeTextarea(textareaRefs.current[b.id] || null);
    }
  }, [blocks]);

  const filteredSlash = BLOCK_OPTIONS.filter((opt) => {
    const q = slashQuery.toLowerCase();
    return opt.label.toLowerCase().includes(q) || opt.hint.toLowerCase().includes(q) || opt.type.includes(q);
  });

  const focusEditor = (id: string) => {
    onFocusBlock(id);
    requestAnimationFrame(() => {
      textareaRefs.current[id]?.focus();
    });
  };

  const updateBlock = (id: string, patch: Partial<Block>) => {
    onChangeBlocks(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const insertBlockAfter = (afterId: string | null, type: BlockType = 'paragraph') => {
    const fresh: Block = {
      id: makeId('blk'),
      type,
      content: '',
      checked: type === 'todo' ? false : undefined,
      language: type === 'code' ? 'javascript' : undefined,
      collapsed: type === 'toggle' ? false : undefined,
      detail: type === 'toggle' ? '' : undefined,
      imageUrl: type === 'image' ? '' : undefined,
      imageCaption: type === 'image' ? '' : undefined,
      tableHeaders: type === 'table' ? ['Kolom 1', 'Kolom 2', 'Kolom 3'] : undefined,
      tableRows: type === 'table' ? [['', '', ''], ['', '', '']] : undefined,
      galleryItems:
        type === 'gallery'
          ? [
              {
                id: makeId('crd'),
                icon: '✨',
                title: 'Kartu Pertama',
                subtitle: 'Isi ringkasan atau target',
                tag: 'Baru',
                imageUrl: '/covers/harian.jpg',
              },
              {
                id: makeId('crd'),
                icon: '📌',
                title: 'Kartu Kedua',
                subtitle: 'Bisa ubah foto dan teks',
                tag: 'Catatan',
                imageUrl: '/covers/kerja.jpg',
              },
            ]
          : undefined,
      widgetType: type === 'widget' ? 'clock' : undefined,
      embedUrl: type === 'embed' ? '' : undefined,
      embedKind: type === 'embed' ? 'youtube' : undefined,
    };

    if (!afterId) {
      const next = [...blocks, fresh];
      onChangeBlocks(next);
      focusEditor(fresh.id);
      return;
    }

    const idx = blocks.findIndex((b) => b.id === afterId);
    const next = [...blocks];
    next.splice(idx + 1, 0, fresh);
    onChangeBlocks(next);
    focusEditor(fresh.id);
  };

  const moveBlock = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChangeBlocks(next);
    focusEditor(moved.id);
  };

  const removeBlock = (id: string) => {
    if (blocks.length <= 1) {
      updateBlock(id, { type: 'paragraph', content: '', checked: false, detail: '' });
      return;
    }
    const idx = blocks.findIndex((b) => b.id === id);
    const next = blocks.filter((b) => b.id !== id);
    onChangeBlocks(next);
    const neighbor = next[Math.max(0, idx - 1)];
    if (neighbor) focusEditor(neighbor.id);
  };

  const applyBlockType = (id: string, type: BlockType, stripSlash = false) => {
    onChangeBlocks(
      blocks.map((b) => {
        if (b.id !== id) return b;
        return {
          ...b,
          type,
          content: stripSlash ? '' : b.content,
          checked: type === 'todo' ? Boolean(b.checked) : undefined,
          language: type === 'code' ? b.language || 'javascript' : undefined,
          collapsed: type === 'toggle' ? false : undefined,
          detail: type === 'toggle' ? b.detail || '' : undefined,
          imageUrl: type === 'image' ? b.imageUrl || '' : undefined,
          imageCaption: type === 'image' ? b.imageCaption || '' : undefined,
          tableHeaders:
            type === 'table' ? b.tableHeaders || ['Kolom 1', 'Kolom 2', 'Kolom 3'] : undefined,
          tableRows: type === 'table' ? b.tableRows || [['', '', '']] : undefined,
          galleryItems:
            type === 'gallery'
              ? b.galleryItems || [
                  {
                    id: makeId('crd'),
                    icon: '✨',
                    title: 'Kartu Baru',
                    subtitle: 'Ringkasan singkat',
                    tag: 'Umum',
                    imageUrl: '/covers/harian.jpg',
                  },
                ]
              : undefined,
          widgetType: type === 'widget' ? b.widgetType || 'clock' : undefined,
          embedUrl: type === 'embed' ? b.embedUrl || '' : undefined,
          embedKind: type === 'embed' ? b.embedKind || 'youtube' : undefined,
        };
      })
    );
    setSlashBlockId(null);
    setSlashQuery('');
    setSlashIndex(0);
    if (
      type !== 'divider' &&
      type !== 'image' &&
      type !== 'embed' &&
      type !== 'table' &&
      type !== 'gallery' &&
      type !== 'widget'
    ) {
      focusEditor(id);
    }
  };

  const handleTextChange = (block: Block, value: string) => {
    if (block.type === 'paragraph') {
      if (value === '# ') return applyBlockType(block.id, 'h1', true);
      if (value === '## ') return applyBlockType(block.id, 'h2', true);
      if (value === '### ') return applyBlockType(block.id, 'h3', true);
      if (value === '- ' || value === '* ') return applyBlockType(block.id, 'bullet', true);
      if (value === '1. ') return applyBlockType(block.id, 'number', true);
      if (value === '[] ') return applyBlockType(block.id, 'todo', true);
      if (value === '> ') return applyBlockType(block.id, 'quote', true);
      if (value === '---') return applyBlockType(block.id, 'divider', true);
    }

    if (value.startsWith('/')) {
      setSlashBlockId(block.id);
      setSlashQuery(value.slice(1));
      setSlashIndex(0);
      setMentionBlockId(null);
    } else if (slashBlockId === block.id) {
      setSlashBlockId(null);
      setSlashQuery('');
    }

    const mMatch = value.match(/(?:^|\s)@([^\s@]*)$/);
    if (mMatch && !value.startsWith('/')) {
      setMentionBlockId(block.id);
      setMentionQuery(mMatch[1] || '');
    } else if (mentionBlockId === block.id) {
      setMentionBlockId(null);
      setMentionQuery('');
    }

    updateBlock(block.id, { content: value });
  };

  const applyMentionToken = (block: Block, token: string) => {
    const nextVal = block.content.replace(/(?:^|\s)@([^\s@]*)$/, (full) => {
      const lead = full.startsWith(' ') ? ' ' : '';
      return `${lead}${token} `;
    });
    updateBlock(block.id, { content: nextVal });
    setMentionBlockId(null);
    setMentionQuery('');
    focusEditor(block.id);
  };

  const todayLabel = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
  });
  const tomorrow = new Date(Date.now() + 86400000).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
  });

  const mentionOptions = (() => {
    const q = mentionQuery.trim().toLowerCase();
    const list: Array<{ label: string; kind: string; token: string }> = [
      { label: `Hari Ini (${todayLabel})`, kind: 'Tanggal', token: `@[Tanggal:Hari Ini (${todayLabel})]` },
      { label: `Besok (${tomorrow})`, kind: 'Tanggal', token: `@[Tanggal:Besok (${tomorrow})]` },
      ...allSheets
        .filter((s) => s.deletedAt === null)
        .slice(0, 8)
        .map((s) => ({
          label: s.title || 'Tanpa Judul',
          kind: 'Halaman',
          token: `@[Halaman:${s.title || 'Tanpa Judul'}]`,
        })),
      ...friendsList.slice(0, 6).map((f) => ({
        label: `${f.displayName} (@${f.username})`,
        kind: 'Teman',
        token: `@[Teman:${f.displayName}]`,
      })),
    ];
    if (!q) return list.slice(0, 8);
    return list
      .filter((item) => item.label.toLowerCase().includes(q) || item.kind.toLowerCase().includes(q))
      .slice(0, 8);
  })();

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>, block: Block) => {
    if (slashBlockId === block.id && filteredSlash.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((i) => (i + 1) % filteredSlash.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((i) => (i - 1 + filteredSlash.length) % filteredSlash.length);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = filteredSlash[slashIndex] || filteredSlash[0];
        if (chosen) applyBlockType(block.id, chosen.type, true);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashBlockId(null);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey && block.type !== 'code') {
      e.preventDefault();
      const continueList: BlockType =
        block.type === 'bullet' || block.type === 'number' || block.type === 'todo'
          ? block.type
          : 'paragraph';
      if (
        (block.type === 'bullet' || block.type === 'number' || block.type === 'todo') &&
        block.content.trim() === ''
      ) {
        updateBlock(block.id, { type: 'paragraph' });
      } else {
        insertBlockAfter(block.id, continueList);
      }
      return;
    }

    if (e.key === 'Backspace' && block.content === '' && blocks.length > 1) {
      e.preventDefault();
      removeBlock(block.id);
    }
  };

  const todoBlocks = blocks.filter((b) => b.type === 'todo');
  const todoDoneCount = todoBlocks.filter((b) => b.checked).length;

  let numberedCounter = 0;

  return (
    <div>
      {todoBlocks.length > 0 && (
        <div className="todo-summary">
          <span>Progres daftar tugas</span>
          <strong>
            {todoDoneCount} / {todoBlocks.length} selesai
          </strong>
        </div>
      )}

      <div className="block-list">
        {blocks.map((block, index) => {
          if (block.type === 'number') numberedCounter += 1;
          else numberedCounter = 0;

          const isFocused = focusedBlockId === block.id;
          const wikiLinks = extractWikiLinks(block.content);
          const blockComments = sheetComments.filter((c) => c.blockId === block.id);
          const commentsOpen = openCommentBlockId === block.id;

          const textClass = [
            'block-textarea',
            block.type === 'h1' ? 'block-textarea--h1' : '',
            block.type === 'h2' ? 'block-textarea--h2' : '',
            block.type === 'h3' ? 'block-textarea--h3' : '',
            block.type === 'todo' && block.checked ? 'block-textarea--done' : '',
            block.type === 'code' ? 'block-code-textarea' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <div
              key={block.id}
              id={`block-${block.id}`}
              className={`block-row ${isFocused ? 'is-focused' : ''} ${
                dragOverIndex === index ? 'is-drag-over' : ''
              }`}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverIndex(index);
              }}
              onDrop={() => {
                if (dragIndex !== null && dragIndex !== index) {
                  const next = [...blocks];
                  const [moved] = next.splice(dragIndex, 1);
                  next.splice(index, 0, moved);
                  onChangeBlocks(next);
                }
                setDragIndex(null);
                setDragOverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setDragOverIndex(null);
              }}
              onClick={() => onFocusBlock(block.id)}
            >
              <div className="block-toolbar">
                <label htmlFor={`type-${block.id}`} className="sr-only">
                  Jenis blok {index + 1}
                </label>
                <select
                  id={`type-${block.id}`}
                  className="block-type-select"
                  value={block.type}
                  onChange={(e) => applyBlockType(block.id, e.target.value as BlockType)}
                >
                  {BLOCK_OPTIONS.map((opt) => (
                    <option key={opt.type} value={opt.type}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={index === 0}
                  aria-label={`Pindahkan blok ${index + 1} ke atas`}
                  onClick={(e) => {
                    e.stopPropagation();
                    moveBlock(index, -1);
                  }}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={index === blocks.length - 1}
                  aria-label={`Pindahkan blok ${index + 1} ke bawah`}
                  onClick={(e) => {
                    e.stopPropagation();
                    moveBlock(index, 1);
                  }}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    insertBlockAfter(block.id, 'paragraph');
                  }}
                >
                  + Bawah
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${commentsOpen ? 'btn-primary' : ''}`}
                  aria-label="Diskusi blok"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenCommentBlockId(commentsOpen ? null : block.id);
                  }}
                >
                  Komentar{blockComments.length > 0 ? ` (${blockComments.length})` : ''}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeBlock(block.id);
                  }}
                >
                  Hapus
                </button>
              </div>

              {block.type === 'divider' ? (
                <hr className="block-divider" />
              ) : block.type === 'widget' ? (
                <div className="notion-widget-editor-wrap">
                  <div className="notion-widget-switch">
                    <button
                      type="button"
                      className={`btn btn-sm ${(block.widgetType || 'clock') === 'clock' ? 'btn-primary' : ''}`}
                      onClick={() => updateBlock(block.id, { widgetType: 'clock' })}
                    >
                      Jam Langsung
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${block.widgetType === 'pomodoro' ? 'btn-primary' : ''}`}
                      onClick={() => updateBlock(block.id, { widgetType: 'pomodoro' })}
                    >
                      Timer Fokus 25:00
                    </button>
                  </div>
                  {block.widgetType === 'pomodoro' ? <InlinePomodoroWidget /> : <LiveClockWidget />}
                </div>
              ) : block.type === 'gallery' ? (
                <GalleryBlockView
                  items={block.galleryItems || []}
                  editable
                  onChange={(nextItems) => updateBlock(block.id, { galleryItems: nextItems })}
                />
              ) : block.type === 'embed' ? (
                <div className="block-image-editor">
                  <div className="block-image-inputs">
                    <input
                      type="url"
                      className="field-control"
                      value={block.embedUrl || ''}
                      aria-label="Tautan YouTube, Google Maps, Figma, atau PDF"
                      placeholder="Tempel link YouTube, Google Maps, Figma, atau PDF..."
                      onChange={(e) => {
                        const val = e.target.value;
                        const parsed = parseEmbedUrl(val);
                        updateBlock(block.id, { embedUrl: val, embedKind: parsed.kind });
                      }}
                    />
                    <label className="btn btn-sm block-upload-btn">
                      <span>Pilih PDF</span>
                      <input
                        type="file"
                        accept="application/pdf"
                        hidden
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            updateBlock(block.id, {
                              embedUrl: String(reader.result || ''),
                              embedKind: 'pdf',
                              content: block.content || f.name,
                            });
                          };
                          reader.readAsDataURL(f);
                        }}
                      />
                    </label>
                  </div>
                  {block.embedUrl && (() => {
                    const parsed = parseEmbedUrl(block.embedUrl);
                    return parsed.isValid ? (
                      <div className="read-embed-box">
                        <div className="read-embed-label">{parsed.label}</div>
                        <iframe
                          src={parsed.embedUrl}
                          title={parsed.label}
                          className="read-embed-frame"
                          allowFullScreen
                          loading="lazy"
                        />
                      </div>
                    ) : null;
                  })()}
                </div>
              ) : block.type === 'image' ? (
                <div className="block-image-editor">
                  <div className="block-image-inputs">
                    <input
                      type="url"
                      className="field-control"
                      value={block.imageUrl || ''}
                      aria-label="URL gambar"
                      placeholder="Tempel URL gambar (https://... atau unggah foto)"
                      onChange={(e) => updateBlock(block.id, { imageUrl: e.target.value })}
                    />
                    <label className="btn btn-sm block-upload-btn">
                      <span>Pilih Foto</span>
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            const compressed = await compressLocalImage(file);
                            updateBlock(block.id, {
                              imageUrl: compressed,
                              imageCaption: block.imageCaption || file.name.replace(/\.[^.]+$/, ''),
                            });
                            onAnnounce('Gambar ditambahkan ke catatan.');
                          } catch {
                            onAnnounce('Gagal memproses gambar.');
                          }
                        }}
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    className="field-control"
                    value={block.imageCaption || ''}
                    aria-label="Keterangan gambar"
                    placeholder="Keterangan gambar (opsional)"
                    onChange={(e) => updateBlock(block.id, { imageCaption: e.target.value })}
                  />
                  {block.imageUrl && (
                    <figure className="block-image-preview">
                      <img src={block.imageUrl} alt={block.imageCaption || 'Pratinjau gambar'} />
                    </figure>
                  )}
                </div>
              ) : block.type === 'table' ? (
                <div className="block-table-editor is-wysiwyg">
                  <div className="block-table-scroll">
                    <table className="read-table wysiwyg-table">
                      <thead>
                        <tr>
                          {(block.tableHeaders || ['Kolom 1', 'Kolom 2']).map((header, hi) => (
                            <th key={hi}>
                              <div className="wysiwyg-th-inner">
                                <input
                                  type="text"
                                  className="table-cell-input is-head"
                                  value={header}
                                  aria-label={`Judul kolom ${hi + 1}`}
                                  onChange={(e) => {
                                    const nextHeaders = [...(block.tableHeaders || ['Kolom 1', 'Kolom 2'])];
                                    nextHeaders[hi] = e.target.value;
                                    updateBlock(block.id, { tableHeaders: nextHeaders });
                                  }}
                                />
                                {(block.tableHeaders?.length || 0) > 1 && (
                                  <button
                                    type="button"
                                    className="wysiwyg-col-remove"
                                    aria-label={`Hapus kolom ${hi + 1}`}
                                    title="Hapus kolom"
                                    onClick={() => {
                                      const nextHeaders = (block.tableHeaders || []).filter((_, idx) => idx !== hi);
                                      const nextRows = (block.tableRows || []).map((r) =>
                                        r.filter((_, idx) => idx !== hi)
                                      );
                                      updateBlock(block.id, { tableHeaders: nextHeaders, tableRows: nextRows });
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
                                const nextHeaders = [
                                  ...(block.tableHeaders || ['Kolom 1', 'Kolom 2']),
                                  `Kolom ${(block.tableHeaders?.length || 2) + 1}`,
                                ];
                                const nextRows = (block.tableRows || [['', '']]).map((r) => [...r, '']);
                                updateBlock(block.id, { tableHeaders: nextHeaders, tableRows: nextRows });
                              }}
                            >
                              +
                            </button>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {(block.tableRows || [['', '']]).map((row, ri) => {
                          const colsCount = (block.tableHeaders || ['Kolom 1', 'Kolom 2']).length;
                          return (
                            <tr key={ri}>
                              {Array.from({ length: colsCount }).map((_, ci) => (
                                <td key={ci}>
                                  <input
                                    type="text"
                                    className="table-cell-input"
                                    value={row[ci] || ''}
                                    placeholder="..."
                                    aria-label={`Sel baris ${ri + 1} kolom ${ci + 1}`}
                                    onChange={(e) => {
                                      const nextRows = (block.tableRows || []).map((r) => [...r]);
                                      if (!nextRows[ri]) nextRows[ri] = Array(colsCount).fill('');
                                      nextRows[ri][ci] = e.target.value;
                                      updateBlock(block.id, { tableRows: nextRows });
                                    }}
                                  />
                                </td>
                              ))}
                              <td className="wysiwyg-row-action-cell">
                                <button
                                  type="button"
                                  className="wysiwyg-row-remove"
                                  aria-label={`Hapus baris ${ri + 1}`}
                                  title="Hapus baris"
                                  onClick={() => {
                                    const nextRows = (block.tableRows || []).filter((_, idx) => idx !== ri);
                                    updateBlock(block.id, {
                                      tableRows: nextRows.length > 0 ? nextRows : [Array(colsCount).fill('')],
                                    });
                                  }}
                                >
                                  ×
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <button
                    type="button"
                    className="wysiwyg-add-row-bar"
                    onClick={() => {
                      const colsCount = (block.tableHeaders || ['Kolom 1', 'Kolom 2']).length;
                      updateBlock(block.id, {
                        tableRows: [...(block.tableRows || []), Array(colsCount).fill('')],
                      });
                    }}
                  >
                    + Tambah baris tabel
                  </button>
                </div>
              ) : block.type === 'code' ? (
                <div className="block-code-box">
                  <div className="block-code-head">
                    <label htmlFor={`lang-${block.id}`} className="sr-only">
                      Bahasa kode
                    </label>
                    <select
                      id={`lang-${block.id}`}
                      className="block-type-select"
                      value={block.language || 'javascript'}
                      onChange={(e) => updateBlock(block.id, { language: e.target.value })}
                    >
                      <option value="javascript">JavaScript</option>
                      <option value="typescript">TypeScript</option>
                      <option value="python">Python</option>
                      <option value="sql">SQL</option>
                      <option value="html">HTML / CSS</option>
                      <option value="text">Teks</option>
                    </select>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(block.content);
                          onAnnounce('Blok kode disalin ke papan klip.');
                        } catch {
                          onAnnounce('Gagal menyalin otomatis. Silakan salin manual.');
                        }
                      }}
                    >
                      Salin kode
                    </button>
                  </div>
                  <textarea
                    ref={(el) => {
                      textareaRefs.current[block.id] = el;
                    }}
                    className={textClass}
                    rows={3}
                    value={block.content}
                    placeholder="Tulis cuplikan kode..."
                    aria-label="Isi blok kode"
                    onFocus={() => onFocusBlock(block.id)}
                    onChange={(e) => {
                      autoResizeTextarea(e.target);
                      handleTextChange(block, e.target.value);
                    }}
                    onKeyDown={(e) => handleTextareaKeyDown(e, block)}
                  />
                </div>
              ) : (
                <div
                  className={
                    block.type === 'callout'
                      ? 'block-callout'
                      : block.type === 'quote'
                      ? 'block-quote'
                      : ''
                  }
                >
                  <div className="block-content-wrap">
                    {block.type === 'todo' && (
                      <input
                        type="checkbox"
                        className="block-checkbox"
                        checked={Boolean(block.checked)}
                        aria-label={`Tandai tugas selesai: ${block.content || 'tugas tanpa judul'}`}
                        onChange={(e) => updateBlock(block.id, { checked: e.target.checked })}
                      />
                    )}
                    {block.type === 'bullet' && (
                      <span className="block-prefix" aria-hidden="true">
                        •
                      </span>
                    )}
                    {block.type === 'number' && (
                      <span className="block-prefix" aria-hidden="true">
                        {numberedCounter}.
                      </span>
                    )}
                    {block.type === 'toggle' && (
                      <button
                        type="button"
                        className="block-toggle-btn"
                        aria-expanded={!block.collapsed}
                        aria-label={block.collapsed ? 'Buka isi lipatan' : 'Tutup isi lipatan'}
                        onClick={() => updateBlock(block.id, { collapsed: !block.collapsed })}
                      >
                        {block.collapsed ? '▸' : '▾'}
                      </button>
                    )}

                    <textarea
                      ref={(el) => {
                        textareaRefs.current[block.id] = el;
                      }}
                      className={textClass}
                      rows={1}
                      value={block.content}
                      aria-label={`Blok ${block.type} nomor ${index + 1}`}
                      placeholder={
                        block.type === 'paragraph'
                          ? "Tulis catatan biasa, atau ketik '/' untuk sisip blok..."
                          : block.type === 'toggle'
                          ? 'Judul bagian yang bisa dilipat...'
                          : 'Tulis isi blok...'
                      }
                      onFocus={() => onFocusBlock(block.id)}
                      onChange={(e) => {
                        autoResizeTextarea(e.target);
                        handleTextChange(block, e.target.value);
                      }}
                      onKeyDown={(e) => handleTextareaKeyDown(e, block)}
                    />
                  </div>

                  {block.type === 'toggle' && !block.collapsed && (
                    <div className="block-toggle-detail">
                      <label htmlFor={`toggle-detail-${block.id}`} className="sr-only">
                        Isi detail lipatan
                      </label>
                      <textarea
                        id={`toggle-detail-${block.id}`}
                        className="block-textarea"
                        rows={2}
                        value={block.detail || ''}
                        placeholder="Isi tersembunyi di dalam lipatan..."
                        onChange={(e) => {
                          autoResizeTextarea(e.target);
                          updateBlock(block.id, { detail: e.target.value });
                        }}
                      />
                    </div>
                  )}
                </div>
              )}

              {wikiLinks.length > 0 && (
                <div className="wikilink-bar" aria-label="Tautan antar lembar">
                  {wikiLinks.map((targetTitle) => {
                    const exists = allSheets.some(
                      (s) =>
                        s.deletedAt === null &&
                        s.title.trim().toLowerCase() === targetTitle.toLowerCase()
                    );
                    return (
                      <button
                        key={targetTitle}
                        type="button"
                        className="wikilink-pill"
                        onClick={() => onOpenOrCreateWikiLink(targetTitle)}
                      >
                        {exists ? `Buka: ${targetTitle}` : `Buat lembar: ${targetTitle}`}
                      </button>
                    );
                  })}
                </div>
              )}

              {mentionBlockId === block.id && mentionOptions.length > 0 && (
                <div className="slash-menu" role="listbox" aria-label="Mention halaman, tanggal, atau teman">
                  <p className="slash-menu-title">Mention (@ Halaman · Tanggal · Teman)</p>
                  <ul className="slash-menu-list">
                    {mentionOptions.map((opt) => (
                      <li key={opt.token}>
                        <button
                          type="button"
                          className="slash-option"
                          onClick={() => applyMentionToken(block, opt.token)}
                        >
                          <span>{opt.label}</span>
                          <span className="slash-hint">{opt.kind}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {onAddComment && onResolveComment && onDeleteComment && (
                <BlockCommentsDrawer
                  comments={blockComments}
                  open={commentsOpen}
                  onAdd={(txt) => onAddComment(block.id, txt)}
                  onResolve={onResolveComment}
                  onDelete={onDeleteComment}
                />
              )}

              {slashBlockId === block.id && (
                <div className="slash-menu" role="listbox" aria-label="Pilih jenis blok">
                  <p className="slash-menu-title">Sisipkan Jenis Blok</p>
                  {filteredSlash.length === 0 ? (
                    <p style={{ margin: '4px 8px', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                      Tidak ada jenis blok yang cocok.
                    </p>
                  ) : (
                    <ul className="slash-menu-list">
                      {filteredSlash.map((opt, optIdx) => (
                        <li key={opt.type}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={optIdx === slashIndex}
                            className={`slash-option ${optIdx === slashIndex ? 'is-selected' : ''}`}
                            onClick={() => applyBlockType(block.id, opt.type, true)}
                          >
                            <span>{opt.label}</span>
                            <span className="slash-hint">{opt.hint}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="friendly-add-block-box">
        <span className="friendly-add-label">+ Tambah Blok ke Catatan</span>
        <div className="insert-block-bar">
          {QUICK_ADD_BUTTONS.map((btnItem) => (
            <button
              key={btnItem.type}
              type="button"
              className="btn btn-sm friendly-block-pill"
              onClick={() => insertBlockAfter(blocks[blocks.length - 1]?.id || null, btnItem.type)}
            >
              <span className="friendly-block-icon" aria-hidden="true">
                {btnItem.icon}
              </span>
              <span>{btnItem.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
