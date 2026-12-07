import { Icon } from '../components/Icons.jsx';

export function TabsBar({
  openTabs,
  activeNoteId,
  creating,
  onSelectTab,
  onCloseTab,
  onCreateNote,
}) {
  if (openTabs.length === 0) return null;

  return (
    <div className="tabs-bar" role="tablist" aria-label="Open notes">
      <div className="tabs-scroll">
        {openTabs.map((note) => {
          const isActive = note.id === activeNoteId;
          const label = note.title?.trim() || 'Untitled note';
          return (
            <div
              key={note.id}
              className={`note-tab ${isActive ? 'active' : ''}`}
              onAuxClick={(e) => {
                if (e.button === 1) {
                  e.preventDefault();
                  onCloseTab(note.id);
                }
              }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                className="note-tab-btn"
                title={label}
                onClick={() => onSelectTab(note.id)}
              >
                <span className="note-tab-title" dir="auto">
                  {label}
                </span>
              </button>
              <button
                type="button"
                className="note-tab-close"
                aria-label={`Close ${label}`}
                title="Close tab"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(note.id);
                }}
              >
                <Icon name="close" size={12} />
              </button>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="btn btn-ghost btn-icon tabs-new-btn"
        onClick={onCreateNote}
        disabled={creating}
        aria-label="New note tab"
        title="New note tab"
      >
        <Icon name="plus" size={14} />
      </button>
    </div>
  );
}
