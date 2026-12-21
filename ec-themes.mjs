/**
 * Syntax palette for etelabs. One coordinated light/dark pair tuned to the
 * site tokens: cobalt keywords, teal operators, violet functions, green
 * strings and amber numbers. Expressive Code renames each theme to its type
 * ("light" / "dark") so `data-theme` on <html> switches colours with the page.
 */

const shared = (palette, type) => ({
  type,
  colors: {
    'editor.background': palette.background,
    'editor.foreground': palette.foreground,
    'editorLineNumber.foreground': palette.faint,
    'editorLineNumber.activeForeground': palette.muted,
    'editor.selectionBackground': palette.selection,
    'editor.lineHighlightBackground': palette.line,
    'editorCursor.foreground': palette.keyword,
    'editorGroupHeader.tabsBackground': palette.background,
    'titleBar.activeBackground': palette.background,
    'titleBar.activeForeground': palette.muted,
    'titleBar.border': palette.border,
    'button.background': palette.line,
    'button.foreground': palette.foreground,
  },
  tokenColors: [
    {
      scope: ['string', 'string.quoted', 'string.template'],
      settings: { foreground: palette.string },
    },
    {
      scope: [
        'constant.numeric',
        'constant.language',
        'constant.character',
        'constant.other.symbol',
        'support.constant',
      ],
      settings: { foreground: palette.number },
    },
    {
      scope: ['constant.other.database-name', 'constant.other.table-name'],
      settings: { foreground: palette.identifier },
    },
    {
      scope: [
        'support.function',
        'entity.name.function',
        'variable.function',
        'meta.function-call',
      ],
      settings: { foreground: palette.function },
    },
    {
      scope: [
        'entity.name.type',
        'support.type',
        'support.class',
        'entity.other.inherited-class',
        'storage.type',
      ],
      settings: { foreground: palette.type },
    },
    {
      scope: ['keyword', 'storage', 'storage.modifier', 'keyword.other'],
      settings: { foreground: palette.keyword },
    },
    {
      scope: ['keyword.operator', 'punctuation.operator'],
      settings: { foreground: palette.operator },
    },
    {
      scope: ['punctuation', 'meta.brace'],
      settings: { foreground: palette.punctuation },
    },
    {
      scope: [
        'entity.name.tag',
        'support.variable.property',
        'variable.other.property',
        'variable.other.object',
        'variable.parameter',
      ],
      settings: { foreground: palette.variable },
    },
    {
      scope: ['comment', 'punctuation.definition.comment'],
      settings: { foreground: palette.comment, fontStyle: 'italic' },
    },
    {
      scope: ['invalid', 'invalid.illegal'],
      settings: { foreground: palette.danger },
    },
  ],
});

export const lightTheme = {
  name: 'etelabs-light',
  displayName: 'etelabs Light',
  ...shared(
    {
      background: '#f6f7fa',
      foreground: '#222833',
      border: '#e3e6ee',
      faint: '#a2a8b5',
      muted: '#666e7d',
      identifier: '#2b3240',
      keyword: '#2350d8',
      operator: '#0b7285',
      function: '#7c3aed',
      string: '#0a7d5a',
      number: '#b45309',
      type: '#0b7285',
      variable: '#39404d',
      punctuation: '#6c7484',
      comment: '#878e9c',
      selection: '#dbe5fc',
      line: '#eff1f6',
      danger: '#b4232a',
    },
    'light',
  ),
};

export const darkTheme = {
  name: 'etelabs-dark',
  displayName: 'etelabs Dark',
  ...shared(
    {
      background: '#0f1219',
      foreground: '#dfe4ee',
      border: '#222936',
      faint: '#646d7e',
      muted: '#98a1b2',
      identifier: '#dfe5f2',
      keyword: '#8fb0ff',
      operator: '#7bd6c3',
      function: '#c7a4ff',
      string: '#85dca6',
      number: '#f1c56f',
      type: '#79d0df',
      variable: '#d5dded',
      punctuation: '#8d96a8',
      comment: '#737c8e',
      selection: '#1d2b4d',
      line: '#151a24',
      danger: '#ff8d93',
    },
    'dark',
  ),
};
