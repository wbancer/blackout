import { STICK_R, type createTouch } from '../input/touch';
import type { GameState } from '../sim/game';

// Elements of the page, not of the world: the canvas ends at the picture, and on a long phone they lie beside it.

const ICONS = {
  jump: '<path d="M12 20V5M5 12l7-7 7 7"/>',
  /** The plug is out of the socket or in it. */
  cable: '<path d="M2 12h5"/><path class="plug" d="M7 8h4v8H7zM11 10h3M11 14h3"/><path d="M22 12h-3M19 7h-3v10h3z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
};
const icon = (name: keyof typeof ICONS) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

const KNOB = 52;
const STYLE = `
#touch { position: fixed; inset: 0; z-index: 1; touch-action: none; font-size: 13px; line-height: 1; font-weight: bold; color: #f6ead2; }
#touch[hidden], #touch [hidden] { display: none; }
#touch button, #touch .ring, #touch .knob { position: absolute; box-sizing: border-box; border: 2px solid currentColor; border-radius: 50%; }
#touch button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; padding: 0; background: #10131f; color: inherit; font: inherit; opacity: 0.4; }
#touch button.pressed { opacity: 0.85; }
#touch svg { width: 42%; }
#touch .stick-zone { position: absolute; inset: 0 60% 0 0; }
#touch .ring { width: ${2 * STICK_R}px; height: ${2 * STICK_R}px; margin: -${STICK_R}px; left: calc(max(16px, env(safe-area-inset-left)) + ${STICK_R}px); top: calc(100% - max(20px, env(safe-area-inset-bottom)) - ${STICK_R}px); opacity: 0.25; pointer-events: none; }
#touch .ring.pressed { opacity: 0.6; }
#touch .knob { width: ${KNOB}px; height: ${KNOB}px; left: calc(50% - ${KNOB / 2}px); top: calc(50% - ${KNOB / 2}px); background: currentColor; }
#touch .jump { width: 88px; height: 88px; right: max(16px, env(safe-area-inset-right)); bottom: max(20px, env(safe-area-inset-bottom)); }
#touch .cable { width: 72px; height: 72px; right: calc(max(16px, env(safe-area-inset-right)) + 8px); bottom: calc(max(20px, env(safe-area-inset-bottom)) + 104px); }
#touch .cable[aria-pressed=true] { opacity: 0.9; color: #ffe3fa; border-color: #ff5fe0; background: #6a1f5e; box-shadow: 0 0 16px 3px #ff5fe0; }
#touch .cable[aria-pressed=true] .plug { transform: translateX(3px); }
#touch .pause { width: 48px; height: 48px; right: calc(max(16px, env(safe-area-inset-right)) + 20px); top: max(12px, env(safe-area-inset-top)); }
`;

/** The controls for thumbs. While the game waits for Space, a tap anywhere is one, but for the pause button. */
export function createTouchControls(touch: ReturnType<typeof createTouch>, on: { cable(): void; pause(): void }) {
  const view = document.createElement('div');
  view.id = 'touch';
  view.hidden = true;
  const button = (name: keyof typeof ICONS, label: string) => `<button type="button" class="${name}" tabindex="-1" aria-label="${label}">${icon(name)}${name === 'pause' ? '' : label}</button>`;
  view.innerHTML = `<style>${STYLE}</style><div class="stick-zone"></div><div class="ring"><div class="knob"></div></div>${button('cable', 'Cable')}${button('jump', 'Jump')}${button('pause', 'Pause')}`;
  const find = (name: string) => view.querySelector<HTMLElement>(`.${name}`)!;
  const [zone, ring, knob, cable, jump, pause] = ['stick-zone', 'ring', 'knob', 'cable', 'jump', 'pause'].map(find) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];

  /** What the controls are there for: to play, to go on, or nothing. */
  let use: 'play' | 'wait' | null = null;

  // No click follows for a second finger, so everything happens when it lands.
  view.addEventListener('pointerdown', (event) => {
    const { pointerId: id, clientX: x, clientY: y } = event;
    const target = event.target as Element;
    if (pause.contains(target)) return on.pause();
    if (use === 'wait') {
      touch.press('jump', id, x, y);
      return touch.lift(id);
    }
    if (cable.contains(target)) return on.cable();
    if (jump.contains(target)) touch.press('jump', id, x, y);
    else if (zone.contains(target)) touch.press('stick', id, x, y);
    else return;
    // Also for a mouse, which is not held by itself where it was pressed.
    view.setPointerCapture(id);
  });
  view.addEventListener('pointermove', ({ pointerId, clientX, clientY }) => touch.move(pointerId, clientX, clientY));
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) view.addEventListener(type, ({ pointerId }) => touch.lift(pointerId));
  // Else a long press opens a magnifying glass, and a double tap zooms.
  view.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
  view.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('blur', touch.letGo);

  return {
    view,
    /** Once per frame. `state`: of the game that they are to be seen over, if any. */
    update(state: Pick<GameState, 'status' | 'stage'> | null, isCableOn: boolean) {
      const next = !state ? null : state.status === 'playing' ? 'play' : 'wait';
      if (next !== use) touch.letGo();
      use = next;
      view.hidden = use === null;
      if (!state) return;
      for (const part of [zone, ring, jump]) part.hidden = use !== 'play';
      cable.hidden = use !== 'play' || state.stage.kind !== 'house';
      cable.setAttribute('aria-pressed', String(isCableOn));
      jump.classList.toggle('pressed', touch.isJumping);
      const { stick } = touch;
      ring.classList.toggle('pressed', stick !== null);
      Object.assign(ring.style, stick ? { left: `${stick.x}px`, top: `${stick.y}px` } : { left: '', top: '' });
      knob.style.transform = stick ? `translate(${stick.dx}px, ${stick.dy}px)` : '';
    },
  };
}
