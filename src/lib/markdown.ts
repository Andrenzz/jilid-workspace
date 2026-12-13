import type { Block, DbColumn, DbRow, Sheet } from '../types/workspace';

export function makeId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function extractWikiLinks(text: string): string[] {
  const matches = text.matchAll(/\[\[([^\]]+)\]\]/g);
  const unique = new Set<string>();
  for (const m of matches) {
    const label = m[1].trim();
    if (label) unique.add(label);
  }
  return Array.from(unique);
}

export function sheetToMarkdown(sheet: Sheet): string {
  const lines: string[] = [`# ${sheet.title || 'Tanpa Judul'}`, ''];

  if (sheet.tags.length > 0) {
    lines.push(`Tag: ${sheet.tags.join(', ')}`, '');
  }

  let listIndex = 1;
  for (const block of sheet.blocks) {
    if (block.type !== 'number') listIndex = 1;
    switch (block.type) {
      case 'h1':
        lines.push(`# ${block.content}`, '');
        break;
      case 'h2':
        lines.push(`## ${block.content}`, '');
        break;
      case 'h3':
        lines.push(`### ${block.content}`, '');
        break;
      case 'todo':
        lines.push(`- [${block.checked ? 'x' : ' '}] ${block.content}`);
        break;
      case 'bullet':
        lines.push(`- ${block.content}`);
        break;
      case 'number':
        lines.push(`${listIndex}. ${block.content}`);
        listIndex += 1;
        break;
      case 'callout':
        lines.push(`> Catatan: ${block.content}`, '');
        break;
      case 'quote':
        lines.push(`> ${block.content}`, '');
        break;
      case 'code':
        lines.push(`\`\`\`${block.language || ''}`, block.content, '```', '');
        break;
      case 'toggle':
        lines.push(`- **${block.content}**`);
        if (block.detail) lines.push(`  ${block.detail}`);
        lines.push('');
        break;
      case 'divider':
        lines.push('---', '');
        break;
      case 'image':
        if (block.imageUrl) {
          lines.push(`![${block.imageCaption || block.content || 'Gambar'}](${block.imageUrl})`, '');
        }
        break;
      case 'table': {
        const headers = block.tableHeaders || ['Kolom 1', 'Kolom 2'];
        const tRows = block.tableRows || [];
        lines.push(`| ${headers.map((h) => h.replace(/\|/g, '\\|')).join(' | ')} |`);
        lines.push(`| ${headers.map(() => '---').join(' | ')} |`);
        for (const r of tRows) {
          const cells = headers.map((_, ci) => String(r[ci] || '').replace(/\|/g, '\\|'));
          lines.push(`| ${cells.join(' | ')} |`);
        }
        lines.push('');
        break;
      }
      default:
        lines.push(block.content, '');
        break;
    }
  }

  if (sheet.database.rows.length > 0 && sheet.database.columns.length > 0) {
    lines.push('## Basis Data', '');
    const cols = sheet.database.columns;
    lines.push(`| ${cols.map((c) => c.name).join(' | ')} |`);
    lines.push(`| ${cols.map(() => '---').join(' | ')} |`);
    for (const row of sheet.database.rows) {
      const cells = cols.map((c) => {
        const val = row.cells[c.id];
        if (typeof val === 'boolean') return val ? 'Ya' : 'Tidak';
        return String(val ?? '').replace(/\|/g, '\\|');
      });
      lines.push(`| ${cells.join(' | ')} |`);
    }
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

export function markdownToSheet(filename: string, rawText: string): Sheet {
  const now = Date.now();
  const rawLines = rawText.replace(/\r\n/g, '\n').split('\n');
  let title = filename.replace(/\.(md|markdown|txt)$/i, '').trim() || 'Impor Markdown';
  const blocks: Block[] = [];
  let inCode = false;
  let codeLang = '';
  let codeLines: string[] = [];

  for (let i = 0; i < rawLines.length; i += 1) {
    const line = rawLines[i];
    if (line.startsWith('```')) {
      if (!inCode) {
        inCode = true;
        codeLang = line.slice(3).trim();
        codeLines = [];
      } else {
        blocks.push({
          id: makeId('blk'),
          type: 'code',
          language: codeLang || 'text',
          content: codeLines.join('\n'),
        });
        inCode = false;
      }
      continue;
    }

    if (inCode) {
      codeLines.push(line);
      continue;
    }

    if (i === 0 && line.startsWith('# ')) {
      title = line.slice(2).trim() || title;
      continue;
    }

    if (line.trim() === '---') {
      blocks.push({ id: makeId('blk'), type: 'divider', content: '' });
    } else if (line.startsWith('### ')) {
      blocks.push({ id: makeId('blk'), type: 'h3', content: line.slice(4) });
    } else if (line.startsWith('## ')) {
      blocks.push({ id: makeId('blk'), type: 'h2', content: line.slice(3) });
    } else if (line.startsWith('# ')) {
      blocks.push({ id: makeId('blk'), type: 'h1', content: line.slice(2) });
    } else if (/^- \[[xX ]\] /.test(line)) {
      const checked = line[3].toLowerCase() === 'x';
      blocks.push({ id: makeId('blk'), type: 'todo', checked, content: line.slice(6) });
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      blocks.push({ id: makeId('blk'), type: 'bullet', content: line.slice(2) });
    } else if (/^\d+\.\s+/.test(line)) {
      blocks.push({
        id: makeId('blk'),
        type: 'number',
        content: line.replace(/^\d+\.\s+/, ''),
      });
    } else if (line.startsWith('> ')) {
      blocks.push({ id: makeId('blk'), type: 'quote', content: line.slice(2) });
    } else if (line.trim().length > 0) {
      blocks.push({ id: makeId('blk'), type: 'paragraph', content: line });
    }
  }

  if (blocks.length === 0) {
    blocks.push({ id: makeId('blk'), type: 'paragraph', content: '' });
  }

  return {
    id: makeId('sht'),
    parentId: null,
    title,
    kind: 'doc',
    activeView: 'doc',
    pinned: false,
    tags: [],
    blocks,
    database: defaultDatabaseSchema(),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

export function defaultDatabaseSchema(): { columns: DbColumn[]; rows: DbRow[] } {
  return {
    columns: [
      { id: 'col_title', name: 'Judul Item', type: 'text' },
      {
        id: 'col_status',
        name: 'Status',
        type: 'status',
        options: ['Rencana', 'Berjalan', 'Selesai'],
      },
      {
        id: 'col_priority',
        name: 'Prioritas',
        type: 'priority',
        options: ['Rendah', 'Sedang', 'Tinggi'],
      },
      { id: 'col_date', name: 'Tanggal', type: 'date' },
      { id: 'col_done', name: 'Tuntas', type: 'checkbox' },
    ],
    rows: [],
  };
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
