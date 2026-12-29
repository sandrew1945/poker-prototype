/**
 * The sample data of the friends and of the chat: the pages P13 (Friends) and
 * P14 (Chat) of "Poker PRD Part 3".
 *
 * Sources: the drafts P13-friends-v2-1 to -6 and P14-chat-v2-1 to -3 (section
 * 5.3 of Part 3), and the file "POKER-22-draft-details.txt" of the card
 * POKER-22. The prototype has no chat server and no second user: the friends,
 * their messages, and their hand cards are sample data. The nicknames of the
 * friends, of the friend request, and of the search are in part3.js.
 *
 * A message of a chat is { from, time, text?, card?, status?, dateLabel? }:
 * - from: "friend" or "me".
 * - time: the clock time "HH:MM". dateLabel: the day of an earlier message, for example "Nov 27".
 * - text: the text of a text message. card: the key of a hand card in HAND_CARDS.
 * - status: the state of an own message: "sent", "queued", or "notSent" (M7-02-R4).
 *
 * Choices where the drafts do not agree (card POKER-34):
 * - P13-A gives the last message of Mika as "I like the turn bet. Why no bet on the river?" at 16:20 with 2 unread
 *   messages. P14-A gives a different chat. The chat of the sample data ends with the message of P13-A. The tool
 *   "State list" puts the chats of P14-A, P14-B, P14-C, and P14-I in their place for these states.
 * - P14-B gives the card of Mika at 16:24, after the last message of P13-A. The chat of the sample data starts with
 *   this card at 16:10, so the player can open the card of a friend with no tool (review 1 of POKER-34, F1).
 * - P13-A gives the last message of Leo88 as "You: Hand #15 · UTG · L4". In the sample records, #15 is not
 *   recorded (records.js). The card of hand 15 uses the record of the drafts P08-J and P08-L at the time of the send
 *   (standard-records.js, HAND_DETAIL_STATE_RECORDS.hand15).
 */
import { HAND_DETAIL_STATE_RECORDS } from './standard-records.js';

function friendText(time, text) {
  return { from: 'friend', time, text };
}

function ownText(time, text, status = 'sent') {
  return { from: 'me', time, text, status };
}

function ownCard(time, card, status = 'sent') {
  return { from: 'me', time, card, status };
}

function friendCard(time, card) {
  return { from: 'friend', time, card };
}

/**
 * The hand cards of the chats. An own card is a copy of a record of the sample tournament at the time of the
 * send (M7-03-R9): "recordId" is the internal number of the record, and "recordAtSend" gives the values of the record
 * at that time when they differ from the record now. A card of a friend is the hand of the friend (M7-04-R7).
 */
const HAND_CARDS = {
  /** Hand 19 (example hand 3), sent to Mika at 16:19 (P14-A). */
  hand19: { kind: 'own', recordId: 19, isTournamentNameShown: true },
  /** Hand 19 with the field "Tournament name and date" hidden (P14-C, M7-04-R6). */
  hand19NoName: { kind: 'own', recordId: 19, isTournamentNameShown: false },
  /** Hand 20 "To parse": the card waits for the parse (P14-A, M7-04-R9). The sample data have no parse of this text. */
  hand20: { kind: 'own', recordId: 20, isTournamentNameShown: true, recordAtSend: { kind: 'hand', text: 'A? r BB c / K72 x' } },
  /** Hand 15, sent to Leo88 at 15:50 (P13-A): the side pot of the drafts P08-J and P08-L. */
  hand15: {
    kind: 'own',
    recordId: 15,
    isTournamentNameShown: true,
    recordAtSend: {
      kind: 'hand',
      text: HAND_DETAIL_STATE_RECORDS.hand15.text,
      time: HAND_DETAIL_STATE_RECORDS.hand15.time,
      level: HAND_DETAIL_STATE_RECORDS.hand15.level,
      blinds: { smallBlind: 150, bigBlind: 300, ante: 300 },
      heroPosition: HAND_DETAIL_STATE_RECORDS.hand15.position,
      chips: HAND_DETAIL_STATE_RECORDS.hand15.chips,
    },
  },
  /**
   * The hand of Mika (P14-B, P14-E, P14-G to P14-I, and the chat of the friend list): QQ with no suits, all-in
   * pre-flop, the board is not known, and Mika lost. "Hero" on this card is Mika (POKER-22, F37).
   */
  mikaQueens: {
    kind: 'friend',
    tournamentName: 'City Open Day 1',
    context: { level: 'L5', blinds: { smallBlind: 200, bigBlind: 400, ante: 400 }, heroPosition: 'MP2', playerCount: 9, chips: 14000 },
    stage: { counts: { playersLeft: 212, entries: 530, averageStack: 25000, syncedAt: '15:40' }, milestones: [] },
    standard: {
      heroCards: ['Q', 'Q'],
      heroCardKind: null,
      streets: [
        {
          street: 'preflop',
          board: [],
          actions: [{ actor: 'Hero', type: 'allIn', chips: 14000 }, { actor: 'BTN', type: 'call', chips: 14000 }],
        },
        { street: 'flop', board: null, actions: [] },
        { street: 'turn', board: null, actions: [] },
        { street: 'river', board: null, actions: [] },
      ],
      result: 'Hero lost',
      actual: { net: -14000 },
      missingItems: [],
    },
  },
};

