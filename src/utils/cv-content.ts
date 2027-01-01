import { getCollection, render } from "astro:content";
import { getCvEntries } from "./cv";

// Astro owns content-loading failures at the page build boundary.
export async function loadCvContent() {
  const collection = await getCollection("more");
  const entries = getCvEntries(collection);
  const experiences = await Promise.all(
    entries.experiences.map(async (entry) => {
      const { Content } = await render(entry);
      return { ...entry, Content };
    }),
  );
  return { ...entries, experiences };
}
