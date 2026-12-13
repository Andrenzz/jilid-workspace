import React, { useMemo, useRef, useState } from 'react';
import { extractWikiLinks } from '../lib/markdown';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import type { Sheet } from '../types/workspace';
import { CloseIcon } from './Icons';

interface KnowledgeGraphModalProps {
  open: boolean;
  sheets: Sheet[];
  activeSheetId: string | null;
  onClose: () => void;
  onSelectSheet: (id: string) => void;
}

interface GraphEdge {
  from: string;
  to: string;
  kind: 'wiki' | 'parent';
}

export const KnowledgeGraphModal: React.FC<KnowledgeGraphModalProps> = ({
  open,
  sheets,
  activeSheetId,
  onClose,
  onSelectSheet,
}) => {
  const [filterText, setFilterText] = useState('');
  const [onlyOrphans, setOnlyOrphans] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  useModalFocusTrap(open, dialogRef, onClose, searchRef);

  const graph = useMemo(() => {
    const alive = sheets.filter((s) => s.deletedAt === null);
    const byTitle = new Map<string, Sheet>();
    for (const s of alive) {
      byTitle.set(s.title.trim().toLowerCase(), s);
    }

    const edges: GraphEdge[] = [];
    const connected = new Set<string>();

    for (const s of alive) {
      if (s.parentId && alive.some((p) => p.id === s.parentId)) {
        edges.push({ from: s.parentId, to: s.id, kind: 'parent' });
        connected.add(s.id);
        connected.add(s.parentId);
      }
      for (const b of s.blocks) {
        for (const link of extractWikiLinks(b.content)) {
          const target = byTitle.get(link.toLowerCase());
          if (target && target.id !== s.id) {
            edges.push({ from: s.id, to: target.id, kind: 'wiki' });
            connected.add(s.id);
            connected.add(target.id);
          }
        }
      }
    }

    const q = filterText.trim().toLowerCase();
    const visibleNodes = alive.filter((s) => {
      if (onlyOrphans && connected.has(s.id)) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    const visibleIds = new Set(visibleNodes.map((n) => n.id));
    const visibleEdges = edges.filter((e) => visibleIds.has(e.from) && visibleIds.has(e.to));

    const width = 620;
    const height = 380;
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(142, Math.max(70, visibleNodes.length * 14));

    const positions = new Map<string, { x: number; y: number }>();
    visibleNodes.forEach((node, idx) => {
      if (visibleNodes.length === 1) {
        positions.set(node.id, { x: cx, y: cy });
        return;
      }
      const angle = (idx / visibleNodes.length) * Math.PI * 2 - Math.PI / 2;
      positions.set(node.id, {
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * (radius * 0.85),
      });
    });

    return {
      nodes: visibleNodes,
      edges: visibleEdges,
      positions,
      connected,
      width,
      height,
    };
  }, [sheets, filterText, onlyOrphans]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="modal-card modal-card--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="graph-modal-title"
      >
        <div className="modal-head">
          <div>
            <h2 id="graph-modal-title">Peta Tautan Antar Lembar</h2>
            <p className="modal-sub">
              Visualisasi hubungan hierarki sub-lembar dan tautan [[wiki-link]]. Klik simpul untuk
              membuka lembar.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Tutup peta tautan"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="tpl-controls" style={{ alignItems: 'center' }}>
          <div className="field-group" style={{ flex: '1 1 220px' }}>
            <label htmlFor="graph-filter-input">Saring judul atau tag</label>
            <input
              ref={searchRef}
              id="graph-filter-input"
              type="search"
              className="field-control"
              value={filterText}
              placeholder="Ketik judul atau tag..."
              onChange={(e) => setFilterText(e.target.value)}
            />
          </div>
          <label className="graph-checkbox-label">
            <input
              type="checkbox"
              className="block-checkbox"
              checked={onlyOrphans}
              onChange={(e) => setOnlyOrphans(e.target.checked)}
            />
            <span>Hanya lembar tanpa tautan</span>
          </label>
        </div>

        {graph.nodes.length === 0 ? (
          <div className="db-empty-state" style={{ marginTop: 12 }}>
            <h3>Tidak ada lembar untuk dipetakan</h3>
            <p>Buat beberapa lembar atau tulis [[Judul Lembar]] untuk melihat peta keterkaitan.</p>
          </div>
        ) : (
          <div className="graph-layout">
            <div className="graph-canvas-wrap">
              <svg
                viewBox={`0 0 ${graph.width} ${graph.height}`}
                className="graph-svg"
                role="img"
                aria-label={`Peta jaringan berisi ${graph.nodes.length} lembar dan ${graph.edges.length} tautan`}
              >
                {graph.edges.map((edge, idx) => {
                  const p1 = graph.positions.get(edge.from);
                  const p2 = graph.positions.get(edge.to);
                  if (!p1 || !p2) return null;
                  return (
                    <line
                      key={`${edge.from}-${edge.to}-${idx}`}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={edge.kind === 'wiki' ? 'var(--accent)' : 'var(--border-strong)'}
                      strokeWidth={edge.kind === 'wiki' ? 2 : 1.5}
                      strokeDasharray={edge.kind === 'parent' ? '4 3' : undefined}
                    />
                  );
                })}

                {graph.nodes.map((node) => {
                  const pos = graph.positions.get(node.id);
                  if (!pos) return null;
                  const isActive = node.id === activeSheetId;
                  const shortTitle =
                    node.title.length > 18 ? `${node.title.slice(0, 16)}...` : node.title || 'Tanpa Judul';

                  return (
                    <g
                      key={node.id}
                      className="graph-node"
                      onClick={() => {
                        onSelectSheet(node.id);
                        onClose();
                      }}
                    >
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={isActive ? 14 : 10}
                        fill={isActive ? 'var(--accent)' : 'var(--bg-surface)'}
                        stroke={isActive ? 'var(--ink-primary)' : 'var(--accent)'}
                        strokeWidth={2.5}
                      />
                      <text
                        x={pos.x}
                        y={pos.y + 24}
                        textAnchor="middle"
                        fill="var(--ink-primary)"
                        fontSize="11"
                        fontWeight={isActive ? '700' : '500'}
                      >
                        {shortTitle}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="graph-legend-list">
              <p className="binder-label" style={{ padding: 0 }}>
                Daftar Simpul ({graph.nodes.length})
              </p>
              <ul className="inspector-links">
                {graph.nodes.map((node) => (
                  <li key={node.id}>
                    <button
                      type="button"
                      className={`inspector-link-btn ${node.id === activeSheetId ? 'is-active-row' : ''}`}
                      onClick={() => {
                        onSelectSheet(node.id);
                        onClose();
                      }}
                    >
                      {node.title || 'Tanpa Judul'}
                      {!graph.connected.has(node.id) ? ' (belum tertaut)' : ''}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
