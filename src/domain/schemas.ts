import { z } from 'zod';

export const LocaleSchema = z.enum(['en', 'fil']);
export type Locale = z.infer<typeof LocaleSchema>;

export const LocalizedTextSchema = z
  .object({
    en: z.string().optional(),
    fil: z.string().optional(),
  })
  .refine(
    (val) => Boolean(val.en?.trim()) || Boolean(val.fil?.trim()),
    'At least one of en or fil text must be non-empty',
  );
export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

export const AVATAR_PRESET_IDS = [
  'astro-cat',
  'star-owl',
  'comet-fox',
  'nebula-bear',
  'rocket-pup',
  'orbit-turtle',
] as const;

export const AvatarPresetIdSchema = z.enum(AVATAR_PRESET_IDS);
export type AvatarPresetId = z.infer<typeof AvatarPresetIdSchema>;
export const DEFAULT_AVATAR_PRESET_ID: AvatarPresetId = 'astro-cat';

export const AVATAR_CATALOG: ReadonlyArray<{
  id: AvatarPresetId;
  label: string;
  symbol: string;
  bgClass: string;
}> = [
  { id: 'astro-cat', label: 'Astro Cat', symbol: '🐱', bgClass: 'bg-indigo-100' },
  { id: 'star-owl', label: 'Star Owl', symbol: '🦉', bgClass: 'bg-sky-100' },
  { id: 'comet-fox', label: 'Comet Fox', symbol: '🦊', bgClass: 'bg-amber-100' },
  { id: 'nebula-bear', label: 'Nebula Bear', symbol: '🐻', bgClass: 'bg-violet-100' },
  { id: 'rocket-pup', label: 'Rocket Pup', symbol: '🐶', bgClass: 'bg-emerald-100' },
  { id: 'orbit-turtle', label: 'Orbit Turtle', symbol: '🐢', bgClass: 'bg-teal-100' },
];

export const ACCENT_IDS = ['solar-gold', 'aurora-teal', 'supernova-violet'] as const;
export const AccentIdSchema = z.enum(ACCENT_IDS);
export type AccentId = z.infer<typeof AccentIdSchema>;

export const ACCENT_COSTS: Record<AccentId, number> = {
  'solar-gold': 100,
  'aurora-teal': 200,
  'supernova-violet': 300,
};

export const GlossaryEntrySchema = z.object({
  term: z.string().trim().min(1),
  aliases: z.array(z.string().trim().min(1)).default([]),
  definition: LocalizedTextSchema,
  source: z.enum(['STARTER', 'MANUAL', 'AI']),
});
export type GlossaryEntry = z.infer<typeof GlossaryEntrySchema>;

export const ReviewFlagSchema = z.object({
  code: z.enum(['LOW_TEXT_OVERLAP', 'VISUAL_VERIFY_REQUIRED', 'UNSUPPORTED_FORMAT']),
  resolved: z.boolean(),
  note: z.string().optional(),
});
export type ReviewFlag = z.infer<typeof ReviewFlagSchema>;

export const SourceCitationSchema = z.object({
  pageIndex: z.number().int().min(0),
  quoteText: z.string().optional(),
  quoteBoundingBox: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
});
export type SourceCitation = z.infer<typeof SourceCitationSchema>;

export const QuestionMediaSchema = z.object({
  gcsPath: z.string().min(1),
  alt: z.string().min(1),
  width: z.number().positive(),
  height: z.number().positive(),
});
export type QuestionMedia = z.infer<typeof QuestionMediaSchema>;

const QuestionBaseFields = {
  id: z.string().min(1),
  orderIndex: z.number().int().min(0),
  weight: z.number().positive().default(1),
  timeLimitSec: z.number().gt(2).optional(),
  prompt: LocalizedTextSchema,
  media: QuestionMediaSchema.optional(),
  explanation: LocalizedTextSchema.optional(),
  subtleHint: LocalizedTextSchema.optional(),
  reviewFlags: z.array(ReviewFlagSchema).default([]),
  sourceCitation: SourceCitationSchema.optional(),
};

export const ChoiceOptionSchema = z.object({
  id: z.string().min(1),
  text: LocalizedTextSchema,
  isCorrect: z.boolean(),
  distractorExplanation: LocalizedTextSchema.optional(),
});
export type ChoiceOption = z.infer<typeof ChoiceOptionSchema>;

const SingleChoiceRawSchema = z.object({
  ...QuestionBaseFields,
  type: z.literal('SINGLE_CHOICE'),
  options: z.array(ChoiceOptionSchema).min(2),
});

const MultiSelectRawSchema = z.object({
  ...QuestionBaseFields,
  type: z.literal('MULTI_SELECT'),
  options: z.array(ChoiceOptionSchema).min(2),
});

