/**
 * The events that the App pages report. A page reports an event with the one
 * function reportEvent() of app-state.js. In the test mode, an event can start,
 * end, or stop the current test task (see session-plan.js).
 *
 * An event is { type, ...details }. A later card adds the events of its pages here.
 */

export const APP_EVENT = Object.freeze({
  /** P06: a one-tap record ("Fold" or "Skip"). Details: kind, text. */
  ONE_TAP_RECORDED: 'oneTapRecorded',
  /** P06: the card keys made the hole cards of a fold complete, for example "72o". Details: handNumber, text. */
  FOLD_CARDS_ADDED: 'foldCardsAdded',
  /** P06: the player opened a Draft from the continuation bar or from the last records. Details: handNumber, source. */
  DRAFT_OPENED: 'draftOpened',
  /** P07: the player saved the hand. Details: handNumber, text. */
  HAND_SAVED: 'handSaved',
  /** P07: the player left the page before the save. Details: text (the auto-saved text, or ""). */
  HAND_INPUT_LEFT: 'handInputLeft',
  /** P08: the player selected a value of the missing item "+ Result" in place. Details: handNumber, outcome, text. */
  RESULT_ADDED: 'resultAdded',
  /** P10: the player saved a chip snapshot. Details: chips, text. */
  SNAPSHOT_SAVED: 'snapshotSaved',
  /** P10: the player left the page before "Save snapshot". Details: text (the typed value, or ""). */
  CHIPS_INPUT_LEFT: 'chipsInputLeft',
  /**
   * P03-A: "Start tournament" made the tournament, and P06 shows it (T01).
   * Details: tournamentId, buyIn (null if not typed), startChips (null if not typed), text.
   */
  TOURNAMENT_STARTED: 'tournamentStarted',
  /** P03-A: the player left the new tournament before "Start tournament". Details: text (""). */
  NEW_TOURNAMENT_LEFT: 'newTournamentLeft',
  /**
   * P04: "Confirm and start timer" after a scan or a manual input (T02, T03, T04).
   * Details: method ("scan" or "manual"), level, smallBlind, bigBlind, ante, text.
   */
  CLOCK_SYNCED: 'clockSynced',
  /** P04: "Next level" started the next Level or break (T04). Details: level, text. */
  LEVEL_ADVANCED: 'levelAdvanced',
  /** P04: "Use this structure" or a past structure replaced the structure. Details: source ("sheet" or "past"), text. */
  STRUCTURE_REPLACED: 'structureReplaced',
  /** P04: the player left the page with the back control. Details: text (""). */
  CLOCK_PAGE_LEFT: 'clockPageLeft',
  /** P05: "Done" saved the set-up of a table (T05). Details: seatCount, heroSeat, buttonSeat, position, text. */
  TABLE_SET: 'tableSet',
  /** P05: the player reported a table event (T06). Details: kind (table-events.js), seat, text. */
  TABLE_EVENT_RECORDED: 'tableEventRecorded',
  /** P05 or the calibration bar SB-5: the player calibrated Hero's position (T07). Details: position, text. */
  POSITION_CALIBRATED: 'positionCalibrated',
  /** P05: the player left the page with the back control or "Set up later". Details: text. */
  TABLE_PAGE_LEFT: 'tablePageLeft',
  /** P11: the result of the AI review shows on the page (T12). Details: handNumber, text. */
  AI_REVIEW_SHOWN: 'aiReviewShown',
  /** P11: the player left the page while the review waits (T12, abandon). Details: handNumber, text (""). */
  AI_REVIEW_LEFT: 'aiReviewLeft',
  /** P12: the AI summary and the advice show on the page (T13). Details: stageKind, text. */
  STAGE_REVIEW_SHOWN: 'stageReviewShown',
  /** P12: the player left the page while the summary waits (T13, abandon). Details: stageKind, text (""). */
  STAGE_REVIEW_LEFT: 'stageReviewLeft',
  /**
   * P13: "Send friend request" sent a request (M7-01-R2). Details: nickname, method ("nickname" or "qrCode"), text.
   */
  FRIEND_REQUEST_SENT: 'friendRequestSent',
  /**
   * P14: "Send" sent a text message or put it in the queue (M7-02-R1, R5). Details: nickname, status, text. The text
   * of the event has the number of characters, not the text of the message (M7-02-R12).
   */
  CHAT_MESSAGE_SENT: 'chatMessageSent',
  /**
   * P15: "Send to <nickname>" put the hand card into the chat (T14; M7-04-R4). Details: handNumber, nickname, status
   * ("sent" or "queued"), hasNote, text.
   */
  HAND_CARD_SENT: 'handCardSent',
  /** P15: a target of the example of the system share sheet completed the system share (T15; M7-05-R7). Details: handNumber, text. */
  HAND_CARD_SHARED: 'handCardShared',
  /** P15: the player closed the example of the system share sheet with no share (G4 "Share cancelled"). Details: handNumber, text (""). */
  SYSTEM_SHARE_CLOSED: 'systemShareClosed',
  /** P15: the player left the page before a send or a system share (T14, T15). Details: handNumber, text (""). */
  SHARE_PAGE_LEFT: 'sharePageLeft',
  /** P16: the save of the files completed (M8-05-R5). Details: range, formatsText, fileCount, text (the names of the files). */
  EXPORT_SAVED: 'exportSaved',
  /** P16: the player left the page before a save. Details: text (""). */
  EXPORT_LEFT: 'exportLeft',
  /** P18: the AI summary of the tournament shows on the page (T16). Details: text. */
  TOURNAMENT_REVIEW_SHOWN: 'tournamentReviewShown',
  /** P18: the player left the page with the back control while the summary waits (T16, abandon). Details: text (""). */
  TOURNAMENT_REVIEW_LEFT: 'tournamentReviewLeft',
  /** P19: the post-tournament message shows on the page (T17). Details: text. */
  POST_MESSAGE_SHOWN: 'postMessageShown',
  /** P19: the player left the page with the back control while the message waits (T17, abandon). Details: text (""). */
  RESULT_CARD_LEFT: 'resultCardLeft',
});

/** Where the player opened a Draft (the detail "source" of DRAFT_OPENED). */
export const DRAFT_SOURCE = Object.freeze({ CONTINUATION_BAR: 'continuationBar', LAST_RECORDS: 'lastRecords' });

/** The text of a one-tap record in the test results. */
const ONE_TAP_RESULT_TEXTS = Object.freeze({
  fold: 'Fold (hole cards unknown)',
  skip: 'Skip',
});

/**
 * Makes an event.
 * @param {string} type - an APP_EVENT value
 * @param {object} [details] - the details of the event
 * @returns {object} the event
 * @throws {RangeError} if the type is not known
 */
export function createAppEvent(type, details = {}) {
  if (!Object.values(APP_EVENT).includes(type)) {
    throw new RangeError(`Unknown App event "${type}".`);
  }
  return { ...details, type };
}

/**
 * Gives the text of a one-tap record for the test results.
 * @param {string} kind - the kind of the record
 * @returns {string} for example "Fold (hole cards unknown)"
 */
export function oneTapResultText(kind) {
  return ONE_TAP_RESULT_TEXTS[kind] ?? kind;
}
