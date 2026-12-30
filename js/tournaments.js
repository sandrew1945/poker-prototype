/**
 * The tournaments of the player: the list of P02 and the data of P03. The
 * session data keep one tournament with all its data in "tournament" (the
 * pages P06 to P10 use it) and the other tournaments in "pastTournaments".
 * An ended sample tournament has no records in the prototype. It has
 * "handCount" in their place.
 *
 * Sources: "Poker PRD Part 1", M1-01 (new tournament, end, open again,
 * delete), M1-02 (Buy-ins and the currency), M1-03 (prize and result), and
 * Part 2, M5-01-R14 (the starting chips are the first chip snapshot).
 * All functions are pure.
 */
import { readTypedAmount, readTypedWholeNumber } from './amount.js';
import { DEFAULT_STRUCTURE_LOG_TEXT } from './change-log.js';
import { notSyncedClock } from './clock.js';
import { deepCopy } from './data-utils.js';
import { ANTE_TYPE, DEFAULT_ANTE_TYPE } from './forced-bets.js';
import { withInputAsDraft } from './quick-input.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { blindsOf } from './structure.js';
import { changeAnteType } from './structure-edit.js';
import { TOURNAMENT_STATUS } from './tournament-status.js';

/** The results of a tournament (M1-03-R7). The value is also the English text of the drafts. */
export const TOURNAMENT_RESULT = Object.freeze({
  NO_FINAL_TABLE: 'No final table',
  FINAL_TABLE: 'Final table',
  WINNER: 'Winner',
});

/** The results in the order of the draft P03-M. */
export const TOURNAMENT_RESULTS = Object.freeze(Object.values(TOURNAMENT_RESULT));

/** The parameter of the route of P03 for a new tournament (P03-A): "#/P03/new". */
export const NEW_TOURNAMENT_PARAM = 'new';

/** The game of each tournament of the first Beta (M1-01-R1). */
export const GAME = 'NLH MTT';

/** The currencies of the drafts (P1-Q27: the list is an example). */
export const CURRENCIES = SAMPLE_DATA.part1.currencies;

/** The currency of the first tournament: the first currency of the list (P1-Q27 has no decision). */
export const FIRST_CURRENCY = CURRENCIES[0];

/** The maximum length of a typed name. */
export const MAX_NAME_LENGTH = 60;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_AMOUNT = 999_999_999;
const DEFAULT_SEAT_COUNT = 9;

// ---- The list of the tournaments --------------------------------------------

/**
 * Gives all the tournaments of the session.
 * @param {object | null} data - the session data
 * @returns {object[]} the tournament of "tournament" first, then the others
 */
export function allTournaments(data) {
  if (!data) {
    return [];
  }
  const past = Array.isArray(data.pastTournaments) ? data.pastTournaments : [];
  return data.tournament ? [data.tournament, ...past] : [...past];
}

/**
 * Finds a tournament by its ID. Without an ID, it gives the tournament of "tournament".
 * @param {object | null} data - the session data
 * @param {string | null} tournamentId - the ID, or null
 * @returns {object | null} the tournament, or null
 */
export function findTournament(data, tournamentId) {
  if (tournamentId === null || tournamentId === undefined) {
    return data ? data.tournament ?? null : null;
  }
  return allTournaments(data).find((candidate) => candidate.id === tournamentId) ?? null;
}

/**
 * Tells if a tournament is in progress.
 * @param {object} tournament - the tournament
 * @returns {boolean} true if it is in progress
 */
export function isInProgress(tournament) {
  return tournament.status === TOURNAMENT_STATUS.IN_PROGRESS;
}

/**
 * Gives the ended tournaments, the newest first (M1-01-R8).
 * @param {object | null} data - the session data
 * @returns {object[]} the ended tournaments
 */
export function endedTournaments(data) {
  return sortByDate(allTournaments(data).filter((tournament) => !isInProgress(tournament)));
}

/**
 * Sorts tournaments by date, the newest first. Tournaments with the same date keep their order.
 * @param {object[]} tournaments - the tournaments
 * @returns {object[]} a new sorted list
 */
export function sortByDate(tournaments) {
  return [...tournaments].sort((first, second) => second.date.localeCompare(first.date));
}

// ---- Values of one tournament ------------------------------------------------

/**
 * Gives the number of hands (M1-04-R1): the records, with the hands that are not recorded (P2-Q48).
 * @param {object} tournament - the tournament
 * @returns {number} the number; a sample tournament of the list with no records has its own number (handCount)
 */
export function handCountOf(tournament) {
  if (Array.isArray(tournament.records)) {
    return tournament.records.length;
  }
  return Number.isInteger(tournament.handCount) ? tournament.handCount : 0;
}

