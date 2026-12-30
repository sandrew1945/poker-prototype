/**
 * Shows the segment "Clock sync" of the page P04 from its model
 * (clock-page-model.js): the scan area (camera, reading, or notice), the
 * manual input, "Next level", and the result of a scan. It also reads the
 * typed texts and updates the suggested values (M2-03-R4) and the key
 * "Confirm and start timer" of the result (draft P04-K) while the player
 * types, with no new content: the input focus and the keyboard of the phone
 * stay. Text goes into the page only as text.
 */
import { SCAN_AREA_KIND } from '../clock-page-model.js';
import { suggestedTexts } from '../clock-sync.js';
import { buildButton, buildElement } from './dom.js';
import { buildBlockButton, buildFieldMessage, buildTitleBar, readInput } from './part1-view.js';

/** The IDs of the boxes of the segment "Clock sync". */
export const CLOCK_INPUT_ID = Object.freeze({
  TIME_LEFT: 'p04-time-left',
  SMALL_BLIND: 'p04-small-blind',
  BIG_BLIND: 'p04-big-blind',
  ANTE: 'p04-ante',
  RESULT: 'p04-result-input',
});

const MANUAL_BOX_IDS = Object.freeze({ smallBlind: CLOCK_INPUT_ID.SMALL_BLIND, bigBlind: CLOCK_INPUT_ID.BIG_BLIND, ante: CLOCK_INPUT_ID.ANTE });
/** The holder of the message above "Confirm and start timer" on the result. It stays for the update in place. */
const CONFIRM_MESSAGE_CLASS = 'p04-confirm-message';
/** The number of gray rows below the reading (draft P04-F). */
const READING_PLACEHOLDER_ROWS = 5;

/**
 * Makes the children of the section for the segment "Clock sync".
 * @param {object} model - the model (CLOCK_PAGE_KIND.MAIN or RESULT)
 * @returns {(Node | null)[]} the children
 */
export function buildClockMain(model) {
  const isReading = model.scanArea.kind === SCAN_AREA_KIND.READING;
  return [
    buildTitleBar({ title: model.title, backControl: 'page-back' }),
    buildElement('div', { className: 'p04-body' }, [
      buildSegments(model.segments),
      model.oldScanLines ? buildOldScanNotice(model.oldScanLines) : null,
      buildScanArea(model.scanArea),
      isReading ? buildReadingPlaceholders(model.enterManuallyText) : null,
      model.manual ? buildManual(model.manual) : null,
      model.nextLevel ? buildNextLevel(model.nextLevel) : null,
    ]),
  ];
}

/**
 * Makes the children of the section for the result of a scan (drafts P04-B, P04-J, P04-K).
 * @param {object} model - the model (CLOCK_PAGE_KIND.RESULT)
 * @returns {(Node | null)[]} the children
 */
export function buildClockResult(model) {
  const fullRows = model.rows.filter((row) => row.isFull);
  const halfRows = model.rows.filter((row) => !row.isFull);
  return [
    buildTitleBar({ title: model.title, backControl: 'page-back' }),
    buildElement('div', { className: 'p04-body' }, [
      buildElement('div', { className: 'p04-photo-head' }, [
        buildPhotoThumb(model.photoText),
        buildElement('div', { className: 'p04-photo-text' }, [
          buildElement('div', { className: 'p04-photo-time', text: model.photoTimeText }),
          buildElement('div', { className: 'p04-note', text: model.timerNote }),
        ]),
      ]),
      buildElement('div', { className: 'p04-result-rows' }, fullRows.map((row) => buildResultRow(row, model.texts))),
      buildElement('div', { className: 'p04-result-grid' }, halfRows.map((row) => buildResultRow(row, model.texts))),
      model.fieldError ? buildFieldMessage(model.fieldError) : null,
      buildElement('div', { className: CONFIRM_MESSAGE_CLASS }, confirmMessageChildren(model.confirmErrorText)),
      buildBlockButton(model.confirmText, 'confirm-scan', { isMain: true, isDisabled: !model.isConfirmAvailable }),
      buildElement('div', { className: 'p04-two-buttons' }, [
        buildButton(model.retakeText, { className: 'button', data: { control: 'retake' } }),
        buildButton(model.enterManuallyText, { className: 'button', data: { control: 'enter-manually' } }),
      ]),
    ]),
  ];
}

/**
 * Makes the segment control "Clock sync" and "Structure".
 * @param {{ id: string, label: string, isSelected: boolean }[]} segments - the segments
 * @returns {HTMLElement} the control
 */
export function buildSegments(segments) {
  return buildElement(
    'div',
    { className: 'p04-segments', attributes: { role: 'group' } },
    segments.map((segment) =>
      buildElement('button', {
        className: 'p04-segment',
        text: segment.label,
        attributes: { type: 'button', 'aria-pressed': String(segment.isSelected) },
        data: { control: 'segment', segment: segment.id },
      }),
    ),
  );
}

