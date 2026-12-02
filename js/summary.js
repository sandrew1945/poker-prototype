/**
 * The summary of all tournaments on P02 (basic report, M1-04).
 *
 * Rules:
 * - The summary counts only the ended tournaments with a recorded prize. It
 *   shows the number of ended tournaments that it does not count (R4).
 * - A cash is a tournament with a prize of more than 0 (R3).
 * - ITM% = cashes ÷ counted. FT% = "Final table" or "Winner" ÷ counted.
 *   Winner% = "Winner" ÷ counted. With no counted tournament, they are not known (R11).
 * - The amounts are separate for each currency. The App does not convert a
 *   currency (R12). ROI = net result ÷ Buy-in total; with a Buy-in total of 0, it is not known (R5).
 * - A period selects the tournaments by their date. The default period is all tournaments (R10).
 *
 * All functions are pure.
 */
import { readDate, TOURNAMENT_RESULT } from './tournaments.js';
import { TOURNAMENT_STATUS } from './tournament-status.js';

const PERCENT = 100;
const ROI_DECIMALS_FACTOR = 10;

/**
 * Tells if a tournament is in a period.
 * @param {{ date: string }} tournament - the tournament
 * @param {{ from: string, to: string } | null} period - the period, or null for all tournaments
 * @returns {boolean} true if the date of the tournament is in the period
 */
export function isInPeriod(tournament, period) {
  return period === null || (tournament.date >= period.from && tournament.date <= period.to);
}

/**
 * Reads a period that the player typed (P02-C). The texts are not trusted.
 * @param {string} fromText - the text of "From"
 * @param {string} toText - the text of "To"
 * @returns {{ from: string, to: string } | null} the period, or null if a date is wrong or "From" is after "To"
 */
export function readPeriod(fromText, toText) {
  const from = readDate(fromText);
  const to = readDate(toText);
  return from !== null && to !== null && from <= to ? { from, to } : null;
}

/**
 * Calculates the summary.
 * @param {object[]} tournaments - all the tournaments of the player
 * @param {{ from: string, to: string } | null} period - the period, or null for all tournaments
 * @returns {{ hasEndedTournament: boolean, counted: number, notCounted: number, cashes: number,
 *   itmPercent: number | null, finalTablePercent: number | null, winnerPercent: number | null,
 *   byCurrency: { currency: string, tournaments: number, buyInTotal: number, prizeTotal: number,
 *   net: number, roiPercent: number | null }[] }} the summary; hasEndedTournament is false when the player has no ended tournament (A6)
 */
export function buildSummary(tournaments, period) {
  const ended = tournaments.filter((tournament) => tournament.status === TOURNAMENT_STATUS.ENDED);
  const inPeriod = ended.filter((tournament) => isInPeriod(tournament, period));
  const counted = inPeriod.filter((tournament) => tournament.prize !== null);
  const cashes = counted.filter((tournament) => tournament.prize > 0).length;
  const finalTables = counted.filter((tournament) =>
    [TOURNAMENT_RESULT.FINAL_TABLE, TOURNAMENT_RESULT.WINNER].includes(tournament.result)).length;
  const winners = counted.filter((tournament) => tournament.result === TOURNAMENT_RESULT.WINNER).length;
  return {
    hasEndedTournament: ended.length > 0,
    counted: counted.length,
    notCounted: inPeriod.length - counted.length,
    cashes,
    itmPercent: wholePercent(cashes, counted.length),
    finalTablePercent: wholePercent(finalTables, counted.length),
    winnerPercent: wholePercent(winners, counted.length),
    byCurrency: summarizeCurrencies(counted),
  };
}

/** One group of amounts for each currency. The currency with the most tournaments is first. */
function summarizeCurrencies(counted) {
  const groups = new Map();
  for (const tournament of counted) {
    const group = groups.get(tournament.currency) ?? { currency: tournament.currency, tournaments: 0, buyInTotal: 0, prizeTotal: 0 };
    group.tournaments += 1;
    group.buyInTotal += tournament.buyIns.reduce((total, buyIn) => total + buyIn.amount, 0);
    group.prizeTotal += tournament.prize;
    groups.set(tournament.currency, group);
  }
  return [...groups.values()]
    .map((group) => {
      const net = group.prizeTotal - group.buyInTotal;
      return { ...group, net, roiPercent: roiPercent(net, group.buyInTotal) };
    })
    .sort((first, second) => second.tournaments - first.tournaments || first.currency.localeCompare(second.currency));
}

function wholePercent(part, whole) {
  return whole === 0 ? null : Math.round((part / whole) * PERCENT);
}

/** ROI with one decimal, for example 18.5 (draft P02-A). */
function roiPercent(net, buyInTotal) {
  return buyInTotal === 0 ? null : Math.round((net / buyInTotal) * PERCENT * ROI_DECIMALS_FACTOR) / ROI_DECIMALS_FACTOR;
}
