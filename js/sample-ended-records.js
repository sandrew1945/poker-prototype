/**
 * The records of the sample ended tournament "2026-11-28 MTT NLH". The AI texts of its drafts (P18-M, P19-K) name hands
 * and values of these records. After a change of the records, a new AI result must use only the records of now
 * (M6-04-R10, M6-07-R3), so the texts of the drafts do not apply to it. All functions are pure.
 */
import { createSessionData, SITUATION_ID } from './situations.js';
import { isSampleEndedTournament, tournamentBasis } from './tournament-facts.js';

const SAMPLE_RECORDS_KEY = recordsKeyOf(tournamentBasis(createSessionData(SITUATION_ID.ENDED).tournament));

/**
 * Tells if the texts of the drafts apply to an AI result: the tournament is the sample ended tournament, and the result
 * comes from its sample records and its sample chip snapshots. The result of the tournament has no effect.
 * @param {object} tournament - the tournament
 * @param {object} basis - the basis of the AI result (tournamentBasis)
 * @returns {boolean} true if the texts apply
 */
export function hasSampleTexts(tournament, basis) {
  return isSampleEndedTournament(tournament) && recordsKeyOf(basis) === SAMPLE_RECORDS_KEY;
}

function recordsKeyOf({ records, snapshots }) {
  return JSON.stringify([records, snapshots]);
}
