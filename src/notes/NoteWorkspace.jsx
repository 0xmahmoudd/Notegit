import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../auth/useAuth.js';
import { CommitDialog } from '../commits/CommitDialog.jsx';
import { createCommit, deleteCommit, listCommits } from '../commits/commitsApi.js';
import { HistoryPanel } from '../commits/HistoryPanel.jsx';
import { Icon } from '../components/Icons.jsx';
import { CodeMirrorEditor } from '../editor/CodeMirrorEditor.jsx';
import { MarkdownPreview } from '../preview/MarkdownPreview.jsx';
import { SettingsModal } from '../settings/SettingsModal.jsx';
import { useSettings } from '../settings/useSettings.js';
import { CATEGORY_ALL, CATEGORY_UNCATEGORIZED, NotesList } from './NotesList.jsx';
import { TabsBar } from './TabsBar.jsx';
import { uploadNoteImage } from './imagesApi.js';
import { createNote, deleteNote, listNotes, updateNote } from './notesApi.js';
import { getLocalDraft, useAutosave } from './useAutosave.js';
import './workspace.css';

const SAMPLE_STARTER = `# Welcome to Notes

Write freely in **English** and **العربية** side by side.

- Toggle direction between **Auto**, **RTL**, and **LTR**
- Auto-save keeps your work synced without cluttering history
- Use **Commit** to save named snapshots you can diff and restore

\`\`\`javascript
function greet(name) {
  return \`Hello, \${name}!\`;
}
\`\`\`
`;