/**
 * Gives the Buy-in total (M1-02-R4).
 * @param {object} tournament - the tournament
 * @returns {number | null} the total, or null if no Buy-in is recorded
 */
export function buyInTotalOf(tournament) {
  const buyIns = Array.isArray(tournament.buyIns) ? tournament.buyIns : [];
  return buyIns.length === 0 ? null : buyIns.reduce((total, buyIn) => total + buyIn.amount, 0);
}

/**
 * Gives the net result: the prize minus the Buy-in total (M1-04-R2). The App
 * does not use 0 for a prize that is not recorded (M1-03-R4).
 * @param {object} tournament - the tournament
 * @returns {number | null} the net result, or null if the prize is not recorded
 */
export function netResultOf(tournament) {
  return tournament.prize === null ? null : tournament.prize - (buyInTotalOf(tournament) ?? 0);
}

/**
 * Gives the BB of the first Level: the starting chips show with it, for example "20,000 (200BB)".
 * @param {object} tournament - the tournament
 * @returns {number | null} the BB, or null if the tournament has no structure
 */
export function firstBigBlindOf(tournament) {
  const levels = tournament.structure && Array.isArray(tournament.structure.levels) ? tournament.structure.levels : [];
  return levels.length > 0 ? levels[0].bigBlind : null;
}

/**
 * Gives the currency of a new tournament: the currency of the newest tournament (M1-02-R7).
 * @param {object | null} data - the session data
 * @returns {string} the currency
 */
export function defaultCurrency(data) {
  const [newest] = sortByDate(allTournaments(data));
  return newest ? newest.currency : FIRST_CURRENCY;
}

/**
 * Gives the default name of a new tournament: the date, "MTT", and "NLH" (M1-01-R2, P1-Q15).
 * @param {string} date - the date, for example "2026-11-28"
 * @returns {string} for example "2026-11-28 MTT NLH"
 */
export function defaultTournamentName(date) {
  return `${date} MTT NLH`;
}

/**
 * Gives the date of a time stamp on the phone, for example "2026-11-28".
 * @param {number} timeMs - the time stamp
 * @returns {string} the local date
 */
