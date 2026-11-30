import { diffLines } from 'diff';
import { useMemo } from 'react';

export function DiffView({ oldText, newText, oldLabel = 'Commit', newLabel = 'Current' }) {
  const parts = useMemo(() => diffLines(oldText || '', newText || ''), [oldText, newText]);

  const hasChanges = parts.some((p) => p.added || p.removed);

  if (!hasChanges) {
    return (
      <div className="diff-empty">
        This commit has the exact same content as your current note.
      </div>
    );
  }

  return (
    <div className="diff-view" aria-label="Line diff view">
      <div className="diff-legend">
        <span className="diff-legend-removed">− {oldLabel}</span>
        <span className="diff-legend-added">+ {newLabel}</span>
      </div>
      <div className="diff-lines" dir="auto">
        {parts.map((part, idx) => {
          const kind = part.added ? 'added' : part.removed ? 'removed' : 'context';
          const prefix = part.added ? '+' : part.removed ? '−' : ' ';
          const lines = part.value.replace(/\n$/, '').split('\n');

          return lines.map((line, lineIdx) => (
            <div key={`${idx}-${lineIdx}`} className={`diff-line diff-${kind}`}>
              <span className="diff-prefix" aria-hidden="true">
                {prefix}
              </span>
              <span className="diff-text" dir="auto">
                {line || ' '}
              </span>
            </div>
          ));
        })}
      </div>
    </div>
  );
}