/**
 * Makes a notice box of P04: the mark "!", the title, and the lines (drafts P04-G, P04-H, P04-I, P04-S).
 * @param {{ title: string, lines: string[] }} notice - the notice
 * @param {(Node | null)[]} [extra] - more children, for example "Retake"
 * @returns {HTMLElement} the notice
 */
export function buildP04Notice({ title, lines }, extra = []) {
  return buildElement('div', { className: 'p04-notice', attributes: { role: 'status' } }, [
    buildElement('div', { className: 'p04-notice-title' }, [
      buildElement('span', { className: 'form-message-mark', text: '!', attributes: { 'aria-hidden': 'true' } }),
      buildElement('span', { text: title }),
    ]),
    ...lines.map((line) => buildElement('div', { className: 'p04-notice-line', text: line })),
    ...extra,
  ]);
}

/**
 * Reads the texts of the manual input, with the flags of the suggested values.
 * @param {HTMLElement} section - the section of P04
 * @returns {{ timeText: string, prefilledTimeText: string | null, smallBlindText: string, bigBlindText: string,
 *   anteText: string, isBigBlindSuggested: boolean, isAnteSuggested: boolean } | null} the texts, or null if the
 *   manual input does not show
 */
export function readManualTexts(section) {
  const time = section.querySelector(`#${CLOCK_INPUT_ID.TIME_LEFT}`);
  if (!(time instanceof HTMLInputElement)) {
    return null;
  }
  return {
    timeText: time.value,
    prefilledTimeText: time.dataset.prefilled === undefined ? null : time.dataset.prefilled,
    smallBlindText: readInput(CLOCK_INPUT_ID.SMALL_BLIND),
    bigBlindText: readInput(CLOCK_INPUT_ID.BIG_BLIND),
    anteText: readInput(CLOCK_INPUT_ID.ANTE),
    isBigBlindSuggested: isSuggestedBox(CLOCK_INPUT_ID.BIG_BLIND),
    isAnteSuggested: isSuggestedBox(CLOCK_INPUT_ID.ANTE),
  };
}

/**
 * Updates the suggested BB and the preset Ante while the player types (M2-03-R4). A box that the
 * player typed in loses its suggested value. With the type "Each player", the App asks for the Ante
 * until the player types it (draft P04-AC).
 * @param {HTMLElement} section - the section of P04
 * @param {string} inputId - the ID of the box that changed
 */
export function updateSuggestions(section, inputId) {
  if (inputId === CLOCK_INPUT_ID.BIG_BLIND || inputId === CLOCK_INPUT_ID.ANTE) {
    setSuggested(inputId, false);
  }
  const texts = readManualTexts(section);
  if (!texts) {
    return;
  }
  const suggested = suggestedTexts(texts);
  setBoxValue(CLOCK_INPUT_ID.BIG_BLIND, suggested.bigBlindText, texts.isBigBlindSuggested);
  setBoxValue(CLOCK_INPUT_ID.ANTE, suggested.anteText, texts.isAnteSuggested);
  const note = section.querySelector('.p04-suggested-note');
  if (note instanceof HTMLElement) {
    note.hidden = !isSuggestedBox(CLOCK_INPUT_ID.BIG_BLIND) && !isSuggestedBox(CLOCK_INPUT_ID.ANTE);
  }
  const anteNote = section.querySelector('.p04-ante-note');
  if (anteNote instanceof HTMLElement) {
    anteNote.hidden = readInput(CLOCK_INPUT_ID.ANTE).trim() !== '';
  }
}

/**
 * Updates "Confirm and start timer" of the result and its message while the player types in the box of
 * a field (draft P04-K), with no new content: the input focus and the keyboard of the phone stay.
 * @param {HTMLElement} section - the section of P04
 * @param {{ confirmErrorText: string | null, isConfirmAvailable: boolean }} confirm - the state of the key
 *   (resultConfirmModel() in clock-page-model.js)
 */
export function updateResultConfirm(section, { confirmErrorText, isConfirmAvailable }) {
  const holder = section.querySelector(`.${CONFIRM_MESSAGE_CLASS}`);
  if (holder instanceof HTMLElement) {
    holder.replaceChildren(...confirmMessageChildren(confirmErrorText));
  }
  const confirm = section.querySelector('[data-control="confirm-scan"]');
  if (confirm instanceof HTMLButtonElement) {
    confirm.disabled = !isConfirmAvailable;
  }
}

// ---- Helpers -------------------------------------------------------------------

function confirmMessageChildren(text) {
  return text ? [buildFieldMessage(text)] : [];
}

