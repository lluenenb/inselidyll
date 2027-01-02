import { cellAt, HEXES, orientations, type Hex } from './board';
import { landscape, type Cell, type Kind, type Stone } from './landscape';

export interface PatternCell extends Hex { kind: Kind; height?: number }
export interface AnimalCard {
  id: string;
  name: string;
  /** Das erste Feld ist der Platz des Tiers. */
  pattern: PatternCell[];
  /** Lebensraum in Worten; **fett** steht eine genaue Höhe. */
  habitat: string;
  /** Gesamtpunkte nach 1, 2, 3 … Ansiedlungen. */
  points: number[];
}

const at = (q: number, r: number, kind: Kind, height?: number): PatternCell => ({ q, r, kind, height });

export const ANIMALS: AnimalCard[] = [
  { id: 'duck', name: 'Ente', habitat: 'Wasser neben Gebäude', pattern: [at(0, 0, 'water'), at(1, 0, 'building')], points: [2, 4, 8, 13] },
  { id: 'penguin', name: 'Pinguin', habitat: '**Berg 1**, versetzt zwischen zwei Wasserfeldern', pattern: [at(0, 0, 'mountain', 1), at(-1, 0, 'water'), at(1, -1, 'water')], points: [4, 10, 16] },
  { id: 'mouse', name: 'Maus', habitat: 'Gebäude, versetzt zwischen zwei Blumenfeldern', pattern: [at(0, 0, 'building'), at(-1, 0, 'field'), at(1, -1, 'field')], points: [5, 10, 17] },
  { id: 'flamingo', name: 'Flamingo', habitat: 'Wasser mit zwei Blumenfeldern, alle drei berühren sich', pattern: [at(0, 0, 'water'), at(1, 0, 'field'), at(0, 1, 'field')], points: [4, 10, 16] },
  { id: 'ray', name: 'Rochen', habitat: 'Wasser mit zweimal **Berg 1**, alle drei berühren sich', pattern: [at(0, 0, 'water'), at(1, 0, 'mountain', 1), at(0, 1, 'mountain', 1)], points: [4, 10, 16] },
  { id: 'fennec', name: 'Wüstenfuchs', habitat: '**Berg 1** am Ende einer Reihe, daneben **Berg 1**, dann Blumen', pattern: [at(0, 0, 'mountain', 1), at(1, 0, 'mountain', 1), at(2, 0, 'field')], points: [4, 9, 16] },
  { id: 'koala', name: 'Koala', habitat: '**Baum 2** neben **Baum 1**', pattern: [at(0, 0, 'tree', 2), at(1, 0, 'tree', 1)], points: [3, 6, 10, 15] },
  { id: 'hare', name: 'Kaninchen', habitat: '**Baum 1** am Ende einer Reihe, daneben **Baum 1**, dann Gebäude', pattern: [at(0, 0, 'tree', 1), at(1, 0, 'tree', 1), at(2, 0, 'building')], points: [5, 10, 17] },
  { id: 'squirrel', name: 'Eichhörnchen', habitat: 'Gebäude neben **Baum 3**', pattern: [at(0, 0, 'building'), at(1, 0, 'tree', 3)], points: [4, 9, 15] },
  { id: 'meerkat', name: 'Erdmännchen', habitat: '**Berg 1** neben Blumen', pattern: [at(0, 0, 'mountain', 1), at(1, 0, 'field')], points: [2, 5, 9, 14] },
  { id: 'raven', name: 'Rabe', habitat: 'Blumen, versetzt zwischen zwei Gebäuden', pattern: [at(0, 0, 'field'), at(-1, 0, 'building'), at(1, -1, 'building')], points: [4, 9] },
  { id: 'kingfisher', name: 'Eisvogel', habitat: '**Baum 3**, versetzt zwischen zwei Wasserfeldern', pattern: [at(0, 0, 'tree', 3), at(-1, 0, 'water'), at(1, -1, 'water')], points: [5, 11, 18] },
  { id: 'hedgehog', name: 'Igel', habitat: 'Gebäude mit zweimal **Baum 2**, alle drei berühren sich', pattern: [at(0, 0, 'building'), at(1, 0, 'tree', 2), at(0, 1, 'tree', 2)], points: [5, 12] },
  { id: 'bumblebee', name: 'Hummel', habitat: '**Baum 2** mit drei Blumenfeldern im Bogen darum', pattern: [at(0, 0, 'tree', 2), at(1, 0, 'field'), at(0, 1, 'field'), at(-1, 1, 'field')], points: [8, 18] },
  { id: 'boar', name: 'Wildschwein', habitat: '**Baum 2** neben Gebäude', pattern: [at(0, 0, 'tree', 2), at(1, 0, 'building')], points: [4, 8, 13] },
  { id: 'bat', name: 'Fledermaus', habitat: '**Berg 1** neben **Baum 3**', pattern: [at(0, 0, 'mountain', 1), at(1, 0, 'tree', 3)], points: [3, 6, 10, 15] },
  { id: 'bear', name: 'Bär', habitat: '**Baum 1** mit zweimal **Berg 2**, alle drei berühren sich', pattern: [at(0, 0, 'tree', 1), at(1, 0, 'mountain', 2), at(0, 1, 'mountain', 2)], points: [5, 11] },
  { id: 'otter', name: 'Otter', habitat: 'Wasser am Ende einer Reihe, daneben **Baum 1**, dann **Baum 1**', pattern: [at(0, 0, 'water'), at(1, 0, 'tree', 1), at(2, 0, 'tree', 1)], points: [5, 10, 16] },
  { id: 'gecko', name: 'Gecko', habitat: 'Gebäude am Ende einer Reihe, daneben Blumen, dann Blumen', pattern: [at(0, 0, 'building'), at(1, 0, 'field'), at(2, 0, 'field')], points: [5, 10, 16] },
  { id: 'llama', name: 'Lama', habitat: 'Blumen am Ende einer Reihe, daneben Blumen, dann **Berg 2**', pattern: [at(0, 0, 'field'), at(1, 0, 'field'), at(2, 0, 'mountain', 2)], points: [5, 12] },
  { id: 'icewolf', name: 'Polarwolf', habitat: 'Blumen, versetzt zwischen **Baum 2** und **Baum 2**', pattern: [at(0, 0, 'field'), at(-1, 0, 'tree', 2), at(1, -1, 'tree', 2)], points: [5, 10, 17] },
  { id: 'ladybird', name: 'Marienkäfer', habitat: 'Blumen neben **Baum 1**', pattern: [at(0, 0, 'field'), at(1, 0, 'tree', 1)], points: [2, 5, 8, 12, 17] },
  { id: 'frog', name: 'Frosch', habitat: 'Wasser neben **Baum 1**', pattern: [at(0, 0, 'water'), at(1, 0, 'tree', 1)], points: [2, 4, 6, 10, 15] },
  { id: 'peacock', name: 'Pfau', habitat: 'Gebäude, versetzt zwischen zwei Wasserfeldern', pattern: [at(0, 0, 'building'), at(-1, 0, 'water'), at(1, -1, 'water')], points: [5, 10, 17] },
  { id: 'crocodile', name: 'Krokodil', habitat: 'Wasser am Ende einer Reihe, daneben Wasser, dann **Baum 3**', pattern: [at(0, 0, 'water'), at(1, 0, 'water'), at(2, 0, 'tree', 3)], points: [4, 9, 15] },
  { id: 'panther', name: 'Schwarzer Panther', habitat: 'Blumen am Ende einer Reihe, daneben **Baum 2**, dann **Baum 2**', pattern: [at(0, 0, 'field'), at(1, 0, 'tree', 2), at(2, 0, 'tree', 2)], points: [5, 11] },
  { id: 'parrot', name: 'Papagei', habitat: '**Baum 2** mit zwei Wasserfeldern, alle drei berühren sich', pattern: [at(0, 0, 'tree', 2), at(1, 0, 'water'), at(0, 1, 'water')], points: [4, 9, 14] },
  { id: 'snowmonkey', name: 'Schneeaffe', habitat: '**Berg 2** mit zwei Wasserfeldern, alle drei berühren sich', pattern: [at(0, 0, 'mountain', 2), at(1, 0, 'water'), at(0, 1, 'water')], points: [5, 11] },
  { id: 'trout', name: 'Forelle', habitat: 'Wasser neben **Berg 3**', pattern: [at(0, 0, 'water'), at(1, 0, 'mountain', 3)], points: [3, 6, 10, 16] },
  { id: 'raccoon', name: 'Waschbär', habitat: 'Blumen mit drei Wasserfeldern im Bogen darum', pattern: [at(0, 0, 'field'), at(1, 0, 'water'), at(0, 1, 'water'), at(-1, 1, 'water')], points: [6, 12] },
  { id: 'wolf', name: 'Wolf', habitat: '**Baum 3** mit zwei Blumenfeldern, alle drei berühren sich', pattern: [at(0, 0, 'tree', 3), at(1, 0, 'field'), at(0, 1, 'field')], points: [4, 10, 16] },
  { id: 'vulture', name: 'Geier', habitat: '**Berg 3** neben Blumen', pattern: [at(0, 0, 'mountain', 3), at(1, 0, 'field')], points: [5, 11] },
];

