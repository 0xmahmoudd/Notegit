import { memo, useEffect, useState } from 'react';
import { Icon } from '../components/Icons.jsx';
import { getCachedHighlightLines, highlightCodeLines } from './shikiHighlighter.js';

function tokenStyleFromBitmask(color, fontStyle = 0) {
  const style = {};
  if (color) style.color = color;
  if (fontStyle & 1) style.fontStyle = 'italic';
  if (fontStyle & 2) style.fontWeight = '600';
  if (fontStyle & 4) style.textDecoration = 'underline';
  return style;
}

export const CodeBlock = memo(function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);
  const [lines, setLines] = useState(() => getCachedHighlightLines(code, language));

  useEffect(() => {
    const cached = getCachedHighlightLines(code, language);
    if (cached) {
      setLines(cached);
      return undefined;
    }

    let active = true;
    highlightCodeLines(code, language)
      .then((tokens) => {
        if (active) setLines(tokens);
      })
      .catch(() => {
        if (active) setLines(null);
      });
    return () => {
      active = false;
    };
  }, [code, language]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be blocked in non-HTTPS contexts
    }
  };

  return (
    <div className="code-block" dir="ltr">
      <div className="code-block-header">
        <span className="code-block-lang">{language || 'text'}</span>
        <button
          type="button"
          className="code-block-copy"
          onClick={handleCopy}
          aria-label="Copy code"
        >
          <Icon name={copied ? 'check' : 'copy'} size={13} />
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="code-block-pre" dir="ltr">
        <code>
          {lines
            ? lines.map((lineTokens, lineIdx) => (
                <span key={lineIdx} className="code-line">
                  {lineTokens.length === 0
                    ? '\n'
                    : lineTokens.map((tok, tokIdx) => (
                        <span key={tokIdx} style={tokenStyleFromBitmask(tok.color, tok.fontStyle)}>
                          {tok.content}
                        </span>
                      ))}
                  {lineIdx < lines.length - 1 ? '\n' : ''}
                </span>
              ))
            : code}
        </code>
      </pre>
    </div>
  );
});
