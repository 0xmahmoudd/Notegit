import {
  addCursorAbove,
  addCursorBelow,
  blockComment,
  blockUncomment,
  copyLineDown,
  copyLineUp,
  cursorMatchingBracket,
  defaultKeymap,
  deleteLine,
  deleteTrailingWhitespace,
  historyKeymap,
  indentLess,
  indentMore,
  indentWithTab,
  moveLineDown,
  moveLineUp,
  redo,
  selectLine,
  selectParentSyntax,
  simplifySelection,
  toggleBlockComment,
  toggleComment,
  undoSelection,
} from '@codemirror/commands';
import {
  SearchCursor,
  findNext,
  findPrevious,
  gotoLine,
  openSearchPanel,
  searchKeymap,
  selectNextOccurrence,
} from '@codemirror/search';
import { EditorSelection } from '@codemirror/state';

const MAX_OCCURRENCES = 2000;

/**
 * VS Code Ctrl/Cmd+Shift+L:
 * - If selection is empty, expands to the word under the primary cursor and selects all whole-word matches.
 * - Otherwise selects every occurrence of the currently selected text in the document.
 */
export function selectAllOccurrences({ state, dispatch }) {
  const { selection, doc } = state;
  const mainRange = selection.main;

  let targetFrom = mainRange.from;
  let targetTo = mainRange.to;
  let matchWholeWord = false;

  if (mainRange.empty) {
    const word = state.wordAt(mainRange.head);
    if (!word) return false;
    targetFrom = word.from;
    targetTo = word.to;
    matchWholeWord = true;
  }

  const query = state.sliceDoc(targetFrom, targetTo);
  if (!query) return false;

  const ranges = [];
  let mainIndex = 0;

  for (const cursor = new SearchCursor(doc, query); !cursor.next().done;) {
    const { from, to } = cursor.value;
    if (matchWholeWord) {
      const word = state.wordAt(from);
      if (!word || word.from !== from || word.to !== to) continue;
    }
    if (from === targetFrom && to === targetTo) {
      mainIndex = ranges.length;
    }
    ranges.push(EditorSelection.range(from, to));
    if (ranges.length >= MAX_OCCURRENCES) break;
  }

  if (ranges.length === 0) return false;

  dispatch(
    state.update({
      selection: EditorSelection.create(ranges, mainIndex),
      userEvent: 'select.search.matches',
    })
  );
  return true;
}

/**
 * VS Code Ctrl/Cmd+Shift+Enter: Insert a blank line above the current line(s), preserving indentation.
 */
export function insertLineAbove({ state, dispatch }) {
  const { doc, selection } = state;
  const seenLines = new Set();
  const changes = [];
  const nextCursors = [];
  let offsetDelta = 0;

  const sorted = [...selection.ranges].sort((a, b) => a.head - b.head);
  for (const range of sorted) {
    const line = doc.lineAt(range.head);
    if (seenLines.has(line.number)) continue;
    seenLines.add(line.number);

    const indent = /^[ \t]*/.exec(line.text)?.[0] || '';
    const insertText = `${indent}\n`;
    changes.push({ from: line.from, to: line.from, insert: insertText });

    const cursorPos = line.from + offsetDelta + indent.length;
    nextCursors.push(EditorSelection.cursor(cursorPos));
    offsetDelta += insertText.length;
  }

  if (changes.length === 0) return false;

  dispatch(
    state.update({
      changes,
      selection: EditorSelection.create(
        nextCursors,
        Math.min(selection.mainIndex, nextCursors.length - 1)
      ),
      scrollIntoView: true,
      userEvent: 'input',
    })
  );
  return true;
}

/**
 * VS Code Shift+Alt+I: Place a cursor at the end of every line spanned by the current selection(s).
 */