/** Thailand-Paket: fast alle Lebensräume verbinden drei verschiedene Landschaften, die Originale nur zwei. */
const THAILAND: AnimalCard[] = [
  { id: 'elephant', name: 'Elefant', habitat: 'Blumen mit Wasser und **Baum 3**, alle drei berühren sich', pattern: [at(0, 0, 'field'), at(1, 0, 'tree', 3), at(0, 1, 'water')], points: [5, 11, 18] },
  { id: 'xtiger', name: 'Tiger', habitat: '**Berg 2** mit **Baum 2** und Wasser, alle drei berühren sich', pattern: [at(0, 0, 'mountain', 2), at(1, 0, 'tree', 2), at(0, 1, 'water')], points: [6, 13, 21] },
  { id: 'gibbon', name: 'Gibbon', habitat: '**Baum 2** am Ende einer Reihe, daneben **Berg 1**, dann Gebäude', pattern: [at(0, 0, 'tree', 2), at(1, 0, 'mountain', 1), at(2, 0, 'building')], points: [5, 11, 18] },
  { id: 'hornbill', name: 'Nashornvogel', habitat: '**Baum 3**, versetzt zwischen Blumen und **Berg 1**', pattern: [at(0, 0, 'tree', 3), at(-1, 0, 'field'), at(1, -1, 'mountain', 1)], points: [5, 11, 18] },
  { id: 'buffalo', name: 'Wasserbüffel', habitat: 'Wasser am Ende einer Reihe, daneben Blumen, dann Gebäude', pattern: [at(0, 0, 'water'), at(1, 0, 'field'), at(2, 0, 'building')], points: [5, 10, 16] },
  { id: 'xbetta', name: 'Kampffisch', habitat: 'Wasser neben Blumen', pattern: [at(0, 0, 'water'), at(1, 0, 'field')], points: [2, 4, 7, 11] },
  { id: 'siamcat', name: 'Siamkatze', habitat: 'Gebäude mit Blumen und **Berg 1**, alle drei berühren sich', pattern: [at(0, 0, 'building'), at(1, 0, 'mountain', 1), at(0, 1, 'field')], points: [5, 10, 16] },
  { id: 'xmonitor', name: 'Bindenwaran', habitat: '**Berg 1** neben Wasser', pattern: [at(0, 0, 'mountain', 1), at(1, 0, 'water')], points: [3, 7, 11, 16] },
];

