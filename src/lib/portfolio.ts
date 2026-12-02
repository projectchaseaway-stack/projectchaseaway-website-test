import { getCases, type CaseStudy } from './content';

export async function getPortfolio(): Promise<CaseStudy[]> {
  const published = await getCases();
  if (!import.meta.env.DEV) return published;
  const { readLocalPortfolio } = await import('../../plugins/local-cases.mjs');
  const local: CaseStudy[] = await readLocalPortfolio();
  const localSlugs = new Set(local.map(entry => entry.slug));
  return [...local, ...published.filter(entry => !localSlugs.has(entry.slug))];
}
