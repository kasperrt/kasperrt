import type { APIContext } from "astro";
import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
import { blogIndexMeta } from "~/data/meta";
import { getWritingEntries } from "~/data/writing";

export async function GET(context: APIContext) {
  const entries = getWritingEntries(await getCollection("blog"));
  const items = entries.map(({ title, description, pubDate, link, external }) => ({
    title,
    description: external ? `${description} (${external.label})` : description,
    pubDate,
    link,
  }));

  return rss({
    title: blogIndexMeta.title,
    description: blogIndexMeta.description,
    site: new URL("/blog", context.site ?? context.url.origin).toString(),
    items,
    customData: "<language>en-us</language>",
  });
}
