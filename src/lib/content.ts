import { getCollection, type CollectionEntry } from 'astro:content';
import { url } from './site';

export type CourseEntry = CollectionEntry<'courses'>;
export type LabEntry = CollectionEntry<'labs'>;

export const courseSlug = (entry: CourseEntry) => entry.id.split('/')[0];

export const labCourseSlug = (entry: LabEntry) => entry.id.split('/')[0];
export const labSlug = (entry: LabEntry) => entry.id.split('/')[1] ?? entry.id;

export const courseUrl = (slug: string) => url(`labs/${slug}/`);
export const labUrl = (entry: LabEntry) => url(`labs/${labCourseSlug(entry)}/${labSlug(entry)}/`);

const fileNumber = (id: string) => {
  const file = id.split('/').pop() ?? '';
  const match = file.match(/^(\d+)/);
  return match ? Number(match[1]) : undefined;
};

export const labOrder = (entry: LabEntry) => entry.data.order ?? fileNumber(entry.id) ?? 999;

const byLabOrder = (a: LabEntry, b: LabEntry) =>
  labOrder(a) - labOrder(b) || a.data.title.localeCompare(b.data.title);

export const byCourseOrder = (a: CourseEntry, b: CourseEntry) =>
  a.data.order - b.data.order || a.data.title.localeCompare(b.data.title);

/** Published courses, in catalogue order. */
export async function getCourses(): Promise<CourseEntry[]> {
  const entries = await getCollection('courses', ({ data }) => !data.draft);
  return entries.sort(byCourseOrder);
}

/** Published labs. */
export async function getLabs(): Promise<LabEntry[]> {
  return getCollection('labs', ({ data }) => !data.draft);
}

/** Published labs grouped by course slug, each list sorted for reading. */
export async function getLabsByCourse(): Promise<Map<string, LabEntry[]>> {
  const labs = await getLabs();
  const grouped = new Map<string, LabEntry[]>();
  for (const lab of labs) {
    const slug = labCourseSlug(lab);
    const list = grouped.get(slug) ?? [];
    list.push(lab);
    grouped.set(slug, list);
  }
  for (const list of grouped.values()) list.sort(byLabOrder);
  return grouped;
}

/** Same grouping, but for one specific course slug. */
export async function getCourseLabs(slug: string): Promise<LabEntry[]> {
  const grouped = await getLabsByCourse();
  return grouped.get(slug) ?? [];
}

export function nextLab(labs: LabEntry[], current: LabEntry): LabEntry | undefined {
  const index = labs.findIndex((l) => l.id === current.id);
  return index >= 0 ? labs[index + 1] : undefined;
}

export function previousLab(labs: LabEntry[], current: LabEntry): LabEntry | undefined {
  const index = labs.findIndex((l) => l.id === current.id);
  return index > 0 ? labs[index - 1] : undefined;
}

export function readingMinutes(entry: LabEntry): number {
  const body = entry.body ?? '';
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 210));
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Latest update in a course: explicit course date or the newest lab. */
export function courseUpdated(course: CourseEntry, labs: LabEntry[]): Date | undefined {
  const dates = [course.data.updated, ...labs.map((l) => l.data.updated)].filter(
    (d): d is Date => d instanceof Date,
  );
  if (!dates.length) return undefined;
  return dates.sort((a, b) => b.getTime() - a.getTime())[0];
}

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * Astro collects heading text after the rehype pass that appends the visible
 * "#" anchor, so strip that anchor from titles used in menus and search.
 */
export function headingText(text: string): string {
  return text.replace(/\s*#\s*$/, '').trim();
}
