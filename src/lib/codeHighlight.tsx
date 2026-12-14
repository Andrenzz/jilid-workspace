import React from 'react';
import type { EmbedKind } from '../types/workspace';

export interface ParsedEmbedInfo {
  kind: EmbedKind;
  embedUrl: string;
  label: string;
  isValid: boolean;
}

export function parseEmbedUrl(raw: string): ParsedEmbedInfo {
  const input = (raw || '').trim();
  if (!input) {
    return { kind: 'web', embedUrl: '', label: 'Kosong', isValid: false };
  }

  if (input.startsWith('data:application/pdf')) {
    return { kind: 'pdf', embedUrl: input, label: 'Dokumen PDF', isValid: true };
  }

  let parsed: URL;
  try {
    const normalized = /^https?:\/\//i.test(input) ? input : `https://${input}`;
    parsed = new URL(normalized);
  } catch {
    return { kind: 'web', embedUrl: '', label: 'URL tidak valid', isValid: false };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { kind: 'web', embedUrl: '', label: 'Protokol tidak didukung', isValid: false };
  }

  const host = parsed.hostname.toLowerCase();
  const pathAndQuery = `${parsed.pathname}${parsed.search}`.toLowerCase();

  if (host.includes('youtube.com') || host === 'youtu.be') {
    let vid = '';
    if (host === 'youtu.be') {
      vid = parsed.pathname.replace(/^\/+/, '').split('/')[0] || '';
    } else if (parsed.pathname.startsWith('/shorts/')) {
      vid = parsed.pathname.split('/')[2] || '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      vid = parsed.pathname.split('/')[2] || '';
    } else {
      vid = parsed.searchParams.get('v') || '';
    }
    if (vid) {
      return {
        kind: 'youtube',
        embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(vid)}`,
        label: 'Video YouTube',
        isValid: true,
      };
    }
  }

  if (host.includes('figma.com')) {
    return {
      kind: 'figma',
      embedUrl: `https://www.figma.com/embed?embed_host=jilid&url=${encodeURIComponent(parsed.toString())}`,
      label: 'Desain Figma',
      isValid: true,
    };
  }

  if (
    host.includes('google.') &&
    (parsed.pathname.includes('/maps') || parsed.searchParams.has('q'))
  ) {
    if (parsed.pathname.includes('/maps/embed')) {
      return { kind: 'maps', embedUrl: parsed.toString(), label: 'Google Maps', isValid: true };
    }
    const qParam = parsed.searchParams.get('q') || parsed.pathname.replace(/.*\/place\//, '').split('/')[0];
    return {
      kind: 'maps',
      embedUrl: `https://maps.google.com/maps?q=${encodeURIComponent(qParam || 'Jakarta')}&output=embed`,
      label: 'Google Maps',
      isValid: true,
    };
  }

  if (pathAndQuery.includes('.pdf')) {
    return { kind: 'pdf', embedUrl: parsed.toString(), label: 'Dokumen PDF', isValid: true };
  }

  return { kind: 'web', embedUrl: parsed.toString(), label: `Pratinjau Web (${host})`, isValid: true };
}

const TOKEN_RE =
  /(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:const|let|var|function|return|if|else|for|while|import|export|from|async|await|try|catch|class|interface|type|def|print|SELECT|FROM|WHERE|INSERT|UPDATE|CREATE|TABLE|true|false|null|undefined)\b|\b\d+(?:\.\d+)?\b)/g;

export function highlightCodeLine(code: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;

  for (const match of code.matchAll(TOKEN_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      nodes.push(code.slice(lastIndex, idx));
    }
    const token = match[0];
    let cls = 'tok-kw';
    if (token.startsWith('//') || token.startsWith('/*') || token.startsWith('#')) {
      cls = 'tok-com';
    } else if (token.startsWith('"') || token.startsWith("'") || token.startsWith('`')) {
      cls = 'tok-str';
    } else if (/^\d/.test(token)) {
      cls = 'tok-num';
    }
    nodes.push(
      <span key={key++} className={cls}>
        {token}
      </span>
    );
    lastIndex = idx + token.length;
  }

  if (lastIndex < code.length) {
    nodes.push(code.slice(lastIndex));
  }
  return nodes;
}
