/**
 * The standard records of the sample hands (P08; "Poker PRD Part 2", M4-03-R12
 * to R17, and the drafts P08-hand-detail-v2-1 to -6).
 *
 * The prototype has no AI parse (POKER-24, B6). A standard record is sample
 * data for one shorthand text: the "parse" of the prototype finds the record
 * of the text. A text that is not in this list has no standard record.
 *
 * Shape of a standard record:
 * - sampleRef: optional. The reference of the one sample record that gets this record (sample-refs.js). A
 *   standard record with no sampleRef applies to each record with its text.
 * - text: the shorthand text of the player.
 * - heroCards: two cards, for example ["A♠", "K♦"], ["A", "K"], or ["A", "?"] (see cards.js).
 * - heroCardKind: "o", "s", or null. It shows next to cards that have no suit (M4-05-R9).
 * - streets: the streets of the record, in order. A street has:
 *   - street: "preflop", "flop", "turn", or "river".
 *   - board: the new board cards, or null when the street is not known ("Unknown").
 *   - pot: the pot that the line of the street shows; null for "Pot Unknown"; no field for no pot.
 *   - potDependsOn: the field of an action that the pot comes from, if that field is not sure.
 *   - actions: { actor, type, chips?, totalChips?, readings? }. chips is the amount in chips;
 *     no chips field for an action with no amount, null for an unknown amount.
 *     readings: the readings of a field that is not sure (M4-03-R15). The first one shows.
 *     Each reading has the pot of its street.
 * - showdown: the players { actor, cards?, cardKind?, handName, mark? } and the system decision
 *   { text, outcome, isUnsure?, note?, hint? }. Hero has no cards field: Hero's cards are heroCards.
 * - result: the text of the row "Result" of a hand with no showdown; null for "Unknown".
 * - actual: the actual result: { net } (chips; null for unknown), with an optional note,
 *   or { needsCheck }: the reason why the App does not settle the hand (M4-12-R8).
 * - playerResult: the result that the player wrote, for example "lose" gives "lost" (M4-12-A9).
 * - playerResultHint: the line below a result that differs from the system decision.
 * - missingItems: "holeCards", "actions", and "result" (M4-10-R1).
 *
 * The pots, the Showdown decisions, and the net results are sample data. The
 * prototype has no hand evaluator. The BB numbers are a calculation with the BB of the hand.
 *
 * Sources of the hands:
 * - Example hand 3 of section 4.3 (hand #19, P08-A), example hand 1 (hand #26, P08-B),
 *   and example hand 2.
 * - Hand #21 (P08-D, M4-03-A9): the field "BB raise 3k" has two readings.
 * - The past hand "QQ r1k BTN c" (P08-I, M4-10-A12).
 * - The hands of the showdown drafts P08-J to P08-N (#15, #9, #17, #10, #7). The drafts show
 *   only the river and the showdown. The Developer chose the texts and the earlier
 *   streets so that the pot of the river agrees with the draft (POKER-21, D12).
 * - Two more texts of the flows of Part 2: the completed Draft #26 (M4-10-A5) and "72o f"
 *   (a fold with the hole cards, M4-04-A9).
 * - The key hands #102, #89, #71, and #44 of the ended tournament (Part 3, P18 and P19; card POKER-36). Each has a
 *   sample reference (sampleRef): it applies only to its sample record, not to a typed text (sample-refs.js).
 */
import { SAMPLE_REF } from './sample-refs.js';

function action(actor, type, chips) {
  return chips === undefined ? { actor, type } : { actor, type, chips };
}