/** The message about a scan that the App did not use (draft P04-AA, P1-Q49). */
function buildOldScanNotice(lines) {
  return buildElement('div', { className: 'p04-old-scan', attributes: { role: 'status' } }, [
    buildElement('span', { className: 'form-message-mark', text: '!', attributes: { 'aria-hidden': 'true' } }),
    buildElement('div', {}, lines.map((line) => buildElement('div', { text: line }))),
  ]);
}

function buildScanArea(area) {
  if (area.kind === SCAN_AREA_KIND.READING) {
    return buildElement('div', { className: 'p04-reading' }, [
      buildPhotoThumb(area.photoText),
      buildElement('div', { className: 'p04-reading-text' }, [
        buildElement('div', { className: 'p04-reading-title', text: area.readingText }),
        buildElement('div', { className: 'p04-progress', attributes: { role: 'progressbar', 'aria-label': area.readingText } }, [
          buildElement('div', { className: 'p04-progress-bar' }),
        ]),
        buildElement('div', { className: 'p04-note', text: area.photoTimeText }),
      ]),
    ]);
  }
  if (area.kind === SCAN_AREA_KIND.NOTICE) {
    const retake = area.retakeText ? buildButton(area.retakeText, { className: 'button button-small p04-retake', data: { control: 'retake' } }) : null;
    return buildElement('div', { className: 'p04-scan-area' }, [buildP04Notice(area, [retake])]);
  }
  return buildElement('div', { className: 'p04-scan-area' }, [
    buildElement('h2', { className: 'p04-label', text: area.label }),
    buildElement('div', { className: 'p04-camera' }, [
      buildElement('span', { className: 'p04-camera-corner is-top-left' }),
      buildElement('span', { className: 'p04-camera-corner is-top-right' }),
      buildElement('span', { className: 'p04-camera-corner is-bottom-left' }),
      buildElement('span', { className: 'p04-camera-corner is-bottom-right' }),
      buildElement('div', { className: 'p04-camera-hint', text: area.hint }),
      buildElement('button', {
        className: 'p04-shutter',
        attributes: { type: 'button', 'aria-label': area.shutterLabel },
        data: { control: 'shutter' },
      }),
    ]),
  ]);
}

function buildPhotoThumb(text) {
  return buildElement('div', { className: 'p04-photo', attributes: { 'aria-hidden': 'true' } }, [buildElement('span', { text })]);
}

function buildReadingPlaceholders(enterManuallyText) {
  const rows = Array.from({ length: READING_PLACEHOLDER_ROWS }, () => buildElement('div', { className: 'p04-placeholder-row' }));
  return buildElement('div', { className: 'p04-reading-rows' }, [
    ...rows,
    buildBlockButton(enterManuallyText, 'enter-manually'),
  ]);
}

function buildManual(manual) {
  const timeInput = buildBox(CLOCK_INPUT_ID.TIME_LEFT, manual.timeText, { placeholder: manual.timePlaceholder, inputMode: 'decimal' });
  if (manual.prefilledTimeText !== null) {
    timeInput.dataset.prefilled = manual.prefilledTimeText;
  }
  return buildElement('div', { className: 'p04-manual' }, [
    buildElement('h2', { className: 'p04-label', text: manual.label }),
    buildElement('div', { className: 'p04-manual-row' }, [
      buildElement('div', { className: 'p04-field p04-level-field' }, [
        buildElement('span', { className: 'form-label', text: manual.levelLabel }),
        buildElement('div', { className: 'p04-level-stepper' }, [
          buildButton('–', { className: 'button p04-step', data: { control: 'level-down' }, isDisabled: !manual.isDownAvailable }),
          buildElement('span', { className: 'p04-level-value', text: manual.levelText, attributes: { 'aria-live': 'polite' } }),
          buildButton('+', { className: 'button p04-step', data: { control: 'level-up' } }),
        ]),
      ]),
      buildField(manual.timeLabel, CLOCK_INPUT_ID.TIME_LEFT, timeInput, 'p04-time-field'),
    ]),
    buildElement('div', { className: 'p04-blinds-row' }, [
      buildBlindField(manual, 'smallBlind', manual.smallBlindText, false, null),
      buildBlindField(manual, 'bigBlind', manual.bigBlindText, manual.isBigBlindSuggested, manual.bigBlindTag),
      buildBlindField(manual, 'ante', manual.anteText, manual.isAnteSuggested, manual.anteTag),
    ]),
    buildManualNote(manual),
    manual.error ? buildFieldMessage(manual.error.text) : null,
    buildBlockButton(manual.confirmText, 'confirm-manual', { isMain: true }),
  ]);
}

