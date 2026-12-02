import type { Locale, LocalizedText } from './schemas';

export const MISSING_TRANSLATION_BANNER: Record<Locale, string> = {
  en: 'Showing Filipino — English translation not added yet',
  fil: 'Ipinapakita sa Ingles — wala pang salin sa Filipino',
};

export const OFFLINE_FILIPINO_AUDIO_NOTICE = 'Filipino voice unavailable offline';

export interface ResolvedLocalizedText {
  text: string;
  resolvedLocale: Locale;
  isFallback: boolean;
  fallbackBanner: string | null;
}

/**
 * Resolves LocalizedText symmetrically for the active locale.
 * When the requested locale is missing, falls back to primaryLocale (or the remaining locale)
 * and supplies the exact once-per-card banner copy.
 */
export function resolveLocalizedText(
  value: LocalizedText | undefined,
  activeLocale: Locale,
  primaryLocale: Locale = 'en',
): ResolvedLocalizedText {
  const activeText = value?.[activeLocale]?.trim();
  if (activeText) {
    return {
      text: activeText,
      resolvedLocale: activeLocale,
      isFallback: false,
      fallbackBanner: null,
    };
  }

  const otherLocale: Locale = activeLocale === 'en' ? 'fil' : 'en';
  const primaryText = value?.[primaryLocale]?.trim();
  if (primaryText) {
    return {
      text: primaryText,
      resolvedLocale: primaryLocale,
      isFallback: primaryLocale !== activeLocale,
      fallbackBanner:
        primaryLocale !== activeLocale ? MISSING_TRANSLATION_BANNER[activeLocale] : null,
    };
  }

  const fallbackText = value?.[otherLocale]?.trim() ?? '';
  return {
    text: fallbackText,
    resolvedLocale: otherLocale,
    isFallback: Boolean(fallbackText),
    fallbackBanner: fallbackText ? MISSING_TRANSLATION_BANNER[activeLocale] : null,
  };
}

export interface LearnerUiStrings {
  appTagline: string;
  myDecks: string;
  dueCards: string;
  allCaughtUp: string;
  starCards: string;
  cosmicQuiz: string;
  firstLook: string;
  memoryCheck: string;
  practiceAllCards: string;
  flipCard: string;
  showAnswer: string;
  showPrompt: string;
  swapSides: string;
  gotIt: string;
  needsReview: string;
  undo: string;
  backToShelf: string;
  submitAnswer: string;
  continueNext: string;
  finishQuiz: string;
  accuracy: string;
  gamePoints: string;
  untimedDefault: string;
  optionalTimer: string;
  timerPaused: string;
  offlineBanner: string;
  degradedStorageBanner: string;
  parentZone: string;
  switchProfile: string;
  sessionComplete: string;
  niceTryKeepGoing: string;
  greatJob: string;
  moveUp: string;
  moveDown: string;
  tapToPairHint: string;
  noDecksYet: string;
  askParentToCreateProfile: string;
  openParentHub: string;
  glossaryLabel: string;
  close: string;
  questionProgress: (current: number, total: number) => string;
  cardsRemaining: (count: number) => string;
}

