import React, { useMemo, useState } from 'react';
import { makeId } from '../lib/markdown';
import type { DbColumn, DbColumnType, DbRow, Sheet } from '../types/workspace';

interface DatabaseViewProps {
  sheet: Sheet;
  onUpdateDatabase: (columns: DbColumn[], rows: DbRow[]) => void;
}

const WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export const DatabaseView: React.FC<DatabaseViewProps> = ({ sheet, onUpdateDatabase }) => {
  const { columns, rows } = sheet.database;
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('updated_desc');

  const [showAddColumn, setShowAddColumn] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColType, setNewColType] = useState<DbColumnType>('text');

  const [calCursor, setCalCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [dragRowId, setDragRowId] = useState<string | null>(null);

  const statusCol = columns.find((c) => c.type === 'status') || columns[1];
  const priorityCol = columns.find((c) => c.type === 'priority');
  const dateCol = columns.find((c) => c.type === 'date');
  const titleCol = columns[0];

  const statusOptions = statusCol?.options || ['Rencana', 'Berjalan', 'Selesai'];
  const priorityOptions = priorityCol?.options || ['Rendah', 'Sedang', 'Tinggi'];

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = rows.filter((row) => {
      if (q) {
        const joined = Object.values(row.cells).join(' ').toLowerCase();
        if (!joined.includes(q)) return false;
      }
      if (statusFilter !== 'ALL' && statusCol) {
        if (String(row.cells[statusCol.id] || '') !== statusFilter) return false;
      }
      if (priorityFilter !== 'ALL' && priorityCol) {
        if (String(row.cells[priorityCol.id] || '') !== priorityFilter) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'title_asc' && titleCol) {
        return String(a.cells[titleCol.id] || '').localeCompare(
          String(b.cells[titleCol.id] || ''),
          'id'
        );
      }
      if (sortBy === 'date_asc' && dateCol) {
        return String(a.cells[dateCol.id] || '9999-12-31').localeCompare(
          String(b.cells[dateCol.id] || '9999-12-31')
        );
      }
      return b.updatedAt - a.updatedAt;
    });
  }, [rows, searchQuery, statusFilter, priorityFilter, sortBy, statusCol, priorityCol, titleCol, dateCol]);

  const addRow = (overrides: Record<string, string | boolean | number> = {}) => {
    const now = Date.now();
    const cells: Record<string, string | boolean | number> = {};
    for (const col of columns) {
      if (col.type === 'checkbox') cells[col.id] = false;
      else if (col.type === 'status') cells[col.id] = col.options?.[0] || 'Rencana';
      else if (col.type === 'priority') cells[col.id] = col.options?.[1] || 'Sedang';
      else if (col.type === 'number') cells[col.id] = 0;
      else cells[col.id] = '';
    }
    if (titleCol && !overrides[titleCol.id]) {
      cells[titleCol.id] = 'Item baru';
    }
    const row: DbRow = {
      id: makeId('row'),
      cells: { ...cells, ...overrides },
      createdAt: now,
      updatedAt: now,
    };
    onUpdateDatabase(columns, [row, ...rows]);
  };

  const updateCell = (rowId: string, colId: string, value: string | boolean | number) => {
    const now = Date.now();
    const nextRows = rows.map((row) =>
      row.id === rowId ? { ...row, cells: { ...row.cells, [colId]: value }, updatedAt: now } : row
    );
    onUpdateDatabase(columns, nextRows);
  };

  const deleteRow = (rowId: string) => {
    onUpdateDatabase(
      columns,
      rows.filter((r) => r.id !== rowId)
    );
  };

  const handleAddColumn = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newColName.trim();
    if (!clean) return;
    const col: DbColumn = {
      id: makeId('col'),
      name: clean,
      type: newColType,
      options:
        newColType === 'status'
          ? ['Rencana', 'Berjalan', 'Selesai']
          : newColType === 'priority'
          ? ['Rendah', 'Sedang', 'Tinggi']
          : undefined,
    };
    onUpdateDatabase([...columns, col], rows);
    setNewColName('');
    setShowAddColumn(false);
  };

  const hasFilters = searchQuery.trim() !== '' || statusFilter !== 'ALL' || priorityFilter !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
  };

  const renderCalendar = () => {
    const firstOfMonth = new Date(calCursor.year, calCursor.month, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const gridStart = new Date(calCursor.year, calCursor.month, 1 - startOffset);

    const cells: Array<{ dateStr: string; dayNum: number; inMonth: boolean }> = [];
    for (let i = 0; i < 42; i += 1) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      cells.push({
        dateStr: `${y}-${m}-${day}`,
        dayNum: d.getDate(),
        inMonth: d.getMonth() === calCursor.month,
      });
    }

    const monthTitle = firstOfMonth.toLocaleDateString('id-ID', {
      month: 'long',
      year: 'numeric',
    });

    return (
      <div>
        <div className="cal-head">
          <h2 className="cal-month-title">{monthTitle}</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                setCalCursor((c) =>
                  c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 }
                )
              }
            >
              Sebelumnya
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                const now = new Date();
                setCalCursor({ year: now.getFullYear(), month: now.getMonth() });
              }}
            >
              Hari Ini
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                setCalCursor((c) =>
                  c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 }
                )
              }
            >
              Berikutnya
            </button>
          </div>
        </div>

        <div className="cal-grid">
          {WEEKDAYS_ID.map((day) => (
            <div key={day} className="cal-weekday">
              {day}
            </div>
          ))}
          {cells.map((cell) => {
            const dayRows = dateCol
              ? filteredRows.filter((r) => String(r.cells[dateCol.id] || '') === cell.dateStr)
              : [];

            return (
              <div
                key={cell.dateStr}
                className={`cal-day ${cell.inMonth ? '' : 'is-outside'}`}
              >
                <div className="cal-day-head">
                  <span className="cal-day-num">{cell.dayNum}</span>
                  {dateCol && (
                    <button
                      type="button"
                      className="cal-day-add"
                      aria-label={`Tambah item pada tanggal ${cell.dateStr}`}
                      title={`Tambah item pada ${cell.dateStr}`}
                      onClick={() => addRow({ [dateCol.id]: cell.dateStr })}
                    >
                      +
                    </button>
                  )}
                </div>
                {dayRows.map((row) => (
                  <div key={row.id} className="cal-event-chip">
                    {titleCol ? String(row.cells[titleCol.id] || 'Tanpa judul') : 'Item'}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="db-toolbar">
        <div className="field-group">
          <label htmlFor="db-search">Cari Baris</label>
          <input
            id="db-search"
            type="search"
            className="field-control"
            value={searchQuery}
            placeholder="Ketik kata kunci..."
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {statusCol && (
          <div className="field-group">
            <label htmlFor="db-filter-status">Filter Status</label>
            <select
              id="db-filter-status"
              className="field-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">Semua status</option>
              {statusOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}

        {priorityCol && (
          <div className="field-group">
            <label htmlFor="db-filter-priority">Filter Prioritas</label>
            <select
              id="db-filter-priority"
              className="field-control"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="ALL">Semua prioritas</option>
              {priorityOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="field-group">
          <label htmlFor="db-sort">Urutkan</label>
          <select
            id="db-sort"
            className="field-control"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="updated_desc">Terbaru diubah</option>
            <option value="title_asc">Judul A-Z</option>
            <option value="date_asc">Tanggal terdekat</option>
          </select>
        </div>

        <button type="button" className="btn btn-primary" onClick={() => addRow()}>
          + Baris Baru
        </button>

        <button
          type="button"
          className="btn"
          aria-expanded={showAddColumn}
          onClick={() => setShowAddColumn((v) => !v)}
        >
          + Kolom Baru
        </button>
      </div>

      {showAddColumn && (
        <form className="db-toolbar" onSubmit={handleAddColumn}>
          <div className="field-group">
            <label htmlFor="new-col-name">Nama Kolom</label>
            <input
              id="new-col-name"
              type="text"
              className="field-control"
              value={newColName}
              placeholder="Mis. Penanggung Jawab"
              required
              onChange={(e) => setNewColName(e.target.value)}
            />
          </div>
          <div className="field-group">
            <label htmlFor="new-col-type">Tipe Kolom</label>
            <select
              id="new-col-type"
              className="field-control"
              value={newColType}
              onChange={(e) => setNewColType(e.target.value as DbColumnType)}
            >
              <option value="text">Teks</option>
              <option value="number">Angka</option>
              <option value="date">Tanggal</option>
              <option value="checkbox">Ceklis</option>
              <option value="status">Status</option>
              <option value="priority">Prioritas</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary">
            Simpan Kolom
          </button>
          <button type="button" className="btn" onClick={() => setShowAddColumn(false)}>
            Batal
          </button>
        </form>
      )}

      {rows.length === 0 && sheet.activeView !== 'calendar' ? (
        <div className="db-empty-state">
          <h2>Basis data belum memiliki baris</h2>
          <p>
            Tambahkan baris pertama untuk mulai mencatat agenda, daftar belanja, proyek, atau
            pelacak tugas harian.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => addRow()}>
            Tambah Baris Pertama
          </button>
        </div>
      ) : filteredRows.length === 0 && sheet.activeView !== 'calendar' ? (
        <div className="db-empty-state">
          <h2>Tidak ada baris yang cocok</h2>
          <p>Filter atau pencarian saat ini menyembunyikan semua baris data yang ada.</p>
          {hasFilters && (
            <button type="button" className="btn btn-primary" onClick={resetFilters}>
              Reset Filter
            </button>
          )}
        </div>
      ) : sheet.activeView === 'board' ? (
        <div className="board-grid">
          {statusOptions.map((colStatus) => {
            const colRows = filteredRows.filter((r) =>
              statusCol ? String(r.cells[statusCol.id] || statusOptions[0]) === colStatus : false
            );

            return (
              <section
                key={colStatus}
                className="board-col"
                aria-label={`Kolom papan ${colStatus}`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragRowId && statusCol) {
                    updateCell(dragRowId, statusCol.id, colStatus);
                  }
                  setDragRowId(null);
                }}
              >
                <div className="board-col-head">
                  <h2 className="board-col-title">{colStatus}</h2>
                  <span className="board-count">{colRows.length}</span>
                </div>

                {colRows.map((row) => (
                  <article
                    key={row.id}
                    className="board-card"
                    draggable
                    onDragStart={() => setDragRowId(row.id)}
                    onDragEnd={() => setDragRowId(null)}
                  >
                    {titleCol && (
                      <>
                        <label htmlFor={`card-title-${row.id}`} className="sr-only">
                          Judul kartu
                        </label>
                        <input
                          id={`card-title-${row.id}`}
                          type="text"
                          className="cell-input"
                          style={{ fontWeight: 600 }}
                          value={String(row.cells[titleCol.id] || '')}
                          onChange={(e) => updateCell(row.id, titleCol.id, e.target.value)}
                        />
                      </>
                    )}

                    <div className="board-card-meta">
                      {priorityCol && (
                        <span>Prioritas: {String(row.cells[priorityCol.id] || '-')}</span>
                      )}
                      {dateCol && row.cells[dateCol.id] && (
                        <span>{String(row.cells[dateCol.id])}</span>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      {statusCol && (
                        <>
                          <label htmlFor={`card-move-${row.id}`} className="sr-only">
                            Ubah status kartu
                          </label>
                          <select
                            id={`card-move-${row.id}`}
                            className="field-control"
                            style={{ flex: 1, minHeight: 36 }}
                            value={String(row.cells[statusCol.id] || colStatus)}
                            onChange={(e) => updateCell(row.id, statusCol.id, e.target.value)}
                          >
                            {statusOptions.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        aria-label="Hapus kartu"
                        onClick={() => deleteRow(row.id)}
                      >
                        Hapus
                      </button>
                    </div>
                  </article>
                ))}

                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => addRow(statusCol ? { [statusCol.id]: colStatus } : {})}
                >
                  + Tambah di {colStatus}
                </button>
              </section>
            );
          })}
        </div>
      ) : sheet.activeView === 'calendar' ? (
        renderCalendar()
      ) : (
        <div className="table-scroll">
          <table className="db-table">
            <thead>
              <tr>
                {columns.map((col) => (
                  <th key={col.id} scope="col">
                    {col.name}
                  </th>
                ))}
                <th scope="col">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => (
                <tr key={row.id}>
                  {columns.map((col) => {
                    const cellId = `cell-${row.id}-${col.id}`;
                    const value = row.cells[col.id];

                    if (col.type === 'checkbox') {
                      return (
                        <td key={col.id} data-label={col.name}>
                          <label htmlFor={cellId} className="sr-only">
                            {col.name}
                          </label>
                          <input
                            id={cellId}
                            type="checkbox"
                            className="block-checkbox"
                            checked={Boolean(value)}
                            onChange={(e) => updateCell(row.id, col.id, e.target.checked)}
                          />
                        </td>
                      );
                    }

                    if (col.type === 'status' || col.type === 'priority') {
                      const opts = col.options || [];
                      return (
                        <td key={col.id} data-label={col.name}>
                          <label htmlFor={cellId} className="sr-only">
                            {col.name}
                          </label>
                          <select
                            id={cellId}
                            className="cell-select"
                            value={String(value ?? opts[0] ?? '')}
                            onChange={(e) => updateCell(row.id, col.id, e.target.value)}
                          >
                            {opts.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </td>
                      );
                    }

                    if (col.type === 'date') {
                      return (
                        <td key={col.id} data-label={col.name}>
                          <label htmlFor={cellId} className="sr-only">
                            {col.name}
                          </label>
                          <input
                            id={cellId}
                            type="date"
                            className="cell-input"
                            value={String(value ?? '')}
                            onChange={(e) => updateCell(row.id, col.id, e.target.value)}
                          />
                        </td>
                      );
                    }

                    if (col.type === 'number') {
                      return (
                        <td key={col.id} data-label={col.name}>
                          <label htmlFor={cellId} className="sr-only">
                            {col.name}
                          </label>
                          <input
                            id={cellId}
                            type="number"
                            className="cell-input"
                            value={Number(value ?? 0)}
                            onChange={(e) => updateCell(row.id, col.id, Number(e.target.value))}
                          />
                        </td>
                      );
                    }

                    return (
                      <td key={col.id} data-label={col.name}>
                        <label htmlFor={cellId} className="sr-only">
                          {col.name}
                        </label>
                        <input
                          id={cellId}
                          type="text"
                          className="cell-input"
                          value={String(value ?? '')}
                          onChange={(e) => updateCell(row.id, col.id, e.target.value)}
                        />
                      </td>
                    );
                  })}
                  <td data-label="Aksi">
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => deleteRow(row.id)}
                    >
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
