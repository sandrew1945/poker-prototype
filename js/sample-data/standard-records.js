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
 *   - actions: { actor, type, chips?, readings? }. chips is the amount in chips;
 *     no chips field for an action with no amount, null for an unknown amount.
 *     A call has chips only if the text gives its amount. For "c", the App calculates the
 *     amount from the bet before it, and also the total bet of a "Raise by" (hand-actions.js).
 *     readings: the readings of a field that is not sure (M4-03-R15). The first one shows.
 *     Each reading has the pot of its street.
 *     actorReadings: the players of an action with "V", when the App is not sure who V is (M4-03-R18).
 * - showdown: the players { actor, cards?, cardKind?, handName, mark? } and the system decision
 *   { text, outcome, isUnsure?, note?, hint? }. Hero has no cards field: Hero's cards are heroCards.
 * - result: the text of the row "Result" of a hand with no showdown; null for "Unknown".
 * - isHeroIn: false for a hand that Hero did not play; no field for a usual hand (O11).
 * - actual: only for a hand that the App cannot calculate from its actions: { net }, the net in chips of a draft with no
 *   amounts, or { needsCheck }: the reason why the App does not settle the hand (M4-12-R8). For each other hand, the App
 *   calculates the net from the actions (settlement.js).
 * - playerResult: the result that the player wrote, for example "lose" gives "lost" (M4-12-A9).
 * - playerResultHint: the line below a result that differs from the system decision.
 * - missingItems: "opponents" and "result" (M4-10-R1).
 *
 * The pots and the Showdown decisions are sample data. The prototype has no
 * hand evaluator. The net results and the BB numbers are calculations.
 *
 * Sources of the hands:
 * - Example hand 3 of section 4.3 (hand #19, P08-A), example hand 1 (the earlier hand #26, P08-B),
 *   and example hand 2.
 * - The hands #7, #13, #20 to #24, and #26 of the sample data of POKER-61, hand #22 after its completion (P06-X), hand
 *   28 with a lost all-in (P06-Q), and hand 29 of POKER-63: a hand that Hero did not play.
 * - The earlier hand #21 (P08-D, M4-03-A9): the field "BB raise 3k" has two readings.
 * - The past hand "QQ r1k BTN c" (P08-I, M4-10-A12).
 * - The hands of the showdown drafts P08-J to P08-N (#15, #9, #17, #10, #7). The drafts show
 *   only the river and the showdown. The Developer chose the texts and the earlier
 *   streets so that the pot of the river agrees with the draft (POKER-21, D12).
 * - The current Draft of P11-P, and the texts with the keys H and V (M4-03-A13, A14, P08-AC; card POKER-67).
 * - Three more texts of the flows of Part 2: the completed Draft #26 (M4-10-A5), "72o f"
 *   (a fold with the hole cards, M4-04-A9), and "72o" (the input of a usual fold, M4-04-A16).
 * - The hands #87, #85, #81, #68, and #59 of the ended tournament, and the key hands of "Main Event Day 1" (Part 3,
 *   P18 and P19; cards POKER-36 and POKER-63). Each has a
 *   sample reference (sampleRef): it applies only to its sample record, not to a typed text (sample-refs.js).
 */
import { LOST_ALL_IN_TEXT } from './records.js';
import { SAMPLE_REF } from './sample-refs.js';

function action(actor, type, chips) {
  return chips === undefined ? { actor, type } : { actor, type, chips };
}

const EXAMPLE_HAND_3 = {
  text: 'A♠K♦ r1k BTN c / K♥7♠2♦ b1200 BTN c / 5♣ b3k BTN c / 9♥ x BTN x / BTN K♣Q♣',
  heroCards: ['A♠', 'K♦'],
  heroCardKind: null,
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 1000), action('BTN', 'call')] },
    { street: 'flop', board: ['K♥', '7♠', '2♦'], pot: 3000, actions: [action('Hero', 'bet', 1200), action('BTN', 'call')] },
    { street: 'turn', board: ['5♣'], pot: 5400, actions: [action('Hero', 'bet', 3000), action('BTN', 'call')] },
    { street: 'river', board: ['9♥'], pot: 11400, actions: [action('Hero', 'check'), action('BTN', 'check')] },
  ],
  showdown: {
    players: [
      { actor: 'Hero', handName: 'Pair of Kings, Ace kicker', mark: 'winner' },
      { actor: 'BTN', cards: ['K♣', 'Q♣'], handName: 'Pair of Kings, Queen kicker' },
    ],
    decision: { text: 'Hero wins', outcome: 'won' },
  },
  missingItems: [],
};

