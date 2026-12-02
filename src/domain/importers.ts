import Papa from 'papaparse';
import { z } from 'zod';
import {
  GlossaryEntrySchema,
  LocaleSchema,
  LocalizedTextSchema,
  PublishedQuestionDocSchema,
  type GlossaryEntry,
  type Locale,
  type LocalizedText,
  type PublishedQuestionDoc,
} from './schemas';

export const MAX_IMPORT_QUESTIONS = 200;

export const REQUIRED_CSV_HEADERS = [
  'type',
  'prompt_en',
  'prompt_fil',
  'option_a',
  'option_b',
  'option_c',
  'option_d',
  'right_answer',
  'explanation_en',
  'explanation_fil',
] as const;

export interface ImportError {
  line: number;
  field: string;
  message: string;
}

export interface ImportedDeckPayload {
  title: LocalizedText;
  subject: string;
  primaryLocale: Locale;
  defaultTimeLimitSec: number;
  glossary: GlossaryEntry[];
  questions: PublishedQuestionDoc[];
}

export type DeckJsonImportResult =
  | { ok: true; deck: ImportedDeckPayload }
  | { ok: false; errors: ImportError[] };

export type FlatCsvImportResult =
  | { ok: true; questions: PublishedQuestionDoc[] }
  | { ok: false; errors: ImportError[] };

const DeckJsonImportSchema = z.object({
  title: LocalizedTextSchema,
  subject: z.string().trim().min(1).max(80),
  primaryLocale: LocaleSchema.default('en'),
  defaultTimeLimitSec: z.number().gt(2).default(30),
  glossary: z.array(GlossaryEntrySchema).default([]),
  questions: z.array(PublishedQuestionDocSchema).min(1).max(MAX_IMPORT_QUESTIONS),
});

/**
 * Parses and validates a Core 4 deck JSON backup/import payload.
 */
export function parseDeckJson(rawJson: string): DeckJsonImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return {
      ok: false,
      errors: [
        {
          line: 1,
          field: 'json',
          message: err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON syntax',
        },
      ],
    };
  }

  const result = DeckJsonImportSchema.safeParse(parsed);
  if (!result.success) {
    return {
      ok: false,
      errors: result.error.issues.map((issue) => ({
        line: 1,
        field: issue.path.join('.') || 'deck',
        message: issue.message,
      })),
    };
  }

  return {
    ok: true,
    deck: {
      ...result.data,
      questions: result.data.questions.map((q, idx) => ({
        ...q,
        orderIndex: idx,
      })),
    },
  };
}

/**
 * Serializes a deck + questions into a clean JSON backup payload compatible with parseDeckJson().
 */
export function exportDeckJson(payload: ImportedDeckPayload): string {
  return JSON.stringify(
    {
      title: payload.title,
      subject: payload.subject,
      primaryLocale: payload.primaryLocale,
      defaultTimeLimitSec: payload.defaultTimeLimitSec,
      glossary: payload.glossary,
      questions: payload.questions,
    },
    null,
    2,
  );
}

/**
 * Parses and validates an RFC 4180 UTF-8 flat CSV file against the exact 10-column contract.
 * Supports SINGLE_CHOICE and 1-blank FILL_IN_BLANK rows up to 200 rows with zero partial writes on error.
 */
