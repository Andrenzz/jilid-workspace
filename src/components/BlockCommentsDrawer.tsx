import React, { useState } from 'react';
import type { BlockComment } from '../types/workspace';

interface BlockCommentsDrawerProps {
  comments: BlockComment[];
  open: boolean;
  onAdd: (text: string) => Promise<void> | void;
  onResolve: (commentId: string, resolved: boolean) => Promise<void> | void;
  onDelete: (commentId: string) => Promise<void> | void;
}

export const BlockCommentsDrawer: React.FC<BlockCommentsDrawerProps> = ({
  comments,
  open,
  onAdd,
  onResolve,
  onDelete,
}) => {
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    setBusy(true);
    try {
      await onAdd(clean);
      setDraft('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="block-comments-drawer" onClick={(e) => e.stopPropagation()}>
      <div className="block-comments-head">
        <strong>Diskusi Blok ({comments.length})</strong>
      </div>
      {comments.length === 0 ? (
        <p className="account-sub" style={{ margin: '4px 0 8px' }}>
          Belum ada komentar di baris ini.
        </p>
      ) : (
        <ul className="block-comments-list">
          {comments.map((c) => (
            <li key={c.id} className={`block-comment-item ${c.resolved ? 'is-resolved' : ''}`}>
              <div className="block-comment-meta">
                <strong>{c.authorName}</strong>
                <span>
                  {new Date(c.createdAt).toLocaleString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p>{c.content}</p>
              <div className="block-comment-actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => void onResolve(c.id, !c.resolved)}
                >
                  {c.resolved ? 'Buka Lagi' : 'Selesai'}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => void onDelete(c.id)}
                >
                  Hapus
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form className="block-comment-form" onSubmit={handleSubmit}>
        <input
          type="text"
          className="field-control"
          style={{ minHeight: 34 }}
          value={draft}
          placeholder="Tulis komentar untuk blok ini..."
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
          Kirim
        </button>
      </form>
    </div>
  );
};
