import { history } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { HighlightStyle, bracketMatching, syntaxHighlighting } from '@codemirror/language';
import { highlightSelectionMatches, search } from '@codemirror/search';
import { Compartment, EditorState } from '@codemirror/state';
import {
  crosshairCursor,
  drawSelection,
  EditorView,
  highlightActiveLine,
  keymap,
  lineNumbers,
  placeholder as cmPlaceholder,
  rectangularSelection,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { isSupportedImageFile } from '../notes/imagesApi.js';
import { createDirectionExtension, directionCompartment } from './directionPlugin.js';
import { vscodeKeymap } from './vscodeKeymap.js';
import './editor.css';

const markdownHighlightStyle = HighlightStyle.define([
  { tag: tags.heading1, fontWeight: '700', fontSize: '1.35em', color: 'var(--cm-heading)' },
  { tag: tags.heading2, fontWeight: '700', fontSize: '1.2em', color: 'var(--cm-heading)' },
  { tag: tags.heading3, fontWeight: '600', fontSize: '1.1em', color: 'var(--cm-heading)' },
  {
    tag: [tags.heading4, tags.heading5, tags.heading6],
    fontWeight: '600',
    color: 'var(--cm-heading)',
  },
  { tag: tags.strong, fontWeight: '700', color: 'var(--editor-fg)' },
  { tag: tags.emphasis, fontStyle: 'italic', color: 'var(--editor-fg)' },
  { tag: tags.strikethrough, textDecoration: 'line-through', color: 'var(--fg-muted)' },
  { tag: tags.link, color: 'var(--cm-link)', textDecoration: 'underline' },
  { tag: tags.url, color: 'var(--cm-url)' },
  { tag: tags.quote, color: 'var(--cm-quote)', fontStyle: 'italic' },
  { tag: tags.list, color: 'var(--cm-list)' },
  { tag: tags.processingInstruction, color: 'var(--cm-code)' },
  {
    tag: tags.monospace,
    color: 'var(--cm-code)',
    fontFamily: 'var(--font-code)',
  },
  { tag: tags.meta, color: 'var(--fg-muted)' },
  { tag: tags.comment, color: 'var(--cm-quote)' },
]);

const editorBaseTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: 'var(--editor-bg)',
    color: 'var(--editor-fg)',
    fontFamily: 'var(--font-reading)',
    fontSize: 'var(--reading-font-size)',
  },
  '.cm-scroller': {
    overflow: 'auto',
    fontFamily: 'inherit',
    lineHeight: 'var(--reading-line-height)',
    padding: '16px 0',
  },
  '.cm-content': {
    padding: '0 24px 80px',
    caretColor: 'var(--editor-cursor)',
    minHeight: '100%',
  },
  '.cm-cursor, .cm-dropCursor': {
    borderLeft: '2px solid var(--editor-cursor)',
    borderRightColor: 'var(--editor-cursor)',
  },
  '.cm-gutters': {
    backgroundColor: 'var(--editor-bg)',
    color: 'var(--editor-gutter)',
    border: 'none',
    paddingLeft: '8px',
    fontFamily: 'var(--font-code)',
    fontSize: '12px',
  },
  '.cm-activeLine': {
    backgroundColor: 'var(--editor-active-line)',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'transparent',
    color: 'var(--fg-secondary)',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--editor-selection)',
  },
  '.cm-line': {
    padding: '1px 0',
  },
});

function extractImageFiles(dataTransfer) {
  if (!dataTransfer) return [];
  const files = [];
  if (dataTransfer.files?.length) {
    for (const f of dataTransfer.files) {
      if (isSupportedImageFile(f)) files.push(f);
    }
  } else if (dataTransfer.items?.length) {
    for (const item of dataTransfer.items) {
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (isSupportedImageFile(f)) files.push(f);
      }
    }
  }
  return files;
}

