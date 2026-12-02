import { describe, expect, it } from 'vitest';
import {
  exportDeckJson,
  MAX_IMPORT_QUESTIONS,
  parseDeckJson,
  parseFlatCsv,
  REQUIRED_CSV_HEADERS,
} from '@/domain/importers';
import { STARTER_DECK_BUNDLES } from '@/domain/starter-decks';

const HEADER = REQUIRED_CSV_HEADERS.join(',');

describe('importers.ts — JSON backup/import and RFC 4180 flat CSV contract', () => {
  it('round-trips a starter deck through exportDeckJson and parseDeckJson', () => {
    const first = STARTER_DECK_BUNDLES[0]!;
    const json = exportDeckJson({
      title: first.deck.title,
      subject: first.deck.subject,
      primaryLocale: first.deck.primaryLocale,
      defaultTimeLimitSec: first.deck.defaultTimeLimitSec,
      glossary: first.deck.glossary,
      questions: first.questions,
    });

    const parsed = parseDeckJson(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.deck.questions).toHaveLength(first.questions.length);
      expect(parsed.deck.subject).toBe('Science');
    }

    expect(parseDeckJson('{bad json').ok).toBe(false);
    expect(parseDeckJson(JSON.stringify({ title: {}, subject: '', questions: [] })).ok).toBe(false);
  });

  it('parses valid SINGLE_CHOICE and FILL_IN_BLANK CSV rows cleanly', () => {
    const csv = [
      HEADER,
      'SINGLE_CHOICE,"What is 2 + 2?","Ano ang 2 + 2?",3,4,5,,B,"2 plus 2 is 4","Apat ang sagot"',
      'FILL_IN_BLANK,"Capital is {{b1}}","Ang kabisera ay {{b1}}",,,,,"Manila|Maynila","National capital","Kabisera ng bansa"',
    ].join('\n');

    const res = parseFlatCsv(csv);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.questions).toHaveLength(2);
      expect(res.questions[0]?.type).toBe('SINGLE_CHOICE');
      expect(res.questions[1]?.type).toBe('FILL_IN_BLANK');
      if (res.questions[1]?.type === 'FILL_IN_BLANK') {
        expect(res.questions[1].blanks[0]?.acceptedAnswers.shared).toEqual(['Manila', 'Maynila']);
      }
    }
  });

  it('rejects bad headers, >200 rows, missing {{b1}}, filled options on FIB, and invalid right_answer with line numbers', () => {
    expect(parseFlatCsv('wrong,header\n1,2').ok).toBe(false);
    expect(parseFlatCsv(HEADER).ok).toBe(false);

    // >200 rows
    const overLimit = [
      HEADER,
      ...Array.from({ length: MAX_IMPORT_QUESTIONS + 1 }, (_, i) => `SINGLE_CHOICE,Q${i},,A,B,,,A,,`),
    ].join('\n');
    const overRes = parseFlatCsv(overLimit);
    expect(overRes.ok).toBe(false);
    if (!overRes.ok) {
      expect(overRes.errors[0]?.message).toContain('200');
    }

    // Multiple row errors
    const badRows = [
      HEADER,
      'SINGLE_CHOICE,Pick,,OnlyA,,,,A,,',
      'SINGLE_CHOICE,Pick,,A,B,,,C,,',
      'FILL_IN_BLANK,Missing placeholder,Walang placeholder,Oops,,,,Ans,,',
      'FILL_IN_BLANK,Has {{b1}},,,,,, , ,',
      'UNKNOWN_TYPE,Prompt,,A,B,,,A,,',
      'SINGLE_CHOICE,,,A,B,,,A,,',
    ].join('\n');

    const badRes = parseFlatCsv(badRows);
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) {
      expect(badRes.errors.length).toBeGreaterThanOrEqual(6);
      expect(badRes.errors.some((e) => e.line === 2 && e.field === 'option_b')).toBe(true);
      expect(badRes.errors.some((e) => e.line === 3 && e.field === 'right_answer')).toBe(true);
      expect(badRes.errors.some((e) => e.line === 4 && e.field === 'prompt_en')).toBe(true);
      expect(badRes.errors.some((e) => e.line === 4 && e.field === 'option_a')).toBe(true);
      expect(badRes.errors.some((e) => e.line === 6 && e.field === 'type')).toBe(true);
    }

    // Filipino-only row with UTF-8 BOM & optional explanation_fil only
    const filOnlyCsv = `\uFEFF${HEADER}\nSINGLE_CHOICE,,"Alin ang tama?",Oo,Hindi,,,A,,"Tama ang unang opsyon"`;
    const filRes = parseFlatCsv(filOnlyCsv);
    expect(filRes.ok).toBe(true);
    if (filRes.ok && filRes.questions[0]?.type === 'SINGLE_CHOICE') {
      expect(filRes.questions[0].options[0]?.text.fil).toBe('Oo');
      expect(filRes.questions[0].explanation?.fil).toBe('Tama ang unang opsyon');
    }

    // Malformed RFC 4180 unclosed quote triggers parser error cleanly
    const malformedCsv = `${HEADER}\nSINGLE_CHOICE,"Unclosed quote,,A,B,,,A,,`;
    expect(parseFlatCsv(malformedCsv).ok).toBe(false);
  });
});
