import { useSyncExternalStore } from 'react';

/** Größe der Bedienung. Gilt nur auf diesem Gerät; Schrift, Knöpfe und Bilder wachsen gemeinsam (siehe data-size in styles.css). */
export const SIZES = [{ id: 'normal', name: 'Normal' }, { id: 'gross', name: 'Groß' }, { id: 'riesig', name: 'Sehr groß' }] as const;
export type Size = (typeof SIZES)[number]['id'];
const KEY = 'inselidyll.groesse.v1';

let size: Size = 'normal';
try { size = SIZES.find((s) => s.id === localStorage.getItem(KEY))?.id ?? 'normal'; } catch { /* ohne Speicher */ }
const listeners = new Set<() => void>();
const show = () => { document.documentElement.dataset.size = size; };
show();

export const currentSize = () => size;
/** Größe, die sich beim Umstellen sofort aktualisiert. */
export const useSize = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, currentSize);
export function setSize(to: Size) {
  size = to;
  show();
  listeners.forEach((l) => l());
  try { localStorage.setItem(KEY, to); } catch { /* gilt dann bis zum Neuladen */ }
}