function useIsMobile(breakpoint = 860) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= breakpoint : false
  );

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint}px)`);
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [breakpoint]);

  return isMobile;
}

export function NoteWorkspace() {
  const { user, signOut } = useAuth();
  const userId = user?.id ?? null;
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [notes, setNotes] = useState([]);
  const [loadingNotes, setLoadingNotes] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [creating, setCreating] = useState(false);

  const [activeNoteId, setActiveNoteId] = useState(null);
  const [openTabIds, setOpenTabIds] = useState([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [direction, setDirection] = useState(settings.defaultDirection || 'auto');
  const [category, setCategory] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(CATEGORY_ALL);

  const [viewMode, setViewMode] = useState(settings.defaultViewMode || 'preview');
  const [mobileTab, setMobileTab] = useState(
    settings.defaultViewMode === 'edit' ? 'edit' : 'preview'
  ); // 'edit' | 'preview'
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('notes_sidebar_collapsed_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const editorRef = useRef(null);
  const previewPaneRef = useRef(null);
  const imageInputRef = useRef(null);
  const pendingPreviewAnchorRef = useRef(null);
  const pendingEditorAnchorRef = useRef(null);

  // Commits & history state
  const [commits, setCommits] = useState([]);
  const [loadingCommits, setLoadingCommits] = useState(false);
  const [commitsError, setCommitsError] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [commitDialogOpen, setCommitDialogOpen] = useState(false);

  const handleNoteSaved = useCallback((updated) => {
    if (!updated) return;
    setNotes((prev) =>
      prev
        .map((n) => (n.id === updated.id ? updated : n))
        .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
    );
  }, []);

  const {
    status: saveStatus,
    scheduleSave,
    flushSave,
    resetForNote,
  } = useAutosave({
    noteId: activeNoteId,
    onSaved: handleNoteSaved,
  });

  const applySelectedNote = useCallback(
    (note) => {
      if (!note) {
        setActiveNoteId(null);
        setTitle('');
        setContent('');
        setDirection('auto');
        setCategory('');
        setCommits([]);
        resetForNote(null, false);
        return;
      }

      const draft = getLocalDraft(note.id);
      const hasNewerDraft =
        draft &&
        (draft.title !== note.title ||
          draft.content !== note.content ||
          draft.direction !== note.direction ||
          (draft.category ?? note.category ?? '') !== (note.category ?? ''));

      setActiveNoteId(note.id);
      if (hasNewerDraft) {
        const nextCat = draft.category ?? note.category ?? '';
        setTitle(draft.title ?? note.title ?? '');
        setContent(draft.content ?? note.content ?? '');
        setDirection(draft.direction ?? note.direction ?? 'auto');
        setCategory(nextCat);
        resetForNote(note.id, true);
        scheduleSave({
          noteId: note.id,
          title: draft.title ?? note.title ?? '',
          content: draft.content ?? note.content ?? '',
          direction: draft.direction ?? note.direction ?? 'auto',
          category: nextCat,
        });
      } else {
        setTitle(note.title ?? '');
        setContent(note.content ?? '');
        setDirection(note.direction ?? 'auto');
        setCategory(note.category ?? '');
        resetForNote(note.id, false);
      }
    },
    [resetForNote, scheduleSave]
  );

  const persistTabsState = useCallback(
    (tabs, activeId) => {
      if (!userId) return;
      try {
        localStorage.setItem(`notes_open_tabs_v1:${userId}`, JSON.stringify(tabs));
        if (activeId) {
          localStorage.setItem(`notes_active_tab_v1:${userId}`, activeId);
        } else {
          localStorage.removeItem(`notes_active_tab_v1:${userId}`);
        }
      } catch {
        // Ignore storage errors
      }
    },
    [userId]
  );

  const loadInitialTabsFromStorage = useCallback(
    (rows) => {
      if (!rows.length) return { tabs: [], activeNote: null };
      const byId = new Map(rows.map((r) => [r.id, r]));
      let savedTabs = [];
      let savedActive = null;
      if (userId) {
        try {
          const rawTabs = localStorage.getItem(`notes_open_tabs_v1:${userId}`);
          savedTabs = rawTabs ? JSON.parse(rawTabs) : [];
          savedActive = localStorage.getItem(`notes_active_tab_v1:${userId}`);
        } catch {
          savedTabs = [];
        }
      }
      const validTabs = Array.isArray(savedTabs) ? savedTabs.filter((id) => byId.has(id)) : [];
      const tabs = validTabs.length > 0 ? validTabs : [rows[0].id];
      const activeId = savedActive && tabs.includes(savedActive) ? savedActive : tabs[0];
      return { tabs, activeNote: byId.get(activeId) || rows[0] };
    },
    [userId]
  );

  const loadNotesData = useCallback(async () => {
    setLoadError('');
    try {
      const rows = await listNotes();
      setNotes(rows);
      const { tabs, activeNote } = loadInitialTabsFromStorage(rows);
      setOpenTabIds(tabs);
      applySelectedNote(activeNote);
    } catch (err) {
      setLoadError(err?.message || 'Could not load notes.');
    } finally {
      setLoadingNotes(false);
    }
  }, [applySelectedNote, loadInitialTabsFromStorage]);

  const retryLoadNotes = useCallback(() => {
    setLoadingNotes(true);
    loadNotesData();
  }, [loadNotesData]);

  useEffect(() => {
    let active = true;
    listNotes()
      .then((rows) => {
        if (!active) return;
        setNotes(rows);
        const { tabs, activeNote } = loadInitialTabsFromStorage(rows);
        setOpenTabIds(tabs);
        applySelectedNote(activeNote);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err?.message || 'Could not load notes.');
      })
      .finally(() => {
        if (active) setLoadingNotes(false);
      });

    return () => {
      active = false;
    };
  }, [applySelectedNote, loadInitialTabsFromStorage]);

  const fetchCommitsForNote = useCallback(async (noteId) => {
    if (!noteId) return;
    setLoadingCommits(true);
    setCommitsError('');
    try {
      const rows = await listCommits(noteId);
      setCommits(rows);
    } catch (err) {
      setCommitsError(err?.message || 'Could not load commit history.');
    } finally {
      setLoadingCommits(false);
    }
  }, []);

  useEffect(() => {
    if (!activeNoteId) return;
    let active = true;
    listCommits(activeNoteId)
      .then((rows) => {
        if (!active) return;
        setCommits(rows);
        setCommitsError('');
      })
      .catch((err) => {
        if (!active) return;
        setCommitsError(err?.message || 'Could not load commit history.');
      })
      .finally(() => {
        if (active) setLoadingCommits(false);
      });

    return () => {
      active = false;
    };
  }, [activeNoteId]);

  const handleSelectNote = async (nextId) => {
    setOpenTabIds((prev) => {
      const nextTabs = prev.includes(nextId) ? prev : [...prev, nextId];
      persistTabsState(nextTabs, nextId);
      return nextTabs;
    });

    if (nextId === activeNoteId) return;
    await flushSave();
    const target = notes.find((n) => n.id === nextId);
    if (target) {
      setLoadingCommits(true);
      setCommitsError('');
      applySelectedNote(target);
    }
  };

  const handleCloseTab = async (tabId) => {
    const idx = openTabIds.indexOf(tabId);
    if (idx === -1) return;

    const remainingTabs = openTabIds.filter((id) => id !== tabId);

    if (tabId !== activeNoteId) {
      setOpenTabIds(remainingTabs);
      persistTabsState(remainingTabs, activeNoteId);
      return;
    }

    await flushSave();
    const nextActiveId =
      remainingTabs.length > 0 ? remainingTabs[Math.min(idx, remainingTabs.length - 1)] : null;

    setOpenTabIds(remainingTabs);
    persistTabsState(remainingTabs, nextActiveId);

    if (nextActiveId) {
      const target = notes.find((n) => n.id === nextActiveId);
      if (target) {
        setLoadingCommits(true);
        setCommitsError('');
        applySelectedNote(target);
        return;
      }
    }
    applySelectedNote(null);
  };

  const handleCreateNote = async () => {
    setCreating(true);
    setLoadError('');
    try {
      await flushSave();
      const initialCategory =
        selectedCategory !== CATEGORY_ALL && selectedCategory !== CATEGORY_UNCATEGORIZED
          ? selectedCategory
          : '';
      const created = await createNote({
        title: notes.length === 0 ? 'Getting Started' : '',
        content: notes.length === 0 ? SAMPLE_STARTER : '',
        direction: settings.defaultDirection || 'auto',
        category: initialCategory,
      });
      setNotes((prev) => [created, ...prev]);
      setOpenTabIds((prev) => {
        const nextTabs = [...prev, created.id];
        persistTabsState(nextTabs, created.id);
        return nextTabs;
      });
      setCommits([]);
      applySelectedNote(created);
      setSidebarOpen(false);
    } catch (err) {
      setLoadError(err?.message || 'Failed to create note.');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteNote = async (id) => {
    setLoadError('');
    try {
      await deleteNote(id);
      const remainingNotes = notes.filter((n) => n.id !== id);
      const remainingTabs = openTabIds.filter((tid) => tid !== id);
      setNotes(remainingNotes);
      setOpenTabIds(remainingTabs);

      if (id === activeNoteId) {
        const nextActiveId = remainingTabs[0] || remainingNotes[0]?.id || null;
        if (nextActiveId && !remainingTabs.includes(nextActiveId)) {
          const nextTabs = [nextActiveId];
          setOpenTabIds(nextTabs);
          persistTabsState(nextTabs, nextActiveId);
        } else {
          persistTabsState(remainingTabs, nextActiveId);
        }
        const nextNote = remainingNotes.find((n) => n.id === nextActiveId) || null;
        applySelectedNote(nextNote);
      } else {
        persistTabsState(remainingTabs, activeNoteId);
      }
    } catch (err) {
      setLoadError(err?.message || 'Failed to delete note.');
    }
  };

  const updateField = (next) => {
    if (!activeNoteId) return;
    const nextTitle = next.title !== undefined ? next.title : title;
    const nextContent = next.content !== undefined ? next.content : content;
    const nextDirection = next.direction !== undefined ? next.direction : direction;
    const nextCategory = next.category !== undefined ? next.category : category;

    if (next.title !== undefined) setTitle(nextTitle);
    if (next.content !== undefined) setContent(nextContent);
    if (next.direction !== undefined) setDirection(nextDirection);
    if (next.category !== undefined) {
      setCategory(nextCategory);
      setNotes((prev) =>
        prev.map((n) => (n.id === activeNoteId ? { ...n, category: nextCategory.trim() } : n))
      );
    }

    scheduleSave({
      noteId: activeNoteId,
      title: nextTitle,
      content: nextContent,
      direction: nextDirection,
      category: nextCategory,
    });
  };

  const handleImageFiles = async (files) => {
    if (!activeNoteId || !user?.id || !files?.length) return;

    setLoadError('');
    for (const file of files) {
      const tokenId = Math.random().toString(36).slice(2, 8);
      const placeholder = `![Uploading image (${tokenId})…](uploading)`;
      const snippet = `\n${placeholder}\n`;

      const inserted = editorRef.current?.insertAtCursor(snippet);
      if (!inserted) {
        updateField({ content: `${content}${snippet}` });
      }

      setUploadingCount((c) => c + 1);
      try {
        const result = await uploadNoteImage({
          file,
          userId: user.id,
          noteId: activeNoteId,
        });
        const replaced = editorRef.current?.replaceText(placeholder, result.markdown);
        if (!replaced) {
          setContent((prev) => {
            const next = prev.replace(placeholder, result.markdown);
            scheduleSave({
              noteId: activeNoteId,
              title,
              content: next,
              direction,
              category,
            });
            return next;
          });
        }
      } catch (err) {
        const removed = editorRef.current?.replaceText(snippet, '');
        if (!removed) {
          setContent((prev) => {
            const next = prev.replace(snippet, '').replace(placeholder, '');
            scheduleSave({
              noteId: activeNoteId,
              title,
              content: next,
              direction,
              category,
            });
            return next;
          });
        }
        setLoadError(err?.message || 'Failed to upload image.');
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }
  };

  const handleCreateCommit = async (message) => {
    if (!activeNoteId) return;
    await flushSave();
    const created = await createCommit({
      noteId: activeNoteId,
      content,
      message,
    });
    setCommits((prev) => [created, ...prev]);
  };

  const handleRestoreCommit = async (commit) => {
    if (!activeNoteId || !commit) return;
    setContent(commit.content);
    const updated = await updateNote(activeNoteId, {
      title,
      content: commit.content,
      direction,
    });
    handleNoteSaved(updated);
    resetForNote(activeNoteId, false);
  };

  const handleCommitAndRestore = async (commit) => {
    if (!activeNoteId || !commit) return;
    await flushSave();
    const savedCommit = await createCommit({
      noteId: activeNoteId,
      content,
      message: 'Auto-snapshot before restore',
    });
    setCommits((prev) => [savedCommit, ...prev]);
    await handleRestoreCommit(commit);
  };

  const handleDeleteCommit = async (commitId) => {
    setCommitsError('');
    try {
      await deleteCommit(commitId);
      setCommits((prev) => prev.filter((c) => c.id !== commitId));
    } catch (err) {
      setCommitsError(err?.message || 'Failed to delete commit.');
    }
  };

  const toggleSidebar = useCallback(() => {
    if (isMobile) {
      setSidebarOpen((prev) => !prev);
      return;
    }
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('notes_sidebar_collapsed_v1', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, [isMobile]);

  // Keyboard shortcuts: Ctrl/Cmd+S (save now), Ctrl/Cmd+Enter (open commit), Ctrl/Cmd+Shift+D (cycle direction), Ctrl/Cmd+B (toggle sidebar)
  useEffect(() => {
    const order = ['auto', 'rtl', 'ltr'];
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        flushSave();
      } else if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === 'b'
      ) {
        e.preventDefault();
        toggleSidebar();
      } else if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key === 'Enter' &&
        activeNoteId
      ) {
        e.preventDefault();
        setCommitDialogOpen(true);
      } else if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === 'd' &&
        activeNoteId
      ) {
        e.preventDefault();
        const nextDir = order[(order.indexOf(direction) + 1) % order.length];
        setDirection(nextDir);
        scheduleSave({
          noteId: activeNoteId,
          title,
          content,
          direction: nextDir,
          category,
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeNoteId, category, content, direction, flushSave, scheduleSave, title, toggleSidebar]);

  const latestCommit = commits[0] || null;
  const isIdenticalToLatestCommit = Boolean(latestCommit && latestCommit.content === content);
  const hasUncommittedChanges = latestCommit
    ? latestCommit.content !== content
    : Boolean(content.trim());

  const effectiveMode = isMobile ? mobileTab : viewMode;
  const showEditor = effectiveMode === 'edit' || effectiveMode === 'split';
  const showPreview = effectiveMode === 'preview' || effectiveMode === 'split';

  const getPreviewAnchor = useCallback(() => {
    const container = previewPaneRef.current;
    if (!container) return null;
    const containerRect = container.getBoundingClientRect();
    const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
    const ratio = maxScroll > 0 ? container.scrollTop / maxScroll : 0;

    const nodes = container.querySelectorAll('[data-source-line]');
    for (const el of nodes) {
      const rect = el.getBoundingClientRect();
      if (rect.bottom >= containerRect.top + 8) {
        const line = Number(el.getAttribute('data-source-line'));
        if (Number.isFinite(line) && line > 0) {
          return {
            line,
            offsetInView: Math.max(12, rect.top - containerRect.top),
            ratio,
          };
        }
      }
    }
    return { line: 1, offsetInView: 24, ratio };
  }, []);

  const scrollPreviewToAnchor = useCallback((anchor) => {
    const container = previewPaneRef.current;
    if (!container || !anchor) return;
    const nodes = Array.from(container.querySelectorAll('[data-source-line]'));
    let bestBefore = null;
    let bestLine = -1;
    let firstAfter = null;
    let firstAfterLine = Infinity;

    for (const el of nodes) {
      const line = Number(el.getAttribute('data-source-line'));
      if (!Number.isFinite(line)) continue;
      if (line <= anchor.line && line >= bestLine) {
        bestLine = line;
        bestBefore = el;
      } else if (line > anchor.line && line < firstAfterLine) {
        firstAfterLine = line;
        firstAfter = el;
      }
    }

    const containerRect = container.getBoundingClientRect();
    if (bestBefore) {
      const elRect = bestBefore.getBoundingClientRect();
      let targetTop =
        container.scrollTop + (elRect.top - containerRect.top) - (anchor.offsetInView || 24);

      if (firstAfter && firstAfterLine > bestLine) {
        const afterRect = firstAfter.getBoundingClientRect();
        const fraction = (anchor.line - bestLine) / (firstAfterLine - bestLine);
        const spanPx = Math.max(0, afterRect.top - elRect.top);
        targetTop += spanPx * fraction;
      }

      container.scrollTop = Math.max(0, targetTop);
      return;
    }

    const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
    container.scrollTop = Math.max(0, anchor.ratio * maxScroll);
  }, []);

  const switchModeWithScrollSync = useCallback(
    (nextMode, setter) => {
      const nextShowEditor = nextMode === 'edit' || nextMode === 'split';
      const nextShowPreview = nextMode === 'preview' || nextMode === 'split';

      if (showEditor && (nextMode === 'preview' || (!showPreview && nextShowPreview))) {
        pendingPreviewAnchorRef.current = editorRef.current?.getAnchorPosition() || null;
      } else if (showPreview && (nextMode === 'edit' || (!showEditor && nextShowEditor))) {
        pendingEditorAnchorRef.current = getPreviewAnchor();
      }
      setter(nextMode);
    },
    [getPreviewAnchor, showEditor, showPreview]
  );

  useEffect(() => {
    if (!activeNoteId) return;
    let rafId = null;
    let timerId = null;

    if (showPreview && pendingPreviewAnchorRef.current) {
      rafId = requestAnimationFrame(() => {
        const anchor = pendingPreviewAnchorRef.current;
        if (!anchor) return;
        pendingPreviewAnchorRef.current = null;
        scrollPreviewToAnchor(anchor);
        // Re-align shortly after in case async highlighters/diagrams adjusted layout
        timerId = setTimeout(() => scrollPreviewToAnchor(anchor), 120);
      });
    }
    if (showEditor) {
      if (pendingEditorAnchorRef.current) {
        const anchor = pendingEditorAnchorRef.current;
        pendingEditorAnchorRef.current = null;
        editorRef.current?.scrollToLine(anchor.line, anchor.offsetInView);
      } else {
        rafId = requestAnimationFrame(() => editorRef.current?.refreshLayout());
      }
    }

    return () => {
      if (rafId != null) cancelAnimationFrame(rafId);
      if (timerId != null) clearTimeout(timerId);
    };
  }, [activeNoteId, effectiveMode, scrollPreviewToAnchor, showEditor, showPreview]);

  const openTabs = useMemo(() => {
    const byId = new Map(notes.map((n) => [n.id, n]));
    return openTabIds.map((id) => byId.get(id)).filter(Boolean);
  }, [notes, openTabIds]);

  const saveLabel =
    saveStatus === 'saving'
      ? 'Saving…'
      : saveStatus === 'error'
        ? 'Error – retrying'
        : saveStatus === 'saved'
          ? 'Saved'
          : '';

  const availableCategories = useMemo(() => {
    const set = new Set();
    for (const n of notes) {
      const cat = (n.category || '').trim();
      if (cat) set.add(cat);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [notes]);

  return (
    <div className="workspace">
      <NotesList
        notes={notes}
        activeNoteId={activeNoteId}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        loading={loadingNotes}
        creating={creating}
        userEmail={user?.email}
        open={sidebarOpen}
        collapsed={sidebarCollapsed}
        onCloseMobile={() => setSidebarOpen(false)}
        onSelectNote={handleSelectNote}
        onCreateNote={handleCreateNote}
        onDeleteNote={handleDeleteNote}
        onOpenSettings={() => setSettingsOpen(true)}
        onSignOut={signOut}
      />

      <main className="main-area">
        <header className="toolbar">
          <div className="toolbar-group">
            <button
              type="button"
              className={`btn btn-ghost btn-icon ${!isMobile && !sidebarCollapsed ? 'active' : ''}`}
              onClick={toggleSidebar}
              aria-label={
                isMobile
                  ? 'Open notes sidebar'
                  : sidebarCollapsed
                    ? 'Show sidebar (Ctrl/Cmd+B)'
                    : 'Hide sidebar (Ctrl/Cmd+B)'
              }
              aria-expanded={isMobile ? sidebarOpen : !sidebarCollapsed}
              title={
                isMobile
                  ? 'Toggle notes sidebar'
                  : sidebarCollapsed
                    ? 'Show sidebar (Ctrl/Cmd+B)'
                    : 'Hide sidebar (Ctrl/Cmd+B)'
              }
            >
              <Icon name="sidebar" size={16} />
            </button>

            {activeNoteId && (
              <>
                <div className="segmented desktop-view-modes" role="group" aria-label="View mode">
                  {['edit', 'split', 'preview'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className={`segmented-btn ${viewMode === mode ? 'active' : ''}`}
                      onClick={() => switchModeWithScrollSync(mode, setViewMode)}
                    >
                      {mode === 'edit' ? 'Edit' : mode === 'split' ? 'Split' : 'Preview'}
                    </button>
                  ))}
                </div>

                <div className="segmented mobile-view-tabs" role="tablist" aria-label="View tab">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mobileTab === 'edit'}
                    className={`segmented-btn ${mobileTab === 'edit' ? 'active' : ''}`}
                    onClick={() => switchModeWithScrollSync('edit', setMobileTab)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mobileTab === 'preview'}
                    className={`segmented-btn ${mobileTab === 'preview' ? 'active' : ''}`}
                    onClick={() => switchModeWithScrollSync('preview', setMobileTab)}
                  >
                    Preview
                  </button>
                </div>

                <div
                  className="segmented"
                  role="group"
                  aria-label="Text direction (Ctrl/Cmd+Shift+D to cycle)"
                  title="Text direction (Ctrl/Cmd+Shift+D)"
                >
                  {[
                    { id: 'auto', label: 'Auto' },
                    { id: 'rtl', label: 'RTL' },
                    { id: 'ltr', label: 'LTR' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`segmented-btn ${direction === opt.id ? 'active' : ''}`}
                      aria-pressed={direction === opt.id}
                      onClick={() => updateField({ direction: opt.id })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="toolbar-group">
            {activeNoteId && saveLabel && (
              <span className={`autosave-badge ${saveStatus}`} role="status" aria-live="polite">
                {saveLabel}
              </span>
            )}
            {activeNoteId && (
              <>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    const selected = Array.from(e.target.files || []);
                    e.target.value = '';
                    if (selected.length > 0) handleImageFiles(selected);
                  }}
                />
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => imageInputRef.current?.click()}
                  disabled={uploadingCount > 0}
                  title="Upload image (or paste / drag & drop in editor)"
                  aria-label="Upload image"
                >
                  <Icon name="image" size={15} />
                  <span className="btn-label-hide-sm">
                    {uploadingCount > 0 ? 'Uploading…' : 'Image'}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => flushSave()}
                  title="Save now (Ctrl/Cmd+S)"
                  aria-label="Save now"
                >
                  <Icon name="save" size={15} />
                  <span className="btn-label-hide-sm">Save</span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setCommitDialogOpen(true)}
                  title="Commit version snapshot (Ctrl/Cmd+Enter)"
                >
                  <Icon name="commit" size={15} />
                  <span>Commit</span>
                </button>
                <button
                  type="button"
                  className={`btn ${historyOpen ? 'btn-primary' : ''}`}
                  onClick={() => setHistoryOpen((prev) => !prev)}
                  aria-pressed={historyOpen}
                  aria-label="Toggle commit history"
                >
                  <Icon name="history" size={15} />
                  <span className="btn-label-hide-sm">History</span>
                </button>
              </>
            )}
          </div>
        </header>

        <TabsBar
          openTabs={openTabs}
          activeNoteId={activeNoteId}
          creating={creating}
          onSelectTab={handleSelectNote}
          onCloseTab={handleCloseTab}
          onCreateNote={handleCreateNote}
        />

        {loadError && (
          <div className="error-banner" role="alert">
            <span>{loadError}</span>
            <button type="button" className="btn btn-ghost" onClick={retryLoadNotes}>
              Retry
            </button>
          </div>
        )}

        {loadingNotes ? (
          <div className="empty-workspace">
            <div className="spinner" />
            <p>Loading your notes…</p>
          </div>
        ) : !activeNoteId ? (
          <div className="empty-workspace">
            <h2>No note selected</h2>
            <p>Create a new Markdown note or select an existing note from the sidebar.</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleCreateNote}
              disabled={creating}
            >
              <Icon name="plus" size={16} />
              <span>{creating ? 'Creating…' : 'New note'}</span>
            </button>
          </div>
        ) : (
          <>
            <div className="note-title-bar">
              <input
                type="text"
                className="note-title-input"
                placeholder="Untitled note"
                aria-label="Note title"
                dir={direction === 'auto' ? 'auto' : direction}
                value={title}
                onChange={(e) => updateField({ title: e.target.value })}
              />
              <div className="note-category-field">
                <Icon name="tag" size={13} className="note-category-icon" />
                <input
                  type="text"
                  list="note-category-options"
                  className="note-category-input"
                  placeholder="Add category…"
                  aria-label="Note category"
                  dir="auto"
                  value={category}
                  onChange={(e) => updateField({ category: e.target.value })}
                />
                {category && (
                  <button
                    type="button"
                    className="note-category-clear"
                    onClick={() => updateField({ category: '' })}
                    aria-label="Clear category"
                    title="Clear category"
                  >
                    <Icon name="close" size={12} />
                  </button>
                )}
                <datalist id="note-category-options">
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="editor-body">
              <div className={`panes ${effectiveMode}`}>
                <section
                  className={`pane-editor ${showEditor ? '' : 'pane-hidden'}`}
                  aria-label="Markdown editor"
                  aria-hidden={!showEditor || undefined}
                >
                  <CodeMirrorEditor
                    ref={editorRef}
                    value={content}
                    direction={direction}
                    onChange={(nextContent) => updateField({ content: nextContent })}
                    onImageFiles={handleImageFiles}
                  />
                </section>
                <section
                  ref={previewPaneRef}
                  className={`pane-preview ${showPreview ? '' : 'pane-hidden'}`}
                  aria-label="Markdown preview"
                  aria-hidden={!showPreview || undefined}
                >
                  <MarkdownPreview content={content} direction={direction} />
                </section>
              </div>

              <HistoryPanel
                open={historyOpen}
                commits={commits}
                loading={loadingCommits}
                error={commitsError}
                currentContent={content}
                direction={direction}
                hasUncommittedChanges={hasUncommittedChanges}
                onClose={() => setHistoryOpen(false)}
                onRestore={handleRestoreCommit}
                onCommitAndRestore={handleCommitAndRestore}
                onDeleteCommit={handleDeleteCommit}
                onRetry={() => fetchCommitsForNote(activeNoteId)}
              />
            </div>
          </>
        )}
      </main>

      <CommitDialog
        open={commitDialogOpen}
        isIdentical={isIdenticalToLatestCommit}
        onClose={() => setCommitDialogOpen(false)}
        onSubmit={handleCreateCommit}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onViewModeChange={(mode) => switchModeWithScrollSync(mode, setViewMode)}
      />
    </div>
  );
}
