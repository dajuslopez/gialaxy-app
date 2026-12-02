import { describe, expect, it } from 'vitest';
import {
  MISSING_TRANSLATION_BANNER,
  OFFLINE_FILIPINO_AUDIO_NOTICE,
  resolveLocalizedText,
  UI_STRINGS,
} from '@/domain/i18n';

describe('i18n.ts — bilingual text resolution and exact fallback banners', () => {
  it('returns active locale text with zero fallback banner when present', () => {
    const res = resolveLocalizedText({ en: 'Hello', fil: 'Kumusta' }, 'fil', 'en');
    expect(res).toEqual({
      text: 'Kumusta',
      resolvedLocale: 'fil',
      isFallback: false,
      fallbackBanner: null,
    });
  });

  it('returns exact English and Filipino missing-translation banners on partial decks', () => {
    const missingFil = resolveLocalizedText({ en: 'English only' }, 'fil', 'en');
    expect(missingFil).toEqual({
      text: 'English only',
      resolvedLocale: 'en',
      isFallback: true,
      fallbackBanner: 'Ipinapakita sa Ingles — wala pang salin sa Filipino',
    });

    const missingEn = resolveLocalizedText({ fil: 'Filipino lamang' }, 'en', 'fil');
    expect(missingEn).toEqual({
      text: 'Filipino lamang',
      resolvedLocale: 'fil',
      isFallback: true,
      fallbackBanner: 'Showing Filipino — English translation not added yet',
    });

    // Primary locale equals active locale but is missing -> falls back to other locale
    const otherFallback = resolveLocalizedText({ fil: 'Tanging Filipino' }, 'en', 'en');
    expect(otherFallback.isFallback).toBe(true);
    expect(otherFallback.fallbackBanner).toBe(MISSING_TRANSLATION_BANNER.en);

    // Empty / undefined value
    const empty = resolveLocalizedText(undefined, 'en', 'en');
    expect(empty.text).toBe('');
    expect(empty.isFallback).toBe(false);
    expect(empty.fallbackBanner).toBeNull();
  });

  it('exposes required offline Filipino notice and plain-English learner labels', () => {
    expect(OFFLINE_FILIPINO_AUDIO_NOTICE).toBe('Filipino voice unavailable offline');
    expect(UI_STRINGS.en.firstLook).toBe('First Look');
    expect(UI_STRINGS.en.memoryCheck).toBe('Memory Check');
    expect(UI_STRINGS.en.accuracy).toBe('Accuracy');
    expect(UI_STRINGS.en.gamePoints).toBe('Game Points');
    expect(UI_STRINGS.en.questionProgress(1, 5)).toBe('Question 1 of 5');
    expect(UI_STRINGS.fil.cardsRemaining(3)).toBe('3 pang card');
  });
});
