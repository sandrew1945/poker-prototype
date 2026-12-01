/**
 * The status values of a tournament and of its clock. They are in their own
 * module, so the record logic (tournament.js) and the sample situations
 * (situations.js) can both use them with no circular import.
 */

export const TOURNAMENT_STATUS = Object.freeze({ IN_PROGRESS: 'inProgress', ENDED: 'ended' });

/** The state of the tournament clock. The status bar shows each one differently. */
export const CLOCK_STATUS = Object.freeze({
  RUNNING: 'running',
  NOT_SYNCED: 'notSynced',
  BREAK: 'break',
  STRUCTURE_ENDED: 'structureEnded',
});