const EXAMPLE_HAND_3 = {
  text: 'A♠K♦ r1k BTN c / K♥7♠2♦ b1200 BTN c / 5♣ b3k BTN c / 9♥ x BTN x / BTN K♣Q♣',
  heroCards: ['A♠', 'K♦'],
  heroCardKind: null,
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 1000), action('BTN', 'call', 1000)] },
    { street: 'flop', board: ['K♥', '7♠', '2♦'], pot: 3000, actions: [action('Hero', 'bet', 1200), action('BTN', 'call', 1200)] },
    { street: 'turn', board: ['5♣'], pot: 5400, actions: [action('Hero', 'bet', 3000), action('BTN', 'call', 3000)] },
    { street: 'river', board: ['9♥'], pot: 11400, actions: [action('Hero', 'check'), action('BTN', 'check')] },
  ],
  showdown: {
    players: [
      { actor: 'Hero', handName: 'Pair of Kings, Ace kicker', mark: 'winner' },
      { actor: 'BTN', cards: ['K♣', 'Q♣'], handName: 'Pair of Kings, Queen kicker' },
    ],
    decision: { text: 'Hero wins', outcome: 'won' },
  },
  actual: { net: 6200 },
  missingItems: [],
};

const EXAMPLE_HAND_1 = {
  text: 'AKo r2.5bb BB c',
  heroCards: ['A', 'K'],
  heroCardKind: 'o',
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 1000), action('BB', 'call', 1000)] },
    { street: 'flop', board: null, actions: [] },
    { street: 'turn', board: null, actions: [] },
    { street: 'river', board: null, actions: [] },
  ],
  result: null,
  missingItems: ['actions', 'result'],
};

const EXAMPLE_HAND_2 = {
  text: 'AQs r BB c / Q72 BB x b1200 BB f',
  heroCards: ['A', 'Q'],
  heroCardKind: 's',
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', null), action('BB', 'call', null)] },
    {
      street: 'flop',
      board: ['Q', '7', '2'],
      pot: null,
      actions: [action('BB', 'check'), action('Hero', 'bet', 1200), action('BB', 'fold')],
    },
  ],
  result: 'Hero wins: BB folds on the flop',
  actual: { net: null },
  missingItems: [],
};

const DRAFT_26_COMPLETED = {
  text: 'AKo r2.5bb BB c / K72 x BB b1200 f',
  heroCards: ['A', 'K'],
  heroCardKind: 'o',
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 1000), action('BB', 'call', 1000)] },
    {
      street: 'flop',
      board: ['K', '7', '2'],
      pot: 2400,
      actions: [action('Hero', 'check'), action('BB', 'bet', 1200), action('Hero', 'fold')],
    },
  ],
  result: 'Hero folds on the flop',
  actual: { net: -1000 },
  missingItems: [],
};

const HAND_21 = {
  text: 'AQs r1k BB raise 3k f',
  heroCards: ['A', 'Q'],
  heroCardKind: 's',
  streets: [
    {
      street: 'preflop',
      board: [],
      pot: 4600,
      potDependsOn: 'preflop-1',
      actions: [
        action('Hero', 'raiseTo', 1000),
        {
          actor: 'BB',
          type: 'raiseTo',
          chips: 3000,
          sourceText: 'raise 3k',
          readings: [
            { type: 'raiseTo', chips: 3000, pot: 4600 },
            { type: 'raiseBy', chips: 3000, totalChips: 4000, pot: 5600 },
          ],
        },
        action('Hero', 'fold'),
      ],
    },
  ],
  result: 'Hero folds before the flop',
  actual: { net: -1000 },
  missingItems: [],
};

const FOLD_WITH_CARDS = {
  text: '72o f',
  heroCards: ['7', '2'],
  heroCardKind: 'o',
  streets: [{ street: 'preflop', board: [], actions: [action('Hero', 'fold')] }],
  result: 'Hero folds before the flop',
  missingItems: [],
};

const PAST_HAND = {
  text: 'QQ r1k BTN c',
  heroCards: ['Q', 'Q'],
  heroCardKind: null,
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 1000), action('BTN', 'call', 1000)] },
    { street: 'flop', board: null, actions: [] },
    { street: 'turn', board: null, actions: [] },
    { street: 'river', board: null, actions: [] },
  ],
  result: null,
  missingItems: ['actions', 'result'],
};

