import type { CollectionEntry } from "astro:content";

const externalArticles = [
  {
    title: "Kryptografi, sentralisering og kollektiv galskap",
    description: "When AI labs find flaws in encryption, who gets to check their work?",
    pubDate: new Date("2026-12-11T14:42:00+01:00"),
    link: "https://www.shifter.no/kommentar/kryptografi-sentralisering-og-kollektiv-galskap/485765",
    external: { lang: "nb", label: "Shifter · In Norwegian" },
  },
];

export function getWritingEntries(posts: CollectionEntry<"blog">[]) {
  const localArticles = posts
    .filter(({ data }) => !data.draft)
    .map(({ id, data, body }) => ({
      title: data.title,
      description: data.description,
      pubDate: data.pubDate,
      link: `/blog/${id}`,
      external: undefined,
      body,
    }));

  return [...localArticles, ...externalArticles].sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime());
}
