import type { APIContext } from 'astro';
import { render } from 'astro:content';
import {
  courseSlug,
  courseUrl,
  getCourses,
  getCourseLabs,
  headingText,
  labUrl,
} from '../lib/content';

interface SearchDoc {
  kind: 'course' | 'lab';
  title: string;
  url: string;
  course: string;
  code?: string;
  description: string;
  tags: string[];
  headings: string[];
}

/** Strip markdown syntax so headings read cleanly in search results. */
const plain = (value: string) =>
  value
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export async function GET(_context: APIContext) {
  const courses = await getCourses();
  const docs: SearchDoc[] = [];

  for (const course of courses) {
    const slug = courseSlug(course);
    const labs = await getCourseLabs(slug);

    docs.push({
      kind: 'course',
      title: course.data.title,
      url: courseUrl(slug),
      course: course.data.title,
      ...(course.data.code ? { code: course.data.code } : {}),
      description: course.data.description,
      tags: course.data.code ? [course.data.code] : [],
      headings: [],
    });

    for (const lab of labs) {
      let headings: string[] = [];
      try {
        const rendered = await render(lab);
        headings = rendered.headings
          .filter((heading) => heading.depth === 2 || heading.depth === 3)
          .map((heading) => headingText(plain(heading.text)));
      } catch {
        headings = [];
      }

      docs.push({
        kind: 'lab',
        title: lab.data.title,
        url: labUrl(lab),
        course: course.data.title,
        ...(course.data.code ? { code: course.data.code } : {}),
        description: lab.data.description,
        tags: lab.data.tags,
        headings,
      });
    }
  }

  return new Response(JSON.stringify(docs), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
