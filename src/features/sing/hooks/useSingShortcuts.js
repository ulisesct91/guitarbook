import { useEffect, useEffectEvent } from 'react';
import { SING_ACTIONS, createActionGate, getSingAction } from '../utils/singShortcuts.js';

const isTextField = (target) => target.closest('input, select, textarea, [contenteditable="true"]') !== null;

/**
 * Keyboard and presentation remote in sing mode. They work with the focus on
 * any button, as it is after clicking one. Space only belongs to the focused
 * button for someone moving with Tab.
 */
export function useSingShortcuts({ enabled, onAction }) {
  const run = useEffectEvent(onAction);

  useEffect(() => {
    if (!enabled) return undefined;
    const allow = createActionGate();
    let usesTab = false;
    let spaceTaken = false;

    const onPointerDown = () => {
      usesTab = false;
    };
    const onKeyDown = (event) => {
      if (event.key === 'Tab') usesTab = true;
      const action = getSingAction(event);
      const target = event.target instanceof Element ? event.target : document.body;
      if (!action || isTextField(target)) return;
      const isSpace = action === SING_ACTIONS.TOGGLE;
      if (isSpace && usesTab && target.closest('button, a')) return;
      event.preventDefault();
      spaceTaken ||= isSpace;
      if (allow(action, event.timeStamp, event.repeat)) run(action);
    };
    // Some browsers click the focused button when Space is released.
    const onKeyUp = (event) => {
      if (event.key !== ' ' || !spaceTaken) return;
      spaceTaken = false;
      event.preventDefault();
    };

    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [enabled]);
}