/** `stones` kommen zusätzlich in den Beutel, damit die Lebensräume des Pakets nicht zu selten aufgehen. */
const HEIMAT: AnimalCard[] = [
  { id: 'xowl', name: 'Uhu', habitat: '**Baum 3** neben **Berg 2**', pattern: [at(0, 0, 'tree', 3), at(1, 0, 'mountain', 2)], points: [5, 12] },
  { id: 'xfox2', name: 'Fuchs', habitat: '**Baum 1**, versetzt zwischen Blumen und **Berg 1**', pattern: [at(0, 0, 'tree', 1), at(-1, 0, 'field'), at(1, -1, 'mountain', 1)], points: [4, 9, 14] },
  { id: 'xbeaver', name: 'Biber', habitat: 'Wasser mit **Baum 2** und **Baum 1**, alle drei berühren sich', pattern: [at(0, 0, 'water'), at(1, 0, 'tree', 2), at(0, 1, 'tree', 1)], points: [5, 11, 17] },
  { id: 'xstork', name: 'Storch', habitat: 'Gebäude am Ende einer Reihe, daneben Wasser, dann Wasser', pattern: [at(0, 0, 'building'), at(1, 0, 'water'), at(2, 0, 'water')], points: [5, 10, 16] },
  { id: 'xturtle', name: 'Schildkröte', habitat: 'Wasser, versetzt zwischen zweimal **Berg 1**', pattern: [at(0, 0, 'water'), at(-1, 0, 'mountain', 1), at(1, -1, 'mountain', 1)], points: [4, 10, 16] },
  { id: 'xdeer', name: 'Reh', habitat: 'Blumen am Ende einer Reihe, daneben **Baum 1**, dann **Baum 2**', pattern: [at(0, 0, 'field'), at(1, 0, 'tree', 1), at(2, 0, 'tree', 2)], points: [5, 11, 18] },
  { id: 'xbutterfly', name: 'Schmetterling', habitat: 'Blumen mit **Baum 1** und Wasser, alle drei berühren sich', pattern: [at(0, 0, 'field'), at(1, 0, 'tree', 1), at(0, 1, 'water')], points: [5, 10, 16] },
  { id: 'xbadger', name: 'Dachs', habitat: '**Berg 1** neben **Baum 1**', pattern: [at(0, 0, 'mountain', 1), at(1, 0, 'tree', 1)], points: [3, 7, 11, 16] },
];
const FARM: AnimalCard[] = [
  { id: 'cow', name: 'Kuh', habitat: 'Blumen, versetzt zwischen Blumen und Wasser', pattern: [at(0, 0, 'field'), at(-1, 0, 'field'), at(1, -1, 'water')], points: [3, 7, 12] },
  { id: 'pig', name: 'Schwein', habitat: 'Wasser mit Gebäude und Blumen, alle drei berühren sich', pattern: [at(0, 0, 'water'), at(1, 0, 'building'), at(0, 1, 'field')], points: [5, 10, 16] },
  { id: 'xhorse', name: 'Pferd', habitat: 'Drei Blumenfelder in einer Reihe, dann Gebäude', pattern: [at(0, 0, 'field'), at(1, 0, 'field'), at(2, 0, 'field'), at(3, 0, 'building')], points: [8, 18] },
  { id: 'farmsheep', name: 'Schaf', habitat: 'Blumen mit zweimal **Berg 1**, alle drei berühren sich', pattern: [at(0, 0, 'field'), at(1, 0, 'mountain', 1), at(0, 1, 'mountain', 1)], points: [4, 8, 13] },
  { id: 'farmhen', name: 'Huhn', habitat: 'Blumen neben Gebäude', pattern: [at(0, 0, 'field'), at(1, 0, 'building')], points: [2, 5, 9, 14] },
  { id: 'goat', name: 'Ziege', habitat: '**Berg 3** neben **Baum 1**', pattern: [at(0, 0, 'mountain', 3), at(1, 0, 'tree', 1)], points: [5, 11] },
  { id: 'goose', name: 'Gans', habitat: 'Wasser, versetzt zwischen Wasser und Gebäude', pattern: [at(0, 0, 'water'), at(-1, 0, 'water'), at(1, -1, 'building')], points: [4, 9, 14] },
  { id: 'dog', name: 'Hofhund', habitat: 'Gebäude neben **Baum 1**', pattern: [at(0, 0, 'building'), at(1, 0, 'tree', 1)], points: [3, 6, 10, 15] },
];
const NORTH: AnimalCard[] = [
  { id: 'reindeer', name: 'Rentier', habitat: 'Blumen mit **Baum 2** und Gebäude, alle drei berühren sich', pattern: [at(0, 0, 'field'), at(1, 0, 'tree', 2), at(0, 1, 'building')], points: [5, 11, 18] },
  { id: 'polarbear', name: 'Eisbär', habitat: '**Berg 2** am Ende einer Reihe, daneben Wasser, dann Wasser', pattern: [at(0, 0, 'mountain', 2), at(1, 0, 'water'), at(2, 0, 'water')], points: [5, 10, 16] },
  { id: 'walrus', name: 'Walross', habitat: 'Wasser neben **Berg 2**', pattern: [at(0, 0, 'water'), at(1, 0, 'mountain', 2)], points: [3, 6, 10, 15] },
  { id: 'seal', name: 'Robbe', habitat: 'Wasser mit **Berg 1** und **Baum 1**, alle drei berühren sich', pattern: [at(0, 0, 'water'), at(1, 0, 'mountain', 1), at(0, 1, 'tree', 1)], points: [5, 10, 16] },
  { id: 'narwhal', name: 'Narwal', habitat: 'Wasser, versetzt zwischen Wasser und **Berg 1**', pattern: [at(0, 0, 'water'), at(-1, 0, 'water'), at(1, -1, 'mountain', 1)], points: [3, 7, 12] },
  { id: 'snowowl', name: 'Schneeeule', habitat: '**Berg 2** neben **Baum 2**', pattern: [at(0, 0, 'mountain', 2), at(1, 0, 'tree', 2)], points: [5, 10, 16] },
  { id: 'husky', name: 'Husky', habitat: 'Gebäude mit **Baum 1** und **Berg 1**, alle drei berühren sich', pattern: [at(0, 0, 'building'), at(1, 0, 'tree', 1), at(0, 1, 'mountain', 1)], points: [5, 10, 16] },
  { id: 'robin', name: 'Rotkehlchen', habitat: '**Baum 1**, versetzt zwischen Blumen und Gebäude', pattern: [at(0, 0, 'tree', 1), at(-1, 0, 'field'), at(1, -1, 'building')], points: [5, 10, 16] },
  { id: 'santa', name: 'Weihnachtsmann', habitat: 'Gebäude am Ende einer Reihe, daneben **Baum 1**, dann **Baum 2**', pattern: [at(0, 0, 'building'), at(1, 0, 'tree', 1), at(2, 0, 'tree', 2)], points: [6, 12, 19] },
  { id: 'elf', name: 'Weihnachtself', habitat: 'Gebäude neben **Berg 1**', pattern: [at(0, 0, 'building'), at(1, 0, 'mountain', 1)], points: [3, 6, 10, 15] },
  { id: 'snowman', name: 'Schneemann', habitat: '**Berg 1** mit Blumen und **Baum 1**, alle drei berühren sich', pattern: [at(0, 0, 'mountain', 1), at(1, 0, 'field'), at(0, 1, 'tree', 1)], points: [5, 10, 16] },
];
const MAGIC: AnimalCard[] = [
  { id: 'unicorn', name: 'Einhorn', habitat: 'Blumen, versetzt zwischen Wasser und **Baum 2**', pattern: [at(0, 0, 'field'), at(-1, 0, 'water'), at(1, -1, 'tree', 2)], points: [5, 10, 16] },
  { id: 'dragon', name: 'Drache', habitat: '**Berg 3** neben Gebäude', pattern: [at(0, 0, 'mountain', 3), at(1, 0, 'building')], points: [6, 13] },
  { id: 'phoenix', name: 'Phönix', habitat: '**Baum 2** am Ende einer Reihe, daneben **Berg 1**, dann Blumen', pattern: [at(0, 0, 'tree', 2), at(1, 0, 'mountain', 1), at(2, 0, 'field')], points: [5, 11, 18] },
  { id: 'fairy', name: 'Fee', habitat: 'Blumen, im Bogen darum **Baum 1**, Wasser und **Baum 1**', pattern: [at(0, 0, 'field'), at(1, 0, 'tree', 1), at(0, 1, 'water'), at(-1, 1, 'tree', 1)], points: [8, 18] },
  { id: 'mermaid', name: 'Meerjungfrau', habitat: 'Wasser am Ende einer Reihe, daneben Wasser, dann Blumen', pattern: [at(0, 0, 'water'), at(1, 0, 'water'), at(2, 0, 'field')], points: [3, 7, 12] },
  { id: 'griffin', name: 'Greif', habitat: '**Berg 2**, versetzt zwischen **Baum 1** und Blumen', pattern: [at(0, 0, 'mountain', 2), at(-1, 0, 'tree', 1), at(1, -1, 'field')], points: [6, 12, 19] },
  { id: 'golem', name: 'Steingolem', habitat: '**Berg 1** neben **Berg 2**', pattern: [at(0, 0, 'mountain', 1), at(1, 0, 'mountain', 2)], points: [4, 9, 15] },
  { id: 'spirit', name: 'Waldgeist', habitat: '**Baum 1**, versetzt zwischen Wasser und **Baum 2**', pattern: [at(0, 0, 'tree', 1), at(-1, 0, 'water'), at(1, -1, 'tree', 2)], points: [5, 11, 17] },
];
export interface Pack { id: string; name: string; animals: AnimalCard[]; stones: Partial<Record<Stone, number>> }
/** Zusatzpakete, die man vor einer Partie dazunehmen kann. */
export const PACKS: Pack[] = [
  { id: 'thailand', name: 'Thailand-Paket', animals: THAILAND, stones: { rock: 5, wood: 4, leaf: 3 } },
  { id: 'heimat', name: 'Heimische Tiere', animals: HEIMAT, stones: { leaf: 6, rock: 3, field: 3 } },
  { id: 'bauernhof', name: 'Bauernhof', animals: FARM, stones: { field: 6, rock: 3, house: 3 } },
  { id: 'nordpol', name: 'Nordpol', animals: NORTH, stones: { rock: 5, water: 4, house: 3 } },
  { id: 'magie', name: 'Magische Wesen', animals: MAGIC, stones: { leaf: 5, rock: 4, field: 3 } },
];