export const UI_STRINGS: Record<Locale, LearnerUiStrings> = {
  en: {
    appTagline: 'Your Family Study Galaxy',
    myDecks: 'Study Decks',
    dueCards: 'Due Cards',
    allCaughtUp: 'All caught up!',
    starCards: 'Star Cards',
    cosmicQuiz: 'Cosmic Quiz',
    firstLook: 'First Look',
    memoryCheck: 'Memory Check',
    practiceAllCards: 'Practice All Cards',
    flipCard: 'Flip Card',
    showAnswer: 'Show Answer',
    showPrompt: 'Show Prompt',
    swapSides: 'Swap Sides',
    gotIt: 'Got It',
    needsReview: 'Needs Review',
    undo: 'Undo',
    backToShelf: 'Back to Decks',
    submitAnswer: 'Check Answer',
    continueNext: 'Continue',
    finishQuiz: 'Finish Quiz',
    accuracy: 'Accuracy',
    gamePoints: 'Game Points',
    untimedDefault: 'Untimed (Relaxed)',
    optionalTimer: 'Optional Timer',
    timerPaused: 'Timer paused',
    offlineBanner: 'You are offline — your study progress is saved locally and will sync later.',
    degradedStorageBanner:
      'Private browsing mode detected — keep this tab open until you finish so your session saves safely.',
    parentZone: 'Parent Area',
    switchProfile: 'Switch Profile',
    sessionComplete: 'Session Complete!',
    niceTryKeepGoing: 'Good effort — take a quick look below before continuing.',
    greatJob: 'Spot on!',
    moveUp: 'Move Up',
    moveDown: 'Move Down',
    tapToPairHint: 'Tap a left item, then tap its matching right item (or drag). Tap a paired item to unpair.',
    noDecksYet: 'No published decks yet. Ask a parent to publish a deck!',
    askParentToCreateProfile: 'Set up your first child profile in the Parent Area to begin studying.',
    openParentHub: 'Open Parent Area',
    glossaryLabel: 'Word Meaning',
    close: 'Close',
    questionProgress: (current, total) => `Question ${current} of ${total}`,
    cardsRemaining: (count) => `${count} card${count === 1 ? '' : 's'} left`,
  },
  fil: {
    appTagline: 'Aralan ng Pamilya',
    myDecks: 'Mga Aralin',
    dueCards: 'Nakatakdang Card',
    allCaughtUp: 'Tapos na lahat!',
    starCards: 'Star Cards',
    cosmicQuiz: 'Cosmic Quiz',
    firstLook: 'First Look (Unang Tingin)',
    memoryCheck: 'Memory Check (Pagsusuri)',
    practiceAllCards: 'Magsanay sa Lahat ng Card',
    flipCard: 'Baligtarin ang Card',
    showAnswer: 'Ipakita ang Sagot',
    showPrompt: 'Ipakita ang Tanong',
    swapSides: 'Pagpalitin ang Harap at Likod',
    gotIt: 'Alam Ko Ito',
    needsReview: 'Kailangan Balikan',
    undo: 'I-undo',
    backToShelf: 'Bumalik sa Mga Aralin',
    submitAnswer: 'Suriin ang Sagot',
    continueNext: 'Magpatuloy',
    finishQuiz: 'Tapusin ang Quiz',
    accuracy: 'Accuracy',
    gamePoints: 'Game Points',
    untimedDefault: 'Walang Orasan (Kalmado)',
    optionalTimer: 'Opsyonal na Orasan',
    timerPaused: 'Naka-pause ang orasan',
    offlineBanner: 'Ikaw ay offline — naka-save sa device ang iyong pag-aaral at magsi-sync mamaya.',
    degradedStorageBanner:
      'Private browsing ang gamit — huwag isara ang tab na ito bago matapos upang ma-save ang iyong gawa.',
    parentZone: 'Para sa Magulang',
    switchProfile: 'Palitan ang Profile',
    sessionComplete: 'Tapos na ang Sesyon!',
    niceTryKeepGoing: 'Magandang subok — tingnan muna ang paliwanag bago magpatuloy.',
    greatJob: 'Tama!',
    moveUp: 'Itaas',
    moveDown: 'Ibaba',
    tapToPairHint: 'I-tap ang kaliwa, tapos i-tap ang kapares sa kanan (o i-drag). I-tap ang magkapares upang tanggalin.',
    noDecksYet: 'Wala pang nailathalang aralin. Magpa-publish muna sa magulang!',
    askParentToCreateProfile: 'Gumawa muna ng profile ng bata sa Para sa Magulang upang makapagsimula.',
    openParentHub: 'Buksan ang Para sa Magulang',
    glossaryLabel: 'Kahulugan ng Salita',
    close: 'Isara',
    questionProgress: (current, total) => `Tanong ${current} sa ${total}`,
    cardsRemaining: (count) => `${count} pang card`,
  },
};
