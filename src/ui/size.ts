/** Größe der Bedienung. Gilt nur auf diesem Gerät; Schrift, Knöpfe und Bilder wachsen gemeinsam (siehe data-size in styles.css). */
export const SIZES = [{ id: 'normal', name: 'Normal' }, { id: 'gross', name: 'Groß' }, { id: 'riesig', name: 'Sehr groß' }] as const;
export type Size = (typeof SIZES)[number]['id'];
const KEY = 'inselidyll.groesse.v1';

let size: Size = 'normal';
try { size = SIZES.find((s) => s.id === localStorage.getItem(KEY))?.id ?? 'normal'; } catch { /* ohne Speicher */ }
const show = () => { document.documentElement.dataset.size = size; };
show();

export const currentSize = () => size;
export function setSize(to: Size) {
  size = to;
  show();
  try { localStorage.setItem(KEY, to); } catch { /* gilt dann bis zum Neuladen */ }
}