function buildManualNote(manual) {
  const note = manual.isEachPlayer
    ? buildElement('p', { className: 'p04-ante-note', text: manual.note })
    : buildElement('p', { className: 'p04-suggested-note' }, [
        buildElement('span', { className: 'p04-suggested-mark', attributes: { 'aria-hidden': 'true' } }),
        buildElement('span', { text: manual.note }),
      ]);
  note.hidden = !manual.showsNote;
  return note;
}

function buildBlindField(manual, field, text, isSuggested, tag) {
  const inputId = MANUAL_BOX_IDS[field];
  const box = buildBox(inputId, text, { inputMode: 'numeric' });
  box.dataset.suggested = String(isSuggested);
  box.classList.toggle('is-suggested', isSuggested);
  const tagElement = tag ? buildElement('span', { className: 'p04-suggested-tag', text: tag, attributes: { 'aria-hidden': 'true' } }) : null;
  if (tagElement) {
    tagElement.hidden = !isSuggested;
  }
  const wrapper = buildElement('div', { className: 'p04-box-wrap' }, [box, tagElement]);
  return buildField(manual.labels[field], inputId, wrapper, 'p04-blind-field');
}

function buildField(label, inputId, control, className) {
  return buildElement('div', { className: `p04-field ${className}` }, [
    buildElement('label', { className: 'form-label', text: label, attributes: { for: inputId } }),
    control,
  ]);
}

function buildBox(inputId, text, { placeholder = '', inputMode = 'numeric' } = {}) {
  const input = buildElement('input', {
    className: 'text-input',
    attributes: {
      id: inputId,
      type: 'text',
      inputmode: inputMode,
      autocomplete: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
      maxlength: '20',
      placeholder,
    },
  });
  input.value = text;
  return input;
}

function buildNextLevel(nextLevel) {
  const button = buildElement(
    'button',
    { className: 'p04-next-level', attributes: { type: 'button' }, data: { control: 'next-level' } },
    [
      buildElement('span', { className: 'p04-next-label', text: nextLevel.label }),
      buildElement('span', { className: 'p04-next-detail', text: nextLevel.detail }),
      buildElement('span', { className: 'row-arrow', text: '›', attributes: { 'aria-hidden': 'true' } }),
    ],
  );
  button.disabled = !nextLevel.isAvailable;
  return button;
}

function buildResultRow(row, texts) {
  const classes = ['p04-result-row'];
  if (row.isEditing) {
    classes.push('is-editing');
  }
  if (row.requiredTag) {
    classes.push('is-required');
  }
  if (row.text === null && !row.isEditing) {
    classes.push('is-unknown');
  }
  const value = row.isEditing ? buildResultInput(row) : buildResultValue(row, texts);
  const tag = buildResultTag(row, texts);
  const children = [
    buildElement('span', { className: 'p04-result-label', text: row.label }),
    value,
    tag,
    row.isFull ? buildElement('span', { className: 'row-arrow', text: '›', attributes: { 'aria-hidden': 'true' } }) : null,
  ];
  if (row.isEditing) {
    return buildElement('div', { className: classes.join(' ') }, children);
  }
  return buildElement('button', { className: classes.join(' '), attributes: { type: 'button' }, data: { control: 'result-field', field: row.field } }, children);
}

function buildResultValue(row, texts) {
  if (row.text === null) {
    return buildElement('span', { className: 'p04-result-value is-unknown', text: texts.unknown });
  }
  return buildElement('span', { className: 'p04-result-value', text: row.text });
}

function buildResultTag(row, texts) {
  if (row.requiredTag) {
    return buildElement('span', { className: 'p04-tag is-check', text: row.requiredTag });
  }
  if (row.mark === 'check') {
    return buildElement('span', { className: 'p04-tag is-check', text: texts.check });
  }
  if (row.mark === 'fromStructure') {
    return buildElement('span', { className: 'p04-from-structure', text: texts.fromStructure });
  }
  return null;
}

function buildResultInput(row) {
  return buildBox(CLOCK_INPUT_ID.RESULT, row.editingText, { inputMode: row.inputMode });
}

function isSuggestedBox(inputId) {
  const box = document.getElementById(inputId);
  return box instanceof HTMLInputElement && box.dataset.suggested === 'true';
}

function setSuggested(inputId, isSuggested) {
  const box = document.getElementById(inputId);
  if (box instanceof HTMLInputElement) {
    box.dataset.suggested = String(isSuggested);
    box.classList.toggle('is-suggested', isSuggested);
    const tag = box.parentElement ? box.parentElement.querySelector('.p04-suggested-tag') : null;
    if (tag instanceof HTMLElement) {
      tag.hidden = !isSuggested;
    }
  }
}

function setBoxValue(inputId, text, isSuggested) {
  const box = document.getElementById(inputId);
  if (box instanceof HTMLInputElement && isSuggested && box.value !== text) {
    box.value = text;
  }
}
