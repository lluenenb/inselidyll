import type { OnlineGame } from '../online/protocol';
import { voters, votesNeeded, type UndoTo } from '../online/undo';
import { Modal } from './Modal';

const WHAT: Record<UndoTo, [string, string]> = {
  finish: ['Noch einmal bauen', 'Steine und Tiere bleiben, nur die drei Steine werden neu gesetzt.'],
  take: ['Steine und Tier neu wählen', 'Der ganze Zug beginnt von vorne.'],
};
const list = (names: string[]) => names.join(', ').replace(/, ([^,]*)$/, ' und $1');
/** Wessen Zug danach schon begonnen hat und mit verloren geht. */
function lost(g: OnlineGame, names: string[], who: number, to: UndoTo) {
  const steps = g.steps ?? [], at = steps.findLastIndex((s) => s.who === who && s.to === to);
  const others = [...new Set(steps.slice(at).map((s) => s.who))].filter((i) => i !== who).map((i) => names[i]);
  return others.length ? `Auch der Zug von ${list(others)} beginnt dann neu.` : '';
}

/** Um Erlaubnis bitten, den eigenen Zug zurückzunehmen. */
export function UndoSheet({ game, names, who, busy, onAsk, onClose }: { game: OnlineGame; names: string[]; who: number; busy: boolean; onAsk: (to: UndoTo) => void; onClose: () => void }) {
  const options = (['finish', 'take'] as const).filter((to) => game.steps?.some((s) => s.who === who && s.to === to));
  return <Modal title="Zug zurücknehmen" onClose={onClose}><div className="actions undo-sheet">
    {options.length ? <>
      <p>Die anderen stimmen ab, ob sie es erlauben. So lange ruht das Spiel.</p>
      {options.map((to) => <button type="button" key={to} className="choice" disabled={busy} onClick={() => onAsk(to)}><b>{WHAT[to][0]}</b><small>{WHAT[to][1]} {lost(game, names, who, to)}</small></button>)}
    </> : <p>Gerade geht das nicht mehr: Die nächste Person hat ihren Zug schon beendet.</p>}
    <button type="button" onClick={onClose}>Zurück</button></div></Modal>;
}

export function VoteCard({ game, names, who, busy, onVote }: { game: OnlineGame; names: string[]; who: number; busy: boolean; onVote: (yes: boolean) => void }) {
  const v = game.vote!, mine = v.who === who, voted = v.yes.includes(who) || v.no.includes(who), all = voters(game, v.who), need = votesNeeded(game, v.who);
  return <div className="pause-cover"><section className="pause-card vote" role="dialog" aria-modal="true" aria-label="Abstimmung">
    <h2>{mine ? 'Die anderen stimmen ab' : 'Zug zurücknehmen?'}</h2>
    <p>{mine ? <><b>{WHAT[v.to][0]}</b></> : <><b>{names[v.who]}</b> bittet darum: <b>{WHAT[v.to][0]}</b></>}</p>
    <p className="soft">{WHAT[v.to][1]} {lost(game, names, v.who, v.to)}</p>
    <ul>{all.map((i) => <li key={i} className={v.yes.includes(i) ? 'yes' : v.no.includes(i) ? 'no' : ''}><span>{i === who ? 'Du' : names[i]}</span><b>{v.yes.includes(i) ? '✓ Ja' : v.no.includes(i) ? '✕ Nein' : '…'}</b></li>)}</ul>
    {all.length > 1 && <p className="soft">{need === all.length ? 'Alle müssen zustimmen.' : `Es braucht ${need} Ja-Stimmen.`}</p>}
    {mine ? <button type="button" disabled={busy} onClick={() => onVote(false)}>Doch nicht</button>
      : !voted && <div className="yes-no"><button type="button" disabled={busy} onClick={() => onVote(false)}>Ablehnen</button><button type="button" className="primary" disabled={busy} onClick={() => onVote(true)}>Erlauben</button></div>}
  </section></div>;
}
