import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icons.jsx';

export function CommitDialog({ open, isIdentical, onClose, onSubmit }) {
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleFormSubmit(e) {
    e.preventDefault();
    if (isIdentical || submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await onSubmit(message);
      setMessage('');
      onClose();
    } catch (err) {
      setError(err?.message || 'Failed to save commit.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="commit-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card" style={{ maxWidth: 440 }}>
        <div className="modal-header">
          <h2 id="commit-dialog-title" className="modal-title">
            Commit version snapshot
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Close commit dialog"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        {isIdentical ? (
          <div className="commit-info-box">
            Your note content is identical to the latest commit. Edit the note before creating a
            new version.
          </div>
        ) : null}

        {error && (
          <div className="auth-alert auth-alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleFormSubmit}>
          <label htmlFor="commit-message-input" className="field-label">
            Message (optional)
          </label>
          <input
            ref={inputRef}
            id="commit-message-input"
            type="text"
            className="field-input"
            placeholder="e.g., Added Arabic summary and SQL schema"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            disabled={isIdentical || submitting}
          />
          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isIdentical || submitting}
            >
              <Icon name="commit" size={15} />
              <span>{submitting ? 'Committing…' : 'Commit snapshot'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
