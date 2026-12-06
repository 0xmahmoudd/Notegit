import { useCallback, useEffect, useRef, useState } from 'react';
import { updateNote } from './notesApi.js';

const DRAFT_PREFIX = 'notes_draft_v1:';
const DEBOUNCE_MS = 1000;

export function getLocalDraft(noteId) {
  if (!noteId) return null;
  try {
    const raw = localStorage.getItem(`${DRAFT_PREFIX}${noteId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeLocalDraft(noteId, draft) {
  if (!noteId) return;
  try {
    localStorage.setItem(`${DRAFT_PREFIX}${noteId}`, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLocalDraft(noteId) {
  if (!noteId) return;
  try {
    localStorage.removeItem(`${DRAFT_PREFIX}${noteId}`);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Independent debounced auto-save hook.
 * Keeps a synchronous localStorage backup while unsaved changes exist,
 * retries with exponential backoff on failure/offline, and flushes on
 * visibilitychange/beforeunload without ever creating commits.
 */
export function useAutosave({ noteId, onSaved }) {
  const [status, setStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const pendingRef = useRef(null); // { noteId, title, content, direction }
  const debounceTimerRef = useRef(null);
  const retryTimerRef = useRef(null);
  const retryAttemptRef = useRef(0);
  const inFlightRef = useRef(false);
  const onSavedRef = useRef(onSaved);
  const performSaveRef = useRef(null);

  useEffect(() => {
    onSavedRef.current = onSaved;
  }, [onSaved]);

  const clearTimers = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const performSave = useCallback(async () => {
    if (!pendingRef.current?.noteId || inFlightRef.current) return null;

    inFlightRef.current = true;
    setStatus('saving');
    let lastUpdated = null;

    try {
      while (pendingRef.current?.noteId) {
        const snapshot = { ...pendingRef.current };
        const updated = await updateNote(snapshot.noteId, {
          title: snapshot.title,
          content: snapshot.content,
          direction: snapshot.direction,
          category: snapshot.category,
        });
        lastUpdated = updated;
        retryAttemptRef.current = 0;
        onSavedRef.current?.(updated);

        const current = pendingRef.current;
        const isSame =
          current &&
          current.noteId === snapshot.noteId &&
          current.title === snapshot.title &&
          current.content === snapshot.content &&
          current.direction === snapshot.direction &&
          current.category === snapshot.category;

        if (isSame) {
          pendingRef.current = null;
          clearLocalDraft(snapshot.noteId);
          setStatus('saved');
          break;
        }
      }
      return lastUpdated;
    } catch {
      setStatus('error');
      const delay = Math.min(15000, 2000 * Math.pow(2, retryAttemptRef.current));
      retryAttemptRef.current += 1;
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      retryTimerRef.current = setTimeout(() => {
        performSaveRef.current?.();
      }, delay);
      return null;
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    performSaveRef.current = performSave;
  }, [performSave]);

  const scheduleSave = useCallback(
    (patch) => {
      if (!patch?.noteId) return;
      pendingRef.current = patch;
      writeLocalDraft(patch.noteId, {
        title: patch.title,
        content: patch.content,
        direction: patch.direction,
        category: patch.category,
        savedAt: Date.now(),
      });

      clearTimers();
      setStatus('saving');
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        performSave();
      }, DEBOUNCE_MS);
    },
    [clearTimers, performSave]
  );

  const flushSave = useCallback(async () => {
    clearTimers();
    if (!pendingRef.current) return null;
    return performSave();
  }, [clearTimers, performSave]);

  const resetForNote = useCallback(
    (nextNoteId, hasRecoveredDraft = false) => {
      clearTimers();
      retryAttemptRef.current = 0;
      if (!hasRecoveredDraft) {
        pendingRef.current = null;
        setStatus(nextNoteId ? 'saved' : 'idle');
      }
    },
    [clearTimers]
  );

  // Flush on online, visibilitychange, and beforeunload
  useEffect(() => {
    const handleOnline = () => {
      if (pendingRef.current) {
        clearTimers();
        performSave();
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden' && pendingRef.current) {
        flushSave();
      }
    };
    const handleBeforeUnload = (e) => {
      if (pendingRef.current) {
        flushSave();
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [clearTimers, flushSave, performSave]);

  // Clear timers on unmount
  useEffect(() => clearTimers, [clearTimers]);

  return {
    status,
    scheduleSave,
    flushSave,
    resetForNote,
    hasPendingChanges: () => Boolean(pendingRef.current),
    currentNoteId: noteId,
  };
}
