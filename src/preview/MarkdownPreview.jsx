import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CodeBlock } from './CodeBlock.jsx';
import { MermaidBlock } from './MermaidBlock.jsx';
import './preview.css';

function lineAttr(node) {
  return node?.position?.start?.line ?? undefined;
}

export function MarkdownPreview({ content, direction = 'auto' }) {
  const blockDir = direction === 'rtl' ? 'rtl' : direction === 'ltr' ? 'ltr' : 'auto';

  return (
    <article
      className={`markdown-preview dir-${direction}`}
      dir={direction === 'auto' ? undefined : direction}
    >
      {!content?.trim() ? (
        <p className="preview-empty">Nothing to preview yet.</p>
      ) : (
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            p: ({ node, children }) => (
              <p dir={blockDir} data-source-line={lineAttr(node)}>
                {children}
              </p>
            ),
            h1: ({ node, children }) => (
              <h1 dir={blockDir} data-source-line={lineAttr(node)}>
                {children}
              </h1>
            ),
            h2: ({ node, children }) => (
              <h2 dir={blockDir} data-source-line={lineAttr(node)}>
                {children}
              </h2>
            ),
            h3: ({ node, children }) => (
              <h3 dir={blockDir} data-source-line={lineAttr(node)}>
                {children}
              </h3>
            ),
            h4: ({ node, children }) => (
              <h4 dir={blockDir} data-source-line={lineAttr(node)}>
                {children}
              </h4>
            ),
            h5: ({ node, children }) => (
              <h5 dir={blockDir} data-source-line={lineAttr(node)}>
                {children}
              </h5>
            ),
            h6: ({ node, children }) => (
              <h6 dir={blockDir} data-source-line={lineAttr(node)}>
                {children}
              </h6>
            ),
            ul: ({ node, children, className }) => (
              <ul className={className} dir={blockDir} data-source-line={lineAttr(node)}>
                {children}
              </ul>
            ),
            ol: ({ node, children, className }) => (
              <ol className={className} dir={blockDir} data-source-line={lineAttr(node)}>
                {children}
              </ol>
            ),
            li: ({ node, children, className }) => (
              <li className={className} dir={blockDir} data-source-line={lineAttr(node)}>
                {children}
              </li>
            ),
            blockquote: ({ node, children }) => (
              <blockquote dir={blockDir} data-source-line={lineAttr(node)}>
                {children}
              </blockquote>
            ),
            hr: ({ node }) => <hr data-source-line={lineAttr(node)} />,
            table: ({ node, children }) => (
              <div
                className="table-scroll"
                dir={direction === 'rtl' ? 'rtl' : 'ltr'}
                data-source-line={lineAttr(node)}
              >
                <table dir={blockDir}>{children}</table>
              </div>
            ),
            th: ({ children, style }) => (
              <th dir={blockDir} style={style}>
                {children}
              </th>
            ),
            td: ({ children, style }) => (
              <td dir={blockDir} style={style}>
                {children}
              </td>
            ),
            a: ({ href, children }) => (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ),
            img: ({ src, alt }) => {
              if (!src || src === 'uploading') {
                return <span className="preview-image-uploading">{alt || 'Uploading image…'}</span>;
              }
              return <img src={src} alt={alt || ''} loading="lazy" className="preview-image" />;
            },
            pre: ({ node, children }) => (
              <div className="preview-block-anchor" data-source-line={lineAttr(node)}>
                {children}
              </div>
            ),
            code: ({ className, children, node: _node, ...props }) => {
              const match = /language-([^\s]+)/.exec(className || '');
              const text = String(children ?? '').replace(/\n$/, '');
              const isBlock = Boolean(match) || String(children ?? '').includes('\n');

              if (isBlock) {
                const lang = (match?.[1] || '').toLowerCase();
                if (lang === 'mermaid') {
                  return <MermaidBlock code={text} />;
                }
                return <CodeBlock language={match?.[1] || 'text'} code={text} />;
              }

              return (
                <code className="inline-code" dir="ltr" {...props}>
                  {children}
                </code>
              );
            },
          }}
        >
          {content}
        </ReactMarkdown>
      )}
    </article>
  );
}
