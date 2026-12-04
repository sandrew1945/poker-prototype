/**
 * Shows the page P05 (Table and position) from its model (table-page-model.js):
 * the set-up (P05-A, P05-C) and the events and the calibration (P05-B, P05-D
 * to P05-H). The table is an oval with the seats on its edge, clockwise from
 * seat 1 at the top right, as the drafts show.
 *
 * Each control has data-control. A seat also has data-seat for the press and hold (P05-F).
 */
import { TABLE_PAGE_KIND } from '../table-page-model.js';
import { buildButton, buildElement } from './dom.js';
import { buildTitleBar } from './part1-view.js';

/** The IDs of the boxes of the edit of an event (P05-G). */
export const TABLE_INPUT_ID = Object.freeze({ TIME: 'p05-edit-time', HAND: 'p05-edit-hand' });

/** The place of the seats on the oval, in percent of the width and of the height of the table. */
const SEAT_RADIUS_X = 43;
const SEAT_RADIUS_Y = 40;
const BUTTON_MARK_RADIUS_X = 29;
const BUTTON_MARK_RADIUS_Y = 24;
const DEGREES_PER_TURN = 360;
const BOTTOM_ANGLE = 90;

/**
 * Makes the content of P05.
 * @param {object} model - the model of the page
 * @returns {HTMLElement[]} the parts of the page
 */
export function buildTablePage(model) {
  const titleBar = buildTitleBar({ title: model.title, backControl: 'page-back' });
  if (model.kind === TABLE_PAGE_KIND.SETUP) {
    return [titleBar, buildSetupBody(model), buildSetupFooter(model)];
  }
  return [titleBar, buildMainBody(model), model.edit ? buildEditLayer(model.edit) : null];
}

/**
 * Makes "Save" of the edit of an event available or not available while the player types (P05-G).
 * @param {HTMLElement} section - the section of the page
 * @param {boolean} isAvailable - true if the typed values are correct
 */
export function updateEditSave(section, isAvailable) {
  const save = section.querySelector('[data-control="edit-save"]');
  if (save instanceof HTMLButtonElement) {
    save.disabled = !isAvailable;
  }
}

// ---- Set-up --------------------------------------------------------------------

function buildSetupBody(model) {
  return buildElement('div', { className: 'p05-body' }, [
    buildElement('p', { className: 'p04-label', text: model.sizeLabel }),
    buildPills(model.sizes.map((size) => ({ ...size, value: String(size.value) })), 'seat-count'),
    buildElement('div', { className: 'p05-steps' }, model.steps.map(buildStep)),
    buildTable(model.table),
    model.seatHint ? buildElement('p', { className: 'p04-note p05-center-note', text: model.seatHint }) : null,
    model.positionPrompt ? buildElement('p', { className: 'p04-label', text: model.positionPrompt }) : null,
    model.positions.length > 0 ? buildPills(model.positions, 'setup-position') : null,
  ]);
}

function buildStep(step) {
  const classes = ['p05-step'];
  if (step.isActive) {
    classes.push('is-active');
  }
  return buildElement('button', {
    className: classes.join(' '),
    attributes: { type: 'button', 'aria-pressed': String(step.isActive) },
    data: { control: 'setup-step', value: String(step.step) },
  }, [
    buildElement('span', { text: step.label }),
    step.isDone ? buildElement('span', { className: 'p05-step-done', text: ' ✓' }) : null,
  ]);
}

function buildSetupFooter(model) {
  return buildElement('div', { className: 'part1-footer p05-footer' }, [
    buildButton(model.doneLabel, { className: 'button button-accent button-block', data: { control: 'setup-done' }, isDisabled: !model.isDoneAvailable }),
    buildButton(model.laterLabel, { className: 'p05-link', data: { control: 'setup-later' } }),
  ]);
}

// ---- Events and calibration ------------------------------------------------------

function buildMainBody(model) {
  return buildElement('div', { className: 'p05-body' }, [
    model.eventsLabel ? buildElement('p', { className: 'p04-label', text: model.eventsLabel }) : null,
    model.events.length > 0 ? buildElement('div', { className: 'p05-events' }, model.events.map(buildEventRow)) : null,
    buildTable(model.table),
    model.changeSeat ? buildChangeSeat(model.changeSeat) : null,
    model.menu ? buildMenu(model.menu) : null,
    model.hints ? buildElement('div', { className: 'p05-hints' }, model.hints.map((hint) => buildElement('p', { text: hint }))) : null,
    model.positionLabel ? buildElement('p', { className: 'p04-label', text: model.positionLabel }) : null,
    model.positions.length > 0 ? buildPills(model.positions, 'calibrate') : null,
  ]);
}

function buildEventRow(event) {
  const undo = event.undoLabel
    ? buildButton(event.undoLabel, {
      className: event.isUndoMain ? 'button button-accent p05-undo' : 'button p05-undo',
      data: { control: 'event-undo' },
    })
    : buildElement('span', { className: 'p05-row-arrow', text: '›', attributes: { 'aria-hidden': 'true' } });
  return buildElement('div', { className: 'p05-event' }, [
    buildButton(event.text, { className: 'p05-event-text', data: { control: 'event-row', value: String(event.id) } }),
    undo,
  ]);
}