/** P08-J: three players, a side pot. L4, Hero at UTG. */
const HAND_15_SIDE_POT = {
  text: 'A♠K♦ r750 BTN c BB c / K♥7♠2♦ BB x b900 BTN c BB c / 5♣ BB x b700 BTN c BB c / 9♥ BB ai2700 b9000 BTN c / BTN 7♥7♦ BB K♣Q♣',
  heroCards: ['A♠', 'K♦'],
  heroCardKind: null,
  streets: [
    {
      street: 'preflop',
      board: [],
      actions: [action('Hero', 'raiseTo', 750), action('BTN', 'call', 750), action('BB', 'call', 750)],
    },
    {
      street: 'flop',
      board: ['K♥', '7♠', '2♦'],
      pot: 2700,
      actions: [action('BB', 'check'), action('Hero', 'bet', 900), action('BTN', 'call', 900), action('BB', 'call', 900)],
    },
    {
      street: 'turn',
      board: ['5♣'],
      pot: 5400,
      actions: [action('BB', 'check'), action('Hero', 'bet', 700), action('BTN', 'call', 700), action('BB', 'call', 700)],
    },
    {
      street: 'river',
      board: ['9♥'],
      pot: 7500,
      actions: [action('BB', 'allIn', 2700), action('Hero', 'bet', 9000), action('BTN', 'call', 9000)],
    },
  ],
  showdown: {
    players: [
      { actor: 'BTN', cards: ['7♥', '7♦'], handName: 'Three of a kind, Sevens', mark: '1st' },
      { actor: 'Hero', handName: 'Pair of Kings, Ace kicker', mark: '2nd' },
      { actor: 'BB', cards: ['K♣', 'Q♣'], handName: 'Pair of Kings, Queen kicker', mark: '3rd' },
    ],
    decision: { text: 'BTN wins', outcome: 'lost' },
  },
  actual: { needsCheck: 'Side pot: the App does not settle this hand.' },
  missingItems: [],
};

/** P08-K: a royal flush on the board, a tie. L3, Hero at BTN. */
const HAND_9_TIE = {
  text: '7♥7♦ r500 BB c / A♠K♠Q♠ BB x b600 BB c / J♠ BB x b450 BB c / T♠ BB x x / BB 9♣9♦',
  heroCards: ['7♥', '7♦'],
  heroCardKind: null,
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 500), action('BB', 'call', 500)] },
    {
      street: 'flop',
      board: ['A♠', 'K♠', 'Q♠'],
      pot: 1300,
      actions: [action('BB', 'check'), action('Hero', 'bet', 600), action('BB', 'call', 600)],
    },
    {
      street: 'turn',
      board: ['J♠'],
      pot: 2500,
      actions: [action('BB', 'check'), action('Hero', 'bet', 450), action('BB', 'call', 450)],
    },
    { street: 'river', board: ['T♠'], pot: 3400, actions: [action('BB', 'check'), action('Hero', 'check')] },
  ],
  showdown: {
    players: [
      { actor: 'Hero', handName: 'Royal flush on the board', mark: 'tie' },
      { actor: 'BB', cards: ['9♣', '9♦'], handName: 'Royal flush on the board', mark: 'tie' },
    ],
    decision: { text: 'Tie', outcome: 'split' },
  },
  actual: { needsCheck: 'Split pot: the App does not settle this hand.' },
  missingItems: [],
};

