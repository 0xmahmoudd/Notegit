import { syntaxTree } from '@codemirror/language';
import { Compartment } from '@codemirror/state';
import { Decoration, Direction, EditorView, ViewPlugin } from '@codemirror/view';

const fencedLineDeco = Decoration.line({
  attributes: { dir: 'ltr', class: 'cm-fenced-code-line' },
});

const rtlLineDeco = Decoration.line({
  attributes: { dir: 'rtl', class: 'cm-dir-line-rtl' },
});

const ltrLineDeco = Decoration.line({
  attributes: { dir: 'ltr', class: 'cm-dir-line-ltr' },
});

const autoLineDeco = Decoration.line({
  attributes: { dir: 'auto', class: 'cm-dir-line-auto' },
});

const inlineCodeDeco = Decoration.mark({
  attributes: { dir: 'ltr', class: 'cm-inline-code-span' },
  bidiIsolate: Direction.LTR,
});

const STRONG_RTL_RE = /[\u0591-\u07FF\u200F\u202B\u202E\uFB1D-\uFDFD\uFE70-\uFEFC]/;
const STRONG_LTR_RE = /[A-Za-z\u00C0-\u02B8\u0370-\u052F\u200E\u202A\u202D]/;

function detectLineDirection(text) {
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (STRONG_RTL_RE.test(ch)) return 'rtl';
    if (STRONG_LTR_RE.test(ch)) return 'ltr';
  }
  return 'auto';
}

function buildDirectionDecorations(view, mode) {
  const { state } = view;
  const doc = state.doc;
  const tree = syntaxTree(state);

  const fencedLineNumbers = new Set();
  const inlineCodeRanges = [];

  for (const { from, to } of view.visibleRanges) {
    tree.iterate({
      from,
      to,
      enter(node) {
        if (node.name === 'FencedCode' || node.name === 'CodeBlock') {
          const startLine = Math.max(doc.lineAt(from).number, doc.lineAt(node.from).number);
          const endLine = Math.min(doc.lineAt(to).number, doc.lineAt(node.to).number);
          for (let lineNo = startLine; lineNo <= endLine; lineNo += 1) {
            fencedLineNumbers.add(lineNo);
          }
          return false;
        }
        if (node.name === 'InlineCode') {
          inlineCodeRanges.push({ from: node.from, to: node.to });
          return false;
        }
        return true;
      },
    });
  }

  const lineDecorations = [];
  const seenLines = new Set();

  for (const { from, to } of view.visibleRanges) {
    const startLine = doc.lineAt(from).number;
    const endLine = doc.lineAt(to).number;
    for (let lineNo = startLine; lineNo <= endLine; lineNo += 1) {
      if (seenLines.has(lineNo)) continue;
      seenLines.add(lineNo);
      const line = doc.line(lineNo);
      if (fencedLineNumbers.has(lineNo)) {
        lineDecorations.push(fencedLineDeco.range(line.from));
      } else if (mode === 'rtl') {
        lineDecorations.push(rtlLineDeco.range(line.from));
      } else if (mode === 'ltr') {
        lineDecorations.push(ltrLineDeco.range(line.from));
      } else {
        const autoDir = detectLineDirection(line.text);
        if (autoDir === 'rtl') {
          lineDecorations.push(rtlLineDeco.range(line.from));
        } else if (autoDir === 'ltr') {
          lineDecorations.push(ltrLineDeco.range(line.from));
        } else {
          lineDecorations.push(autoLineDeco.range(line.from));
        }
      }
    }
  }

  const inlineDecorations = [];
  for (const range of inlineCodeRanges) {
    if (range.from < range.to) {
      inlineDecorations.push(inlineCodeDeco.range(range.from, range.to));
    }
  }

  return {
    lines: Decoration.set(lineDecorations, true),
    inlines: Decoration.set(inlineDecorations, true),
  };
}

function createLineDirectionPlugin(mode) {
  return ViewPlugin.fromClass(
    class {
      constructor(view) {
        const built = buildDirectionDecorations(view, mode);
        this.lines = built.lines;
        this.inlines = built.inlines;
      }

      update(update) {
        if (
          update.docChanged ||
          update.viewportChanged ||
          syntaxTree(update.startState) !== syntaxTree(update.state)
        ) {
          const built = buildDirectionDecorations(update.view, mode);
          this.lines = built.lines;
          this.inlines = built.inlines;
        }
      }
    },
    {
      decorations: (v) => v.lines,
      provide: (plugin) => [
        EditorView.decorations.of((view) => view.plugin(plugin)?.inlines || Decoration.none),
        EditorView.bidiIsolatedRanges.of((view) => view.plugin(plugin)?.inlines || Decoration.none),
      ],
    }
  );
}

export const directionCompartment = new Compartment();

export function createDirectionExtension(mode = 'auto') {
  // Keep contentDOM dir="ltr" so CodeMirror's getBase() matches the right-side scrollbar
  // while perLineTextDirection reads each line's own dir="rtl" / dir="ltr" accurately.
  return [
    EditorView.perLineTextDirection.of(true),
    EditorView.contentAttributes.of({
      dir: 'ltr',
      class: `cm-content-dir-${mode}`,
    }),
    createLineDirectionPlugin(mode),
  ];
}