const EXAMPLE_HAND_1 = {
  text: 'AKo r2.5bb BB c',
  heroCards: ['A', 'K'],
  heroCardKind: 'o',
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 1000), action('BB', 'call')] },
    { street: 'flop', board: null, actions: [] },
    { street: 'turn', board: null, actions: [] },
    { street: 'river', board: null, actions: [] },
  ],
  result: null,
  missingItems: ['result'],
};

const EXAMPLE_HAND_2 = {
  text: 'AQs r BB c / Q72 BB x b1200 BB f',
  heroCards: ['A', 'Q'],
  heroCardKind: 's',
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', null), action('BB', 'call')] },
    {
      street: 'flop',
      board: ['Q', '7', '2'],
      pot: null,
      actions: [action('BB', 'check'), action('Hero', 'bet', 1200), action('BB', 'fold')],
    },
  ],
  result: 'Hero wins: BB folds on the flop',
  missingItems: [],
};

const DRAFT_26_COMPLETED = {
  text: 'AKo r2.5bb BB c / K72 x BB b1200 f',
  heroCards: ['A', 'K'],
  heroCardKind: 'o',
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 1000), action('BB', 'call')] },
    {
      street: 'flop',
      board: ['K', '7', '2'],
      pot: 2400,
      actions: [action('Hero', 'check'), action('BB', 'bet', 1200), action('Hero', 'fold')],
    },
  ],
  result: 'Hero folds on the flop',
  missingItems: [],
};

/** The hand #21 of the drafts P08-D and P08-E: the raise of the BB has two readings. */
const EARLIER_HAND_21 = {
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
            { type: 'raiseBy', chips: 3000, pot: 5600 },
          ],
        },
        action('Hero', 'fold'),
      ],
    },
  ],
  result: 'Hero folds before the flop',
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

const UNKNOWN_FLOP_TO_RIVER = [
  { street: 'flop', board: null, actions: [] },
  { street: 'turn', board: null, actions: [] },
  { street: 'river', board: null, actions: [] },
];

/** The current Draft of the draft P11-P: the player left the quick input page after the raise. */
const RAISE_ONLY = {
  text: 'AKo r2.5bb',
  heroCards: ['A', 'K'],
  heroCardKind: 'o',
  streets: [{ street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 1000)] }, ...UNKNOWN_FLOP_TO_RIVER],
  result: null,
  missingItems: ['opponents', 'result'],
};

/**
 * Texts with the keys H and V (M4-03-R18, A13, A14). V is the main opponent. If the text gives the position, the record shows
 * it. If it does not, the record shows "V", and the App does not know the position.
 */
const MAIN_OPPONENT_WITH_NO_POSITION = {
  text: 'AKo r2.5bb V c / K72 b1200 V f',
  heroCards: ['A', 'K'],
  heroCardKind: 'o',
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 1000), action('V', 'call')] },
    { street: 'flop', board: ['K', '7', '2'], pot: null, actions: [action('Hero', 'bet', 1200), action('V', 'fold')] },
  ],
  result: 'Hero wins, no showdown',
  missingItems: [],
};

const MAIN_OPPONENT_WITH_POSITION = {
  text: 'AKo r2.5bb BTN c / K72 b1200 V f',
  heroCards: ['A', 'K'],
  heroCardKind: 'o',
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 1000), action('BTN', 'call')] },
    { street: 'flop', board: ['K', '7', '2'], pot: 3000, actions: [action('Hero', 'bet', 1200), action('BTN', 'fold')] },
  ],
  result: 'Hero wins, no showdown',
  missingItems: [],
};

/** Hand 28 of the draft P08-AC: the App is not sure if V is BTN or BB. */
const MAIN_OPPONENT_NOT_SURE = {
  text: 'AKo r1k BTN c BB c / K72 b1200 V f',
  heroCards: ['A', 'K'],
  heroCardKind: 'o',
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 1000), action('BTN', 'call'), action('BB', 'call')] },
    {
      street: 'flop',
      board: ['K', '7', '2'],
      pot: 3600,
      actions: [action('Hero', 'bet', 1200), { actor: 'BTN', type: 'fold', sourceText: 'V f', actorReadings: ['BTN', 'BB'] }],
    },
    { street: 'turn', board: null, actions: [] },
    { street: 'river', board: null, actions: [] },
  ],
  result: null,
  missingItems: ['result'],
};