function buildMenu(menu) {
  return buildElement('div', { className: 'p05-menu', attributes: { role: 'group', 'aria-label': menu.title } }, [
    buildElement('p', { className: 'p05-menu-title', text: menu.title }),
    buildElement(
      'div',
      { className: 'p05-menu-items' },
      menu.items.map((item) => buildButton(item.label, { className: 'button p05-menu-item', data: { control: item.control, value: item.value } })),
    ),
  ]);
}

function buildChangeSeat(changeSeat) {
  return buildElement('div', { className: 'p05-change-seat', attributes: { role: 'status' } }, [
    buildElement('div', {}, [
      buildElement('p', { className: 'p05-menu-title', text: changeSeat.title }),
      buildElement('p', { className: 'p05-change-text', text: changeSeat.text }),
    ]),
    buildButton(changeSeat.cancelLabel, { className: 'button', data: { control: 'change-seat-cancel' } }),
  ]);
}

function buildEditLayer(edit) {
  return buildElement('div', { className: 'detail-layer part1-layer', data: { layer: 'edit-close' } }, [
    buildElement('div', { className: 'detail-sheet', attributes: { role: 'dialog', 'aria-label': edit.title } }, [
      buildElement('div', { className: 'sheet-handle' }),
      buildElement('h2', { className: 'sheet-title p05-sheet-title', text: edit.title }),
      buildElement('div', { className: 'p05-edit-fields' }, [
        buildNumberField(edit.timeLabel, edit.time, TABLE_INPUT_ID.TIME, 'decimal'),
        buildNumberField(edit.handLabel, edit.hand, TABLE_INPUT_ID.HAND, 'numeric'),
      ]),
      buildElement('div', { className: 'p05-edit-actions' }, [
        buildButton(edit.deleteLabel, { className: 'button', data: { control: 'edit-delete' } }),
        buildButton(edit.saveLabel, { className: 'button button-accent', data: { control: 'edit-save' } }),
      ]),
    ]),
  ]);
}

function buildNumberField(label, text, inputId, inputMode) {
  const input = buildElement('input', {
    className: 'text-input',
    attributes: { id: inputId, type: 'text', inputmode: inputMode, autocomplete: 'off', maxlength: '5' },
  });
  input.value = text;
  return buildElement('div', { className: 'form-field' }, [
    buildElement('label', { className: 'form-label', text: label, attributes: { for: inputId } }),
    input,
  ]);
}

// ---- Shared parts ------------------------------------------------------------------

/** A row of pills. A selected pill is dark. A pill that the player is expected to choose has the accent border (P05-C). */
function buildPills(options, control) {
  return buildElement('div', { className: 'p05-pills' }, options.map((option) => {
    const classes = ['p05-pill'];
    if (option.isSelected) {
      classes.push('is-selected');
    } else if (option.isExpected) {
      classes.push('is-expected');
    }
    return buildElement('button', {
      className: classes.join(' '),
      text: option.label,
      attributes: { type: 'button', 'aria-pressed': String(Boolean(option.isSelected)) },
      data: { control, value: option.value },
    });
  }));
}

function buildTable(table) {
  const center = buildElement('div', { className: 'p05-table-center' }, [
    buildElement('p', { className: 'p05-table-size', text: table.sizeText }),
    buildElement('p', { className: 'p05-table-button', text: table.buttonText }),
  ]);
  const seats = table.seats.map((seat) => buildSeat(seat, table.seatCount));
  const button = table.buttonSeat === null ? null : buildButtonMark(table.buttonSeat, table.seatCount, table.buttonMark);
  return buildElement('div', { className: 'p05-table' }, [buildElement('div', { className: 'p05-oval' }), center, ...seats, button]);
}

function buildSeat(seat, seatCount) {
  const classes = ['p05-seat', `is-${seat.look}`];
  if (seat.isSelected) {
    classes.push('is-selected');
  }
  const element = buildElement('button', {
    className: classes.join(' '),
    attributes: { type: 'button', 'aria-label': seat.mark ? `Seat ${seat.seat} ${seat.mark}` : `Seat ${seat.seat}` },
    data: { control: 'seat', seat: String(seat.seat) },
  }, [
    buildElement('span', { className: 'p05-seat-number', text: String(seat.seat) }),
    seat.mark ? buildElement('span', { className: 'p05-seat-mark', text: seat.mark }) : null,
  ]);
  placeOnOval(element, seat.seat, seatCount, SEAT_RADIUS_X, SEAT_RADIUS_Y);
  return element;
}

function buildButtonMark(buttonSeat, seatCount, text) {
  const element = buildElement('span', { className: 'p05-button-mark', text, attributes: { 'aria-label': `Button: seat ${buttonSeat}` } });
  placeOnOval(element, buttonSeat, seatCount, BUTTON_MARK_RADIUS_X, BUTTON_MARK_RADIUS_Y);
  return element;
}

/**
 * Puts an element on the oval. The middle of the seats is at the bottom: seat 5 of 9, or between the
 * seats 5 and 6 of 10. The seats go clockwise.
 */
function placeOnOval(element, seat, seatCount, radiusX, radiusY) {
  const middleSeat = (seatCount + 1) / 2;
  const angle = ((BOTTOM_ANGLE + (seat - middleSeat) * (DEGREES_PER_TURN / seatCount)) * Math.PI) / (DEGREES_PER_TURN / 2);
  element.style.left = `${(50 + radiusX * Math.cos(angle)).toFixed(2)}%`;
  element.style.top = `${(50 + radiusY * Math.sin(angle)).toFixed(2)}%`;
}
