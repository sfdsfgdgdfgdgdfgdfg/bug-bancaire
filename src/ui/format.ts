const whole = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
/** Arrondi vers le bas : on n'affiche jamais plus que ce que l'on possède. */
export const euros = (n: number) => `${whole.format(n < 0 ? Math.ceil(n) : Math.floor(n + 1e-6))} €`;
export const signed = (n: number) => `${n >= 0 ? '+' : '−'}${whole.format(Math.abs(Math.round(n)))} €`;
export const percent = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n * 100).toFixed(1).replace('.', ',')} %`;
export function price(n: number): string {
  const digits = n >= 100 ? 0 : n >= 1 ? 2 : n >= 0.01 ? 4 : 6;
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits })} €`;
}
export const timer = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