/** Frühere Tiere: kommen nicht mehr ins Spiel, damit begonnene Partien aber zu Ende gespielt werden können. */
const RETIRED: AnimalCard[] = [
  { id: 'tiger', name: 'Tiger', habitat: '**Berg 2** mit **Baum 2** und Wasser, alle drei berühren sich', pattern: [at(0, 0, 'mountain', 2), at(1, 0, 'tree', 2), at(0, 1, 'water')], points: [5, 11, 18] },
  { id: 'xfox', name: 'Fuchs', habitat: '**Baum 1**, versetzt zwischen Blumen und **Berg 1**', pattern: [at(0, 0, 'tree', 1), at(-1, 0, 'field'), at(1, -1, 'mountain', 1)], points: [5, 10, 16] },
  { id: 'horse', name: 'Pferd', habitat: 'Drei Blumenfelder in einer Reihe, dann Gebäude', pattern: [at(0, 0, 'field'), at(1, 0, 'field'), at(2, 0, 'field'), at(3, 0, 'building')], points: [9, 20] },
  { id: 'betta', name: 'Kampffisch', habitat: 'Wasser neben Blumen', pattern: [at(0, 0, 'water'), at(1, 0, 'field')], points: [2, 5, 8, 12] },
  { id: 'monitor', name: 'Bindenwaran', habitat: '**Berg 1** neben Wasser', pattern: [at(0, 0, 'mountain', 1), at(1, 0, 'water')], points: [2, 5, 8, 12] },
  { id: 'beaver', name: 'Biber', habitat: 'Wasser mit **Baum 1** und **Baum 2**, alle drei berühren sich', pattern: [at(0, 0, 'water'), at(1, 0, 'tree', 2), at(0, 1, 'tree', 1)], points: [5, 11, 18] },
  { id: 'marmot', name: 'Murmeltier', habitat: '**Berg 1** genau zwischen zwei Blumenfeldern', pattern: [at(0, 0, 'mountain', 1), at(-1, 0, 'field'), at(1, 0, 'field')], points: [5, 12, 20] },
  { id: 'stork', name: 'Storch', habitat: 'Gebäude neben Wasser', pattern: [at(0, 0, 'building'), at(1, 0, 'water')], points: [4, 9, 15] },
  { id: 'ibex', name: 'Steinbock', habitat: '**Berg 3** neben **Berg 1**', pattern: [at(0, 0, 'mountain', 3), at(1, 0, 'mountain', 1)], points: [8, 18] },
  { id: 'owl', name: 'Uhu', habitat: '**Baum 3** neben **Berg 2**', pattern: [at(0, 0, 'tree', 3), at(1, 0, 'mountain', 2)], points: [9, 20] },
  { id: 'bee', name: 'Biene', habitat: '**Baum 1**, versetzt zwischen zwei Blumenfeldern', pattern: [at(0, 0, 'tree', 1), at(-1, 0, 'field'), at(1, -1, 'field')], points: [4, 9, 15] },
  { id: 'swan', name: 'Schwan', habitat: 'Wasser, versetzt zwischen Wasser und Blumen', pattern: [at(0, 0, 'water'), at(-1, 0, 'water'), at(1, -1, 'field')], points: [4, 9, 15] },
  { id: 'fox', name: 'Fuchs', habitat: '**Baum 2**, versetzt zwischen Blumen und **Berg 1**', pattern: [at(0, 0, 'tree', 2), at(-1, 0, 'field'), at(1, -1, 'mountain', 1)], points: [6, 13, 21] },
  { id: 'cat', name: 'Katze', habitat: 'Gebäude mit Blumen und **Baum 1**, alle drei berühren sich', pattern: [at(0, 0, 'building'), at(1, 0, 'field'), at(0, 1, 'tree', 1)], points: [6, 13, 21] },
  { id: 'eagle', name: 'Adler', habitat: '**Berg 3** neben Wasser', pattern: [at(0, 0, 'mountain', 3), at(1, 0, 'water')], points: [8, 18] },
  { id: 'woodpecker', name: 'Specht', habitat: '**Baum 3** neben **Baum 1**', pattern: [at(0, 0, 'tree', 3), at(1, 0, 'tree', 1)], points: [8, 18] },
  { id: 'deer', name: 'Reh', habitat: 'Blumen zwischen **Baum 2** und **Baum 2**, in einer Linie', pattern: [at(0, 0, 'field'), at(-1, 0, 'tree', 2), at(1, 0, 'tree', 2)], points: [10, 22] },
  { id: 'dragonfly', name: 'Libelle', habitat: 'Blumen neben Wasser', pattern: [at(0, 0, 'field'), at(1, 0, 'water')], points: [2, 5, 9, 14] },
  { id: 'turtle', name: 'Schildkröte', habitat: '**Berg 1** neben Wasser', pattern: [at(0, 0, 'mountain', 1), at(1, 0, 'water')], points: [3, 6, 10] },
  { id: 'butterfly', name: 'Schmetterling', habitat: 'Blumen, versetzt zwischen Blumen und **Baum 1**', pattern: [at(0, 0, 'field'), at(-1, 0, 'field'), at(1, -1, 'tree', 1)], points: [4, 9, 15] },
  { id: 'badger', name: 'Dachs', habitat: '**Baum 2** neben **Baum 1**', pattern: [at(0, 0, 'tree', 2), at(1, 0, 'tree', 1)], points: [4, 9, 15] },
  { id: 'hen', name: 'Huhn', habitat: 'Blumen, versetzt zwischen Blumen und Gebäude', pattern: [at(0, 0, 'field'), at(-1, 0, 'field'), at(1, -1, 'building')], points: [5, 11, 18] },
  { id: 'swallow', name: 'Schwalbe', habitat: 'Gebäude neben **Berg 1**', pattern: [at(0, 0, 'building'), at(1, 0, 'mountain', 1)], points: [4, 9, 15] },
  { id: 'sheep', name: 'Schaf', habitat: 'Blumen zwischen Blumen und **Berg 1**, in einer Linie', pattern: [at(0, 0, 'field'), at(-1, 0, 'field'), at(1, 0, 'mountain', 1)], points: [4, 9, 15] },
  { id: 'lynx', name: 'Luchs', habitat: '**Berg 2** mit **Berg 1** und **Baum 1**, alle drei berühren sich', pattern: [at(0, 0, 'mountain', 2), at(1, 0, 'mountain', 1), at(0, 1, 'tree', 1)], points: [7, 15, 24] },
];
const KNOWN = [...ANIMALS, ...PACKS.flatMap((p) => p.animals), ...RETIRED];
/** Neu abgestimmte Karten bekommen eine neue Kennung, damit gespeicherte Partien ihre alten Punkte behalten. Die Figur bleibt dieselbe. */
export const FIGURE_OF: Record<string, string> = { xbetta: 'betta', xmonitor: 'monitor', xowl: 'owl', xfox: 'fox', xfox2: 'fox', xtiger: 'tiger', xhorse: 'horse', xbeaver: 'beaver', xstork: 'stork', xturtle: 'turtle', xdeer: 'deer', xbutterfly: 'butterfly', xbadger: 'badger', farmsheep: 'sheep', farmhen: 'hen' };
/** Alle Tiere mit eigener Figur, auch frühere. */
export const FIGURES = KNOWN.map((a) => a.id).filter((id) => !FIGURE_OF[id]);

