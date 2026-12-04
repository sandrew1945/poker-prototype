/**
 * The English texts that all AI results of the prototype share: P11 (AI hand
 * review) and P12 (Stage review), and later P18 and P19. The texts come from
 * the tables of the texts below the drafts P11-ai-hand-review-v2-1 to -4 and
 * P12-stage-review-v2-1 to -4 ("Poker PRD Part 3", section 5.3). A text of the
 * prototype that is not in a draft has the mark "prototype". All functions are pure.
 */
import { AI_WAIT_LIMIT_SECONDS } from './ai-request.js';

export const AI_RESULT_TEXT = Object.freeze({
  CONDITIONS: 'Conditions',
  LIMITS: 'Limits',
  WAS_THIS_USEFUL: 'Was this useful?',
  USEFUL: 'Useful',
  NOT_USEFUL: 'Not useful',
  NEEDS_NETWORK: 'Needs network',
  TIMED_OUT: 'Timed out',
  REVIEW_FAILED: 'Review failed',
  RETRY: 'Retry',
  BACK_TO_MAIN_SCREEN: 'Back to main screen',
  /** Prototype: the label of the spinner of a wait, for a screen reader. */
  IN_PROGRESS_LABEL: 'In progress',
});

/**
 * The time of a result, for example "Generated 16:20" (M6-01-R9, M6-02-R15).
 * @param {string} time - the clock time
 * @returns {string} the text
 */
export function generatedText(time) {
  return `Generated ${time}`;
}

/**
 * The line of the limit of the wait (M6-01-R22), for example "The review did not complete in 60 seconds.".
 * @param {string} subject - for example "review" or "summary"
 * @returns {string} the text
 */
export function timedOutText(subject) {
  return `The ${subject} did not complete in ${AI_WAIT_LIMIT_SECONDS} seconds.`;
}
