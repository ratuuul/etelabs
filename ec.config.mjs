import { defineEcConfig } from 'astro-expressive-code';
import { lightTheme, darkTheme } from './ec-themes.mjs';

const languageLabels = {
  sql: 'SQL',
  mysql: 'SQL',
  bash: 'Shell',
  sh: 'Shell',
  shell: 'Shell',
  zsh: 'Shell',
  powershell: 'PowerShell',
  json: 'JSON',
  js: 'JavaScript',
  javascript: 'JavaScript',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  py: 'Python',
  python: 'Python',
  html: 'HTML',
  css: 'CSS',
  text: 'Text',
  yaml: 'YAML',
  md: 'Markdown',
  markdown: 'Markdown',
};

/**
 * Give every fenced block a small title in its header by default. Authors can
 * override it with a title after the language, e.g. ```sql title="Students table"
 */
const languageTitle = () => ({
  name: 'etelabs-language-title',
  hooks: {
    preprocessMetadata: ({ codeBlock }) => {
      if (codeBlock.props.title) return;
      codeBlock.props.title =
        languageLabels[codeBlock.language] ?? codeBlock.language.toUpperCase();
    },
  },
});

export default defineEcConfig({
  themes: [lightTheme, darkTheme],
  useDarkModeMediaQuery: false,
  customizeTheme: (theme) => {
    theme.name = theme.type;
    return theme;
  },
  plugins: [languageTitle()],
  // Long lines wrap instead of hiding behind a horizontal scrollbar, so a
  // query or command stays readable in a printed report and on a phone.
  defaultProps: {
    wrap: true,
    preserveIndent: true,
  },
  styleOverrides: {
    codeFontFamily: "'JetBrains Mono NF', 'Bornomala', ui-monospace, monospace",
    uiFontFamily: "'Satoshi', 'Bornomala', ui-sans-serif, sans-serif",
    codeFontSize: '0.875rem',
    codeLineHeight: '1.7',
    codePaddingBlock: '1.05rem',
    codePaddingInline: '1.2rem',
    uiFontSize: '0.75rem',
    borderRadius: '16px',
    borderWidth: '1px',
    borderColor: 'var(--code-border)',
    codeBackground: 'var(--code-bg)',
    codeForeground: 'var(--code-fg)',
    gutterForeground: 'var(--faint)',
    gutterBorderColor: 'var(--code-border)',
    frames: {
      shadowColor: 'transparent',
      frameBoxShadowCssValue: 'none',
      editorActiveTabIndicatorTopColor: 'transparent',
      editorActiveTabIndicatorBottomColor: 'transparent',
    },
  },
});
