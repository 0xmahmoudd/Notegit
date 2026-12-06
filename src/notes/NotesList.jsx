import { useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { Icon } from '../components/Icons.jsx';
import { formatRelativeTime } from './dateUtils.js';

export const CATEGORY_ALL = '__all__';
export const CATEGORY_UNCATEGORIZED = '__uncategorized__';

export function NotesList({
  notes,
  activeNoteId,
  selectedCategory = CATEGORY_ALL,
  onSelectCategory,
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

  const categorySummary = useMemo(() => {
    const counts = new Map();
    let uncategorizedCount = 0;

    for (const n of notes) {
      const cat = (n.category || '').trim();
      if (!cat) {
        uncategorizedCount += 1;
      } else {
        counts.set(cat, (counts.get(cat) || 0) + 1);
      }
    }

    const items = Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, count]) => ({ id: name, label: name, count }));

    return { items, uncategorizedCount };
  }, [notes]);

  const effectiveSelectedCategory = useMemo(() => {
    if (selectedCategory === CATEGORY_ALL) return CATEGORY_ALL;
    if (selectedCategory === CATEGORY_UNCATEGORIZED) {
      return categorySummary.uncategorizedCount > 0 ? CATEGORY_UNCATEGORIZED : CATEGORY_ALL;
    }
    return categorySummary.items.some((c) => c.id === selectedCategory)
      ? selectedCategory
      : CATEGORY_ALL;
  }, [categorySummary, selectedCategory]);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((n) => {
      const cat = (n.category || '').trim();
      if (effectiveSelectedCategory === CATEGORY_UNCATEGORIZED && cat) return false;
      if (
        effectiveSelectedCategory !== CATEGORY_ALL &&
        effectiveSelectedCategory !== CATEGORY_UNCATEGORIZED &&
        cat !== effectiveSelectedCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (n.title || '').toLowerCase().includes(q) ||
        (n.content || '').toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q)
      );
    });
  }, [effectiveSelectedCategory, notes, query]);

  const showCategoryBar =
    categorySummary.items.length > 0 ||
    (categorySummary.uncategorizedCount > 0 && categorySummary.items.length > 0);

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
            aria-label="Search notes by title, content, or category"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {showCategoryBar && (
          <div className="sidebar-categories" role="tablist" aria-label="Filter by category">
            <button
              type="button"
              role="tab"
              aria-selected={effectiveSelectedCategory === CATEGORY_ALL}
              className={`category-pill ${effectiveSelectedCategory === CATEGORY_ALL ? 'active' : ''}`}
              onClick={() => onSelectCategory?.(CATEGORY_ALL)}
            >
              <span>All</span>
              <span className="category-pill-count">{notes.length}</span>
            </button>
            {categorySummary.items.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={effectiveSelectedCategory === cat.id}
                className={`category-pill ${effectiveSelectedCategory === cat.id ? 'active' : ''}`}
                onClick={() => onSelectCategory?.(cat.id)}
              >
                <span dir="auto">{cat.label}</span>
                <span className="category-pill-count">{cat.count}</span>
              </button>
            ))}
            {categorySummary.uncategorizedCount > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={effectiveSelectedCategory === CATEGORY_UNCATEGORIZED}
                className={`category-pill ${
                  effectiveSelectedCategory === CATEGORY_UNCATEGORIZED ? 'active' : ''
                }`}
                onClick={() => onSelectCategory?.(CATEGORY_UNCATEGORIZED)}
              >
                <span>Uncategorized</span>
                <span className="category-pill-count">{categorySummary.uncategorizedCount}</span>
              </button>
            )}
          </div>
        )}

        <div className="sidebar-list" role="list">
          {loading ? (
            <div className="sidebar-empty">Loading notes…</div>
          ) : filteredNotes.length === 0 ? (
            <div className="sidebar-empty">
              {query.trim() || effectiveSelectedCategory !== CATEGORY_ALL
                ? 'No matching notes.'
                : 'No notes yet. Create one to begin.'}
            </div>
          ) : (
            filteredNotes.map((note) => {
              const isActive = note.id === activeNoteId;
              const displayTitle = note.title?.trim() || 'Untitled note';
              const noteCategory = (note.category || '').trim();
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
                    <span className="sidebar-item-meta-row">
                      <span className="sidebar-item-meta">
                        {formatRelativeTime(note.updated_at)}
                      </span>
                      {noteCategory && effectiveSelectedCategory === CATEGORY_ALL && (
                        <span className="sidebar-item-category" dir="auto">
                          {noteCategory}
                        </span>
                      )}
                    </span>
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
