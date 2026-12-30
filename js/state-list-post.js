/**
 * The states of the pages P18 (Tournament review) and P19 (Result card) for
 * the tool "State list": the 11 states of the drafts P18-tournament-review-v2-1
 * to -6 that apply (P18-K to P18-P replace P18-A, P18-B, P18-C, P18-H, and P18-J) and the
 * 14 states of the drafts P19-result-card-v2-1 to -6 that apply (P19-J to P19-R replace
 * P19-A, P19-B, P19-F, and P19-I) ("Poker PRD Part 3", section 5.3). Each state is data (see
 * state-list.js). A state can also have "postView": the page state of P18 and P19
 * (post-tournament-route.js).
 *
 * The states use the situation "Ended" (the tournament "2026-11-28 MTT NLH").
 * They put an AI result into the tournament: "tournamentSummary" or
 * "postMessage" (post-tournament-ai.js). A request that waits in a listed state
 * waits for one minute, so the Human can compare it with its draft.
 *
 * P18-O, P19-H ("2026-11-20 MTT NLH") and P19-C ("Main Event Day 1") show a
 * different ended tournament with the values of its draft. That tournament
 * becomes the tournament of the session, so that its key hands open P08; the
 * tournament "2026-11-28 MTT NLH" takes its place in the list of P02.
 */
import { AI_REQUEST_STATUS } from './ai-request.js';
import { CONDITION_ID, NETWORK } from './conditions.js';
import { deepCopy, deepFreeze } from './data-utils.js';
import { POST_RESULT_KIND } from './post-tournament-ai.js';
import { messageTextOf } from './post-message.js';
import { COPY_RESULT, resultCardRoute, tournamentReviewRoute } from './post-tournament-route.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { buildRecord, createSessionData, recordFields, SITUATION_ID, withPlaces } from './situations.js';
import { blindsOf, clockTimeOf, findLevel, levelAtTime, levelIdOf, minutesOf } from './structure.js';
import { RECORD_KIND } from './tournament.js';
import { tournamentBasis } from './tournament-facts.js';

