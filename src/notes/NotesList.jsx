import { useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { Icon } from '../components/Icons.jsx';
import { formatRelativeTime } from './dateUtils.js';

export function NotesList({
  notes,
  activeNoteId,
  loading,
  creating,
  userEmail,
  open,
  collapsed,
  onCloseMobile,
  onSelectNote,
  onCreateNote,
  onDeleteNote,
  onOpenSettings,
  onSignOut,
}) {
  const [query, setQuery] = useState('');
  const [noteToDelete, setNoteToDelete] = useState(null);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        (n.title || '').toLowerCase().includes(q) || (n.content || '').toLowerCase().includes(q)
    );
  }, [notes, query]);

  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onCloseMobile} aria-hidden="true" />}
      <aside
        className={`sidebar ${open ? 'open' : ''} ${collapsed ? 'collapsed' : ''}`}
        aria-label="Notes navigation"
        aria-hidden={collapsed || undefined}
      >
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span className="sidebar-brand-icon">
              <Icon name="note" size={16} />
            </span>
            <span className="sidebar-brand-name">Notes</span>
          </div>
          <div className="sidebar-header-actions">
            <button
              type="button"
              className="btn btn-primary sidebar-new-btn"
              onClick={onCreateNote}
              disabled={creating}
              aria-label="Create new note"
            >
              <Icon name="plus" size={15} />
              <span>{creating ? 'Creating…' : 'New note'}</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon mobile-only-btn"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        </div>

        <div className="sidebar-search">
          <Icon name="search" size={14} className="sidebar-search-icon" />
          <input
            type="search"
            className="sidebar-search-input"
            placeholder="Search notes…"
            aria-label="Search notes by title or content"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="sidebar-list" role="list">
          {loading ? (
            <div className="sidebar-empty">Loading notes…</div>
          ) : filteredNotes.length === 0 ? (
            <div className="sidebar-empty">
              {query.trim() ? 'No matching notes.' : 'No notes yet. Create one to begin.'}
            </div>
          ) : (
            filteredNotes.map((note) => {
              const isActive = note.id === activeNoteId;
              const displayTitle = note.title?.trim() || 'Untitled note';
              return (
                <div
                  key={note.id}
                  role="listitem"
                  className={`sidebar-item ${isActive ? 'active' : ''}`}
                >
                  <button
                    type="button"
                    className="sidebar-item-main"
                    onClick={() => {
                      onSelectNote(note.id);
                      onCloseMobile();
                    }}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span className="sidebar-item-title" dir="auto">
                      {displayTitle}
                    </span>
                    <span className="sidebar-item-meta">{formatRelativeTime(note.updated_at)}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon sidebar-item-delete"
                    aria-label={`Delete ${displayTitle}`}
                    title="Delete note"
                    onClick={(e) => {
                      e.stopPropagation();
                      setNoteToDelete(note);
                    }}
                  >
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-user" title={userEmail || ''}>
            {userEmail || 'Signed in'}
          </div>
          <div className="sidebar-footer-actions">
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={onOpenSettings}
              aria-label="Open settings"
              title="Settings"
            >
              <Icon name="settings" size={16} />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={onSignOut}
              aria-label="Sign out"
              title="Sign out"
            >
              <Icon name="logout" size={16} />
            </button>
          </div>
        </div>
      </aside>

      <ConfirmDialog
        open={Boolean(noteToDelete)}
        title="Delete note?"
        message={`"${noteToDelete?.title?.trim() || 'Untitled note'}" and all of its commit history will be permanently deleted.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setNoteToDelete(null)}
        onConfirm={() => {
          const target = noteToDelete;
          setNoteToDelete(null);
          if (target) onDeleteNote(target.id);
        }}
      />
    </>
  );
}
