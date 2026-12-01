/**
 * Keys that act at the touch start: the poker keyboard of P07 and the card keys
 * of P06. The default action is stopped, so the shorthand box keeps the input
 * focus and the caret, and the system keyboard does not open. Fast taps with
 * two thumbs are not lost.
 */

const KEY_FEEDBACK_MS = 120;

/**
 * Calls a handler at the touch start (or the left mouse button down) on an
 * element with a data attribute, for example data-key="A".
 * @param {HTMLElement} root - the element that holds the keys
 * @param {string} attribute - the name of the data attribute in camel case, for example "cardKey"
 * @param {(value: string) => void} handler - the handler; it gets the value of the attribute
 */
export function onKeyPress(root, attribute, handler) {
  const selector = `[data-${toKebabCase(attribute)}]`;
  const listener = (event) => {
    const keyButton = event.target.closest(selector);
    if (!keyButton || !root.contains(keyButton)) {
      return;
    }
    event.preventDefault();
    if (event.type === 'mousedown' && event.button !== 0) {
      return;
    }
    showKeyFeedback(keyButton);
    handler(keyButton.dataset[attribute]);
  };
  root.addEventListener('touchstart', listener, { passive: false });
  root.addEventListener('mousedown', listener);
}

function showKeyFeedback(keyButton) {
  keyButton.classList.add('is-pressed');
  window.setTimeout(() => keyButton.classList.remove('is-pressed'), KEY_FEEDBACK_MS);
}

function toKebabCase(name) {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}
