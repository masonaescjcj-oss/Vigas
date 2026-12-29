import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { sql } from 'drizzle-orm';
import {
  addNewsSource,
  adminGetArticle,
  adminSaveAuthor,
  createDb,
  draftArticleFromItem,
  getArticle,
  listNewItems,
  migrateDatabase,
  listArticles,
  parseFeed,
  refreshLiveNews,
  storeFeedItems,
  type DbHandle,
} from '../src';

const RSS = `<?xml version="1.0"?><rss version="2.0"><channel><title>AI Wire</title>
<item><title><![CDATA[Lab ships a 2M-token model]]></title><link>https://wire.example/a</link>
<guid isPermaLink="false">wire-1</guid><pubDate>Thu, 05 Nov 2026 08:00:00 GMT</pubDate>
<description>&lt;p&gt;The model reads &amp;amp; writes long docs.&lt;/p&gt;</description></item>
<item><title>No link here</title></item>
<item><title>Prices drop again</title><link>https://wire.example/b</link><description>Cheaper tokens.</description></item>
</channel></rss>`;

const ATOM = `<?xml version="1.0" encoding="utf-8"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Lab blog</title>
<entry><title type="html">Agents &amp; tools</title><link rel="self" href="https://lab.example/self"/>
<link rel="alternate" href="https://lab.example/posts/agents"/><id>tag:lab.example,2026:1</id>
<updated>2026-11-04T10:00:00Z</updated><summary>How our agents use tools.</summary></entry></feed>`;

const MEDIA_RSS = `<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel>
<item><title>Media tag</title><link>https://n.example/1</link><media:content url="https://img.example/a.jpg" medium="image" width="1200"/></item>
<item><title>Enclosure</title><link>https://n.example/2</link><enclosure url='https://img.example/b.png' type='image/png' length='1'/></item>
<item><title>Inline img</title><link>https://n.example/3</link><content:encoded><![CDATA[<img src="https://pixel.example/p.gif" width="1"><p>x</p><img src="https://img.example/c.webp">]]></content:encoded></item>
<item><title>Insecure only</title><link>https://n.example/4</link><media:thumbnail url="http://img.example/d.jpg"/></item>
</channel></rss>`;

describe('feed parsing', () => {
  it('finds each item\'s lead image and skips pixels and http links', () => {
    expect(parseFeed(MEDIA_RSS).map((i) => i.imageUrl)).toEqual([
      'https://img.example/a.jpg',
      'https://img.example/b.png',
      'https://img.example/c.webp',
      null,
    ]);
  });

  it('reads RSS with CDATA, entities and fallbacks', () => {
    const items = parseFeed(RSS);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ guid: 'wire-1', title: 'Lab ships a 2M-token model', url: 'https://wire.example/a', summary: 'The model reads & writes long docs.' });
    expect(items[0]!.publishedAt?.toISOString()).toBe('2026-11-05T08:00:00.000Z');
    expect(items[1]).toMatchObject({ guid: 'https://wire.example/b', publishedAt: null });
  });

  it('reads Atom and prefers the alternate link', () => {
    expect(parseFeed(ATOM)).toEqual([
      { guid: 'tag:lab.example,2026:1', title: 'Agents & tools', url: 'https://lab.example/posts/agents', summary: 'How our agents use tools.', imageUrl: null, publishedAt: new Date('2026-11-04T10:00:00Z') },
    ]);
  });
});

const ADMIN_URL = process.env.TEST_ADMIN_DATABASE_URL ?? 'postgres://vigas:vigas@localhost:5433/postgres';
const DB_NAME = 'vigas_news_test';
let h: DbHandle;

