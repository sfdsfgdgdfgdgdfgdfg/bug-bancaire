import { useCallback, useRef } from 'react';
import { calm } from './jeux/outils';

/** Ce qui se fait déjà glisser ou toucher à l'horizontale garde son geste : la rue, les courbes, les champs. */
const OWN = '.strip, .chart, input, .plans';
/** Le bord de l'écran sert au retour du téléphone. */
const EDGE = 22;
const START = 12;

/**
 * Glisser d'une page à l'autre. `go(1)` : page suivante, `go(-1)` : précédente ; renvoie faux au bout.
 * À poser sur la zone qui défile. Écouteurs natifs : un jeu ouvert par-dessus ne déclenche rien.
 */
export function useSwipe(go: (way: 1 | -1) => boolean) {
  const latest = useRef(go);
  latest.current = go;
  const clean = useRef<() => void>(() => {});
  return useCallback((el: HTMLElement | null) => {
    clean.current();
    clean.current = () => {};
    if (!el) return;
    let from: { x: number; y: number; t: number } | null = null;
    let sideways = false;
    const rest = (animate: boolean) => { el.style.transition = animate && !calm() ? 'transform .18s ease-out' : ''; el.style.transform = ''; };
    const down = (e: TouchEvent) => {
      const { clientX: x, clientY: y } = e.touches[0];
      sideways = false;
      from = e.touches.length === 1 && x > EDGE && x < window.innerWidth - EDGE && !(e.target as Element).closest(OWN) ? { x, y, t: e.timeStamp } : null;
    };
    const move = (e: TouchEvent) => {
      if (!from) return;
      const dx = e.touches[0].clientX - from.x; const dy = e.touches[0].clientY - from.y;
      if (!sideways) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < START) return;
        // Le premier mouvement décide : vertical, on laisse défiler.
        if (e.touches.length > 1 || Math.abs(dx) < 1.4 * Math.abs(dy)) { from = null; return; }
        sideways = true;
      }
      if (e.cancelable) e.preventDefault();
      if (!calm()) { el.style.transition = ''; el.style.transform = `translateX(${dx * 0.45}px)`; }
    };
    const up = (e: TouchEvent) => {
      if (!from || !sideways) { from = null; return; }
      const dx = e.changedTouches[0].clientX - from.x;
      const fast = Math.abs(dx) / Math.max(1, e.timeStamp - from.t) > 0.45;
      from = null;
      const way = dx < 0 ? 1 : -1;
      if ((Math.abs(dx) > 90 || (fast && Math.abs(dx) > 40)) && latest.current(way)) {
        // La nouvelle page arrive du côté où l'on allait.
        if (calm()) { rest(false); return; }
        el.style.transition = '';
        el.style.transform = `translateX(${way * 60}px)`;
        requestAnimationFrame(() => requestAnimationFrame(() => rest(true)));
      } else rest(true);
    };
    const cancel = () => { from = null; rest(true); };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', up);
    el.addEventListener('touchcancel', cancel);
    clean.current = () => { el.removeEventListener('touchstart', down); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', up); el.removeEventListener('touchcancel', cancel); };
  }, []);
}