export const FillBlankSlotSchema = z.object({
  id: z.string().trim().min(1),
  acceptedAnswers: z.object({
    en: z.array(z.string()).optional(),
    fil: z.array(z.string()).optional(),
    shared: z.array(z.string()).optional(),
  }),
});
export type FillBlankSlot = z.infer<typeof FillBlankSlotSchema>;

const FillInBlankRawSchema = z.object({
  ...QuestionBaseFields,
  type: z.literal('FILL_IN_BLANK'),
  subType: z.literal('TEXT_SINGLE'),
  blanks: z.array(FillBlankSlotSchema).min(1).max(3),
});

export const MatchPairSchema = z.object({
  pairId: z.string().trim().min(1),
  left: LocalizedTextSchema,
  right: LocalizedTextSchema,
});
export type MatchPair = z.infer<typeof MatchPairSchema>;

const MatchDragDropRawSchema = z.object({
  ...QuestionBaseFields,
  type: z.literal('MATCH_DRAG_DROP'),
  variant: z.literal('PAIR_MATCH'),
  pairs: z.array(MatchPairSchema).min(2).max(6),
});

export const ReorderItemSchema = z.object({
  itemId: z.string().trim().min(1),
  text: LocalizedTextSchema,
});
export type ReorderItem = z.infer<typeof ReorderItemSchema>;

const ReorderSequenceRawSchema = z.object({
  ...QuestionBaseFields,
  type: z.literal('REORDER_SEQUENCE'),
  directionLabel: LocalizedTextSchema,
  items: z.array(ReorderItemSchema).min(3).max(6),
  scoringMode: z.enum(['EXACT', 'POSITIONAL']),
});

const UnsupportedFallbackRawSchema = z.object({
  ...QuestionBaseFields,
  type: z.literal('UNSUPPORTED_TYPE_FALLBACK'),
  rawSnippet: z.string().min(1),
  reason: z.string().min(1),
});

function applyQuestionRefinements(
  data: z.infer<typeof QuestionDiscriminatedRaw>,
  ctx: z.RefinementCtx,
) {
  if (data.type === 'SINGLE_CHOICE') {
    const correctCount = data.options.filter((o) => o.isCorrect).length;
    if (correctCount !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['options'],
        message: 'SINGLE_CHOICE must have exactly 1 correct option',
      });
    }
  } else if (data.type === 'MULTI_SELECT') {
    const correctCount = data.options.filter((o) => o.isCorrect).length;
    if (correctCount < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['options'],
        message: 'MULTI_SELECT must have at least 1 correct option',
      });
    }
  } else if (data.type === 'FILL_IN_BLANK') {
    const seenIds = new Set<string>();
    const enPrompt = data.prompt.en?.trim() ?? '';
    const filPrompt = data.prompt.fil?.trim() ?? '';

    data.blanks.forEach((blank, idx) => {
      if (seenIds.has(blank.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['blanks', idx, 'id'],
          message: `Duplicate blank id "${blank.id}"`,
        });
      }
      seenIds.add(blank.id);

      const marker = `{{${blank.id}}}`;
      if (enPrompt && !enPrompt.includes(marker)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['prompt', 'en'],
          message: `English prompt must contain placeholder ${marker}`,
        });
      }
      if (filPrompt && !filPrompt.includes(marker)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['prompt', 'fil'],
          message: `Filipino prompt must contain placeholder ${marker}`,
        });
      }

      const allAnswers = [
        ...(blank.acceptedAnswers.en ?? []),
        ...(blank.acceptedAnswers.fil ?? []),
        ...(blank.acceptedAnswers.shared ?? []),
      ].filter((a) => a.trim().length > 0);

      if (allAnswers.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['blanks', idx, 'acceptedAnswers'],
          message: `Blank "${blank.id}" must have at least one non-empty accepted answer`,
        });
      }
    });
  } else if (data.type === 'MATCH_DRAG_DROP') {
    const seenPairs = new Set<string>();
    data.pairs.forEach((pair, idx) => {
      if (seenPairs.has(pair.pairId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['pairs', idx, 'pairId'],
          message: `Duplicate pairId "${pair.pairId}"`,
        });
      }
      seenPairs.add(pair.pairId);
    });
  } else if (data.type === 'REORDER_SEQUENCE') {
    const seenItems = new Set<string>();
    data.items.forEach((item, idx) => {
      if (seenItems.has(item.itemId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['items', idx, 'itemId'],
          message: `Duplicate itemId "${item.itemId}"`,
        });
      }
      seenItems.add(item.itemId);
    });
  }
}

const QuestionDiscriminatedRaw = z.discriminatedUnion('type', [
  SingleChoiceRawSchema,
  MultiSelectRawSchema,
  FillInBlankRawSchema,
  MatchDragDropRawSchema,
  ReorderSequenceRawSchema,
  UnsupportedFallbackRawSchema,
]);

export const QuestionDocSchema = QuestionDiscriminatedRaw.superRefine(applyQuestionRefinements);
export type QuestionDoc = z.infer<typeof QuestionDocSchema>;