/**
 * The messages of Mika that end with the last message of P13-A (16:20, 2 unread). The chat starts with the card of
 * Mika of P14-B, so "View full record" of a card of a friend opens from the chat (P14-E, M7-04-R7). The messages
 * show in the order of the time (M7-02-R3), so the card has a time before the messages of P13-A.
 */
const MIKA_LIST_CHAT = [
  friendText('16:10', 'I lost a big one. Look:'),
  friendCard('16:10', 'mikaQueens'),
  friendText('16:18', 'How did you play that AK?'),
  ownCard('16:19', 'hand19'),
  ownText('16:20', 'Should I bet the river?'),
  friendText('16:20', 'I like the turn bet. Why no bet on the river?'),
];

/** The messages of the friend card of Mika (P14-B, P14-E, P14-G, P14-H). */
const MIKA_CARD_CHAT = [friendText('16:24', 'I lost a big one. Look:'), friendCard('16:24', 'mikaQueens')];

/** The chats of the drafts of P14. The tool "State list" uses them. */
const CHAT_SETS = {
  /** P14-A: text and hand cards, with the queued card of hand 20. */
  textAndCards: [
    friendText('16:18', 'How did you play that AK?'),
    ownCard('16:19', 'hand19'),
    ownText('16:20', 'Should I bet the river?'),
    friendText('16:21', 'A small bet for value is OK.'),
    ownCard('16:22', 'hand20', 'queued'),
  ],
  /** P14-C: no network; a message that was not sent and a queued message. */
  noNetwork: [
    ownCard('16:19', 'hand19NoName'),
    friendText('16:21', 'Nice hand. How much on the turn?'),
    ownText('16:22', '3,000 into 5,400.', 'notSent'),
    ownText('16:23', 'He called very fast.', 'queued'),
  ],
  /** P14-B, P14-E, P14-G, P14-H: the card of a friend. */
  friendCard: MIKA_CARD_CHAT,
  /** P14-I: the chat after the tournament (no tournament in progress). */
  afterTournament: [
    ...MIKA_CARD_CHAT,
    ownText('16:40', 'Bad luck. QQ is a good hand there.'),
    friendText('16:41', 'Thanks. Good luck in the next one.'),
  ],
};

export const SOCIAL = {
  handCards: HAND_CARDS,
  /** The chat of each friend of part3.js, by nickname. */
  chats: {
    Mika: MIKA_LIST_CHAT,
    Leo88: [ownCard('15:50', 'hand15')],
    Ana_R: [friendText('15:05', 'See you at the break')],
    TomK: [{ ...friendText('21:40', 'Good luck today'), dateLabel: 'Nov 27' }],
  },
  chatSets: CHAT_SETS,
  /** The unsent text of P14-C (M7-02-R10). */
  unsentText: 'I think the river ch',
  /** The time of the requests and of the block: the drafts give no time. */
  requestTime: '16:12',
  /** Dan77 was a friend before the block (P13-O: "After Unblock, you are friends again as before."). */
  blockedRelation: 'friend',
  /**
   * The sample share links of P15 and P17 (POKER-22: "Share link made at 16:21: share.example/h/7Fq2x9"). The link of
   * hand 10 (P17-C) is an example of the prototype: the draft gives no address and no time.
   */
  shareLinks: {
    hand19: { id: '7Fq2x9', madeAt: '16:21' },
    hand10: { id: 'Kp4Wz2', madeAt: '16:25' },
  },
  /** The sample link of "Make invite link and share" (P13-K). The address is an example. */
  inviteLink: 'share.example/f/4Tx8Lm',
  /** The lock screen of P13-P: the clock, the date, and three system notifications (M7-08-R11). */
  lockScreen: {
    time: '16:21',
    date: 'Saturday, November 28',
    notifications: [
      { nickname: 'Mika', kind: 'hand', age: 'now' },
      { nickname: 'Mika', kind: 'message', age: '1 min' },
      { nickname: 'RiverKid', kind: 'request', age: '9 min' },
    ],
  },
};