export const CodeMirrorEditor = forwardRef(function CodeMirrorEditor(
  {
    value,
    direction = 'auto',
    onChange,
    onImageFiles,
    readOnly = false,
    placeholder = 'Write your note in Markdown…',
  },
  ref
) {
  const containerRef = useRef(null);
  const viewRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const onImageFilesRef = useRef(onImageFiles);
  const readOnlyRef = useRef(readOnly);
  const readOnlyCompartmentRef = useRef(new Compartment());
  const placeholderCompartmentRef = useRef(new Compartment());
  const suppressChangeRef = useRef(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onImageFilesRef.current = onImageFiles;
  }, [onImageFiles]);

  useEffect(() => {
    readOnlyRef.current = readOnly;
  }, [readOnly]);

  useImperativeHandle(
    ref,
    () => ({
      insertAtCursor(text) {
        const view = viewRef.current;
        if (!view || readOnlyRef.current) return false;
        const { from, to } = view.state.selection.main;
        view.dispatch({
          changes: { from, to, insert: text },
          selection: { anchor: from + text.length },
        });
        view.focus();
        return true;
      },
      replaceText(target, replacement) {
        const view = viewRef.current;
        if (!view) return false;
        const docStr = view.state.doc.toString();
        const idx = docStr.indexOf(target);
        if (idx === -1) return false;
        view.dispatch({
          changes: { from: idx, to: idx + target.length, insert: replacement },
        });
        return true;
      },
      getAnchorPosition() {
        const view = viewRef.current;
        if (!view) return null;
        const scroller = view.scrollDOM;
        const scrollerRect = scroller.getBoundingClientRect();
        const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
        const ratio = maxScroll > 0 ? scroller.scrollTop / maxScroll : 0;

        const doc = view.state.doc;
        const head = view.state.selection.main.head;
        const cursorLine = doc.lineAt(head).number;
        const cursorCoords = view.coordsAtPos(head, view.state.selection.main.assoc || -1);

        if (
          cursorCoords &&
          cursorCoords.bottom >= scrollerRect.top &&
          cursorCoords.top <= scrollerRect.bottom
        ) {
          return {
            line: cursorLine,
            offsetInView: Math.max(
              12,
              Math.min(scrollerRect.height - 40, cursorCoords.top - scrollerRect.top)
            ),
            ratio,
            totalLines: doc.lines,
          };
        }

        const topBlock = view.lineBlockAtHeight(scrollerRect.top + 16 - view.documentTop);
        const topLine = doc.lineAt(topBlock.from).number;
        const topCoords = view.coordsAtPos(topBlock.from);
        const offsetInView = topCoords ? Math.max(0, topCoords.top - scrollerRect.top) : 16;

        return {
          line: topLine,
          offsetInView,
          ratio,
          totalLines: doc.lines,
        };
      },
      scrollToLine(lineNumber, offsetInView = 24) {
        const view = viewRef.current;
        if (!view) return;
        const doc = view.state.doc;
        const clamped = Math.max(1, Math.min(doc.lines, Math.round(lineNumber || 1)));
        const pos = doc.line(clamped).from;
        view.requestMeasure();
        requestAnimationFrame(() => {
          const currentView = viewRef.current;
          if (!currentView) return;
          const block = currentView.lineBlockAt(pos);
          currentView.scrollDOM.scrollTop = Math.max(0, block.top - offsetInView);
        });
      },
      refreshLayout() {
        const view = viewRef.current;
        if (view) view.requestMeasure();
      },
    }),
    []
  );

  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    const readOnlyComp = readOnlyCompartmentRef.current;
    const placeholderComp = placeholderCompartmentRef.current;

    const state = EditorState.create({
      doc: value || '',
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        history(),
        drawSelection(),
        EditorState.allowMultipleSelections.of(true),
        EditorView.clickAddsSelectionRange.of((event) => event.altKey && !event.shiftKey),
        rectangularSelection({
          eventFilter: (event) => event.altKey && event.shiftKey && event.button === 0,
        }),
        crosshairCursor({ key: 'Alt' }),
        EditorView.lineWrapping,
        markdown({ base: markdownLanguage }),
        bracketMatching(),
        syntaxHighlighting(markdownHighlightStyle),
        search({ top: true }),
        highlightSelectionMatches({ minSelectionLength: 2, maxMatches: 500 }),
        editorBaseTheme,
        keymap.of(vscodeKeymap),
        readOnlyComp.of(EditorState.readOnly.of(readOnly)),
        placeholderComp.of(cmPlaceholder(placeholder)),
        directionCompartment.of(createDirectionExtension(direction)),
        EditorView.domEventHandlers({
          paste(event) {
            if (readOnlyRef.current || !onImageFilesRef.current) return false;
            const images = extractImageFiles(event.clipboardData);
            if (images.length === 0) return false;
            event.preventDefault();
            onImageFilesRef.current(images);
            return true;
          },
          drop(event, view) {
            if (readOnlyRef.current || !onImageFilesRef.current) return false;
            const images = extractImageFiles(event.dataTransfer);
            if (images.length === 0) return false;
            event.preventDefault();
            const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
            if (pos != null) {
              view.dispatch({ selection: { anchor: pos } });
            }
            onImageFilesRef.current(images);
            return true;
          },
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !suppressChangeRef.current) {
            onChangeRef.current?.(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Mount once; prop updates are dispatched below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    const next = value || '';
    if (current === next) return;

    suppressChangeRef.current = true;
    view.dispatch({
      changes: { from: 0, to: current.length, insert: next },
    });
    suppressChangeRef.current = false;
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: directionCompartment.reconfigure(createDirectionExtension(direction)),
    });
    view.requestMeasure();
  }, [direction]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: readOnlyCompartmentRef.current.reconfigure(EditorState.readOnly.of(readOnly)),
    });
  }, [readOnly]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: placeholderCompartmentRef.current.reconfigure(cmPlaceholder(placeholder)),
    });
  }, [placeholder]);

  return <div ref={containerRef} className="cm-host" />;
});
