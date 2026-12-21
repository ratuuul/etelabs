import type { APIContext } from 'astro';
import { absUrl } from '../lib/site';

export function GET(context: APIContext) {
  const site = (context.site ?? 'https://ratuuul.github.io').href.replace(/\/$/, '');
  return new Response(
    ['User-agent: *', 'Allow: /', '', `Sitemap: ${absUrl('sitemap-index.xml')}`, `Host: ${site}`, ''].join(
      '\n',
    ),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
}
