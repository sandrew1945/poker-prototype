/**
 * The registry of the pages of the prototype tools. They are not pages of the App.
 */
import { CONDITIONS_TOOL } from './conditions-tool.js';
import { HOME_TOOL } from './home-tool.js';
import { RESULTS_TOOL } from './results-tool.js';
import { STATES_TOOL } from './states-tool.js';
import { TASK_TOOL } from './task-tool.js';

const TOOLS = Object.freeze([HOME_TOOL, TASK_TOOL, RESULTS_TOOL, STATES_TOOL, CONDITIONS_TOOL]);

/**
 * Gives the tool page of a tool page ID.
 * @param {string} pageId - the ID, for example "home"
 * @returns {object | null} the tool page, or null
 */
export function toolPageFor(pageId) {
  return TOOLS.find((candidate) => candidate.id === pageId) ?? null;
}

/**
 * Gives all the tool pages.
 * @returns {object[]} the tool pages
 */
export function allToolPages() {
  return [...TOOLS];
}
