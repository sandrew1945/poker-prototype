/**
 * Small helpers for the page elements. Typed text goes into the page only as
 * text (textContent), never as HTML.
 */

/**
 * Gets an element of the page by its ID.
 * @param {string} id - the ID
 * @returns {HTMLElement} the element
 * @throws {Error} if the page has no element with this ID
 */
export function getElement(id) {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`The page has no element "#${id}".`);
  }
  return element;
}

/**
 * Sets the text of an element.
 * @param {HTMLElement} element - the element
 * @param {string} text - the text
 */
export function setText(element, text) {
  element.textContent = text;
}

/**
 * Shows or hides an element.
 * @param {HTMLElement} element - the element
 * @param {boolean} isVisible - true to show the element
 */
export function setVisible(element, isVisible) {
  element.hidden = !isVisible;
}

/**
 * Makes an element with a class and a text.
 * @param {string} tagName - the tag name
 * @param {{ className?: string, text?: string }} [options] - the class and the text
 * @returns {HTMLElement} the element
 */
export function createElement(tagName, { className = '', text = '' } = {}) {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  if (text) {
    element.textContent = text;
  }
  return element;
}

let toastTimer = null;
const TOAST_DURATION_MS = 1600;

/**
 * Shows a short message that goes away by itself.
 * @param {string} message - the message
 */
export function showToast(message) {
  const toast = getElement('toast');
  setText(toast, message);
  setVisible(toast, true);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => setVisible(toast, false), TOAST_DURATION_MS);
}

/**
 * Makes an element with attributes and children. Text goes into the page only
 * as text, never as HTML.
 * @param {string} tagName - the tag name
 * @param {{ className?: string, text?: string, attributes?: Record<string, string>,
 *   data?: Record<string, string> }} [options] - the class, the text, the attributes, and the data attributes
 * @param {(Node | null)[]} [children] - the children; null is not added
 * @returns {HTMLElement} the element
 */
export function buildElement(tagName, { className = '', text = '', attributes = {}, data = {} } = {}, children = []) {
  const element = createElement(tagName, { className, text });
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  for (const [name, value] of Object.entries(data)) {
    element.dataset[name] = value;
  }
  element.append(...children.filter((child) => child !== null));
  return element;
}

/**
 * Makes a button.
 * @param {string} label - the text of the button
 * @param {{ className?: string, data?: Record<string, string>, isDisabled?: boolean }} [options] - the options
 * @returns {HTMLButtonElement} the button
 */
export function buildButton(label, { className = 'button', data = {}, isDisabled = false } = {}) {
  const button = buildElement('button', { className, text: label, attributes: { type: 'button' }, data });
  button.disabled = isDisabled;
  return button;
}

/**
 * Calls a handler for a click on an element with a data attribute, for
 * example data-control="save". The handler gets the value of the attribute
 * and the element.
 * @param {HTMLElement} root - the element that holds the controls
 * @param {string} attribute - the name of the data attribute in camel case, for example "control"
 * @param {(value: string, target: HTMLElement) => void} handler - the handler
 */
export function onDataClick(root, attribute, handler) {
  root.addEventListener('click', (event) => {
    const target = event.target.closest(`[data-${toKebabCase(attribute)}]`);
    if (target && root.contains(target) && !target.disabled) {
      handler(target.dataset[attribute], target);
    }
  });
}

function toKebabCase(name) {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}
