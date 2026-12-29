import { NEIGHBORS } from '../engine/board';
import { newGame, type Action, type Game } from '../engine/game';
import type { Stone } from '../engine/landscape';

export interface Step {
  text: string;
  /** Beschriftung für reine Leseschritte; sonst geht es mit der passenden Aktion weiter. */
  button?: string;
  allow?: (a: Action, g: Game) => boolean;
  /** Hervorgehobene Auswahl beim Nehmen. */
  take?: { display: number; card: string | null };
}

const placing = (stone: Stone, where: (cell: number, g: Game) => boolean = () => true) => (a: Action, g: Game) =>
  a.type === 'place' && g.players[0].hand[a.hand] === stone && where(a.cell, g);
const taking = (display: number, card: string | null) => ({
  take: { display, card },
  allow: (a: Action) => a.type === 'take' && a.display === display && a.card === card,
});
const finish = (a: Action) => a.type === 'finish';
const top = (g: Game, i: number) => g.players[0].cells[i].stack.at(-1);

export function tutorialGame(): Game {
  const g = newGame(1, 7);
  g.displays[0] = ['water', 'field', 'leaf'];
  g.displays[1] = ['wood', 'leaf', 'rock'];
  g.market = ['frog', 'squirrel', 'koala', 'raccoon', 'llama'];
  g.deck = ['hare', 'bear'];
  return g;
}

export const STEPS: Step[] = [
  { text: 'Das ist deine Insel. Zieh über das Meer oder die Wiese, um sie zu drehen, und zoome mit zwei Fingern oder dem Mausrad.', button: 'Weiter' },
  { text: 'Jeder Zug beginnt mit drei Steinen. Wähle die markierte Gruppe und dazu den Frosch. Er sitzt auf Wasser und braucht einen kleinen Baum daneben.', ...taking(0, 'frog') },
  { text: 'Jetzt wird gebaut. Tippe auf einen weißen Kreis, um das Wasser zu setzen. Du kannst den Stein auch dorthin ziehen.', allow: placing('water') },
  { text: 'Setze die Krone direkt neben das Wasser. Allein am Boden ist sie ein kleiner Baum der Höhe 1.', allow: placing('leaf', (c, g) => NEIGHBORS[c].some((n) => top(g, n) === 'water')) },
  { text: 'Fertig ist der Lebensraum! Die Blumen darfst du frei setzen. Sie bringen Punkte, sobald ein zweites Blumenfeld daneben liegt.', allow: placing('field') },
  { text: 'Der Frosch leuchtet, weil er einziehen kann. Tippe unten auf den Frosch und dann auf das orange markierte Wasser.', allow: (a) => a.type === 'settle' },
  { text: 'Je öfter ein Tier einzieht, desto mehr Punkte bringt seine Karte. Sein Feld ist ab jetzt gesperrt. Beende den Zug.', allow: finish },
  { text: 'Nimm nun die markierte Gruppe, diesmal ohne Tierkarte.', ...taking(1, null) },
  { text: 'Setze den Stamm auf ein leeres Feld.', allow: placing('wood', (c, g) => !g.players[0].cells[c].stack.length) },
  { text: 'Setze die Krone oben auf den Stamm. Je höher der Baum, desto mehr Punkte.', allow: placing('leaf', (c, g) => top(g, c) === 'wood') },
  { text: 'Der Berg darf auf ein freies Feld. Er zählt erst, wenn ein zweiter Berg daneben steht.', allow: placing('rock') },
  { text: 'In einer echten Partie kannst du bis hierhin jeden neuen Stein noch verschieben oder zurücknehmen. Beende den Zug.', allow: finish },
  { text: 'Die Partie endet, wenn höchstens zwei Felder frei sind. Alle Regeln findest du jederzeit im Menü oben rechts.', button: 'Eigene Partie starten' },
];