const CALL_OF_HERO = {
  text: 'AQs BTN r2.5bb H c',
  heroCards: ['A', 'Q'],
  heroCardKind: 's',
  streets: [
    { street: 'preflop', board: [], actions: [action('BTN', 'raiseTo', 1000), action('Hero', 'call')] },
    ...UNKNOWN_FLOP_TO_RIVER,
  ],
  result: null,
  missingItems: ['result'],
};

/** Only the hole cards. With the key "Fold", the hand is the same as "72o f" (hand-record.js, M4-04-R8). */
const HOLE_CARDS_ONLY = {
  text: '72o',
  heroCards: ['7', '2'],
  heroCardKind: 'o',
  streets: [{ street: 'preflop', board: [], actions: [] }, ...UNKNOWN_FLOP_TO_RIVER],
  result: null,
  missingItems: ['opponents', 'result'],
};

/** Hand #26 of the layout L5. Hero is in the SB of L5: "2bb" is 800. */
const HAND_26 = {
  text: 'AKo r2bb BB c / K72 b1k BB f',
  heroCards: ['A', 'K'],
  heroCardKind: 'o',
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 800), action('BB', 'call')] },
    { street: 'flop', board: ['K', '7', '2'], pot: 2000, actions: [action('Hero', 'bet', 1000), action('BB', 'fold')] },
  ],
  result: 'Hero wins, no showdown',
  missingItems: [],
};

const HAND_23 = {
  text: 'KJs r1200 BB r4k f',
  heroCards: ['K', 'J'],
  heroCardKind: 's',
  streets: [
    {
      street: 'preflop',
      board: [],
      actions: [action('Hero', 'raiseTo', 1200), action('BB', 'raiseTo', 4000), action('Hero', 'fold')],
    },
  ],
  result: 'Hero folded',
  missingItems: [],
};

const HAND_22 = {
  text: 'QQ ai',
  heroCards: ['Q', 'Q'],
  heroCardKind: null,
  streets: [{ street: 'preflop', board: [], actions: [action('Hero', 'allIn', null)] }, ...UNKNOWN_FLOP_TO_RIVER],
  result: null,
  missingItems: ['opponents', 'result'],
};

/** Hand 28 of the drafts P06-Q and SB-10: the all-in uses the start chips (M5-05-A11). */
const HAND_28_LOST_ALL_IN = {
  text: LOST_ALL_IN_TEXT,
  heroCards: ['Q', 'Q'],
  heroCardKind: null,
  streets: [{ street: 'preflop', board: [], actions: [action('Hero', 'allIn', null), action('BB', 'call')] }, ...UNKNOWN_FLOP_TO_RIVER],
  result: null,
  playerResult: 'lost',
  missingItems: [],
};

/** Hand #22 after its completion on the draft P06-X: the BB folds, thus Hero wins. */
const HAND_22_COMPLETED = {
  text: 'QQ ai BB f',
  heroCards: ['Q', 'Q'],
  heroCardKind: null,
  streets: [{ street: 'preflop', board: [], actions: [action('Hero', 'allIn', null), action('BB', 'fold')] }],
  result: 'Hero wins, no showdown',
  missingItems: [],
};

/** Hand #21 of POKER-61: "r3k" has one reading. */
const HAND_21_ONE_READING = {
  text: 'AQs r1k BB r3k f',
  heroCards: ['A', 'Q'],
  heroCardKind: 's',
  streets: [
    {
      street: 'preflop',
      board: [],
      pot: 4600,
      actions: [action('Hero', 'raiseTo', 1000), action('BB', 'raiseTo', 3000), action('Hero', 'fold')],
    },
  ],
  result: 'Hero folded',
  missingItems: [],
};

const HAND_20 = {
  text: 'A? r BB c / K72',
  heroCards: ['A', '?'],
  heroCardKind: null,
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', null), action('BB', 'call')] },
    { street: 'flop', board: ['K', '7', '2'], pot: null, actions: [] },
    { street: 'turn', board: null, actions: [] },
    { street: 'river', board: null, actions: [] },
  ],
  result: null,
  missingItems: ['result'],
};

