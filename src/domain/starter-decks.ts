import type { DeckDoc, PublishedQuestionDoc } from './schemas';

export interface StarterDeckBundle {
  deckId: string;
  deck: DeckDoc;
  questions: PublishedQuestionDoc[];
}

const SEED_TIMESTAMP = '2026-12-01T00:00:00.000Z';

export const STARTER_DECK_BUNDLES: ReadonlyArray<StarterDeckBundle> = [
  {
    deckId: 'starter-grade4-science',
    deck: {
      schemaVersion: 1,
      deckVersion: 1,
      publishState: 'PUBLISHED',
      title: {
        en: 'Grade 4 Science: Plants & Water Cycle',
        fil: 'Agham 4: Mga Halaman at Siklo ng Tubig',
      },
      subject: 'Science',
      primaryLocale: 'en',
      defaultTimeLimitSec: 30,
      questionCount: 6,
      glossary: [
        {
          term: 'stomata',
          aliases: ['estomata'],
          definition: {
            en: 'Tiny openings on the underside of leaves that let air in and out.',
            fil: 'Maliliit na butas sa ilalim ng dahon na dinaraanan ng hangin.',
          },
          source: 'MANUAL',
        },
        {
          term: 'precipitation',
          aliases: ['presipitasyon'],
          definition: {
            en: 'Water falling from clouds to Earth as rain, drizzle, or hail.',
            fil: 'Tubig na bumabagsak mula sa ulap patungo sa lupa tulad ng ulan.',
          },
          source: 'MANUAL',
        },
      ],
      unresolvedReviewFlagsCount: 0,
      hasUnpublishedChanges: false,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    questions: [
      {
        id: 'sci-q1',
        type: 'SINGLE_CHOICE',
        orderIndex: 0,
        weight: 1,
        prompt: {
          en: 'Which process lets green plants use sunlight and chlorophyll to make their own food?',
          fil: 'Aling proseso ang ginagamit ng mga berdeng halaman gamit ang sikat ng araw at kloropil upang gumawa ng pagkain?',
        },
        options: [
          {
            id: 'a',
            text: { en: 'Photosynthesis', fil: 'Potosintesis' },
            isCorrect: true,
          },
          {
            id: 'b',
            text: { en: 'Evaporation', fil: 'Ebaporasyon' },
            isCorrect: false,
            distractorExplanation: {
              en: 'Evaporation is when water turns into vapor, not how plants make food.',
              fil: 'Ang ebaporasyon ay pagiging singaw ng tubig, hindi paggawa ng pagkain ng halaman.',
            },
          },
          {
            id: 'c',
            text: { en: 'Condensation', fil: 'Kondensasyon' },
            isCorrect: false,
            distractorExplanation: {
              en: 'Condensation forms clouds when water vapor cools down.',
              fil: 'Ang kondensasyon ay pagbuo ng ulap kapag lumalamig ang singaw ng tubig.',
            },
          },
          {
            id: 'd',
            text: { en: 'Germination', fil: 'Pagsibol' },
            isCorrect: false,
            distractorExplanation: {
              en: 'Germination is when a seed starts sprouting into a tiny plant.',
              fil: 'Ang pagsibol ay kapag nagsimulang tumubo ang buto.',
            },
          },
        ],
        explanation: {
          en: 'During photosynthesis, chlorophyll in leaves traps sunlight and stomata take in carbon dioxide to make sugar.',
          fil: 'Sa potosintesis, sumisipsip ng araw ang kloropil sa dahon at pumapasok ang hangin sa estomata upang makagawa ng pagkain.',
        },
        subtleHint: {
          en: 'Look for the word that starts with "photo-" meaning light.',
          fil: 'Hanapin ang salitang nauugnay sa liwanag ng araw.',
        },
        reviewFlags: [],
      },
      {
        id: 'sci-q2',
        type: 'SINGLE_CHOICE',
        orderIndex: 1,
        weight: 1,
        prompt: {
          en: 'True or False: Plants take in air through tiny leaf openings called stomata.',
          fil: 'Tama o Mali: Sumasagap ng hangin ang mga halaman sa pamamagitan ng maliliit na butas na tinatawag na estomata.',
        },
        options: [
          {
            id: 'true',
            text: { en: 'True', fil: 'Tama' },
            isCorrect: true,
          },
          {
            id: 'false',
            text: { en: 'False', fil: 'Mali' },
            isCorrect: false,
            distractorExplanation: {
              en: 'Leaves really do have microscopic pores on their underside for gas exchange.',
              fil: 'Talagang may maliliit na butas sa ilalim ng dahon para sa pagpasok at paglabas ng hangin.',
            },
          },
        ],
        explanation: {
          en: 'Stomata open and close to let carbon dioxide in and oxygen out.',
          fil: 'Bumubukas at nagsasara ang estomata upang makapasok ang carbon dioxide at makalabas ang oxygen.',
        },
        subtleHint: {
          en: 'Tap the highlighted word "stomata" above for a quick clue!',
          fil: 'I-tap ang salitang "estomata" sa itaas para sa dagdag na paliwanag!',
        },
        reviewFlags: [],
      },
      {
        id: 'sci-q3',
        type: 'MULTI_SELECT',
        orderIndex: 2,
        weight: 1,
        prompt: {
          en: 'Select ALL items a green plant needs for photosynthesis.',
          fil: 'Piliin ang LAHAT ng kailangan ng berdeng halaman para sa potosintesis.',
        },
        options: [
          {
            id: 'sun',
            text: { en: 'Sunlight', fil: 'Sikat ng araw' },
            isCorrect: true,
          },
          {
            id: 'water',
            text: { en: 'Water', fil: 'Tubig' },
            isCorrect: true,
          },
          {
            id: 'co2',
            text: { en: 'Carbon dioxide', fil: 'Carbon dioxide' },
            isCorrect: true,
          },
          {
            id: 'plastic',
            text: { en: 'Plastic wrap', fil: 'Plastik' },
            isCorrect: false,
            distractorExplanation: {
              en: 'Plastic is man-made and blocks air instead of helping plants grow.',
              fil: 'Ang plastik ay gawa ng tao at humaharang sa hangin ng halaman.',
            },
          },
        ],
        explanation: {
          en: 'Green plants combine sunlight, water, and carbon dioxide to produce food and oxygen.',
          fil: 'Pinagsasama ng halaman ang sikat ng araw, tubig, at carbon dioxide upang makagawa ng pagkain at oxygen.',
        },
        subtleHint: {
          en: 'There are three natural ingredients to pick.',
          fil: 'May tatlong natural na sangkap na dapat piliin.',
        },
        reviewFlags: [],
      },
      {
        id: 'sci-q4',
        type: 'FILL_IN_BLANK',
        subType: 'TEXT_SINGLE',
        orderIndex: 3,
        weight: 1,
        prompt: {
          en: 'When sunlight heats river water into rising vapor, that step is called {{b1}}.',
          fil: 'Kapag pinainit ng araw ang tubig sa ilog at naging singaw ito, ang tawag dito ay {{b1}}.',
        },
        blanks: [
          {
            id: 'b1',
            acceptedAnswers: {
              en: ['evaporation'],
              fil: ['ebaporasyon'],
              shared: ['evaporation', 'ebaporasyon'],
            },
          },
        ],
        explanation: {
          en: 'Evaporation turns liquid water into invisible water vapor rising into the sky.',
          fil: 'Sa ebaporasyon, nagiging singaw ang tubig at umaakyat sa langit.',
        },
        subtleHint: {
          en: 'Think of the word "vapor" inside the process name.',
          fil: 'Isipin ang salitang "singaw" o "vapor" sa prosesong ito.',
        },
        reviewFlags: [],
      },
      {
        id: 'sci-q5',
        type: 'MATCH_DRAG_DROP',
        variant: 'PAIR_MATCH',
        orderIndex: 4,
        weight: 1,
        prompt: {
          en: 'Match each plant part with its main job.',
          fil: 'Itugma ang bawat bahagi ng halaman sa pangunahing gawain nito.',
        },
        pairs: [
          {
            pairId: 'roots',
            left: { en: 'Roots', fil: 'Mga Ugat' },
            right: { en: 'Absorb water from soil', fil: 'Sumisipsip ng tubig mula sa lupa' },
          },
          {
            pairId: 'stem',
            left: { en: 'Stem', fil: 'Tangkay' },
            right: { en: 'Carries water up the plant', fil: 'Nagdadala ng tubig paakyat sa halaman' },
          },
          {
            pairId: 'leaves',
            left: { en: 'Leaves', fil: 'Mga Dahon' },
            right: { en: 'Make food using sunlight', fil: 'Gumagawa ng pagkain gamit ang araw' },
          },
        ],
        explanation: {
          en: 'Roots drink from the soil, stems transport water, and leaves capture sunlight.',
          fil: 'Ang ugat ay sumisipsip ng tubig, ang tangkay ay naghahatid nito, at ang dahon ay gumagawa ng pagkain.',
        },
        subtleHint: {
          en: 'Start with the part underground that drinks water first.',
          fil: 'Magsimula sa bahaging nasa ilalim ng lupa na umiinom ng tubig.',
        },
        reviewFlags: [],
      },
      {
        id: 'sci-q6',
        type: 'REORDER_SEQUENCE',
        orderIndex: 5,
        weight: 1,
        prompt: {
          en: 'Put the steps of the water cycle in order starting from the sun heating a lake.',
          fil: 'Ayusin ang mga hakbang ng siklo ng tubig simula sa pag-init ng araw sa lawa.',
        },
        directionLabel: {
          en: 'First step to last step',
          fil: 'Unang hakbang hanggang huling hakbang',
        },
        scoringMode: 'POSITIONAL',
        items: [
          {
            itemId: 'evap',
            text: { en: 'Evaporation (water rises as vapor)', fil: 'Ebaporasyon (umaakyat ang singaw)' },
          },
          {
            itemId: 'cond',
            text: { en: 'Condensation (clouds form)', fil: 'Kondensasyon (nabubuo ang ulap)' },
          },
          {
            itemId: 'prec',
            text: { en: 'Precipitation (rain falls)', fil: 'Presipitasyon (bumubuhos ang ulan)' },
          },
          {
            itemId: 'coll',
            text: { en: 'Collection (water returns to rivers)', fil: 'Koleksyon (bumabalik sa ilog)' },
          },
        ],
        explanation: {
          en: 'Water evaporates upward, condenses into clouds, falls as precipitation, and collects back in waterways.',
          fil: 'Nag-e-evaporate ang tubig, nagiging ulap sa kondensasyon, umuulan sa presipitasyon, at naiipon muli sa mga ilog.',
        },
        subtleHint: {
          en: 'Clouds must form before rain can fall.',
          fil: 'Kailangan munang mabuo ang ulap bago umulan.',
        },
        reviewFlags: [],
      },
    ],
  },
  {
    deckId: 'starter-ph-geography',
    deck: {
      schemaVersion: 1,
      deckVersion: 1,
      publishState: 'PUBLISHED',
      title: {
        en: 'Philippine Geography: Islands & Landmarks',
        fil: 'Heograpiya ng Pilipinas: Mga Pulo at Tanawin',
      },
      subject: 'Geography',
      primaryLocale: 'en',
      defaultTimeLimitSec: 30,
      questionCount: 5,
      glossary: [
        {
          term: 'island group',
          aliases: ['pangkat ng pulo'],
          definition: {
            en: 'One of the three major geographic divisions of the Philippines: Luzon, Visayas, or Mindanao.',
            fil: 'Isa sa tatlong malalaking bahagi ng Pilipinas: Luzon, Visayas, o Mindanao.',
          },
          source: 'MANUAL',
        },
      ],
      unresolvedReviewFlagsCount: 0,
      hasUnpublishedChanges: false,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    questions: [
      {
        id: 'geo-q1',
        type: 'SINGLE_CHOICE',
        orderIndex: 0,
        weight: 1,
        prompt: {
          en: 'Because the Philippines is made up of over 7,600 islands, what landform is it called?',
          fil: 'Dahil ang Pilipinas ay binubuo ng mahigit 7,600 na pulo, anong tawag dito?',
        },
        options: [
          {
            id: 'arch',
            text: { en: 'Archipelago', fil: 'Kapuluan' },
            isCorrect: true,
          },
          {
            id: 'desert',
            text: { en: 'Desert', fil: 'Disyerto' },
            isCorrect: false,
            distractorExplanation: {
              en: 'A desert is a very dry stretch of sand or rock with little rainfall.',
              fil: 'Ang disyerto ay tuyong lugar na kakaunti ang ulan.',
            },
          },
          {
            id: 'peninsula',
            text: { en: 'Peninsula', fil: 'Tangway' },
            isCorrect: false,
            distractorExplanation: {
              en: 'A peninsula is attached to a mainland on one side, not thousands of separate islands.',
              fil: 'Ang tangway ay nakadikit sa malaking lupain sa isang bahagi.',
            },
          },
        ],
        explanation: {
          en: 'An archipelago (kapuluan) is a chain or cluster of many islands surrounded by sea.',
          fil: 'Ang kapuluan ay isang grupo ng maraming pulo na napapalibutan ng dagat.',
        },
        subtleHint: {
          en: 'Tap "archipelago" in our glossary if you want a reminder!',
          fil: 'Isipin ang salitang Filipino na nagsisimula sa "ka-pulo-".',
        },
        reviewFlags: [],
      },
      {
        id: 'geo-q2',
        type: 'MULTI_SELECT',
        orderIndex: 1,
        weight: 1,
        prompt: {
          en: 'Select ALL three major island groups of the Philippines.',
          fil: 'Piliin ang LAHAT ng tatlong pangunahing pangkat ng pulo sa Pilipinas.',
        },
        options: [
          { id: 'luzon', text: { en: 'Luzon', fil: 'Luzon' }, isCorrect: true },
          { id: 'visayas', text: { en: 'Visayas', fil: 'Visayas' }, isCorrect: true },
          { id: 'mindanao', text: { en: 'Mindanao', fil: 'Mindanao' }, isCorrect: true },
          {
            id: 'borneo',
            text: { en: 'Borneo', fil: 'Borneo' },
            isCorrect: false,
            distractorExplanation: {
              en: 'Borneo is a neighboring island south of Palawan, shared by Malaysia, Indonesia, and Brunei.',
              fil: 'Ang Borneo ay kalapit na pulo sa timog ng Palawan.',
            },
          },
        ],
        explanation: {
          en: 'The Philippine archipelago is divided into Luzon (north), Visayas (central), and Mindanao (south).',
          fil: 'Nahahati ang Pilipinas sa Luzon (hilaga), Visayas (gitna), at Mindanao (timog).',
        },
        subtleHint: {
          en: 'Think of the three stars on the Philippine flag.',
          fil: 'Isipin ang tatlong bituin sa watawat ng Pilipinas.',
        },
        reviewFlags: [],
      },
      {
        id: 'geo-q3',
        type: 'FILL_IN_BLANK',
        subType: 'TEXT_SINGLE',
        orderIndex: 2,
        weight: 1,
        prompt: {
          en: 'The capital city of the Philippines is {{b1}}.',
          fil: 'Ang kabiserang lungsod ng Pilipinas ay {{b1}}.',
        },
        blanks: [
          {
            id: 'b1',
            acceptedAnswers: {
              en: ['Manila', 'City of Manila'],
              fil: ['Maynila', 'Lungsod ng Maynila'],
              shared: ['Manila', 'Maynila'],
            },
          },
        ],
        explanation: {
          en: 'Manila (Maynila), located on Manila Bay in Luzon, is the national capital.',
          fil: 'Ang Maynila sa Luzon ang pambansang kabisera ng Pilipinas.',
        },
        subtleHint: {
          en: 'Starts with M and sits beside a famous bay.',
          fil: 'Nagsisimula sa letrang M at nasa tabi ng kilalang look.',
        },
        reviewFlags: [],
      },
      {
        id: 'geo-q4',
        type: 'MATCH_DRAG_DROP',
        variant: 'PAIR_MATCH',
        orderIndex: 3,
        weight: 1,
        prompt: {
          en: 'Match each famous Philippine landmark to its province or city.',
          fil: 'Itugma ang bawat sikat na tanawin sa Pilipinas sa probinsya o lungsod nito.',
        },
        pairs: [
          {
            pairId: 'mayon',
            left: { en: 'Mayon Volcano', fil: 'Bulkang Mayon' },
            right: { en: 'Albay', fil: 'Albay' },
          },
          {
            pairId: 'chocolate',
            left: { en: 'Chocolate Hills', fil: 'Chocolate Hills' },
            right: { en: 'Bohol', fil: 'Bohol' },
          },
          {
            pairId: 'apo',
            left: { en: 'Mount Apo', fil: 'Bundok Apo' },
            right: { en: 'Davao Region', fil: 'Rehiyon ng Davao' },
          },
        ],
        explanation: {
          en: 'Mayon is famous in Albay (Bicol), Chocolate Hills are in Bohol (Visayas), and Mount Apo rises in Davao (Mindanao).',
          fil: 'Ang Mayon ay nasa Albay, ang Chocolate Hills ay nasa Bohol, at ang Bundok Apo ay nasa Rehiyon ng Davao.',
        },
        subtleHint: {
          en: 'Remember Mayon is a volcano in Bicol (Albay).',
          fil: 'Tandaan na ang Bulkang Mayon ay matatagpuan sa Albay.',
        },
        reviewFlags: [],
      },
      {
        id: 'geo-q5',
        type: 'REORDER_SEQUENCE',
        orderIndex: 4,
        weight: 1,
        prompt: {
          en: 'Order the three major island groups from North to South.',
          fil: 'Ayusin ang tatlong pangunahing pangkat ng pulo mula Hilaga hanggang Timog.',
        },
        directionLabel: {
          en: 'North to South',
          fil: 'Hilaga hanggang Timog',
        },
        scoringMode: 'EXACT',
        items: [
          { itemId: 'north', text: { en: 'Luzon', fil: 'Luzon' } },
          { itemId: 'mid', text: { en: 'Visayas', fil: 'Visayas' } },
          { itemId: 'south', text: { en: 'Mindanao', fil: 'Mindanao' } },
        ],
        explanation: {
          en: 'Going down the map from north to south: Luzon, then Visayas, then Mindanao.',
          fil: 'Mula itaas pababa sa mapa: Luzon, pagkatapos ay Visayas, at Mindanao sa timog.',
        },
        subtleHint: {
          en: 'Alphabetical order happens to match North to South here: L → V → M!',
          fil: 'Nagsisimula ito sa Luzon sa hilaga at nagtatapos sa Mindanao sa timog.',
        },
        reviewFlags: [],
      },
    ],
  },
];
