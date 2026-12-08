// doc.json is generated from the JSDoc in packages/, so these docs match the functions that exist.
import jsdocJson from '../../../doc.json';

interface FunctionDoc {
  name: string;
  synonyms: string[];
  description: string;
  params: { name: string; type: string; description: string }[];
  examples: string[];
}

interface RawDoc {
  name?: string;
  description?: string;
  synonyms?: string[];
  params?: { name?: string; description?: string; type?: { names?: string[] } }[];
  examples?: string[];
}

const stripHtml = (html = '') =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

function buildIndex(): Map<string, FunctionDoc> {
  const index = new Map<string, FunctionDoc>();
  for (const raw of (jsdocJson as { docs: RawDoc[] }).docs) {
    const { name, description } = raw;
    if (!name || name.startsWith('_') || !description) continue;
    // Some names are documented twice (Pattern.x and x); the first wins.
    if (index.has(name)) continue;
    index.set(name, {
      name,
      synonyms: (raw.synonyms || []).filter(Boolean),
      description: stripHtml(description),
      params: (raw.params || []).map((p) => ({
        name: p.name || '?',
        type: (p.type?.names || []).join(' | '),
        description: stripHtml(p.description),
      })),
      examples: raw.examples || [],
    });
  }
  return index;
}

const index = buildIndex();
const bySynonym = new Map<string, string>();
for (const doc of index.values()) {
  for (const s of doc.synonyms) if (!index.has(s) && !bySynonym.has(s)) bySynonym.set(s, doc.name);
}

export const allFunctionNames = [...index.keys()].sort();

export function lookupFunctions(names: string[]) {
  const found: FunctionDoc[] = [];
  const notFound: { name: string; didYouMean: string[] }[] = [];
  for (const raw of names) {
    const name = raw.trim().replace(/^\./, '').replace(/\(.*$/, '');
    const doc = index.get(name) ?? index.get(bySynonym.get(name) ?? '');
    if (doc) found.push(doc);
    else notFound.push({ name, didYouMean: searchDocs(name, 3).map((d) => d.name) });
  }
  return { found, notFound };
}

const tokenize = (s: string) => s.toLowerCase().match(/[a-z0-9]+/g) ?? [];

// About 550 entries, so a linear scan is fast and needs no embeddings.
export function searchDocs(query: string, limit = 8): FunctionDoc[] {
  const terms = tokenize(query);
  if (terms.length === 0) return [];
  const scored: { doc: FunctionDoc; score: number }[] = [];
  for (const doc of index.values()) {
    const names = [doc.name, ...doc.synonyms].map((n) => n.toLowerCase());
    const words = new Set(tokenize(doc.description));
    let score = 0;
    for (const t of terms) {
      if (names.includes(t)) score += 10;
      else if (names.some((n) => n.startsWith(t) || (t.length > 3 && n.includes(t)))) score += 4;
      if (words.has(t)) score += 2;
    }
    if (score > 0) scored.push({ doc, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.doc.name.localeCompare(b.doc.name))
    .slice(0, limit)
    .map((s) => s.doc);
}

export const summarize = (doc: FunctionDoc) => ({
  name: doc.name,
  synonyms: doc.synonyms,
  signature: `${doc.name}(${doc.params.map((p) => p.name).join(', ')})`,
  description: doc.description.length > 160 ? `${doc.description.slice(0, 157)}...` : doc.description,
});
