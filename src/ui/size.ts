import { useSyncExternalStore } from 'react';

/** Größe der Bedienung. Gilt nur auf diesem Gerät; Schrift, Knöpfe und Bilder wachsen gemeinsam (siehe data-size in styles.css). */
export const SIZES = [{ id: 'normal', name: 'Normal' }, { id: 'gross', name: 'Groß' }, { id: 'riesig', name: 'Sehr groß' }] as const;
export type Size = (typeof SIZES)[number]['id'];
const KEY = 'inselidyll.groesse.v1';

const listeners = new Set<() => void>();
let size: Size = 'normal';
try { size = SIZES.find((s) => s.id === localStorage.getItem(KEY))?.id ?? 'normal'; } catch { /* ohne Speicher */ }
/** Ab dieser kürzeren Bildschirmseite wächst die Bedienung mit dem Bildschirm mit (Tablet, Computer). */
const ROOMY = 600;
const EXTRA: Record<Size, [upright: number, wide: number]> = { normal: [1, 1], gross: [1.1, 1.07], riesig: [1.2, 1.14] };
/** Vergrößerung für große Bildschirme, `null` auf dem Handy. */
function screenScale(): number | null {
  const w = innerWidth, h = innerHeight;
  if (Math.min(w, h) < ROOMY) return null;
  const wide = w > h, fit = wide ? Math.min(w / 850, h / 570) : Math.min(w / 500, h / 680);
  return Math.max(1, Math.min(2, fit)) * EXTRA[size][wide ? 1 : 0];
}
/** Handy: feste Stufen mit Reitern. Große Bildschirme: alles wächst, die Übersicht über alle Tiere bleibt. */
let layout: Size = size;
const show = () => {
  const scale = screenScale(), root = document.documentElement;
  layout = scale ? 'normal' : size;
  root.dataset.size = layout;
  root.toggleAttribute('data-roomy', !!scale);
  for (const [name, value] of [['--z', scale], ['--z-bar', scale && Math.max(1, scale * 0.92)], ['--z-modal', scale && Math.max(1, scale * (innerWidth > innerHeight ? 0.76 : 0.85))]] as const) value ? root.style.setProperty(name, value.toFixed(3)) : root.style.removeProperty(name);
};
show();
addEventListener('resize', () => { show(); listeners.forEach((l) => l()); });

export const currentSize = () => size;
/** Aufbau der Bedienung; aktualisiert sich beim Umstellen und beim Drehen des Geräts. */
export const useSize = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => layout);
/** Um wie viel die Bedienung auf großen Bildschirmen wächst. */
export const uiScale = () => screenScale() ?? 1;
export function setSize(to: Size) {
  size = to;
  show();
  listeners.forEach((l) => l());
  try { localStorage.setItem(KEY, to); } catch { /* gilt dann bis zum Neuladen */ }
}
