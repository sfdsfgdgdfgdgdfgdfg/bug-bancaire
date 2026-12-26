import { useEffect, useState } from 'react';
import type { Tab } from './App';

type Step = { text: string; tab?: Tab; focus: string };
const LONG: Step[] = [
  { focus: 'rue', tab: 'rue', text: 'Ta rue. Tape les passants pour leurs pourboires, sauf ceux en costume gris.' },
  { focus: 'affaires', tab: 'affaires', text: 'Dans Affaires, construis un distributeur. Il rapporte de l’argent et te donne un coffre.' },
  { focus: 'rue', tab: 'rue', text: '« À faire maintenant » te dit toujours quoi faire. Les petits boulots paient et avancent tes chantiers.' },
  { focus: 'suspicion', tab: 'rue', text: 'Tricher fait monter la suspicion : à 100, ton compte gèle.' },
  { focus: 'bug', tab: 'rue', text: 'Quand l’appli bugue, tu peux en profiter. S’il te vouvoie, c’est un piège.' },
];
const SHORT: Step[] = [
  { focus: 'solde', text: 'La banque t’a versé 1000 € par erreur. Dimanche à 20 h, tout ce qui n’est pas au coffre disparaît.' },
  { focus: 'marche', tab: 'marche', text: 'Achète une crypto quand sa courbe monte. Revends avant qu’elle retombe.' },
  { focus: 'empire', tab: 'empire', text: 'Une boutique rapporte chaque jour et ouvre un coffre. L’argent au coffre est sauvé, mais bloqué.' },
  { focus: 'suspicion', text: 'Tricher fait monter la suspicion. À 100, ton compte gèle et tu perds 40 % du reste.' },
  { focus: 'bug', tab: 'marche', text: 'Quand l’appli bugue, tu peux en profiter. S’il te vouvoie, c’est un piège.' },
];
const STEP_MS = 5200;

/** 5 bulles de 5,2 s : 26 s au plus, pendant que la partie tourne. */
export function Tutorial({ long, paused, setTab, onFocus, onDone }: { long: boolean; paused: boolean; setTab: (t: Tab) => void; onFocus: (f: string) => void; onDone: () => void }) {
  const [i, setI] = useState(0);
  const STEPS = long ? LONG : SHORT;
  const step = STEPS[i];
  useEffect(() => {
    if (step.tab) setTab(step.tab);
    onFocus(step.focus);
  }, [step, setTab, onFocus]);
  useEffect(() => {
    if (paused) return;
    const id = setTimeout(() => (i + 1 < STEPS.length ? setI(i + 1) : onDone()), STEP_MS);
    return () => clearTimeout(id);
  }, [i, paused, onDone, STEPS.length]);
  return (
    <aside className="tuto" aria-live="polite">
      <p>{step.text}</p>
      <div><span>{i + 1} sur {STEPS.length}</span><button onClick={onDone}>Passer</button><button className="primary" onClick={() => (i + 1 < STEPS.length ? setI(i + 1) : onDone())}>{i + 1 < STEPS.length ? 'Suivant' : 'Jouer'}</button></div>
    </aside>
  );
}