export function dateOfTime(timeMs) {
  const date = new Date(timeMs);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

// ---- Typed values --------------------------------------------------------------

/**
 * Reads a date that the player typed. The text is not trusted.
 * @param {string} text - the text, for example "2026-11-28"
 * @returns {string | null} the date, or null if the text is not a date of the calendar
 */
export function readDate(text) {
  const match = DATE_PATTERN.exec(String(text ?? '').trim());
  if (!match) {
    return null;
  }
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const isReal = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return isReal ? match[0] : null;
}

/**
 * Reads an amount of money that the player typed: a number of 0 or more (M1-02-R3, A5).
 * @param {string} text - the text, for example "500" or "1,250.50"
 * @returns {{ isEmpty: boolean, isValid: boolean, value: number | null }} the value; null for an empty or a wrong text
 */
export function readMoney(text) {
  const typed = readTypedAmount(text);
  if (!typed.isValid || typed.isEmpty) {
    return typed;
  }
  const isValid = typed.value <= MAX_AMOUNT;
  return { isEmpty: false, isValid, value: isValid ? Math.round(typed.value * 100) / 100 : null };
}

/**
 * Reads the starting chips that the player typed: a whole number of 1 or more (M1-01-R15).
 * @param {string} text - the text, for example "20000" or "20,000"
 * @returns {{ isEmpty: boolean, isValid: boolean, value: number | null }} the value; null for an empty or a wrong text
 */
export function readStartChips(text) {
  if (String(text ?? '').trim() === '') {
    return { isEmpty: true, isValid: true, value: null };
  }
  const value = readTypedWholeNumber(text);
  const isValid = value !== null && value > 0 && value <= MAX_AMOUNT;
  return { isEmpty: false, isValid, value: isValid ? value : null };
}

/**
 * Reads the form of a new tournament (P03-A) or of the edit (P03-N). An empty
 * name or date gets the default value (M1-01-R2). The texts are not trusted.
 * @param {{ name: string, date: string, currency: string, startChips: string, buyIn?: string, anteType?: string }} form -
 *   the typed texts and the type of the Ante
 * @param {string} today - the date of today, for example "2026-11-28"
 * @returns {{ errors: string[], values: { name: string, date: string, currency: string,
 *   startChips: number | null, buyIn: number | null, anteType: string } }} the IDs of the fields with an error, and the values
 */
export function readTournamentForm(form, today) {
  const errors = [];
  const dateText = String(form.date ?? '').trim();
  const date = dateText === '' ? today : readDate(dateText);
  if (date === null) {
    errors.push('date');
  }
  const startChips = readStartChips(form.startChips);
  if (!startChips.isValid) {
    errors.push('startChips');
  }
  const buyIn = readMoney(form.buyIn ?? '');
  if (!buyIn.isValid) {
    errors.push('buyIn');
  }
  const typedName = String(form.name ?? '').trim().slice(0, MAX_NAME_LENGTH);
  const values = {
    name: typedName === '' ? defaultTournamentName(date ?? today) : typedName,
    date: date ?? today,
    currency: CURRENCIES.includes(form.currency) ? form.currency : FIRST_CURRENCY,
    startChips: startChips.value,
    buyIn: buyIn.value,
    anteType: Object.values(ANTE_TYPE).includes(form.anteType) ? form.anteType : DEFAULT_ANTE_TYPE,
  };
  return { errors, values };
}

// ---- New tournament, end, open again ------------------------------------------

/**
 * Makes a new tournament in progress (M1-01-R3). It has the default structure
 * (M2-04), the clock is not synced, and the table is not set (draft SB-2).
 * The starting chips make the first chip snapshot (M1-01-R15, M5-01-R14).
 * @param {{ id: string, name: string, date: string, currency: string, buyIn: number | null,
 *   startChips: number | null, startTime: string }} spec - the values of the form and the time of the start
 * @returns {object} the tournament
 */
export function createTournament({ id, name, date, currency, buyIn, startChips, startTime }) {
  const structure = deepCopy(SAMPLE_DATA.part1.structure);
  const created = {
    ...notStartedFields(structure),
    id,
    name,
    date,
    game: GAME,
    currency,
    buyIns: buyIn === null ? [] : [{ time: startTime, amount: buyIn }],
    startTime,
    entries: null,
    placesPaid: null,
    status: TOURNAMENT_STATUS.IN_PROGRESS,
    result: null,
    prize: null,
    endTime: null,
    changeLog: [{ time: startTime, text: DEFAULT_STRUCTURE_LOG_TEXT, mark: null }],
  };
  return withStartChips(created, startChips);
}

/**
 * Ends a tournament (M1-01-R5, M1-03-R2, R7). A text of the current hand becomes a Draft first (M1-01-R23).
 * @param {object} tournament - the tournament
 * @param {{ prize: number | null, result: string | null, time: string }} end - the prize and the result (null: not
 *   recorded, after "Skip"), and the time
 * @returns {object} the ended tournament
 */
export function endTournament(tournament, { prize, result, time }) {
  return {
    ...(Array.isArray(tournament.records) ? withInputAsDraft(tournament) : tournament),
    status: TOURNAMENT_STATUS.ENDED,
    prize,
    result: TOURNAMENT_RESULTS.includes(result) ? result : null,
    endTime: time,
    cardKeysRecordId: null,
  };
}

/**
 * Opens an ended tournament again: it is in progress, and its data do not change (M1-01-R5, A6).
 * An ended sample tournament gets the fields that the on-site pages use.
 * @param {object} tournament - the ended tournament
 * @returns {object} the tournament in progress
 */
export function reopenTournament(tournament) {
  return { ...withOnSiteFields(tournament), status: TOURNAMENT_STATUS.IN_PROGRESS, endTime: null };
}

/**
 * Makes a tournament the tournament of "tournament", so the pages P06 to P10 use it.
 * The tournament that was there goes to the list of the other tournaments.
 * @param {object} data - the session data
 * @param {object} tournament - the tournament, with its new values
 * @returns {object} the new session data
 */
export function makeCurrent(data, tournament) {
  const others = allTournaments(data).filter((candidate) => candidate.id !== tournament.id);
  return { ...data, tournament, pastTournaments: others };
}

/**
 * Puts the new values of a tournament in the session data, in its place.
 * @param {object} data - the session data
 * @param {object} tournament - the tournament with its new values
 * @returns {object} the new session data
 */
export function replaceTournament(data, tournament) {
  if (data.tournament && data.tournament.id === tournament.id) {
    return { ...data, tournament };
  }
  const pastTournaments = data.pastTournaments.map((candidate) => (candidate.id === tournament.id ? tournament : candidate));
  return { ...data, pastTournaments };
}

/**
 * Deletes a tournament and all its data (M1-01-R13).
 * @param {object} data - the session data
 * @param {string} tournamentId - the ID of the tournament
 * @returns {object} the new session data
 */
export function deleteTournament(data, tournamentId) {
  const tournament = data.tournament && data.tournament.id === tournamentId ? null : data.tournament;
  const pastTournaments = data.pastTournaments.filter((candidate) => candidate.id !== tournamentId);
  return { ...data, tournament, pastTournaments };
}

// ---- Changes on P03 ----------------------------------------------------------

/**
 * Changes the name, the date, the currency, the starting chips, and the type of the Ante (P03-N; M1-01-R9, R15, R20,
 * M1-02-R7). A change of the currency does not convert the amounts. A new type of the Ante applies to the later hands.
 * @param {object} tournament - the tournament
 * @param {{ name: string, date: string, currency: string, startChips: number | null, anteType: string }} values - the new values
 * @returns {object} the changed tournament
 */
export function changeDetails(tournament, { name, date, currency, startChips, anteType }) {
  return withStartChips(changeAnteType({ ...tournament, name, date, currency }, anteType), startChips);
}

/**
 * Adds a Buy-in (M1-02-R2, R3).
 * @param {object} tournament - the tournament
 * @param {{ amount: number, time: string }} buyIn - the amount and the time of the record
 * @returns {object} the changed tournament
 */
export function addBuyIn(tournament, { amount, time }) {
  return { ...tournament, buyIns: [...tournament.buyIns, { time, amount }] };
}

/**
 * Changes the amount of a Buy-in (P03-D). The time of the record stays.
 * @param {object} tournament - the tournament
 * @param {number} index - the index of the Buy-in
 * @param {number} amount - the new amount
 * @returns {object} the changed tournament; the same tournament if the Buy-in does not exist
 */
export function changeBuyIn(tournament, index, amount) {
  if (!tournament.buyIns[index]) {
    return tournament;
  }
  return { ...tournament, buyIns: tournament.buyIns.map((buyIn, position) => (position === index ? { ...buyIn, amount } : buyIn)) };
}

/**
 * Deletes a Buy-in. The delete has no confirmation (P1-Q32).
 * @param {object} tournament - the tournament
 * @param {number} index - the index of the Buy-in
 * @returns {object} the changed tournament
 */
export function removeBuyIn(tournament, index) {
  return { ...tournament, buyIns: tournament.buyIns.filter((_, position) => position !== index) };
}

/**
 * Changes the prize and the result after the end, or the prize during the tournament (M1-03-R3, R7).
 * @param {object} tournament - the tournament
 * @param {{ prize: number | null, result?: string }} values - the prize (null: not recorded) and the result
 * @returns {object} the changed tournament
 */
export function changePrize(tournament, { prize, result }) {
  const changed = { ...tournament, prize };
  return TOURNAMENT_RESULTS.includes(result) ? { ...changed, result } : changed;
}

// ---- Helpers -------------------------------------------------------------------

/** The fields of the on-site pages for a tournament before the start (draft SB-2). */
function notStartedFields(structure) {
  const firstLevel = structure.levels[0];
  return {
    structure,
    clock: notSyncedClock(),
    table: { isSet: false, isPositionToCalibrate: false, seatCount: DEFAULT_SEAT_COUNT, heroSeat: null, buttonSeat: null, sitOutSeats: [] },
    level: firstLevel.id,
    blinds: blindsOf(firstLevel),
    heroPosition: null,
    anteType: DEFAULT_ANTE_TYPE,
    chipSnapshots: [],
    currentRecordId: 1,
    nextRecordId: 2,
    records: [],
    playerCount: DEFAULT_SEAT_COUNT,
    currentInput: null,
    lastFold: null,
    cardKeysRecordId: null,
    closedZeroBalanceId: null,
    structureSource: { kind: 'default', copiedFromName: null, copiedFromDate: null },
    isStructureChanged: false,
    changeLog: [],
    milestones: null,
    clockStats: null,
  };
}

/**
 * An ended sample tournament gets the fields of a tournament before the start that it does not have: one sample has records
 * but no table, and the other samples have no records.
 */
function withOnSiteFields(tournament) {
  if (Array.isArray(tournament.records)) {
    return { ...notStartedFields(tournament.structure), ...tournament };
  }
  const { handCount, ...values } = tournament;
  return withStartChips({ ...notStartedFields(deepCopy(SAMPLE_DATA.part1.structure)), ...values }, values.startChips ?? null);
}

/**
 * Sets the starting chips. In a tournament with chip snapshots, they are the
 * first snapshot "Starting chips" (M5-01-R14). Without starting chips, the
 * App uses the later snapshots (P1-Q30).
 */
function withStartChips(tournament, startChips) {
  if (!Array.isArray(tournament.chipSnapshots)) {
    return { ...tournament, startChips };
  }
  const others = tournament.chipSnapshots.filter((snapshot) => !snapshot.isStartingChips);
  const snapshots = startChips === null ? others : [startingSnapshot(tournament, startChips), ...others];
  return { ...tournament, startChips, chipSnapshots: snapshots };
}

function startingSnapshot(tournament, chips) {
  const firstLevel = tournament.structure.levels[0];
  return { time: tournament.startTime, levelId: firstLevel.id, chips, isStartingChips: true, afterRecordId: null };
}