/** Hand #13 of L3. */
const HAND_13 = {
  text: 'JJ r500 BB c / T52 b900 BB f',
  heroCards: ['J', 'J'],
  heroCardKind: null,
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 500), action('BB', 'call')] },
    { street: 'flop', board: ['T', '5', '2'], pot: 1300, actions: [action('Hero', 'bet', 900), action('BB', 'fold')] },
  ],
  result: 'Hero wins, no showdown',
  missingItems: [],
};

const HAND_7 = {
  text: 'T7o f',
  heroCards: ['T', '7'],
  heroCardKind: 'o',
  streets: [{ street: 'preflop', board: [], actions: [action('Hero', 'fold')] }],
  result: 'Hero folded',
  missingItems: [],
};

/** Hand 29 (card POKER-63): the player recorded a hand that Hero did not play. */
const HAND_29_HERO_NOT_IN = {
  text: 'UTG r1k BTN c / T84 b1200 BTN c / 2 x BTN b3k UTG f / BTN win',
  heroCards: ['?', '?'],
  heroCardKind: null,
  isHeroIn: false,
  streets: [
    { street: 'preflop', board: [], actions: [action('UTG', 'raiseTo', 1000), action('BTN', 'call')] },
    { street: 'flop', board: ['T', '8', '4'], pot: 3000, actions: [action('UTG', 'bet', 1200), action('BTN', 'call')] },
    { street: 'turn', board: ['2'], pot: 5400, actions: [action('UTG', 'check'), action('BTN', 'bet', 3000), action('UTG', 'fold')] },
  ],
  result: 'BTN wins, no showdown',
  missingItems: [],
};

const PAST_HAND = {
  text: 'QQ r1k BTN c',
  heroCards: ['Q', 'Q'],
  heroCardKind: null,
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 1000), action('BTN', 'call')] },
    { street: 'flop', board: null, actions: [] },
    { street: 'turn', board: null, actions: [] },
    { street: 'river', board: null, actions: [] },
  ],
  result: null,
  missingItems: ['result'],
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
      actions: [action('Hero', 'raiseTo', 750), action('BTN', 'call'), action('BB', 'call')],
    },
    {
      street: 'flop',
      board: ['K♥', '7♠', '2♦'],
      pot: 2700,
      actions: [action('BB', 'check'), action('Hero', 'bet', 900), action('BTN', 'call'), action('BB', 'call')],
    },
    {
      street: 'turn',
      board: ['5♣'],
      pot: 5400,
      actions: [action('BB', 'check'), action('Hero', 'bet', 700), action('BTN', 'call'), action('BB', 'call')],
    },
    {
      street: 'river',
      board: ['9♥'],
      pot: 7500,
      actions: [action('BB', 'allIn', 2700), action('Hero', 'bet', 9000), action('BTN', 'call')],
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
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 500), action('BB', 'call')] },
    {
      street: 'flop',
      board: ['A♠', 'K♠', 'Q♠'],
      pot: 1300,
      actions: [action('BB', 'check'), action('Hero', 'bet', 600), action('BB', 'call')],
    },
    {
      street: 'turn',
      board: ['J♠'],
      pot: 2500,
      actions: [action('BB', 'check'), action('Hero', 'bet', 450), action('BB', 'call')],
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
  missingItems: [],
};

