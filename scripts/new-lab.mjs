#!/usr/bin/env node
/**
 * Scaffold a course or a new lab.
 *
 *   npm run new                              asks for everything interactively
 *   npm run new -- python 04-files "Reading and writing files"
 *   npm run new -- python 04-files "Reading and writing files" --course "Python for Engineering Labs"
 *
 * Files are created under src/content/courses/<course>/ and never overwritten.
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = join(root, 'src', 'content', 'courses');

const args = process.argv.slice(2);
const flags = {};
const positional = [];
for (let i = 0; i < args.length; i += 1) {
  if (args[i].startsWith('--')) {
    const key = args[i].slice(2);
    const next = args[i + 1];
    if (next && !next.startsWith('--')) {
      flags[key] = next;
      i += 1;
    } else {
      flags[key] = true;
    }
  } else {
    positional.push(args[i]);
  }
}

const slugify = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

const today = new Date().toISOString().slice(0, 10);
const yaml = (value) => JSON.stringify(String(value));

let rl;
async function ask(question, fallback = '') {
  if (!rl) rl = createInterface({ input: stdin, output: stdout });
  const answer = (await rl.question(fallback ? `${question} [${fallback}]: ` : `${question}: `)).trim();
  return answer || fallback;
}

async function main() {
  let course = positional[0] ? slugify(positional[0]) : '';
  if (!course) course = slugify(await ask('Course slug (e.g. dbms)'));
  if (!course) throw new Error('A course slug is required.');

  const courseDir = join(contentDir, course);
  const courseFile = join(courseDir, '_course.md');
  const isNewCourse = !existsSync(courseFile);

  let courseTitle = flags.course || '';
  if (!courseTitle) {
    if (isNewCourse) {
      courseTitle = await ask('Course title', course.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
    } else {
      const match = (await import('node:fs/promises')).readFile(courseFile, 'utf8');
      const text = await match;
      courseTitle = text.match(/^title:\s*"?(.*?)"?\s*$/m)?.[1] ?? course;
    }
  }

  let labSlug = positional[1] ? slugify(positional[1]) : '';
  if (!labSlug) labSlug = slugify(await ask('Lab slug (e.g. reading-files)'));
  if (!labSlug) throw new Error('A lab slug is required.');

  // Work out the next number from existing lab files.
  const existing = existsSync(courseDir)
    ? readdirSync(courseDir).filter((file) => /^\d+-.*\.md$/.test(file))
    : [];
  const numbers = existing.map((file) => Number(file.match(/^(\d+)/)[1]));
  const nextNumber = String(Math.max(0, ...numbers) + 1).padStart(2, '0');
  const fileName = `${nextNumber}-${labSlug.replace(/^\d+-/, '')}.md`;
  const labFile = join(courseDir, fileName);

  if (existsSync(labFile)) throw new Error(`${labFile} already exists.`);

  const labTitle = flags.title || positional[2] || (await ask('Lab title', labSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())));
  const description =
    flags.description || (await ask('One-sentence description (shown in listings and search)'));
  const tagsRaw = flags.tags || (await ask('Tags, comma separated', 'lab'));
  const tags = String(tagsRaw)
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);

  mkdirSync(courseDir, { recursive: true });

  if (isNewCourse) {
    const courseDescription =
      flags['course-description'] || (await ask('Course description (one or two sentences)'));
    const code = flags.code || (await ask('Course code shown on cards (optional, e.g. CSE 2254)', ''));
    const order = Number(flags.order || (await ask('Catalogue order (1 comes first)', '1'))) || 1;
    const courseText = [
      '---',
      ...(code ? [`code: ${yaml(code)}`] : []),
      `title: ${yaml(courseTitle)}`,
      `description: ${yaml(courseDescription)}`,
      `order: ${order}`,
      'draft: false',
      'sample: false',
      '---',
      '',
    ].join('\n');
    writeFileSync(courseFile, courseText, { flag: 'wx' });
    console.log(`created  ${courseFile.replace(`${root}/`, '')}`);
  }

  const labText = [
    '---',
    `title: ${yaml(labTitle)}`,
    `description: ${yaml(description || 'TODO: one-sentence description')}`,
    `updated: ${today}`,
    `tags: [${tags.join(', ')}]`,
    'draft: false',
    'sample: false',
    '---',
    '',
    'Open with the problem this lab solves in two or three sentences.',
    '',
    '## First section',
    '',
    'Write the explanation, then the code.',
    '',
    '```python title="example.py"',
    'print("replace me")',
    '```',
    '',
    '> [!TIP]',
    '> Notes, tips and warnings render as callouts.',
    '',
  ].join('\n');

  writeFileSync(labFile, labText, { flag: 'wx' });
  console.log(`created  ${labFile.replace(`${root}/`, '')}`);
  console.log('\nNext: run `npm run dev` and open /labs/' + course + '/.');
}

main()
  .catch((error) => {
    console.error(`\n${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => {
    rl?.close();
  });
