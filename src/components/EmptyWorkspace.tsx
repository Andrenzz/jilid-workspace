import React from 'react';
import { TEMPLATES } from '../lib/templates';

interface EmptyWorkspaceProps {
  onCreateDoc: () => void;
  onCreateDatabase: () => void;
  onOpenTemplates: () => void;
  onLoadStarter: () => void;
}

export const EmptyWorkspace: React.FC<EmptyWorkspaceProps> = ({
  onCreateDoc,
  onCreateDatabase,
  onOpenTemplates,
  onLoadStarter,
}) => {
  return (
    <section className="empty-studio" aria-labelledby="empty-title">
      <h1 id="empty-title">Meja kerja masih kosong</h1>
      <p>
        Belum ada lembar catatan atau basis data yang tersimpan di perangkat ini. Buat lembar
        baru, pilih dari {TEMPLATES.length} template siap pakai, atau muat panduan singkat.
      </p>
      <div className="empty-studio-actions">
        <button type="button" className="btn btn-primary" onClick={onOpenTemplates}>
          Jelajahi {TEMPLATES.length} Template
        </button>
        <button type="button" className="btn" onClick={onCreateDoc}>
          Buat Lembar Kosong
        </button>
        <button type="button" className="btn" onClick={onCreateDatabase}>
          Buat Basis Data
        </button>
        <button type="button" className="btn" onClick={onLoadStarter}>
          Muat Panduan Singkat
        </button>
      </div>
    </section>
  );
};
