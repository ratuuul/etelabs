export const SITE = {
  name: 'etelabs',
  title: 'etelabs',
  description:
    'Lab write-ups for RUET ETE students: DBMS, Python, machine learning and more. Independent and student-run.',
  author: 'ratuuul',
  github: 'https://github.com/ratuuul',
} as const;

export const base = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

/** Prefix an internal path with the configured base path. */
export const url = (path = '') => `${base}${String(path).replace(/^\/+/, '')}`;

/** Absolute URL for canonical, Open Graph and RSS. */
export const absUrl = (path = '') => {
  const site = import.meta.env.SITE ?? 'https://ratuuul.github.io';
  return new URL(url(path), site).href;
};

export const themeColor = { light: '#fbfcfd', dark: '#0a0c11' } as const;
