import darkModern2026 from '../themes/dark-modern-2026.json';

const LANGUAGE_LOADERS = {
  javascript: () => import('shiki/langs/javascript.mjs'),
  js: () => import('shiki/langs/javascript.mjs'),
  typescript: () => import('shiki/langs/typescript.mjs'),
  ts: () => import('shiki/langs/typescript.mjs'),
  jsx: () => import('shiki/langs/jsx.mjs'),
  tsx: () => import('shiki/langs/tsx.mjs'),
  json: () => import('shiki/langs/json.mjs'),
  bash: () => import('shiki/langs/bash.mjs'),
  sh: () => import('shiki/langs/bash.mjs'),
  shell: () => import('shiki/langs/bash.mjs'),
  zsh: () => import('shiki/langs/bash.mjs'),
  python: () => import('shiki/langs/python.mjs'),
  py: () => import('shiki/langs/python.mjs'),
  go: () => import('shiki/langs/go.mjs'),
  golang: () => import('shiki/langs/go.mjs'),
  csharp: () => import('shiki/langs/csharp.mjs'),
  cs: () => import('shiki/langs/csharp.mjs'),
  'c#': () => import('shiki/langs/csharp.mjs'),
  sql: () => import('shiki/langs/sql.mjs'),
  html: () => import('shiki/langs/html.mjs'),
  css: () => import('shiki/langs/css.mjs'),
  yaml: () => import('shiki/langs/yaml.mjs'),
  yml: () => import('shiki/langs/yaml.mjs'),
  markdown: () => import('shiki/langs/markdown.mjs'),
  md: () => import('shiki/langs/markdown.mjs'),
  docker: () => import('shiki/langs/docker.mjs'),
  dockerfile: () => import('shiki/langs/docker.mjs'),
};

const CANONICAL_LANG = {
  js: 'javascript',
  ts: 'typescript',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  py: 'python',
  golang: 'go',
  cs: 'csharp',
  'c#': 'csharp',
  yml: 'yaml',
  md: 'markdown',
  dockerfile: 'docker',
};

let highlighterPromise = null;
const loadedLangs = new Set();
const pendingLangLoads = new Map();
const tokenCache = new Map();
const MAX_CACHE_ENTRIES = 150;

function makeTokenCacheKey(code, rawLang) {
  const normalized = (rawLang || '').trim().toLowerCase();
  const lang = CANONICAL_LANG[normalized] || normalized;
  return `${lang}\0${code}`;
}

export function getCachedHighlightLines(code, rawLang) {
  return tokenCache.get(makeTokenCacheKey(code, rawLang)) || null;
}

async function getHighlighter() {
  if (!highlighterPromise) {
    highlighterPromise = (async () => {
      const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([
        import('shiki/core'),
        import('shiki/engine/javascript'),
      ]);
      return createHighlighterCore({
        themes: [darkModern2026],
        langs: [],
        engine: createJavaScriptRegexEngine(),
      });
    })();
  }
  return highlighterPromise;
}

export async function highlightCodeLines(code, rawLang) {
  const cacheKey = makeTokenCacheKey(code, rawLang);
  const cached = tokenCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const normalized = (rawLang || '').trim().toLowerCase();
  const loader = LANGUAGE_LOADERS[normalized];
  if (!loader) {
    return null;
  }

  const lang = CANONICAL_LANG[normalized] || normalized;
  const highlighter = await getHighlighter();

  if (!loadedLangs.has(lang)) {
    if (!pendingLangLoads.has(lang)) {
      pendingLangLoads.set(
        lang,
        loader().then((mod) => highlighter.loadLanguage(mod.default || mod))
      );
    }
    await pendingLangLoads.get(lang);
    loadedLangs.add(lang);
    pendingLangLoads.delete(lang);
  }

  const activeLang = highlighter.getLoadedLanguages().includes(lang)
    ? lang
    : highlighter.getLoadedLanguages().includes(normalized)
      ? normalized
      : null;

  if (!activeLang) return null;

  const { tokens } = highlighter.codeToTokens(code, {
    lang: activeLang,
    theme: darkModern2026.name,
  });

  if (tokenCache.size >= MAX_CACHE_ENTRIES) {
    tokenCache.delete(tokenCache.keys().next().value);
  }
  tokenCache.set(cacheKey, tokens);

  return tokens;
}
