import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getCourses, getLabs, labCourseSlug } from '../lib/content';
import { SITE } from '../lib/site';

export async function GET(context: APIContext) {
  const [courses, labs] = await Promise.all([getCourses(), getLabs()]);
  const bySlug = new Map(courses.map((course) => [course.id.split('/')[0], course]));

  // Only labs whose course is published, newest update first.
  const items = labs
    .filter((lab) => bySlug.has(labCourseSlug(lab)))
    .sort((a, b) => b.data.updated.getTime() - a.data.updated.getTime())
    .map((lab) => {
      const [course, slug] = lab.id.split('/');
      const parent = bySlug.get(course);
      return {
        title: lab.data.title,
        description: lab.data.description,
        pubDate: lab.data.updated,
        link: `labs/${course}/${slug}/`,
        categories: [...lab.data.tags, ...(parent ? [parent.data.title] : [])],
      };
    });

  return rss({
    title: SITE.name,
    description: SITE.description,
    site: context.site ?? 'https://ratuuul.github.io',
    items,
    customData: '<language>en</language>',
  });
}
