import { ANIMALS } from '../engine/animals';
import type { Stone } from '../engine/landscape';
import { cardImage } from '../scene/cardArt';
import { Habitat } from './Card';
import { StoneArt } from './icons';
import { Modal } from './Modal';

const ROWS: { stones: Stone[]; name: string; build: string; points: string }[] = [
  { stones: ['wood', 'leaf'], name: 'Bäume', build: 'Eine Krone auf 0 bis 2 Stämme. Stämme ohne Krone zählen nicht.', points: 'Höhe 1, 2, 3: 1, 3, 7 Punkte' },
  { stones: ['rock'], name: 'Berge', build: 'Bis zu drei graue Steine stapeln. Zählt nur neben einem anderen Berg.', points: 'Höhe 1, 2, 3: 1, 3, 7 Punkte' },
  { stones: ['water'], name: 'Wasser', build: 'Nur am Boden. Nur dein längster Fluss zählt: der kürzeste Weg zwischen seinen zwei entferntesten Enden.', points: 'Länge 2, 3, 4, 5, 6: 2, 5, 8, 11, 15 Punkte, danach je 4 mehr' },
  { stones: ['field'], name: 'Blumenfelder', build: 'Nur am Boden. Jede zusammenhängende Gruppe ab zwei Feldern zählt einzeln, größere bringen nicht mehr.', points: 'Je Gruppe 5 Punkte' },
  { stones: ['house'], name: 'Gebäude', build: 'Rot auf Stamm, Berg oder Rot. Ein roter Stein allein am Boden ist nur eine Platte und zählt noch nicht. Ringsum müssen mindestens drei verschiedene Steinarten oben liegen: Krone, Stamm, Berg, Blumen, Rot oder Wasser.', points: 'Je Gebäude 5 Punkte' },
];

export function Rules({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Regeln" onClose={onClose}>
      <h3>Dein Zug</h3>
      <ol>
        <li>Nimm eine Dreiergruppe Steine und, wenn du magst, eine Tierkarte. Du darfst höchstens vier unvollständige Karten haben und jede Tierart nur einmal.</li>
        <li>Setze alle drei Steine. Tiere dürfen in fertige Lebensräume einziehen, auch mehrere pro Zug.</li>
        <li>Bis du den Zug beendest, kannst du neue Steine antippen oder ziehen, um sie zu verschieben. Auch ein Tier zieht beim Antippen wieder aus. Die Insel drehst du beim Bauen über das Meer oder mit zwei Fingern. Das Nehmen selbst ist endgültig.</li>
      </ol>
      <p>Die Partie endet, wenn höchstens zwei Felder frei bleiben oder der Beutel leer ist. Zu mehreren wird die Runde noch zu Ende gespielt. Die letzte Runde sagt das Spiel automatisch an.</p>
      <h3>Zu mehreren</h3>
      <p><strong>Nacheinander:</strong> Erst wenn jemand fertig gebaut hat, ist die nächste Person dran. Alle anderen sehen live zu. Nimmt eine ganze Runde lang niemand ein Tier, kommen fünf neue Tiere in die Mitte.</p>
      <p><strong>Nebeneinander:</strong> Du baust in Ruhe, während die nächste Person schon Steine nimmt.</p>
      <h3>Landschaften</h3>
      <ul className="rules-land">
        {ROWS.map((r) => <li key={r.name}><span>{r.stones.map((s) => <StoneArt key={s} stone={s} />)}</span>
          <div><b>{r.name}</b><p>{r.build}</p><strong>{r.points}</strong></div></li>)}
      </ul>
      <h3>Tiere</h3>
      <p>Orange umrandet ist der Platz des Tiers. Eine Zahl wie „Baum 2“ verlangt genau diese Höhe. Ein Gebäude darf auf Stamm, Berg oder Rot stehen. Muster darfst du drehen und spiegeln. Das Feld mit dem Tier ist danach gesperrt, die übrigen bleiben frei nutzbar.</p>
      <ul className="rules-animals">
        {ANIMALS.map((a) => <li key={a.id}><b>{a.name}</b><img src={cardImage(a.id)} alt="" width="480" height="320" /><p><Habitat text={a.habitat} /></p><span>{a.points.join(' / ')}</span></li>)}
      </ul>
    </Modal>
  );
}
