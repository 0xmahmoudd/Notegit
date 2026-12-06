let renderQueue = Promise.resolve();
let mermaidCounter = 0;

function getMermaidThemeConfig(appTheme) {
  if (appTheme === 'light' || appTheme === 'sepia') {
    return {
      theme: 'default',
      themeVariables: {
        fontFamily: 'var(--font-ui)',
      },
    };
  }

  return {
    theme: 'dark',
    themeVariables: {
      fontFamily: 'var(--font-ui)',
      darkMode: true,
      background: '#121314',
      primaryColor: '#1e293b',
      primaryTextColor: '#ededed',
      primaryBorderColor: '#3994bc',
      lineColor: '#8c8c8c',
      secondaryColor: '#242526',
      tertiaryColor: '#191a1b',
    },
  };
}

/**
 * Lazily loads Mermaid and serializes render calls so concurrent diagrams
 * never race on global mermaid.initialize() configuration.
 */
export function renderMermaidDiagram(code, appTheme = 'antigravity') {
  const job = renderQueue.then(async () => {
    const { default: mermaid } = await import('mermaid');
    const themeConfig = getMermaidThemeConfig(appTheme);

    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      suppressErrorRendering: true,
      ...themeConfig,
    });

    mermaidCounter += 1;
    const renderId = `mermaid-diagram-${mermaidCounter}`;
    const { svg } = await mermaid.render(renderId, code);
    return svg;
  });

  renderQueue = job.catch(() => {});
  return job;
}
