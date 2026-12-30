/**
 * The text of the post-tournament message that the App writes on P19 ("Poker PRD Part 3", M6-07-R3, R4, R14). The
 * prototype has no AI: the sample tournament has the sentences of the draft P19-K while its records do not change. Each
 * other tournament, and the sample tournament after a change of its records, has sentences from its known facts of now.
 *
 * The message names the result only if it is known. It has no rank, no Buy-in, and no prize. A hand has its internal
 * number ("#81"): the page writes the display number of now (withHandNumbersOfNow in hand-numbers.js). All functions
 * are pure.
 */
import { signedBigBlindsText } from './hand-status-labels.js';
import { durationText, trendValueText } from './post-tournament-labels.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { hasSampleTexts } from './sample-ended-records.js';
import { buildTournamentFacts, tournamentBasis } from './tournament-facts.js';
import { TOURNAMENT_RESULT } from './tournaments.js';

const RESULT_SENTENCES = Object.freeze({
  [TOURNAMENT_RESULT.NO_FINAL_TABLE]: 'No final table today.',
  [TOURNAMENT_RESULT.FINAL_TABLE]: 'Final table today.',
  [TOURNAMENT_RESULT.WINNER]: 'Tournament won today.',
});

/**
 * Writes the message of an ended tournament.
 * @param {object} tournament - the tournament
 * @returns {string} the message, with a maximum of 5 sentences (recommended answer of P3-Q24)
 */
export function messageTextOf(tournament) {
  const sentences = hasSampleTexts(tournament, tournamentBasis(tournament))
    ? SAMPLE_DATA.part3.postTournament.message.sentences
    : sentencesOfFacts(buildTournamentFacts(tournament));
  return [RESULT_SENTENCES[tournament.result], ...sentences].filter(Boolean).join(' ');
}

function sentencesOfFacts(facts) {
  const changes = facts.keyHands
    .filter((hand) => hand.settlement.net)
    .sort((first, second) => second.settlement.net - first.settlement.net);
  const [best = null] = changes;
  const worst = changes.at(-1) ?? null;
  const sentences = [
    playSentence(facts),
    stackSentence(facts.chipTrend),
    best && best.settlement.net > 0 ? changeSentence(best, 'won') : null,
    worst && worst.settlement.net < 0 ? changeSentence(worst, 'lost') : null,
  ].filter((sentence) => sentence !== null);
  return sentences.length > 0 ? sentences : [`${facts.counts.recorded} recorded hands.`];
}

function playSentence({ entries, durationMinutes }) {
  const parts = [
    Number.isFinite(entries) ? `${entries} entries` : null,
    Number.isFinite(durationMinutes) ? `${durationText(durationMinutes)} of play` : null,
  ].filter((part) => part !== null);
  return parts.length > 0 ? `${parts.join(', ')}.` : null;
}

function stackSentence({ start, highest }) {
  if (!start) {
    return null;
  }
  return highest && highest.chips > start.chips
    ? `The stack went from ${trendValueText(start)} to a peak of ${trendValueText(highest)}.`
    : `The stack started at ${trendValueText(start)}.`;
}

function changeSentence({ record, settlement }, verb) {
  const bigBlind = record.context.blinds?.bigBlind;
  const size = Math.abs(settlement.net);
  const amount = bigBlind > 0 ? signedBigBlindsText(size / bigBlind).slice(1) : `${size.toLocaleString('en-US')} chips`;
  return `#${record.id} ${verb} ${amount}.`;
}
