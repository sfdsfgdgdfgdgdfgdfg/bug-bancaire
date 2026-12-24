const whole = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
/** Arrondi vers le bas : on n'affiche jamais plus que ce que l'on possède. */
export function euros(n: number): string {
  const big = Math.abs(n) >= 1e9 ? [1e9, 'Md€'] as const : Math.abs(n) >= 1e6 ? [1e6, 'M€'] as const : null;
  if (big) return `${(Math.trunc((n / big[0]) * 100) / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 })}\u00a0${big[1]}`;
  return `${whole.format(n < 0 ? Math.ceil(n) : Math.floor(n + 1e-6))}\u00a0€`;
}
export const signed = (n: number) => `${n >= 0 ? '+' : '−'}${euros(Math.abs(Math.round(n)))}`;
export const percent = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n * 100).toFixed(1).replace('.', ',')} %`;
export function price(n: number): string {
  const digits = n >= 10000 ? 0 : n >= 1000 ? 1 : n >= 100 ? 2 : n >= 10 ? 3 : n >= 1 ? 4 : n >= 0.01 ? 5 : 6;
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits })} €`;
}
export const timer = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const two = (n: number) => String(n).padStart(2, '0');
/** Durée lisible : « 50 s », « 12 min », « 3 h 20 », « 2 j 4 h ». */
export function span(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s`;
  const min = Math.floor(s / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return min % 60 ? `${h} h ${two(min % 60)}` : `${h} h`;
  return h % 24 ? `${Math.floor(h / 24)} j ${h % 24} h` : `${h / 24} j`;
}