export function addCursorsToLineEnds({ state, dispatch }) {
  const { doc, selection } = state;
  const lineNumbersSeen = new Set();
  const cursors = [];

  for (const range of selection.ranges) {
    const startLine = doc.lineAt(range.from).number;
    let endPos = range.to;
    if (range.to > range.from) {
      const endLineObj = doc.lineAt(range.to);
      if (endLineObj.from === range.to && endLineObj.number > startLine) {
        endPos = endLineObj.from - 1;
      }
    }
    const endLine = doc.lineAt(endPos).number;

    for (let ln = startLine; ln <= endLine; ln += 1) {
      if (lineNumbersSeen.has(ln)) continue;
      lineNumbersSeen.add(ln);
      cursors.push(EditorSelection.cursor(doc.line(ln).to));
    }
  }

  if (cursors.length === 0) return false;

  dispatch(
    state.update({
      selection: EditorSelection.create(cursors, cursors.length - 1),
      userEvent: 'select',
    })
  );
  return true;
}

/**
 * VS Code Ctrl/Cmd+H: Open the Find & Replace panel and focus the Replace input.
 */
export function openReplacePanel(view) {
  openSearchPanel(view);
  requestAnimationFrame(() => {
    const replaceInput = view.dom.querySelector('.cm-search input[name="replace"]');
    if (replaceInput) {
      replaceInput.focus();
      replaceInput.select();
    }
  });
  return true;
}

/**
 * Full VS Code keymap layered ahead of CodeMirror's default/search/history keymaps.
 */
export const vscodeKeymap = [
  // Multi-cursor & selection
  { key: 'Mod-Shift-l', run: selectAllOccurrences, preventDefault: true },
  { key: 'Mod-d', run: selectNextOccurrence, preventDefault: true },
  { key: 'Mod-u', run: undoSelection, preventDefault: true },
  { key: 'Mod-l', run: selectLine, preventDefault: true },
  { key: 'Shift-Alt-i', run: addCursorsToLineEnds, preventDefault: true },
  { key: 'Mod-Alt-ArrowUp', run: addCursorAbove, preventDefault: true },
  { key: 'Mod-Alt-ArrowDown', run: addCursorBelow, preventDefault: true },
  { key: 'Shift-Alt-ArrowRight', run: selectParentSyntax, preventDefault: true },
  { key: 'Mod-Shift-\\', run: cursorMatchingBracket, preventDefault: true },
  { key: 'Escape', run: simplifySelection },

  // Line editing & comments
  { key: 'Alt-ArrowUp', run: moveLineUp, preventDefault: true },
  { key: 'Alt-ArrowDown', run: moveLineDown, preventDefault: true },
  { key: 'Shift-Alt-ArrowUp', run: copyLineUp, preventDefault: true },
  { key: 'Shift-Alt-ArrowDown', run: copyLineDown, preventDefault: true },
  { key: 'Mod-Shift-k', run: deleteLine, preventDefault: true },
  { key: 'Mod-Shift-Enter', run: insertLineAbove, preventDefault: true },
  { key: 'Mod-/', run: toggleComment, preventDefault: true },
  { key: 'Shift-Alt-a', run: toggleBlockComment, preventDefault: true },
  { key: 'Mod-k Mod-c', run: blockComment, preventDefault: true },
  { key: 'Mod-k Mod-u', run: blockUncomment, preventDefault: true },
  { key: 'Mod-k Mod-x', run: deleteTrailingWhitespace, preventDefault: true },
  { key: 'Mod-]', run: indentMore, preventDefault: true },
  { key: 'Mod-[', run: indentLess, preventDefault: true },

  // Search, replace & navigation (VS Code Ctrl/Cmd+G goes to line; F3 navigates matches)
  { key: 'Mod-f', run: openSearchPanel, scope: 'editor search-panel', preventDefault: true },
  { key: 'Mod-h', run: openReplacePanel, scope: 'editor search-panel', preventDefault: true },
  { key: 'Mod-g', run: gotoLine, preventDefault: true },
  {
    key: 'F3',
    run: findNext,
    shift: findPrevious,
    scope: 'editor search-panel',
    preventDefault: true,
  },

  // Undo / Redo across Windows, Linux, and macOS
  { key: 'Mod-Shift-z', run: redo, preventDefault: true },

  ...searchKeymap,
  ...defaultKeymap,
  ...historyKeymap,
  indentWithTab,
];