/** P08-L: fuzzy hole cards and a board with ranks only. L4, Hero at SB. */
const HAND_17_RANKS_ONLY = {
  text: 'AKo BTN r750 c / A57 x BTN b675 c / J x BTN b600 c / 2 x BTN x / BTN QQ',
  heroCards: ['A', 'K'],
  heroCardKind: 'o',
  streets: [
    { street: 'preflop', board: [], actions: [action('BTN', 'raiseTo', 750), action('Hero', 'call')] },
    {
      street: 'flop',
      board: ['A', '5', '7'],
      pot: 2100,
      actions: [action('Hero', 'check'), action('BTN', 'bet', 675), action('Hero', 'call')],
    },
    {
      street: 'turn',
      board: ['J'],
      pot: 3450,
      actions: [action('Hero', 'check'), action('BTN', 'bet', 600), action('Hero', 'call')],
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
  missingItems: [],
};

/** P08-M: a flush is possible, and the player wrote "lose". L3, Hero at CO. */
const HAND_10_FLUSH_POSSIBLE = {
  text: 'AKo r500 BTN c / K♠7♠2♠ b900 BTN c / 5♦ b1000 BTN c / 9♥ b2000 BTN c / BTN JTs lose',
  heroCards: ['A', 'K'],
  heroCardKind: 'o',
  streets: [
    { street: 'preflop', board: [], actions: [action('Hero', 'raiseTo', 500), action('BTN', 'call')] },
    { street: 'flop', board: ['K♠', '7♠', '2♠'], pot: 1500, actions: [action('Hero', 'bet', 900), action('BTN', 'call')] },
    { street: 'turn', board: ['5♦'], pot: 3300, actions: [action('Hero', 'bet', 1000), action('BTN', 'call')] },
    { street: 'river', board: ['9♥'], pot: 5300, actions: [action('Hero', 'bet', 2000), action('BTN', 'call')] },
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
      actions: [action('BTN', 'raiseTo', 300), action('SB', 'call'), action('Hero', 'call')],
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
        action('Hero', 'call'),
      ],
    },
    {
      street: 'turn',
      board: ['J'],
      pot: 1650,
      actions: [action('Hero', 'check'), action('BTN', 'bet', 225), action('Hero', 'call')],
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
  missingItems: ['result'],
};

/**
 * A key hand of an ended tournament (drafts P18-tournament-review-v2-5, P19-result-card-v2-1 and v2-4; cards POKER-36
 * and POKER-63): the hole cards, an all-in before the flop, and the net of the draft. Each other value is "Unknown".
 * The hand has no missing items. The sample reference keeps these values on the sample record: a record that the
 * player types with the same text does not get them.
 */
function keyHandRecord(sampleRef, text, heroCards, { isAllIn, net }) {
  return {
    sampleRef,
    text,
    heroCards,
    heroCardKind: null,
    streets: [
      { street: 'preflop', board: isAllIn ? [] : null, actions: isAllIn ? [action('Hero', 'allIn')] : [] },
      ...UNKNOWN_FLOP_TO_RIVER,
    ],
    result: null,
    actual: { net },
    missingItems: [],
  };
}

/** Hand #59: a call of a large river bet with a pair of jacks. The draft gives the net and no amounts. */
const ENDED_HAND_59 = {
  sampleRef: SAMPLE_REF.ENDED_HAND_59,
  text: 'AJo BTN r c / J72 x BTN b c / 5♦ x x / K♠ x BTN b c / BTN AK',
  heroCards: ['A', 'J'],
  heroCardKind: 'o',
  streets: [
    { street: 'preflop', board: [], actions: [action('BTN', 'raiseTo', null), action('Hero', 'call')] },
    {
      street: 'flop',
      board: ['J', '7', '2'],
      pot: null,
      actions: [action('Hero', 'check'), action('BTN', 'bet', null), action('Hero', 'call')],
    },
    { street: 'turn', board: ['5♦'], pot: null, actions: [action('Hero', 'check'), action('BTN', 'check')] },
    {
      street: 'river',
      board: ['K♠'],
      pot: null,
      actions: [action('Hero', 'check'), action('BTN', 'bet', null), action('Hero', 'call')],
    },
  ],
  showdown: {
    players: [
      { actor: 'BTN', cards: ['A', 'K'], handName: 'Pair of Kings', mark: 'winner' },
      { actor: 'Hero', handName: 'Pair of Jacks' },
    ],
    decision: { text: 'BTN wins', outcome: 'lost', note: 'Ranks only' },
  },
  actual: { net: -21000 },
  missingItems: [],
};

/** Hand #85: a call of a large river bet with second pair. The draft gives the net and no amounts. */
const ENDED_HAND_85 = {
  sampleRef: SAMPLE_REF.ENDED_HAND_85,
  text: 'Q9o BTN r c / 9♣5♦2♥ x BTN b c / K♠ x x / 3♦ x BTN b c / BTN AK',
  heroCards: ['Q', '9'],
  heroCardKind: 'o',
  streets: [
    { street: 'preflop', board: [], actions: [action('BTN', 'raiseTo', null), action('Hero', 'call')] },
    {
      street: 'flop',
      board: ['9♣', '5♦', '2♥'],
      pot: null,
      actions: [action('Hero', 'check'), action('BTN', 'bet', null), action('Hero', 'call')],
    },
    { street: 'turn', board: ['K♠'], pot: null, actions: [action('Hero', 'check'), action('BTN', 'check')] },
    {
      street: 'river',
      board: ['3♦'],
      pot: null,
      actions: [action('Hero', 'check'), action('BTN', 'bet', null), action('Hero', 'call')],
    },
  ],
  showdown: {
    players: [
      { actor: 'BTN', cards: ['A', 'K'], handName: 'Pair of Kings', mark: 'winner' },
      { actor: 'Hero', handName: 'Pair of Nines' },
    ],
    decision: { text: 'BTN wins', outcome: 'lost' },
  },
  actual: { net: -48000 },
  missingItems: [],
};

const HANDS_OF_ENDED_TOURNAMENTS = [
  keyHandRecord(SAMPLE_REF.ENDED_HAND_87, 'A♦J♦ ai', ['A♦', 'J♦'], { isAllIn: true, net: -310000 }),
  ENDED_HAND_85,
  keyHandRecord(SAMPLE_REF.ENDED_HAND_81, 'A♣K♣ ai', ['A♣', 'K♣'], { isAllIn: true, net: 298000 }),
  keyHandRecord(SAMPLE_REF.ENDED_HAND_68, 'JJ', ['J', 'J'], { isAllIn: false, net: -38000 }),
  ENDED_HAND_59,
  keyHandRecord(SAMPLE_REF.MAIN_EVENT_HAND_81, 'K♠K♥ ai', ['K♠', 'K♥'], { isAllIn: true, net: -180000 }),
  keyHandRecord(SAMPLE_REF.MAIN_EVENT_HAND_77, 'A♦Q♦ ai', ['A♦', 'Q♦'], { isAllIn: true, net: 325000 }),
];

export const STANDARD_RECORDS = [
  ...HANDS_OF_ENDED_TOURNAMENTS,
  HAND_7,
  HAND_13,
  HAND_20,
  HAND_21_ONE_READING,
  HAND_22,
  HAND_22_COMPLETED,
  HAND_23,
  HAND_26,
  HAND_28_LOST_ALL_IN,
  HAND_29_HERO_NOT_IN,
  EXAMPLE_HAND_3,
  EXAMPLE_HAND_1,
  EXAMPLE_HAND_2,
  DRAFT_26_COMPLETED,
  EARLIER_HAND_21,
  FOLD_WITH_CARDS,
  HOLE_CARDS_ONLY,
  RAISE_ONLY,
  MAIN_OPPONENT_WITH_NO_POSITION,
  MAIN_OPPONENT_WITH_POSITION,
  MAIN_OPPONENT_NOT_SURE,
  CALL_OF_HERO,
  PAST_HAND,
  HAND_15_SIDE_POT,
  HAND_9_TIE,
  HAND_17_RANKS_ONLY,
  HAND_10_FLUSH_POSSIBLE,
  HAND_7_ONE_CARD_UNKNOWN,
];

/**
 * The records of the showdown drafts P08-J to P08-N, of the past hand of P08-I, and of hand 29. In the sample data, the
 * hands #7, #9, #10, #15, and #17 have different records (records.js): the tool "State list" puts these records in
 * their place only for the state of the draft. The context values are those of the drafts. "chips" are the start chips.
 */
export const HAND_DETAIL_STATE_RECORDS = {
  hand15: { recordId: 15, time: '15:46', level: 'L4', position: 'UTG', chips: 18400, text: HAND_15_SIDE_POT.text },
  hand9: { recordId: 9, time: '15:02', level: 'L3', position: 'BTN', chips: 21500, text: HAND_9_TIE.text },
  hand17: { recordId: 17, time: '15:56', level: 'L4', position: 'SB', chips: 18400, text: HAND_17_RANKS_ONLY.text },
  hand10: { recordId: 10, time: '15:14', level: 'L3', position: 'CO', chips: 21500, text: HAND_10_FLUSH_POSSIBLE.text },
  hand7: { recordId: 7, time: '14:52', level: 'L2', position: 'BB', chips: 20000, text: HAND_7_ONE_CARD_UNKNOWN.text, isDraft: true },
  pastHand: { afterRecordId: 12, savedAt: '16:17', level: 'L3', text: PAST_HAND.text, isDraft: true },
  hand29: { recordId: 29, time: '16:20', level: 'L5', position: 'HJ', text: HAND_29_HERO_NOT_IN.text },
  /** Hand 28 is a different example in P08-AC and in P11-P (the current Draft). */
  unsureOpponent28: { recordId: 28, text: MAIN_OPPONENT_NOT_SURE.text },
  currentDraft28: { recordId: 28, text: RAISE_ONLY.text },
};