/** A request that waits in a listed state waits for one minute (see above). */
const LISTED_WAIT_MS = 60 * 1000;
const ENDED_SESSION = createSessionData(SITUATION_ID.ENDED);
const ENDED = ENDED_SESSION.tournament;
const { postTournament, otherEndedTournaments } = SAMPLE_DATA.part3;
const HAND_68_INDEX = ENDED.records.findIndex((record) => record.id === 68);
const POSITIONS = Object.freeze(['UTG', 'MP', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']);

// ---- AI results ------------------------------------------------------------

function request(status) {
  const isPending = status === AI_REQUEST_STATUS.IN_PROGRESS || status === AI_REQUEST_STATUS.WAITING_NETWORK;
  return { status, waitMs: isPending ? LISTED_WAIT_MS : 0, endsAtMs: null, completedAtMs: isPending ? null : 0 };
}

function waitingEntry(status) {
  return { request: request(status), result: null };
}

/** The saved summary of 23:41 (P18-M). */
function summaryEntry() {
  const { generatedAt } = postTournament.summary;
  return { request: request(AI_REQUEST_STATUS.READY), result: { generatedAt, basis: tournamentBasis(ENDED), rating: null } };
}

/** The saved message of 23:44 (P19-K), or the message with the changes of the player (P19-M). */
function messageEntry({ isEdited = false, status = AI_REQUEST_STATUS.READY } = {}) {
  const { generatedAt, editedText } = postTournament.message;
  const text = isEdited ? editedText : messageTextOf(ENDED);
  return { request: request(status), result: { generatedAt, basis: tournamentBasis(ENDED), rating: null, text, isEdited } };
}

function resultChange(kind, entry) {
  return { path: `tournament.${kind}`, value: entry };
}

/**
 * P18-I and P19-R: the player corrected hand #68 on P08 after the result. The net that the player typed is the net of
 * the draft, so the key hand does not change; the record changed.
 */
const HAND_68_CHANGED = Object.freeze({
  path: `tournament.records.${HAND_68_INDEX}.edits`,
  value: { actions: {}, readings: {}, cards: {}, result: null, net: -38000 },
});

// ---- Other ended tournaments -----------------------------------------------

/** The index of a sample tournament in the list of the past tournaments of the session. */
function pastIndexOf(name) {
  return ENDED_SESSION.pastTournaments.findIndex((candidate) => candidate.name === name);
}

/**
 * The changes that make a different ended tournament the tournament of the session: the tournament "2026-11-28 MTT
 * NLH" takes its place in the list of the past tournaments.
 */
function otherTournamentChanges(tournament, name) {
  return [
    { path: 'tournament', value: tournament },
    { path: `pastTournaments.${pastIndexOf(name)}`, value: deepCopy(ENDED) },
  ];
}

/** The common fields of a different ended tournament, from its entry in the list of P02. */
function endedBase(name) {
  const past = ENDED_SESSION.pastTournaments[pastIndexOf(name)];
  return {
    ...deepCopy(ENDED),
    id: past.id,
    name: past.name,
    date: past.date,
    currency: past.currency,
    buyIns: deepCopy(past.buyIns),
    prize: past.prize,
    result: past.result,
    entries: null,
    placesPaid: null,
    clockStats: null,
    handReviews: {},
    stageReviews: [],
    stageRequest: null,
  };
}

/** "2026-11-20 MTT NLH" (P18-O, P19-H): 17 hands that are not recorded, no chip snapshot, no clock sync. */
function noHandsTournament() {
  const sample = otherEndedTournaments.noHands;
  const structure = deepCopy(SAMPLE_DATA.part1.structure);
  const step = (minutesOf(sample.endTime) - minutesOf(sample.startTime)) / (sample.handCount + 1);
  const records = Array.from({ length: sample.handCount }, (_, index) => {
    const time = clockTimeOf(minutesOf(sample.startTime) + Math.round(step * (index + 1)));
    return buildRecord({ recordId: index + 1, time, position: POSITIONS[index % POSITIONS.length] }, structure, sample.startTime);
  });
  const lastLevel = levelAtTime(structure, sample.startTime, sample.endTime);
  return {
    ...endedBase(sample.name),
    structure,
    startChips: null,
    startTime: sample.startTime,
    endTime: sample.endTime,
    level: lastLevel.id,
    blinds: blindsOf(lastLevel),
    milestones: null,
    chipSnapshots: [],
    ...recordFields(records),
  };
}

/** The structure of "Main Event Day 1": L1 to L19, with the long Level of the sample data. */
function mainEventStructure(sample) {
  const levels = sample.levels.map((blinds, index) => {
    const id = levelIdOf(index + 1);
    return id === sample.longLevel.levelId ? { id, ...blinds, minutes: sample.longLevel.minutes } : { id, ...blinds };
  });
  return { levelMinutes: SAMPLE_DATA.part1.structure.levelMinutes, levels, breaks: sample.breakAfterLevelIds.map((afterLevelId) => ({ afterLevelId, minutes: 15 })) };
}

/** The other recorded hands of "Main Event Day 1": no all-in and no known net, so they are not key hands. */
const MAIN_EVENT_HANDS = Object.freeze([3, 8, 12, 17, 21, 26, 30, 34, 39, 43, 47, 56, 60, 64, 68, 72, 85, 88]);
const MAIN_EVENT_TEXTS = Object.freeze(['T9s r BB c / 862 x b BB f', 'AJo r BTN c / J74 b BTN f', '77 BTN r c / Q53 x x']);

/** "Main Event Day 1" (P19-C): the values of the draft (POKER-22). Entries and the close of the registration are unknown. */
function mainEventTournament() {
  const sample = otherEndedTournaments.mainEvent;
  const structure = mainEventStructure(sample);
  const keyHands = new Map(sample.keyHands.map((hand) => [hand.recordId, hand]));
  const anchors = [
    { recordId: 1, time: '12:05' },
    ...[...sample.keyHands].sort((first, second) => first.recordId - second.recordId),
    { recordId: sample.handCount, time: '22:39' },
  ];
  const records = Array.from({ length: sample.handCount }, (_, index) => {
    const recordId = index + 1;
    const usual = { recordId, time: timeOf(anchors, recordId), position: POSITIONS[index % POSITIONS.length] };
    const example = MAIN_EVENT_HANDS.includes(recordId)
      ? { kind: RECORD_KIND.HAND, text: MAIN_EVENT_TEXTS[recordId % MAIN_EVENT_TEXTS.length] }
      : {};
    const keyHand = keyHands.has(recordId) ? { ...keyHands.get(recordId), kind: RECORD_KIND.HAND } : {};
    return buildRecord({ ...usual, ...example, ...keyHand }, structure, sample.startTime);
  });
  const lastLevel = structure.levels.at(-1);
  return {
    ...endedBase(sample.name),
    structure,
    structureSource: { kind: 'sheet', copiedFromName: null, copiedFromDate: null },
    isStructureChanged: false,
    startChips: sample.startChips,
    startTime: sample.startTime,
    endTime: sample.endTime,
    level: lastLevel.id,
    blinds: blindsOf(lastLevel),
    milestones: {
      registrationClosesAfter: null,
      registrationClosedAt: null,
      isRegistrationAuto: false,
      inTheMoneyAt: sample.itmAt,
      inTheMoneyLevelId: sample.itmLevelId,
      isInTheMoneyEstimated: false,
      inTheMoneySaved: { time: sample.itmAt, bigBlind: findLevel(structure, sample.itmLevelId).bigBlind },
    },
    chipSnapshots: withPlaces(deepCopy(sample.chipSnapshots), records),
    ...recordFields(records),
  };
}

/** The time of a record between two anchors, in the order of the hands. */
function timeOf(anchors, recordId) {
  const upperIndex = anchors.findIndex((anchor) => anchor.recordId >= recordId);
  const upper = anchors[upperIndex];
  const lower = anchors[Math.max(upperIndex - 1, 0)];
  if (upper.recordId === lower.recordId) {
    return upper.time;
  }
  const share = (recordId - lower.recordId) / (upper.recordId - lower.recordId);
  return clockTimeOf(Math.round(minutesOf(lower.time) + share * (minutesOf(upper.time) - minutesOf(lower.time))));
}

// ---- States ----------------------------------------------------------------

const NO_HANDS = noHandsTournament();
const MAIN_EVENT = mainEventTournament();
const NO_HANDS_CHANGES = otherTournamentChanges(NO_HANDS, otherEndedTournaments.noHands.name);
/** P18-N and P19-P: the player tapped "Skip" on the end panel, so the result and the prize are not recorded (O17). */
const SKIPPED_CHANGES = Object.freeze([{ path: 'tournament.result', value: null }, { path: 'tournament.prize', value: null }]);
const NETWORK_OFF = Object.freeze({ [CONDITION_ID.NETWORK]: NETWORK.OFF });

function postState(stateId, name, route, { conditions = {}, changes = [], postView = null } = {}) {
  return { stateId, name, group: stateId.slice(0, 3), route, situationId: SITUATION_ID.ENDED, conditions, changes, postView };
}

const P18_ENDED = tournamentReviewRoute(ENDED.id);
const P19_ENDED = resultCardRoute(ENDED.id);
const summaryChange = (entry) => resultChange(POST_RESULT_KIND.SUMMARY, entry);
const messageChange = (entry) => resultChange(POST_RESULT_KIND.MESSAGE, entry);

export const POST_TOURNAMENT_STATES = deepFreeze([
  postState('P18-K', 'Data, upper part', P18_ENDED),
  postState('P18-L', 'Data, lower part: before the request', P18_ENDED, { postView: { scrollTo: 'clockSync' } }),
  postState('P18-D', 'Wait for the AI summary', P18_ENDED, { changes: [summaryChange(waitingEntry(AI_REQUEST_STATUS.IN_PROGRESS))] }),
  postState('P18-M', 'AI summary', P18_ENDED, { changes: [summaryChange(summaryEntry())] }),
  postState('P18-E', 'Timed out', P18_ENDED, { changes: [summaryChange(waitingEntry(AI_REQUEST_STATUS.TIMED_OUT))] }),
  postState('P18-F', 'Failure', P18_ENDED, { changes: [summaryChange(waitingEntry(AI_REQUEST_STATUS.FAILED))] }),
  postState('P18-G', 'No network, after the request', P18_ENDED, {
    conditions: NETWORK_OFF,
    changes: [summaryChange(waitingEntry(AI_REQUEST_STATUS.WAITING_NETWORK))],
  }),
  postState('P18-N', 'After "Skip": the result is unknown', P18_ENDED, { changes: SKIPPED_CHANGES }),
  postState('P18-O', 'No hands to analyze', tournamentReviewRoute(NO_HANDS.id), { changes: NO_HANDS_CHANGES }),
  postState('P18-I', 'Record changed', P18_ENDED, { changes: [summaryChange(summaryEntry()), HAND_68_CHANGED] }),
  postState('P18-P', 'Saved stage review', tournamentReviewRoute(ENDED.id, ENDED.stageReviews[0].id)),
  postState('P19-J', 'Result card, before the request', P19_ENDED),
  postState('P19-C', 'Card with unknown entries and one milestone', resultCardRoute(MAIN_EVENT.id), {
    changes: otherTournamentChanges(MAIN_EVENT, otherEndedTournaments.mainEvent.name),
  }),
  postState('P19-P', 'After "Skip": the result is unknown', P19_ENDED, { changes: SKIPPED_CHANGES }),
  postState('P19-D', 'Wait for the message', P19_ENDED, { changes: [messageChange(waitingEntry(AI_REQUEST_STATUS.IN_PROGRESS))] }),
  postState('P19-K', 'Message', P19_ENDED, { changes: [messageChange(messageEntry())] }),
  postState('P19-M', 'Message with the changes of the player', P19_ENDED, { changes: [messageChange(messageEntry({ isEdited: true }))] }),
  postState('P19-N', 'The message is copied', P19_ENDED, {
    changes: [messageChange(messageEntry({ isEdited: true }))],
    postView: { copyResult: COPY_RESULT.COPIED },
  }),
  postState('P19-O', 'Question: "Replace your text?"', P19_ENDED, {
    changes: [messageChange(messageEntry({ isEdited: true }))],
    postView: { isReplaceOpen: true },
  }),
  postState('P19-E', 'Timed out', P19_ENDED, { changes: [messageChange(waitingEntry(AI_REQUEST_STATUS.TIMED_OUT))] }),
  postState('P19-L', 'Failure of the first message', P19_ENDED, { changes: [messageChange(waitingEntry(AI_REQUEST_STATUS.FAILED))] }),
  postState('P19-Q', 'Failure of a new message: the text stays', P19_ENDED, {
    changes: [messageChange(messageEntry({ isEdited: true, status: AI_REQUEST_STATUS.FAILED }))],
  }),
  postState('P19-G', 'No network, after the request', P19_ENDED, {
    conditions: NETWORK_OFF,
    changes: [messageChange(waitingEntry(AI_REQUEST_STATUS.WAITING_NETWORK))],
  }),
  postState('P19-H', 'Not sufficient data for a message', resultCardRoute(NO_HANDS.id), { changes: NO_HANDS_CHANGES }),
  postState('P19-R', 'Record changed', P19_ENDED, { changes: [messageChange(messageEntry()), HAND_68_CHANGED] }),
]);
