import { syntaxTree } from '@codemirror/language';
import { Compartment } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin } from '@codemirror/view';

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
});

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

  const decorations = [];
  const seenLines = new Set();

  for (const { from, to } of view.visibleRanges) {
    const startLine = doc.lineAt(from).number;
    const endLine = doc.lineAt(to).number;
    for (let lineNo = startLine; lineNo <= endLine; lineNo += 1) {
      if (seenLines.has(lineNo)) continue;
      seenLines.add(lineNo);
      const line = doc.line(lineNo);
      if (fencedLineNumbers.has(lineNo)) {
        decorations.push(fencedLineDeco.range(line.from));
      } else if (mode === 'rtl') {
        decorations.push(rtlLineDeco.range(line.from));
      } else if (mode === 'ltr') {
        decorations.push(ltrLineDeco.range(line.from));
      } else {
        decorations.push(autoLineDeco.range(line.from));
      }
    }
  }

  for (const range of inlineCodeRanges) {
    if (range.from < range.to) {
      decorations.push(inlineCodeDeco.range(range.from, range.to));
    }
  }

  return Decoration.set(decorations, true);
}

function createLineDirectionPlugin(mode) {
  return ViewPlugin.fromClass(
    class {
      constructor(view) {
        this.decorations = buildDirectionDecorations(view, mode);
      }

      update(update) {
        if (
          update.docChanged ||
          update.viewportChanged ||
          syntaxTree(update.startState) !== syntaxTree(update.state)
        ) {
          this.decorations = buildDirectionDecorations(update.view, mode);
        }
      }
    },
    {
      decorations: (v) => v.decorations,
    }
  );
}

export const directionCompartment = new Compartment();

export function createDirectionExtension(mode = 'auto') {
  const baseDir = mode === 'rtl' ? 'rtl' : 'ltr';
  return [
    EditorView.perLineTextDirection.of(true),
    EditorView.contentAttributes.of({
      dir: baseDir,
      class: `cm-content-dir-${mode}`,
    }),
    createLineDirectionPlugin(mode),
  ];
}
