import type { GlossaryEntry } from './schemas';

export const STARTER_GLOSSARY: ReadonlyArray<GlossaryEntry> = [
  {
    term: 'photosynthesis',
    aliases: ['potosintesis'],
    definition: {
      en: 'How green plants use sunlight, water, and carbon dioxide to make food.',
      fil: 'Proseso kung paano gumagawa ng pagkain ang mga berdeng halaman gamit ang sikat ng araw, tubig, at carbon dioxide.',
    },
    source: 'STARTER',
  },
  {
    term: 'chlorophyll',
    aliases: ['kloropil'],
    definition: {
      en: 'The green pigment in leaves that absorbs sunlight.',
      fil: 'Ang berdeng sangkap sa dahon na sumisipsip ng sikat ng araw.',
    },
    source: 'STARTER',
  },
  {
    term: 'evaporation',
    aliases: ['ebaporasyon'],
    definition: {
      en: 'When liquid water warms up and changes into water vapor.',
      fil: 'Kapag uminit ang tubig at naging singaw sa hangin.',
    },
    source: 'STARTER',
  },
  {
    term: 'condensation',
    aliases: ['kondensasyon'],
    definition: {
      en: 'When water vapor cools down and turns back into tiny liquid droplets.',
      fil: 'Kapag lumamig ang singaw ng tubig at naging maliliit na patak ng tubig o ulap.',
    },
    source: 'STARTER',
  },
  {
    term: 'archipelago',
    aliases: ['kapuluan'],
    definition: {
      en: 'A group or chain of many islands surrounded by water, like the Philippines.',
      fil: 'Isang grupo o hanay ng maraming pulo na napapalibutan ng tubig, tulad ng Pilipinas.',
    },
    source: 'STARTER',
  },
  {
    term: 'volcano',
    aliases: ['bulkan'],
    definition: {
      en: 'An opening in the Earth’s crust where hot magma, ash, and gas can escape.',
      fil: 'Isang bukana sa balat ng lupa kung saan maaaring lumabas ang mainit na magma, abo, at gas.',
    },
    source: 'STARTER',
  },
  {
    term: 'ecosystem',
    aliases: ['ekosistema'],
    definition: {
      en: 'A community of living things interacting with their non-living environment.',
      fil: 'Isang pamayanan ng mga bagay na may buhay at ang kanilang kapaligiran.',
    },
    source: 'STARTER',
  },
  {
    term: 'gravity',
    aliases: ['grabidad'],
    definition: {
      en: 'The invisible pulling force that keeps planets in orbit and feet on the ground.',
      fil: 'Ang di-nakikitang puwersang humihila na nagpapanatili sa mga planeta sa orbit at sa atin sa lupa.',
    },
    source: 'STARTER',
  },
];

export type GlossaryToken =
  | { type: 'text'; value: string }
  | { type: 'blank'; blankId: string; raw: string }
  | { type: 'term'; value: string; entry: GlossaryEntry };

/**
 * Merges deck glossary entries over starter glossary entries.
 * Deck entries override starter entries on case-insensitive term collision.
 */
export function mergeDeckGlossary(
  deckGlossary: ReadonlyArray<GlossaryEntry>,
  starterGlossary: ReadonlyArray<GlossaryEntry> = STARTER_GLOSSARY,
): GlossaryEntry[] {
  const byKey = new Map<string, GlossaryEntry>();
  for (const entry of starterGlossary) {
    byKey.set(entry.term.trim().toLowerCase(), entry);
  }
  for (const entry of deckGlossary) {
    byKey.set(entry.term.trim().toLowerCase(), entry);
  }
  return Array.from(byKey.values());
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Pure XSS-safe longest-match word-boundary glossary tokenizer.
 * Never returns HTML strings and explicitly skips {{blankId}} placeholders.
 */
export function tokenizeGlossaryText(
  text: string,
  glossary: ReadonlyArray<GlossaryEntry>,
): GlossaryToken[] {
  if (!text) return [];

  // Build candidate map sorted longest-first so multi-word terms win over substrings
  const candidates: Array<{ phrase: string; lower: string; entry: GlossaryEntry }> = [];
  const seenLower = new Set<string>();

  for (const entry of glossary) {
    const phrases = [entry.term, ...entry.aliases];
    for (const rawPhrase of phrases) {
      const phrase = rawPhrase.trim();
      const lower = phrase.toLowerCase();
      if (!phrase || seenLower.has(lower)) continue;
      seenLower.add(lower);
      candidates.push({ phrase, lower, entry });
    }
  }

  candidates.sort((a, b) => b.phrase.length - a.phrase.length);

  const entryByLower = new Map<string, GlossaryEntry>();
  for (const c of candidates) {
    entryByLower.set(c.lower, c.entry);
  }

  const termRegex =
    candidates.length > 0
      ? new RegExp(
          `(?<![\\p{L}\\p{N}])(${candidates.map((c) => escapeRegExp(c.phrase)).join('|')})(?![\\p{L}\\p{N}])`,
          'giu',
        )
      : null;

  const tokens: GlossaryToken[] = [];
  const blankSplitRegex = /(\{\{[^}]+\}\})/g;
  const parts = text.split(blankSplitRegex);

  for (const part of parts) {
    if (!part) continue;
    const blankMatch = /^\{\{([^}]+)\}\}$/.exec(part);
    if (blankMatch) {
      const blankId = (blankMatch[1] ?? '').trim();
      tokens.push({ type: 'blank', blankId, raw: part });
      continue;
    }

    if (!termRegex) {
      tokens.push({ type: 'text', value: part });
      continue;
    }

    termRegex.lastIndex = 0;
    let lastIndex = 0;
    let match: RegExpExecArray | null = termRegex.exec(part);
    while (match !== null) {
      const matchStart = match.index;
      const matchedValue = match[0];
      if (matchStart > lastIndex) {
        tokens.push({ type: 'text', value: part.slice(lastIndex, matchStart) });
      }
      const entry = entryByLower.get(matchedValue.toLowerCase());
      if (entry) {
        tokens.push({ type: 'term', value: matchedValue, entry });
      } else {
        tokens.push({ type: 'text', value: matchedValue });
      }
      lastIndex = matchStart + matchedValue.length;
      match = termRegex.exec(part);
    }

    if (lastIndex < part.length) {
      tokens.push({ type: 'text', value: part.slice(lastIndex) });
    }
  }

  return tokens;
}