/** P08-L: fuzzy hole cards and a board with ranks only. L4, Hero at SB. */
const HAND_17_RANKS_ONLY = {
  text: 'AKo BTN r750 c / A57 x BTN b675 c / J x BTN b600 c / 2 x BTN x / BTN QQ',
  heroCards: ['A', 'K'],
  heroCardKind: 'o',
  streets: [
    { street: 'preflop', board: [], actions: [action('BTN', 'raiseTo', 750), action('Hero', 'call', 750)] },
    {
      street: 'flop',
      board: ['A', '5', '7'],
      pot: 2100,
      actions: [action('Hero', 'check'), action('BTN', 'bet', 675), action('Hero', 'call', 675)],
    },
    {
      street: 'turn',
      board: ['J'],
      pot: 3450,
      actions: [action('Hero', 'check'), action('BTN', 'bet', 600), action('Hero', 'call', 600)],
    },
    { street: 'river', board: ['2'], pot: 4650, actions: [action('Hero', 'check'), action('BTN', 'check')] },
  ],
  showdown: {
    players: [
      { actor: 'Hero', handName: 'Pair of Aces', mark: 'winner' },
      { actor: 'BTN', cards: ['Q', 'Q'], handName: 'Pair of Queens' },
    ],
    decision: { text: 'Hero wins', outcome: 'won', note: 'Ranks only' },
  },
  actual: { net: 2550, note: 'Ranks only' },
  missingItems: [],
};

/** P08-M: a flush is possible, and the player wrote "lose". L3, Hero at CO. */
const HAND_10_FLUSH_POSSIBLE = {
  text: 'AKo r500 BTN c / K♠7♠2♠ b900 BTN c / 5♦ b1000 BTN c / 9♥ b2000 BTN c / BTN JTs lose',
  heroCards: ['A', 'K'],
  heroCardKind: 'o',
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 500), action('BTN', 'call', 500)] },
    { street: 'flop', board: ['K♠', '7♠', '2♠'], pot: 1500, actions: [action('Hero', 'bet', 900), action('BTN', 'call', 900)] },
    { street: 'turn', board: ['5♦'], pot: 3300, actions: [action('Hero', 'bet', 1000), action('BTN', 'call', 1000)] },
    { street: 'river', board: ['9♥'], pot: 5300, actions: [action('Hero', 'bet', 2000), action('BTN', 'call', 2000)] },
  ],
  showdown: {
    players: [
      { actor: 'Hero', handName: 'Pair of Kings', mark: 'winner' },
      { actor: 'BTN', cards: ['J', 'T'], cardKind: 's', handName: 'King high' },
    ],
    decision: { text: 'Hero wins', outcome: 'won', isUnsure: true, note: 'Ranks only · Flush possible' },
  },
  playerResult: 'lost',
  playerResultHint: 'Add the suits of the BTN cards, or change the result.',
  missingItems: [],
};

/** P08-N: one hole card of Hero is not known. L2, Hero at BB. */
const HAND_7_ONE_CARD_UNKNOWN = {
  text: 'A? BTN r300 SB c c / A57 SB x x BTN b300 SB f c / J x BTN b225 c / 2 x BTN x / BTN QQ',
  heroCards: ['A', '?'],
  heroCardKind: null,
  streets: [
    {
      street: 'preflop',
      board: [],
      actions: [action('BTN', 'raiseTo', 300), action('SB', 'call', 300), action('Hero', 'call', 300)],
    },
    {
      street: 'flop',
      board: ['A', '5', '7'],
      pot: 1050,
      actions: [
        action('SB', 'check'),
        action('Hero', 'check'),
        action('BTN', 'bet', 300),
        action('SB', 'fold'),
        action('Hero', 'call', 300),
      ],
    },
    {
      street: 'turn',
      board: ['J'],
      pot: 1650,
      actions: [action('Hero', 'check'), action('BTN', 'bet', 225), action('Hero', 'call', 225)],
    },
    { street: 'river', board: ['2'], pot: 2100, actions: [action('Hero', 'check'), action('BTN', 'check')] },
  ],
  showdown: {
    players: [
      { actor: 'Hero', handName: '—' },
      { actor: 'BTN', cards: ['Q', 'Q'], handName: 'Pair of Queens' },
    ],
    decision: { text: 'Unknown', outcome: null, hint: 'Add the second card of Hero to get a decision.' },
  },
  missingItems: ['holeCards', 'result'],
};

