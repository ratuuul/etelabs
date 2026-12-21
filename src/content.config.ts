import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/**
 * Content layout:
 *
 *   src/content/courses/<course-slug>/_course.md   course metadata
 *   src/content/courses/<course-slug>/01-topic.md  one lab, in order
 *
 * A lab's position comes from the leading number in its filename, or from an
 * explicit `order` in front matter. `npm run new` scaffolds both files.
 */

const courses = defineCollection({
  loader: glob({ pattern: '*/_course.md', base: './src/content/courses' }),
  schema: z.object({
    code: z.string().optional(),
    title: z.string(),
    description: z.string(),
    order: z.number().int().positive().default(99),
    updated: z.coerce.date().optional(),
    draft: z.boolean().default(false),
    sample: z.boolean().default(false),
  }),
});

const labs = defineCollection({
  loader: glob({ pattern: '*/[!_]*.md', base: './src/content/courses' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      order: z.number().int().positive().optional(),
      updated: z.coerce.date(),
      tags: z.array(z.string()).default([]),
      cover: image().optional(),
      coverAlt: z.string().optional(),
      draft: z.boolean().default(false),
      sample: z.boolean().default(false),
    }),
});

export const collections = { courses, labs };
