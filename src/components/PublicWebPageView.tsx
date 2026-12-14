import React, { useEffect, useState } from 'react';
import { highlightCodeLine, parseEmbedUrl } from '../lib/codeHighlight';
import { isSupabaseEnabled, sbGetPublicSheetBySlug } from '../lib/supabaseClient';
import { resolveCoverStyle } from '../lib/visualPresets';
import type { Sheet, UserProfile } from '../types/workspace';
import { JilidMark } from './Icons';

interface PublicWebPageViewProps {
  slug: string;
  onExitToApp: () => void;
}

export const PublicWebPageView: React.FC<PublicWebPageViewProps> = ({ slug, onExitToApp }) => {
  const [loading, setLoading] = useState(true);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [author, setAuthor] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (!isSupabaseEnabled()) {
      setLoading(false);
      return;
    }
    sbGetPublicSheetBySlug(slug)
      .then((res) => {
        if (res) {
          setSheet(res.sheet);
          setAuthor(res.author);
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  return (
    <div className="public-web-shell">
      <header className="public-web-topbar">
        <div className="brand-group">
          <JilidMark size={22} />
          <strong>Jilid Web Publik</strong>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onExitToApp}>
          Buka Aplikasi Jilid
        </button>
      </header>

      <main className="public-web-main">
        {loading ? (
          <div className="home-panel">
            <p className="account-sub">Memuat halaman publik...</p>
          </div>
        ) : !sheet ? (
          <div className="home-panel">
            <h1>Halaman Tidak Ditemukan</h1>
            <p className="account-sub">
              Tautan halaman publik ini mungkin sudah dimatikan oleh pemiliknya.
            </p>
            <button type="button" className="btn btn-primary" onClick={onExitToApp}>
              Kembali ke Beranda Jilid
            </button>
          </div>
        ) : (
          <article className="public-web-article">
            {sheet.coverUrl && (
              <div className="sheet-cover-banner" style={resolveCoverStyle(sheet.coverUrl)} />
            )}
            <div className="public-web-head">
              {sheet.icon && <div className="public-web-icon">{sheet.icon}</div>}
              <h1>{sheet.title || 'Tanpa Judul'}</h1>
              {author && (
                <div className="public-web-author">
                  <span>Oleh {author.displayName} (@{author.username})</span>
                  <span>
                    Diperbarui {new Date(sheet.updatedAt).toLocaleDateString('id-ID')}
                  </span>
                </div>
              )}
            </div>

            <div className="read-article">
              {sheet.blocks.map((blk) => {
                if (blk.type === 'divider') return <hr key={blk.id} className="read-divider" />;
                if (blk.type === 'image' && blk.imageUrl) {
                  return (
                    <figure key={blk.id} className="read-figure">
                      <img src={blk.imageUrl} alt={blk.imageCaption || 'Gambar'} />
                      {blk.imageCaption && <figcaption>{blk.imageCaption}</figcaption>}
                    </figure>
                  );
                }
                if (blk.type === 'embed' && blk.embedUrl) {
                  const info = parseEmbedUrl(blk.embedUrl);
                  return (
                    <div key={blk.id} className="read-embed-box">
                      <div className="read-embed-label">{info.label}</div>
                      <iframe
                        src={info.embedUrl}
                        title={blk.content || info.label}
                        className="read-embed-frame"
                        allowFullScreen
                        loading="lazy"
                      />
                    </div>
                  );
                }
                if (blk.type === 'code') {
                  return (
                    <div key={blk.id} className="read-code">
                      <div className="read-code-head">
                        <span>{blk.language || 'kode'}</span>
                      </div>
                      <pre>
                        <code>{highlightCodeLine(blk.content)}</code>
                      </pre>
                    </div>
                  );
                }
                if (blk.type === 'table') {
                  const headers = blk.tableHeaders || ['Kolom 1', 'Kolom 2'];
                  const rows = blk.tableRows || [];
                  return (
                    <div key={blk.id} className="read-table-wrap">
                      <table className="read-table">
                        <thead>
                          <tr>
                            {headers.map((h, i) => (
                              <th key={i}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((r, ri) => (
                            <tr key={ri}>
                              {headers.map((_, ci) => (
                                <td key={ci}>{r[ci] || ''}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                }
                if (blk.type === 'callout') {
                  return (
                    <div key={blk.id} className="read-callout">
                      {blk.content}
                    </div>
                  );
                }
                if (blk.type === 'h1') return <h2 key={blk.id} className="read-h1">{blk.content}</h2>;
                if (blk.type === 'h2') return <h3 key={blk.id} className="read-h2">{blk.content}</h3>;
                if (blk.type === 'h3') return <h4 key={blk.id} className="read-h3">{blk.content}</h4>;
                return (
                  <p key={blk.id} className="read-p">
                    {blk.content}
                  </p>
                );
              })}
            </div>
          </article>
        )}
      </main>
    </div>
  );
};
