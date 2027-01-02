import { ANIMALS, PACKS, type AnimalCard } from '../engine/animals';
import { cardImage } from '../scene/cardArt';
import { Habitat } from './Card';
import { Modal } from './Modal';
import { PointsGrid } from './Points';

const entry = (a: AnimalCard) => <li key={a.id}><b>{a.name}</b><img src={cardImage(a.id)} alt="" width="480" height="320" /><p><Habitat text={a.habitat} /></p><span>{a.points.join(' / ')}</span></li>;

export function Rules({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Regeln" onClose={onClose}>
      <h3>Dein Zug</h3>
      <ol>
        <li>Nimm eine Dreiergruppe Steine und, wenn du magst, eine Tierkarte. Du darfst höchstens vier unvollständige Karten haben und jede Tierart nur einmal. Hast du nur Steine genommen, kannst du dir bis zum Ende deines Zuges noch ein Tier holen.</li>
        <li>Setze alle drei Steine. Tiere dürfen in fertige Lebensräume einziehen, auch mehrere pro Zug.</li>
        <li>Bis du den Zug beendest, kannst du neue Steine antippen oder ziehen, um sie zu verschieben. Auch ein Tier zieht beim Antippen wieder aus. Die Insel drehst du beim Bauen über das Meer oder mit zwei Fingern. Das Nehmen selbst ist endgültig.</li>
      </ol>
      <p>Die Partie endet, wenn höchstens zwei Felder frei bleiben oder der Beutel leer ist. Zu mehreren wird die Runde noch zu Ende gespielt. Die letzte Runde sagt das Spiel automatisch an. Auch der Himmel verrät es: Je weniger Felder auf der vollsten Insel frei sind, desto später wird der Tag, für alle gleich.</p>
      <h3>Zu mehreren</h3>
      <p>Wer die meisten Punkte hat, gewinnt. Bei Gleichstand liegt vorn, wer mehr Tiere angesiedelt hat.</p>
      <p><strong>Nacheinander:</strong> Erst wenn jemand fertig gebaut hat, ist die nächste Person dran. Alle anderen sehen live zu. Nimmt eine ganze Runde lang niemand ein Tier, kommen fünf neue Tiere in die Mitte. Vertippt? Du kannst die anderen bitten, deinen Zug zurücknehmen zu dürfen, bis die nächste Person fertig ist. Die Mehrheit entscheidet.</p>
      <p><strong>Nebeneinander:</strong> Du baust in Ruhe, während die nächste Person schon Steine nimmt.</p>
      <h3>Landschaften</h3>
      <PointsGrid />
      <h3>Tiere</h3>
      <p>Orange umrandet ist der Platz des Tiers. Eine Zahl wie „Baum 2“ verlangt genau diese Höhe. Der gestreifte Sockel heißt: Das Haus darf auf Holz, Stein oder Rot stehen. Jedes Tier gibt es nur einmal pro Partie. Muster darfst du drehen und spiegeln. Das Feld mit dem Tier ist danach gesperrt, die übrigen bleiben frei nutzbar.</p>
      <ul className="rules-animals">
        {ANIMALS.map(entry)}
      </ul>
      {PACKS.map((p) => <div key={p.id}><h3>{p.name}</h3><p>Diese Tiere kannst du vor einer Partie dazunehmen.</p><ul className="rules-animals">{p.animals.map(entry)}</ul></div>)}
    </Modal>
  );
}
