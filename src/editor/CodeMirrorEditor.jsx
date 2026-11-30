import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { Compartment, EditorState } from '@codemirror/state';
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  keymap,
  lineNumbers,
  placeholder as cmPlaceholder,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { useEffect, useRef } from 'react';
import { createDirectionExtension, directionCompartment } from './directionPlugin.js';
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

export function CodeMirrorEditor({
  value,
  direction = 'auto',
  onChange,
  readOnly = false,
  placeholder = 'Write your note in Markdown…',
}) {
  const containerRef = useRef(null);
  const viewRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const readOnlyCompartmentRef = useRef(new Compartment());
  const placeholderCompartmentRef = useRef(new Compartment());
  const suppressChangeRef = useRef(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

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
        EditorView.lineWrapping,
        markdown({ base: markdownLanguage }),
        syntaxHighlighting(markdownHighlightStyle),
        editorBaseTheme,
        keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
        readOnlyComp.of(EditorState.readOnly.of(readOnly)),
        placeholderComp.of(cmPlaceholder(placeholder)),
        directionCompartment.of(createDirectionExtension(direction)),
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
}
