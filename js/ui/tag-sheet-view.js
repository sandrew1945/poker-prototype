/**
 * Shows the stars of the tags and the tag panel (draft P06-K). P06 and P08 use the same panel. The filter of P09 uses
 * the same rows (draft P09-I).
 * The color of a star is not sufficient, thus its text always shows with it (M4-09-R17).
 */
import { buildButton, buildElement } from './dom.js';

const EMPTY_STAR = '☆';
const STAR = '★';
const CHECK_MARK = '✓';

/**
 * Makes a star in the color of its tag, or an empty star.
 * @param {string | null} color - the color of the tag (tags.js), or null for the empty star
 * @returns {HTMLElement} the star
 */
export function buildStar(color) {
  return buildElement('span', {
    className: color ? `tag-star is-${color}` : 'tag-star',
    text: color ? STAR : EMPTY_STAR,
    attributes: { 'aria-hidden': 'true' },
  });
}

/**
 * Makes a mark of a hand: the star of a tag with its text, or a text with no star, for example "Draft".
 * @param {{ text: string, color: string | null }} mark - the mark (notable-hands.js)
 * @returns {HTMLElement} the mark
 */
export function buildHandMark({ text, color }) {
  return color
    ? buildElement('span', { className: 'hand-row-tag' }, [buildStar(color), buildElement('span', { text })])
    : buildElement('span', { className: 'tag', text });
}

/**
 * Makes the stars of the control "Tags": one star for each selected tag, or one empty star.
 * @param {string[]} colors - the colors of the selected tags
 * @returns {HTMLElement[]} the stars
 */
export function buildStars(colors) {
  return colors.length > 0 ? colors.map(buildStar) : [buildStar(null)];
}

/**
 * Makes the content of the tag panel: the title with "Done", the four tags, and the note.
 * @param {{ title: string, rows: object[], note: string }} model - the tag panel of the page model
 * @param {string} doneControl - the control of "Done"
 * @returns {HTMLElement[]} the parts of the panel
 */
export function buildTagSheetContent({ title, rows, note }, doneControl) {
  return [
    buildElement('div', { className: 'sheet-header' }, [
      buildElement('h2', { className: 'sheet-title', text: title }),
      buildButton('Done', { className: 'button button-accent tag-sheet-done', data: { control: doneControl } }),
    ]),
    ...rows.map(buildTagRow),
    buildElement('p', { className: 'sheet-note', text: note }),
  ];
}

/**
 * Makes the row of one tag: the box, the star, and the text.
 * @param {{ id: string, color: string, label: string, isSelected: boolean }} tag - the tag of the page model
 * @returns {HTMLElement} the row, with the attribute data-tag
 */
export function buildTagRow({ id, color, label, isSelected }) {
  return buildElement(
    'button',
    { className: 'tag-row', attributes: { type: 'button', role: 'checkbox', 'aria-checked': String(isSelected) }, data: { tag: id } },
    [
      buildElement('span', { className: 'tag-row-box', text: isSelected ? CHECK_MARK : '', attributes: { 'aria-hidden': 'true' } }),
      buildStar(color),
      buildElement('span', { className: 'tag-row-label', text: label }),
    ],
  );
}