/**
 * A key hand of the ended tournament (drafts P18-tournament-review-v2-1 and P19-result-card-v2-1; card POKER-36):
 * the hole cards, an all-in before the flop, and the net of the draft. Each other value is "Unknown". The
 * hand has no missing items, as records.js says. The sample reference keeps these values on the sample record:
 * a record that the player types with the same text does not get them.
 */
function keyHandRecord(sampleRef, text, heroCards, { isAllIn, net }) {
  return {
    sampleRef,
    text,
    heroCards,
    heroCardKind: null,
    streets: [
      { street: 'preflop', board: isAllIn ? [] : null, actions: isAllIn ? [action('Hero', 'allIn')] : [] },
      { street: 'flop', board: null, actions: [] },
      { street: 'turn', board: null, actions: [] },
      { street: 'river', board: null, actions: [] },
    ],
    result: null,
    actual: { net },
    missingItems: [],
  };
}

const KEY_HANDS_OF_ENDED_TOURNAMENT = [
  keyHandRecord(SAMPLE_REF.ENDED_HAND_102, 'A♦J♦ ai', ['A♦', 'J♦'], { isAllIn: true, net: -310000 }),
  keyHandRecord(SAMPLE_REF.ENDED_HAND_89, 'A♣K♣ ai', ['A♣', 'K♣'], { isAllIn: true, net: 298000 }),
  keyHandRecord(SAMPLE_REF.ENDED_HAND_71, 'JJ', ['J', 'J'], { isAllIn: false, net: -38000 }),
  keyHandRecord(SAMPLE_REF.ENDED_HAND_44, 'A♥Q♥ ai', ['A♥', 'Q♥'], { isAllIn: true, net: 43000 }),
];

export const STANDARD_RECORDS = [
  ...KEY_HANDS_OF_ENDED_TOURNAMENT,
  EXAMPLE_HAND_3,
  EXAMPLE_HAND_1,
  EXAMPLE_HAND_2,
  DRAFT_26_COMPLETED,
  HAND_21,
  FOLD_WITH_CARDS,
  PAST_HAND,
  HAND_15_SIDE_POT,
  HAND_9_TIE,
  HAND_17_RANKS_ONLY,
  HAND_10_FLUSH_POSSIBLE,
  HAND_7_ONE_CARD_UNKNOWN,
];

/**
 * The records of the showdown drafts P08-J to P08-N and of the past hand of
 * P08-I. In the sample data, the hands #7, #9, #10, #15, and #17 have different
 * records (records.js): the tool "State list" puts these records in their place
 * only for the state of the draft. The context values are those of the drafts.
 */
export const HAND_DETAIL_STATE_RECORDS = {
  hand15: { handNumber: 15, time: '15:46', level: 'L4', position: 'UTG', chips: 18400, text: HAND_15_SIDE_POT.text },
  hand9: { handNumber: 9, time: '15:02', level: 'L3', position: 'BTN', chips: 21500, text: HAND_9_TIE.text },
  hand17: { handNumber: 17, time: '15:56', level: 'L4', position: 'SB', chips: 18400, text: HAND_17_RANKS_ONLY.text },
  hand10: { handNumber: 10, time: '15:14', level: 'L3', position: 'CO', chips: 21500, text: HAND_10_FLUSH_POSSIBLE.text },
  hand7: { handNumber: 7, time: '14:52', level: 'L2', position: 'BB', chips: 20000, text: HAND_7_ONE_CARD_UNKNOWN.text, isDraft: true },
  pastHand: { handNumber: 28, afterHandNumber: 12, savedAt: '16:17', level: 'L3', text: PAST_HAND.text, isDraft: true },
};
