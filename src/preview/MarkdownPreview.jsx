import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CodeBlock } from './CodeBlock.jsx';
import { MermaidBlock } from './MermaidBlock.jsx';
import './preview.css';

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
            p: ({ children }) => <p dir={blockDir}>{children}</p>,
            h1: ({ children }) => <h1 dir={blockDir}>{children}</h1>,
            h2: ({ children }) => <h2 dir={blockDir}>{children}</h2>,
            h3: ({ children }) => <h3 dir={blockDir}>{children}</h3>,
            h4: ({ children }) => <h4 dir={blockDir}>{children}</h4>,
            h5: ({ children }) => <h5 dir={blockDir}>{children}</h5>,
            h6: ({ children }) => <h6 dir={blockDir}>{children}</h6>,
            ul: ({ children, className }) => (
              <ul className={className} dir={blockDir}>
                {children}
              </ul>
            ),
            ol: ({ children, className }) => (
              <ol className={className} dir={blockDir}>
                {children}
              </ol>
            ),
            li: ({ children, className }) => (
              <li className={className} dir={blockDir}>
                {children}
              </li>
            ),
            blockquote: ({ children }) => <blockquote dir={blockDir}>{children}</blockquote>,
            table: ({ children }) => (
              <div className="table-scroll" dir={direction === 'rtl' ? 'rtl' : 'ltr'}>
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
            pre: ({ children }) => <>{children}</>,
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