describe('pipeline', () => {
  beforeAll(async () => {
    const admin = postgres(ADMIN_URL, { max: 1, onnotice: () => {} });
    if ((await admin`select 1 from pg_database where datname = ${DB_NAME}`).length === 0) await admin.unsafe(`create database ${DB_NAME}`);
    await admin.end();
    h = createDb(ADMIN_URL.replace(/\/[^/]*$/, `/${DB_NAME}`), { max: 3 });
    await h.db.execute(sql`drop schema if exists public cascade`);
    await h.db.execute(sql`drop schema if exists vigas cascade`);
    await h.db.execute(sql`drop schema if exists drizzle cascade`);
    await h.db.execute(sql`create schema public`);
    await migrateDatabase(h.db);
    await adminSaveAuthor(h.db, { slug: 'vigas-newsroom', name: 'Vigas Newsroom', role: 'Newsroom', color: '#FF6A1A' });
  }, 60_000);

  afterAll(async () => {
    await h?.close();
  });

  it('stores items once and turns them into unpublished drafts with a source link', async () => {
    const source = await addNewsSource(h.db, 'AI Wire', 'https://wire.example/feed.xml');
    expect(await storeFeedItems(h.db, source, parseFeed(RSS))).toBe(2);
    expect(await storeFeedItems(h.db, source, parseFeed(RSS))).toBe(0);

    const [first, second] = await listNewItems(h.db);
    const prompts: string[] = [];
    const model = async (_system: string, user: string) => {
      prompts.push(user);
      return 'Here you go:\n```json\n' + JSON.stringify({
        title: 'A 2M-token model arrives',
        dek: 'Long documents get easier.',
        category: 'Models',
        body: 'A lab released a model that reads two million tokens.\n\n## Why it matters\n\nFewer chunking tricks.',
        cover: { big: '2M', caption: 'TOKENS' },
      }) + '\n```';
    };
    const r = await draftArticleFromItem(h.db, first!.item.id, model, { authorSlug: 'vigas-newsroom' });
    expect(r).toEqual({ slug: 'a-2m-token-model-arrives' });
    expect(prompts[0]).toContain('URL: https://wire.example/a');
    const draft = await adminGetArticle(h.db, 'a-2m-token-model-arrives');
    expect(draft).toMatchObject({ status: 'draft', category: 'Models', cover: { big: '2M', caption: 'TOKENS' } });
    expect(draft!.body).toContain('Source: [AI Wire](https://wire.example/a)');
    expect(await getArticle(h.db, 'a-2m-token-model-arrives')).toBeNull(); // not public until an editor publishes it

    const bad = await draftArticleFromItem(h.db, second!.item.id, async () => 'Sorry, I cannot.', { authorSlug: 'vigas-newsroom' });
    expect(bad).toEqual({ error: 'Model reply had no JSON object' });
    expect(await listNewItems(h.db)).toHaveLength(0);
    expect(await draftArticleFromItem(h.db, first!.item.id, model, { authorSlug: 'vigas-newsroom' })).toEqual({ error: 'Item not found or already handled' });
  });

  it('publishes recent feed items as credited briefs with their images, once', async () => {
    const now = new Date('2026-11-06T12:00:00Z');
    const feed = `<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel>
<item><title>Startup raises $40M for coding agents</title><link>https://live.example/funding</link><guid>live-1</guid>
<pubDate>Fri, 06 Nov 2026 09:00:00 GMT</pubDate><description>The round values the company at $400M. It plans to hire. The post Startup raises appeared first on Live.</description>
<media:content url="https://img.live.example/f.jpg" medium="image"/></item>
<item><title>Old story</title><link>https://live.example/old</link><guid>live-2</guid><pubDate>Mon, 05 Oct 2026 09:00:00 GMT</pubDate></item>
</channel></rss>`;
    const fetched: string[] = [];
    const fakeFetch = (async (url: string) => {
      fetched.push(url);
      return url.includes('live.example') ? new Response(feed, { status: 200 }) : new Response('nope', { status: 503 });
    }) as unknown as typeof fetch;
    await addNewsSource(h.db, 'Live Wire', 'https://live.example/feed.xml');

    const r = await refreshLiveNews(h.db, { fetch: fakeFetch, now });
    expect(r.published).toBe(1);
    expect(r.errors.some((e) => e.startsWith('AI Wire'))).toBe(true); // one feed failing does not stop the others
    expect(fetched).toContain('https://live.example/feed.xml');

    const items = await listArticles(h.db, { limit: 10 });
    const brief = items.find((a) => a.source?.url === 'https://live.example/funding');
    expect(brief).toMatchObject({
      title: 'Startup raises $40M for coding agents',
      category: 'Funding',
      imageUrl: 'https://img.live.example/f.jpg',
      source: { name: 'Live Wire', url: 'https://live.example/funding' },
      author: { slug: 'vigas-wire' },
    });
    expect(brief!.dek).toBe('The round values the company at $400M. It plans to hire.');
    const full = await getArticle(h.db, brief!.slug);
    expect(full!.body).toContain('[Read the full story on Live Wire](https://live.example/funding)');
    expect(items.some((a) => a.title === 'Old story')).toBe(false);

    expect((await refreshLiveNews(h.db, { fetch: fakeFetch, now })).published).toBe(0);
  });
});