const PublishedQuestionRaw = z.discriminatedUnion('type', [
  SingleChoiceRawSchema,
  MultiSelectRawSchema,
  FillInBlankRawSchema,
  MatchDragDropRawSchema,
  ReorderSequenceRawSchema,
]);

export const PublishedQuestionDocSchema = PublishedQuestionRaw.superRefine((data, ctx) => {
  applyQuestionRefinements(data, ctx);
});
export type PublishedQuestionDoc = z.infer<typeof PublishedQuestionDocSchema>;

export const IngestionMetadataSchema = z.object({
  jobId: z.string().min(1),
  sourceType: z.enum(['PDF', 'IMAGE']),
  pageCount: z.number().int().min(1),
  model: z.string().min(1),
  stagingExpiresAt: z.string().min(1),
});

export const DeckDocSchema = z.object({
  schemaVersion: z.literal(1),
  deckVersion: z.number().int().min(1),
  publishState: z.enum(['DRAFT_REVIEW', 'PUBLISHED']),
  title: LocalizedTextSchema,
  subject: z.string().trim().min(1).max(80),
  primaryLocale: LocaleSchema,
  defaultTimeLimitSec: z.number().gt(2).default(30),
  questionCount: z.number().int().min(0),
  glossary: z.array(GlossaryEntrySchema).default([]),
  unresolvedReviewFlagsCount: z.number().int().min(0),
  hasUnpublishedChanges: z.boolean(),
  ingestionMetadata: IngestionMetadataSchema.optional(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});
export type DeckDoc = z.infer<typeof DeckDocSchema>;

export const AllowlistRoleSchema = z.enum(['PARENT_ADMIN', 'LEARNER']);
export type AllowlistRole = z.infer<typeof AllowlistRoleSchema>;

export const AllowlistEntrySchema = z.object({
  email: z.string().email().transform((e) => e.trim().toLowerCase()),
  role: AllowlistRoleSchema,
  enabled: z.boolean(),
  createdAt: z.string().min(1),
  updatedAt: z.string().optional(),
});
export type AllowlistEntry = z.infer<typeof AllowlistEntrySchema>;

export const HouseholdConfigDocSchema = z.object({
  pinHash: z.string().min(1),
  pinSalt: z.string().min(1),
  updatedAt: z.string().min(1),
});
export type HouseholdConfigDoc = z.infer<typeof HouseholdConfigDocSchema>;

export const LearnerDocSchema = z.object({
  displayName: z.string().trim().min(1).max(60),
  linkedEmail: z.string().email().optional(),
  linkedUid: z.string().nullable().optional(),
  managedByParentUid: z.string().nullable().optional(),
  preferredLocale: LocaleSchema.default('en'),
  avatarPresetId: AvatarPresetIdSchema.default(DEFAULT_AVATAR_PRESET_ID),
  unlockedAccentIds: z.array(AccentIdSchema).default([]),
  active: z.boolean().default(true),
  createdAt: z.string().min(1),
});
export type LearnerDoc = z.infer<typeof LearnerDocSchema>;

export const SrsCardDocSchema = z.object({
  cardId: z.string().min(1),
  deckId: z.string().min(1),
  questionId: z.string().min(1),
  pairId: z.string().optional(),
  srsPolicyVersion: z.literal('fsrs-5-v1'),
  state: z.number().int().min(0),
  due: z.string().min(1),
  stability: z.number().min(0),
  difficulty: z.number().min(0),
  elapsedDays: z.number().min(0),
  scheduledDays: z.number().min(0),
  learningSteps: z.number().int().min(0),
  reps: z.number().int().min(0),
  lapses: z.number().int().min(0),
  lastReview: z.string().optional(),
  isLeech: z.boolean(),
});
export type SrsCardDoc = z.infer<typeof SrsCardDocSchema>;

export const AttemptItemResultSchema = z.object({
  questionId: z.string().min(1),
  pairId: z.string().optional(),
  firstCredit: z.number().min(0).max(1),
  reattemptCredit: z.number().min(0).max(1).optional(),
  activeTimeMs: z.number().min(0),
  verdict: z.enum(['GOT_IT', 'NEEDS_REVIEW']).optional(),
});
export type AttemptItemResult = z.infer<typeof AttemptItemResultSchema>;

export const AttemptDocSchema = z.object({
  attemptId: z.string().min(1),
  deckId: z.string().min(1),
  deckVersion: z.number().int().min(1),
  mode: z.enum(['STAR_CARDS', 'COSMIC_QUIZ']),
  startedAt: z.string().min(1),
  completedAt: z.string().min(1),
  firstAttemptAccuracyPercent: z.number().min(0).max(100),
  postReattemptAccuracyPercent: z.number().min(0).max(100),
  gamifiedScore: z.number().min(0),
  itemResults: z.array(AttemptItemResultSchema),
});
export type AttemptDoc = z.infer<typeof AttemptDocSchema>;
