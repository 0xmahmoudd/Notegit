import { memo, useEffect, useState } from 'react';
import { Icon } from '../components/Icons.jsx';
import { useSettings } from '../settings/useSettings.js';
import { getCachedMermaidDiagram, renderMermaidDiagram } from './mermaidRenderer.js';

export const MermaidBlock = memo(function MermaidBlock({ code }) {
  const { settings } = useSettings();
  const [svg, setSvg] = useState(() => getCachedMermaidDiagram(code, settings.theme));
  const [error, setError] = useState('');
  const [showSource, setShowSource] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const cached = getCachedMermaidDiagram(code, settings.theme);
    if (cached) {
      setSvg(cached);
      setError('');
      return undefined;
    }

    let active = true;
    renderMermaidDiagram(code, settings.theme)
      .then((renderedSvg) => {
        if (!active) return;
        setSvg(renderedSvg);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setSvg('');
        setError(err?.message || 'Invalid Mermaid diagram syntax.');
      });

    return () => {
      active = false;
    };
  }, [code, settings.theme]);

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
    <div className="code-block mermaid-block" dir="ltr">
      <div className="code-block-header">
        <span className="code-block-lang">mermaid</span>
        <div className="code-block-actions">
          <button
            type="button"
            className="code-block-copy"
            onClick={() => setShowSource((prev) => !prev)}
            aria-pressed={showSource}
          >
            <span>{showSource ? 'Diagram' : 'Code'}</span>
          </button>
          <button
            type="button"
            className="code-block-copy"
            onClick={handleCopy}
            aria-label="Copy Mermaid source"
          >
            <Icon name={copied ? 'check' : 'copy'} size={13} />
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {showSource ? (
        <pre className="code-block-pre" dir="ltr">
          <code>{code}</code>
        </pre>
      ) : error ? (
        <div className="mermaid-error-wrap">
          <div className="mermaid-error" role="alert">
            Mermaid syntax error: {error}
          </div>
          <pre className="code-block-pre" dir="ltr">
            <code>{code}</code>
          </pre>
        </div>
      ) : svg ? (
        <div
          className="mermaid-canvas"
          dir="ltr"
          // Rendered with Mermaid securityLevel: 'strict'
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="mermaid-loading">Rendering diagram…</div>
      )}
    </div>
  );
});
