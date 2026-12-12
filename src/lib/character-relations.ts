import type { CollectionEntry } from 'astro:content';
import { compareChapter, parseChapterId } from './chapter-index.mjs';
import { getAllEntries, linkName, urlOf, type Linked } from './wiki';

type RelationData = CollectionEntry<'characters'>['data']['relations'][number];

export type CharacterRelation = Omit<RelationData, 'to'> & {
  person: Linked;
  incoming: boolean;
};

export const CHARACTER_RELATIONS_ID = 'character-relations';
export const mutualRelationTypes: ReadonlySet<string> = new Set(['同期', '挚友', '朋友', '友人', '同伴', '同学', '舍友', '对手']);

async function buildCharacterRelations() {
  const characters = (await getAllEntries()).filter((entry) => entry.collection === 'characters');
  const byUrl = new Map(characters.map((entry) => [urlOf(entry), entry]));
  const outgoing = new Map<string, CharacterRelation[]>();
  const incoming = new Map<string, CharacterRelation[]>();

  for (const [url, entry] of byUrl) {
    const relations: CharacterRelation[] = [];
    for (const { to, ...data } of entry.data.relations) {
      const person = linkName(to);
      if (!person || person.url === url) continue;
      relations.push({ ...data, person, incoming: false });

      if (!person.url || !byUrl.has(person.url)) continue;
      const reverse = incoming.get(person.url) ?? [];
      reverse.push({ ...data, person: { text: entry.data.title, url }, incoming: true });
      incoming.set(person.url, reverse);
    }
    outgoing.set(url, relations);
  }

  for (const [url, relations] of outgoing) {
    for (const relation of incoming.get(url) ?? []) {
      const { type, person, spoiler, note } = relation;
      const reciprocal = mutualRelationTypes.has(type)
        && relations.find((record) => record.type === type && record.person.url === person.url);
      if (!reciprocal) {
        relations.push(relation);
        continue;
      }

      // 双向关系只占一条，取较晚的揭示话数。
      if (spoiler !== undefined && (
        reciprocal.spoiler === undefined || !parseChapterId(spoiler) || compareChapter(spoiler, reciprocal.spoiler) > 0
      )) {
        reciprocal.spoiler = spoiler;
      }
      reciprocal.note ??= note;
    }
  }
  return outgoing;
}

let relationCache: ReturnType<typeof buildCharacterRelations> | undefined;

export function getCharacterRelationIndex() {
  return import.meta.env.DEV ? buildCharacterRelations() : (relationCache ??= buildCharacterRelations());
}
