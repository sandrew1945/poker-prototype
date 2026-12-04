/**
 * Press and hold on an element with a data attribute, for example a seat of
 * P05 (draft P05-F). It operates with a touch and with a mouse. The menu of the
 * browser does not open: the page stops the event "contextmenu" on the
 * element, and the style of the element blocks the callout of iOS.
 *
 * After a press and hold, the click that the browser sends at the release
 * does not act. A short tap acts as a usual click. A browser that sends the
 * event "contextmenu" for its own long press (Chrome on Android) starts the
 * press and hold at that time, because it can cancel the pointer after it.
 */

/** The time of a press and hold. */
export const HOLD_MS = 500;

/** A move of the finger by more than this distance (px) is a scroll, not a press and hold. */
const MOVE_TOLERANCE_PX = 10;

/** The click after a press and hold arrives in this time. */
const CLICK_AFTER_HOLD_MS = 800;

/**
 * Calls a handler after a press and hold on an element with a data attribute.
 * @param {HTMLElement} root - the element that holds the elements
 * @param {string} attribute - the name of the data attribute in camel case, for example "seat"
 * @param {(value: string, target: HTMLElement) => void} handler - the handler; it gets the value of the attribute
 */
export function onPressHold(root, attribute, handler) {
  const selector = `[data-${toKebabCase(attribute)}]`;
  let press = null;
  let clickBlockedUntilMs = 0;

  const cancel = () => {
    if (press) {
      window.clearTimeout(press.timerId);
      press = null;
    }
  };
  const hold = (target) => {
    cancel();
    clickBlockedUntilMs = Date.now() + CLICK_AFTER_HOLD_MS;
    handler(target.dataset[attribute], target);
  };

  root.addEventListener('pointerdown', (event) => {
    const target = event.target.closest(selector);
    if (!target || !root.contains(target) || (event.pointerType === 'mouse' && event.button !== 0)) {
      return;
    }
    cancel();
    const timerId = window.setTimeout(() => hold(target), HOLD_MS);
    press = { timerId, target, x: event.clientX, y: event.clientY };
  });
  root.addEventListener('pointermove', (event) => {
    if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > MOVE_TOLERANCE_PX) {
      cancel();
    }
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
    root.addEventListener(type, cancel);
  }
  root.addEventListener('contextmenu', (event) => {
    const target = event.target.closest(selector);
    if (!target) {
      return;
    }
    event.preventDefault();
    if (press && press.target === target) {
      hold(target);
    }
  });
  // The capture phase stops the click of the release before the click handlers of the page.
  root.addEventListener(
    'click',
    (event) => {
      if (Date.now() < clickBlockedUntilMs && event.target.closest(selector)) {
        clickBlockedUntilMs = 0;
        event.stopPropagation();
        event.preventDefault();
      }
    },
    true,
  );
}

function toKebabCase(name) {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}