const byId = new Map(KNOWN.map((a) => [a.id, a]));
export const animal = (id: string): AnimalCard => {
  const a = byId.get(id);
  if (!a) throw new Error(`Unbekannte Tierkarte: ${id}`);
  return a;
};

/** Je Karte und Ankerfeld alle Lagen, die ganz auf dem Brett liegen (einmalig vorberechnet). */
const layouts = new Map(KNOWN.map((a) => {
  const turned = orientations(a.pattern);
  return [a.id, HEXES.map(({ q, r }) =>
    turned.map((l) => l.map((h) => cellAt(q + h.q, r + h.r))).filter((l) => !l.includes(-1)))];
}));

type Land = ReturnType<typeof landscape>;

/** Für ein Ankerfeld die beste Übereinstimmung: Anteil erfüllter Musterfelder (1 = vollständig). */
export function matchAt(cells: Cell[], land: Land[], card: AnimalCard, anchor: number): number {
  if (cells[anchor].animal) return 0;
  let best = 0;
  for (const layout of layouts.get(card.id)![anchor]) {
    let hits = 0;
    layout.forEach((c, i) => {
      const l = land[c], want = card.pattern[i];
      if (l?.kind === want.kind && (want.height === undefined || l.height === want.height)) hits++;
    });
    if (hits > best) best = hits;
  }
  return best / card.pattern.length;
}

export function habitats(cells: Cell[], card: AnimalCard): number[] {
  const land = cells.map(landscape);
  return HEXES.map((_, i) => i).filter((i) => matchAt(cells, land, card, i) === 1);
}
