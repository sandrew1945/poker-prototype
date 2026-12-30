/**
 * The hands that are over ("Poker PRD Part 3", M6-01-R20, R24). Only a hand that is over can have an AI review or a share.
 *
 * "Save + next", "Fold", and "Save" end a hand (O11), thus the App does not ask the player. Only the current Draft can be
 * a hand that is not over: the player left it with an exit to P03. All functions are pure.
 */
import { foldedActorsOf } from './hand-actions.js';
import { resolveStandardRecord, standardRecordOf } from './hand-record.js';
import { currentDraftOf } from './quick-input.js';
import { isWaitingForParse } from './settlement.js';
import { TOURNAMENT_STATUS } from './tournament-status.js';

const HERO = 'Hero';

/**
 * Tells if a hand is over.
 * @param {object} record - the record
 * @param {object} tournament - the tournament of the record
 * @returns {boolean} false only for the current Draft of a tournament in progress that is the newest record and has no
 *   fold of Hero, no showdown, and no result
 */
export function isHandEnded(record, tournament) {
  const isCurrentDraft = currentDraftOf(tournament)?.id === record.id;
  if (!isCurrentDraft || tournament.status === TOURNAMENT_STATUS.ENDED || tournament.records.at(-1).id !== record.id) {
    return true;
  }
  return hasEndingInRecord(record);
}

function hasEndingInRecord(record) {
  const standard = standardRecordOf(record);
  if (!standard || isWaitingForParse(record)) {
    return false;
  }
  const { streets, showdown, result, playerResult } = resolveStandardRecord(standard, record);
  return showdown !== null || result !== null || playerResult !== null || foldedActorsOf(streets).has(HERO);
}