export function parseFlatCsv(rawCsv: string): FlatCsvImportResult {
  const cleaned = rawCsv.replace(/^\uFEFF/, '');
  const parsed = Papa.parse<Record<string, string>>(cleaned, {
    header: true,
    skipEmptyLines: true,
  });

  const errors: ImportError[] = [];

  if (parsed.errors.length > 0) {
    for (const parseErr of parsed.errors) {
      errors.push({
        line: typeof parseErr.row === 'number' ? parseErr.row + 2 : 1,
        field: 'csv',
        message: parseErr.message,
      });
    }
    return { ok: false, errors };
  }

  const fields = (parsed.meta.fields ?? []).map((f) => f.trim());
  const headerMatches =
    fields.length === REQUIRED_CSV_HEADERS.length &&
    REQUIRED_CSV_HEADERS.every((col, idx) => fields[idx] === col);

  if (!headerMatches) {
    return {
      ok: false,
      errors: [
        {
          line: 1,
          field: 'header',
          message: `CSV header must exactly match: ${REQUIRED_CSV_HEADERS.join(',')}`,
        },
      ],
    };
  }

  const rows = parsed.data;
  if (rows.length === 0) {
    return {
      ok: false,
      errors: [{ line: 1, field: 'rows', message: 'CSV must contain at least 1 question row' }],
    };
  }

  if (rows.length > MAX_IMPORT_QUESTIONS) {
    return {
      ok: false,
      errors: [
        {
          line: MAX_IMPORT_QUESTIONS + 2,
          field: 'rows',
          message: `CSV exceeds maximum of ${MAX_IMPORT_QUESTIONS} data rows`,
        },
      ],
    };
  }

  const questions: PublishedQuestionDoc[] = [];

  rows.forEach((row, index) => {
    const line = index + 2; // 1-indexed header on line 1
    const type = (row.type ?? '').trim().toUpperCase();
    const promptEn = (row.prompt_en ?? '').trim();
    const promptFil = (row.prompt_fil ?? '').trim();
    const optA = (row.option_a ?? '').trim();
    const optB = (row.option_b ?? '').trim();
    const optC = (row.option_c ?? '').trim();
    const optD = (row.option_d ?? '').trim();
    const rightAnswer = (row.right_answer ?? '').trim();
    const expEn = (row.explanation_en ?? '').trim();
    const expFil = (row.explanation_fil ?? '').trim();

    if (!promptEn && !promptFil) {
      errors.push({
        line,
        field: 'prompt_en',
        message: 'At least one of prompt_en or prompt_fil is required',
      });
      return;
    }

    const prompt: LocalizedText = {};
    if (promptEn) prompt.en = promptEn;
    if (promptFil) prompt.fil = promptFil;

    const explanation: LocalizedText | undefined =
      expEn || expFil ? { ...(expEn ? { en: expEn } : {}), ...(expFil ? { fil: expFil } : {}) } : undefined;

    if (type === 'SINGLE_CHOICE') {
      if (!optA) {
        errors.push({ line, field: 'option_a', message: 'option_a is required for SINGLE_CHOICE' });
      }
      if (!optB) {
        errors.push({ line, field: 'option_b', message: 'option_b is required for SINGLE_CHOICE' });
      }

      const optionMap: Record<string, string> = {
        A: optA,
        B: optB,
        C: optC,
        D: optD,
      };
      const answerKey = rightAnswer.toUpperCase();
      if (!['A', 'B', 'C', 'D'].includes(answerKey) || !optionMap[answerKey]) {
        errors.push({
          line,
          field: 'right_answer',
          message: 'right_answer must be A, B, C, or D pointing to a non-empty option',
        });
        return;
      }
      if (!optA || !optB) return;

      const options = (['A', 'B', 'C', 'D'] as const)
        .filter((k) => Boolean(optionMap[k]))
        .map((k) => ({
          id: k.toLowerCase(),
          text: promptEn ? { en: optionMap[k]! } : { fil: optionMap[k]! },
          isCorrect: k === answerKey,
        }));

      questions.push({
        id: `csv-q-${index + 1}`,
        type: 'SINGLE_CHOICE',
        orderIndex: index,
        weight: 1,
        prompt,
        options,
        ...(explanation ? { explanation } : {}),
        reviewFlags: [],
      });
    } else if (type === 'FILL_IN_BLANK') {
      if (optA || optB || optC || optD) {
        errors.push({
          line,
          field: 'option_a',
          message: 'option_a..d must be blank for FILL_IN_BLANK rows',
        });
      }
      if (promptEn && !promptEn.includes('{{b1}}')) {
        errors.push({
          line,
          field: 'prompt_en',
          message: 'prompt_en must include {{b1}} placeholder for FILL_IN_BLANK',
        });
      }
      if (promptFil && !promptFil.includes('{{b1}}')) {
        errors.push({
          line,
          field: 'prompt_fil',
          message: 'prompt_fil must include {{b1}} placeholder for FILL_IN_BLANK',
        });
      }

      const accepted = rightAnswer
        .split('|')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      if (accepted.length === 0) {
        errors.push({
          line,
          field: 'right_answer',
          message: 'right_answer must include at least one pipe-delimited accepted answer',
        });
      }

      if (
        optA ||
        optB ||
        optC ||
        optD ||
        (promptEn && !promptEn.includes('{{b1}}')) ||
        (promptFil && !promptFil.includes('{{b1}}')) ||
        accepted.length === 0
      ) {
        return;
      }

      questions.push({
        id: `csv-q-${index + 1}`,
        type: 'FILL_IN_BLANK',
        subType: 'TEXT_SINGLE',
        orderIndex: index,
        weight: 1,
        prompt,
        blanks: [
          {
            id: 'b1',
            acceptedAnswers: { shared: accepted },
          },
        ],
        ...(explanation ? { explanation } : {}),
        reviewFlags: [],
      });
    } else {
      errors.push({
        line,
        field: 'type',
        message: `Unsupported CSV row type "${row.type ?? ''}". Allowed: SINGLE_CHOICE, FILL_IN_BLANK`,
      });
    }
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, questions };
}
