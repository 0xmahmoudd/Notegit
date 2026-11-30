import { useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { Icon } from '../components/Icons.jsx';
import { formatAbsoluteTime, formatRelativeTime } from '../notes/dateUtils.js';
import { MarkdownPreview } from '../preview/MarkdownPreview.jsx';
import { DiffView } from './DiffView.jsx';
import './commits.css';

export function HistoryPanel({
  open,
  commits,
  loading,
  error,
  currentContent,
  direction,
  hasUncommittedChanges,
  onClose,
  onRestore,
  onCommitAndRestore,
  onDeleteCommit,
  onRetry,
}) {
  const [selectedId, setSelectedId] = useState(null);
  const [inspectMode, setInspectMode] = useState('preview'); // 'preview' | 'diff'
  const [commitToDelete, setCommitToDelete] = useState(null);
  const [restorePromptCommit, setRestorePromptCommit] = useState(null);
  const [restoring, setRestoring] = useState(false);

  if (!open) return null;

  const selectedCommit = commits.find((c) => c.id === selectedId) || commits[0] || null;

  const handleTriggerRestore = async (commit) => {
    if (!commit) return;
    if (hasUncommittedChanges) {
      setRestorePromptCommit(commit);
      return;
    }
    setRestoring(true);
    try {
      await onRestore(commit);
    } finally {
      setRestoring(false);
    }
  };

  return (
    <>
      <aside className="history-panel" aria-label="Commit history">
        <div className="history-header">
          <div className="history-title-wrap">
            <Icon name="history" size={16} />
            <h2 className="history-title">Version history</h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Close history panel"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        {error && (
          <div className="history-error" role="alert">
            <span>{error}</span>
            <button type="button" className="btn btn-ghost" onClick={onRetry}>
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="history-empty">Loading history…</div>
        ) : commits.length === 0 ? (
          <div className="history-empty">
            No commits yet. Use <strong>Commit</strong> (or Ctrl/Cmd+Enter) to save a version
            snapshot.
          </div>
        ) : (
          <div className="history-body">
            <div className="history-list" role="list">
              {commits.map((commit, index) => {
                const isSelected = selectedCommit?.id === commit.id;
                return (
                  <div
                    key={commit.id}
                    role="listitem"
                    className={`history-item ${isSelected ? 'active' : ''}`}
                  >
                    <button
                      type="button"
                      className="history-item-main"
                      onClick={() => setSelectedId(commit.id)}
                    >
                      <span className="history-item-message">
                        {commit.message ||
                          (index === commits.length - 1 ? 'Initial snapshot' : 'Snapshot')}
                      </span>
                      <span
                        className="history-item-time"
                        title={formatAbsoluteTime(commit.created_at)}
                      >
                        {formatRelativeTime(commit.created_at)} ·{' '}
                        {formatAbsoluteTime(commit.created_at)}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon history-item-delete"
                      aria-label="Delete commit"
                      title="Delete commit"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCommitToDelete(commit);
                      }}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                );
              })}
            </div>

            {selectedCommit && (
              <div className="history-inspector">
                <div className="history-inspector-bar">
                  <div className="segmented" role="tablist" aria-label="Commit view">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={inspectMode === 'preview'}
                      className={`segmented-btn ${inspectMode === 'preview' ? 'active' : ''}`}
                      onClick={() => setInspectMode('preview')}
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={inspectMode === 'diff'}
                      className={`segmented-btn ${inspectMode === 'diff' ? 'active' : ''}`}
                      onClick={() => setInspectMode('diff')}
                    >
                      Diff vs Current
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={restoring || selectedCommit.content === currentContent}
                    onClick={() => handleTriggerRestore(selectedCommit)}
                  >
                    <Icon name="restore" size={14} />
                    <span>{restoring ? 'Restoring…' : 'Restore'}</span>
                  </button>
                </div>

                <div className="history-inspector-content">
                  {inspectMode === 'preview' ? (
                    <MarkdownPreview content={selectedCommit.content} direction={direction} />
                  ) : (
                    <DiffView
                      oldText={selectedCommit.content}
                      newText={currentContent}
                      oldLabel="Selected commit"
                      newLabel="Current note"
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </aside>

      <ConfirmDialog
        open={Boolean(commitToDelete)}
        title="Delete commit?"
        message="This removes only the selected snapshot. Your current note and other commits remain untouched."
        confirmLabel="Delete commit"
        danger
        onCancel={() => setCommitToDelete(null)}
        onConfirm={() => {
          const target = commitToDelete;
          setCommitToDelete(null);
          if (target) onDeleteCommit(target.id);
        }}
      />

      <ConfirmDialog
        open={Boolean(restorePromptCommit)}
        title="Uncommitted changes detected"
        message="Your current note has changes not saved in a commit yet. Would you like to commit your current work before restoring this older version?"
        confirmLabel="Commit current & restore"
        cancelLabel="Cancel"
        secondaryAction={{
          label: 'Restore anyway',
          onClick: async () => {
            const target = restorePromptCommit;
            setRestorePromptCommit(null);
            if (!target) return;
            setRestoring(true);
            try {
              await onRestore(target);
            } finally {
              setRestoring(false);
            }
          },
        }}
        onCancel={() => setRestorePromptCommit(null)}
        onConfirm={async () => {
          const target = restorePromptCommit;
          setRestorePromptCommit(null);
          if (!target) return;
          setRestoring(true);
          try {
            await onCommitAndRestore(target);
          } finally {
            setRestoring(false);
          }
        }}
      />
    </>
  );
}
