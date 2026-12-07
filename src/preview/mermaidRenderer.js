let renderQueue = Promise.resolve();
let mermaidCounter = 0;
const svgCache = new Map();
const MAX_CACHE_ENTRIES = 80;

function makeCacheKey(code, appTheme) {
  return `${appTheme}\0${code}`;
}

export function getCachedMermaidDiagram(code, appTheme = 'antigravity') {
  return svgCache.get(makeCacheKey(code, appTheme)) || '';
}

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
  const key = makeCacheKey(code, appTheme);
  const cached = svgCache.get(key);
  if (cached) {
    return Promise.resolve(cached);
  }

  const job = renderQueue.then(async () => {
    const again = svgCache.get(key);
    if (again) return again;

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
    if (svgCache.size >= MAX_CACHE_ENTRIES) {
      svgCache.delete(svgCache.keys().next().value);
    }
    svgCache.set(key, svg);
    return svg;
  });

  renderQueue = job.catch(() => {});
  return job;
}
