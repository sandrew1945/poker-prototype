/**
 * Shows the page P01 (Account) from its model (account-model.js): the
 * sign-up and the sign-in (drafts P01-A, P01-C, P01-F), the profile (P01-B),
 * and the edit of the nickname (P01-D, P01-E). The box "Sign-in method" has
 * no control: the sign-in method has no decision.
 */
import { ACCOUNT_PAGE_KIND } from '../account-model.js';
import { buildButton, buildElement } from './dom.js';
import {
  buildBlockButton, buildFieldMessage, buildNotice, buildTextField, buildTitleBar, buildValueRow,
} from './part1-view.js';

/** The IDs of the boxes of P01. */
export const ACCOUNT_INPUT_ID = Object.freeze({ NICKNAME: 'p01-nickname', EDIT: 'p01-new-nickname' });

/**
 * Makes the children of the section of P01.
 * @param {object} model - the model of P01
 * @returns {(Node | null)[]} the children
 */
export function buildAccountPage(model) {
  if (model.kind === ACCOUNT_PAGE_KIND.PROFILE) {
    return [buildTitleBar({ title: model.title }), buildProfile(model)];
  }
  if (model.kind === ACCOUNT_PAGE_KIND.EDIT) {
    return [buildTitleBar({ title: model.title, backControl: 'edit-back' }), buildEdit(model)];
  }
  return [buildTitleBar({ title: model.title }), model.offline ? buildNotice(model.offline.title, model.offline.line) : null, buildSign(model)];
}

/** Sign-up and sign-in: the segments, the box "Sign-in method", the nickname, and the main control. */
function buildSign(model) {
  const segments = model.segments.map((segment) =>
    buildElement('button', {
      className: 'account-segment',
      text: segment.label,
      attributes: { type: 'button', 'aria-pressed': String(segment.isSelected) },
      data: { segment: segment.id },
    }));
  return buildElement('div', { className: 'part1-body account-body' }, [
    buildElement('h2', { className: 'account-app-name', text: model.appName }),
    buildElement('div', { className: 'account-segments' }, segments),
    buildElement('span', { className: 'form-label', text: model.methodLabel }),
    buildElement('div', { className: 'sign-in-method', attributes: { 'aria-label': model.methodLabel } }, [
      buildElement('span', { className: 'sign-in-method-bar' }),
      buildElement('span', { className: 'sign-in-method-bar' }),
    ]),
    model.nickname
      ? buildTextField(
          { id: 'nickname', label: model.nickname.label, text: model.nickname.text, placeholder: model.nickname.placeholder,
            errorText: model.nickname.errorText, hint: model.nickname.rule },
          ACCOUNT_INPUT_ID.NICKNAME,
        )
      : null,
    model.notice ? buildNotice(model.notice.title, model.notice.line) : null,
    model.privacyText ? buildValueRow({ label: model.privacyText, value: '', control: 'privacy' }) : null,
    buildBlockButton(model.mainButton.label, 'main', { isMain: true, isDisabled: model.mainButton.isDisabled }),
    model.switchLink
      ? buildButton(model.switchLink.label, { className: 'link-button account-switch', data: { segment: model.switchLink.segment } })
      : null,
  ]);
}

/** The profile: the nickname card with "Edit", and the privacy notice. */
function buildProfile(model) {
  return buildElement('div', { className: 'part1-body' }, [
    buildElement('h2', { className: 'part1-section-label', text: model.profileLabel }),
    buildElement('div', { className: 'nickname-card' }, [
      buildElement('div', {}, [
        buildElement('div', { className: 'nickname-label', text: model.nicknameLabel }),
        buildElement('div', { className: 'nickname-value', text: model.nickname }),
      ]),
      buildButton(model.editText, { className: 'button', data: { control: 'edit' } }),
    ]),
    buildElement('h2', { className: 'part1-section-label', text: model.aboutLabel }),
    buildValueRow({ label: model.privacyText, value: '', control: 'privacy' }),
  ]);
}

/** The edit of the nickname: the box, the message, the rule, "Cancel", and "Save". */
function buildEdit(model) {
  const isSaveDisabled = model.rejectedText !== null && model.rejectedText === model.text;
  const save = buildButton(model.saveText, {
    className: 'button button-accent',
    data: { control: 'save', rejectedText: model.rejectedText ?? '' },
    isDisabled: isSaveDisabled,
  });
  save.id = 'p01-save';
  return buildElement('div', { className: 'part1-body' }, [
    buildTextField({ id: 'editNickname', label: model.label, text: model.text, hint: null }, ACCOUNT_INPUT_ID.EDIT),
    model.errorText ? buildFieldMessage(model.errorText) : null,
    buildElement('p', { className: 'form-hint', text: model.rule }),
    buildElement('div', { className: 'sheet-footer sheet-footer-two' }, [
      buildButton(model.cancelText, { className: 'button', data: { control: 'cancel' } }),
      save,
    ]),
  ]);
}

/**
 * After a message of P01-E, "Save" is not available until the text changes (draft P01-E).
 * @param {HTMLElement} section - the section of P01
 */
export function updateSaveAvailability(section) {
  const save = section.querySelector('#p01-save');
  const input = section.querySelector(`#${ACCOUNT_INPUT_ID.EDIT}`);
  if (!save || !input || save.dataset.rejectedText === '') {
    return;
  }
  save.disabled = input.value === save.dataset.rejectedText;
}
