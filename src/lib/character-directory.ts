import { placementOf, type WikiEntry } from './wiki';
import { compareChapter } from './chapter-index.mjs';

export type CharacterEntry = Extract<WikiEntry, { collection: 'characters' }>;
type Chapter = NonNullable<CharacterEntry['data']['firstAppearance']>;

export interface DirectoryBranch {
  kind: 'branch';
  name: string;
  children: DirectoryNode[];
}

export interface DirectoryPerson {
  kind: 'person';
  entry: CharacterEntry;
  from?: Chapter;
  until?: Chapter;
}

export type DirectoryNode = DirectoryBranch | DirectoryPerson;
type CharacterPlacement = DirectoryPerson & { path: readonly string[] };
const TRAINEE_COHORT = '第86期实习司书';

export interface CharacterGroupData {
  name: string;
  total: number;
  direct: DirectoryPerson[];
  branches: DirectoryBranch[];
}

export interface CharacterBand {
  id: string;
  title: string;
  latin: string;
  layout: 'capital' | 'regions' | 'towns' | 'factions';
  groups: CharacterGroupData[];
  total: number;
}

export const CHARACTER_BAND_DEFS = [
  {
    id: 'band-capital',
    title: '阿法察克',
    latin: 'Aftzaak',
    layout: 'capital',
    groupNames: ['阿法察克'],
  },
  {
    id: 'band-regions',
    title: '六大自治区',
    latin: 'Autonomiae',
    layout: 'regions',
    groupNames: ['休伦自治区', '拉科塔自治区', '可可帕自治区', '可多自治区', '克里克自治区', '霍比自治区'],
  },
  {
    id: 'band-towns',
    title: '村镇与各地城邑',
    latin: 'Vici et Urbes',
    layout: 'towns',
    groupNames: ['阿蒙村', '依扎姆纳', '埃斯普勒奥', '卡姆依'],
  },
  {
    id: 'band-factions',
    title: '诸势力、传说与其余人物',
    latin: 'Ordines et Reliqui',
    layout: 'factions',
    groupNames: ['阿信教', '魔法学园', '克里克族', '七大魔法师', '其他人物'],
  },
] as const;

function buildCharacterDirectory(placements: readonly CharacterPlacement[]): DirectoryNode[] {
  const root: DirectoryNode[] = [];

  for (const { path, ...person } of placements) {
    let children = root;
    for (const name of path) {
      let branch = children.find((node): node is DirectoryBranch => node.kind === 'branch' && node.name === name);
      if (!branch) {
        branch = { kind: 'branch', name, children: [] };
        children.push(branch);
      }
      children = branch.children;
    }
    children.push(person);
  }

  return root;
}

export function splitNodes(nodes: readonly DirectoryNode[]) {
  const direct: DirectoryPerson[] = [];
  const branches: DirectoryBranch[] = [];
  for (const node of nodes) {
    if (node.kind === 'person') direct.push(node);
    else branches.push(node);
  }
  return { direct, branches };
}

export function countBranch(node: DirectoryBranch): number {
  let total = 0;
  for (const child of node.children) {
    total += child.kind === 'person' ? Number(child.from === undefined) : countBranch(child);
  }
  return total;
}

export function buildCharacterBands(entries: readonly WikiEntry[]): CharacterBand[] {
  const placementsByGroup = new Map<string, CharacterPlacement[]>();
  const assignedPlacements: CharacterPlacement[] = [];
  function place(group: string, placement: CharacterPlacement) {
    const placements = placementsByGroup.get(group) ?? [];
    const { assignment, infoboxSpoilers } = placement.entry.data;
    const assignmentChapter = infoboxSpoilers.assignment;
    if (group === '阿法察克' && placement.path.at(-1) === TRAINEE_COHORT
        && assignment && assignmentChapter !== undefined && placement.until === undefined
        && (placement.from === undefined || compareChapter(placement.from, assignmentChapter) < 0)) {
      assignedPlacements.push({ ...placement, path: ['中央图书馆', assignment], from: assignmentChapter });
      placement = { ...placement, until: assignmentChapter };
    }
    placements.push(placement);
    placementsByGroup.set(group, placements);
  }

  for (const entry of entries) {
    if (entry.collection !== 'characters') continue;
    const { group } = placementOf(entry);
    const { catalogPath, catalogPlacements } = entry.data;
    const person: DirectoryPerson = { kind: 'person', entry };
    const replacement = catalogPlacements.find((placement) => placement.group === group);
    if (!replacement || replacement.spoiler !== undefined) {
      place(group, { ...person, path: catalogPath, until: replacement?.spoiler });
    }
    for (const placement of catalogPlacements) {
      place(placement.group, { ...person, path: placement.path, from: placement.spoiler });
    }
  }
  // 在既有分室条目之后放入新司书，保留分室顺序与各室原有职员的排列。
  for (const placement of assignedPlacements) place('阿法察克', placement);

  const byName = new Map<string, CharacterGroupData>();
  for (const [name, placements] of placementsByGroup) {
    const { direct, branches } = splitNodes(buildCharacterDirectory(placements));
    const total = placements.filter(({ from }) => from === undefined).length;
    byName.set(name, { name, total, direct, branches });
  }

  const used = new Set<string>();
  const bands: CharacterBand[] = [];

  for (const def of CHARACTER_BAND_DEFS) {
    const bandGroups: CharacterGroupData[] = [];
    for (const name of def.groupNames) {
      const found = byName.get(name);
      if (found) {
        bandGroups.push(found);
        used.add(name);
      }
    }
    if (bandGroups.length) {
      bands.push({
        id: def.id,
        title: def.title,
        latin: def.latin,
        layout: def.layout,
        groups: bandGroups,
        total: bandGroups.reduce((sum, g) => sum + g.total, 0),
      });
    }
  }

  // Fallback for any future catalogGroup not yet mapped to a band
  const extras = [...byName.values()].filter((g) => !used.has(g.name));
  if (extras.length) {
    const last = bands.at(-1);
    if (last) {
      last.groups.push(...extras);
      last.total += extras.reduce((sum, g) => sum + g.total, 0);
    }
  }

  return bands;
}

const LIBRARY_ROOMS = new Set([
  '司书室', '守护室', '涉外室', '法务室', '修复室', '目录室',
  '设施室', '财务室', '书库室', '总务室', '儿童室', '向导室',
]);

export interface DirectoryRoleNote {
  text: string;
  from?: Chapter;
  until?: Chapter;
}

export function roleNotesFor({ entry, from, until }: DirectoryPerson, contextName?: string): DirectoryRoleNote[] {
  const { position, epithet } = entry.data.infoboxSpoilers;
  const changes = [...new Set([position, epithet])].filter((chapter): chapter is Chapter =>
    chapter !== undefined
    && (from === undefined || compareChapter(chapter, from) > 0)
    && (until === undefined || compareChapter(chapter, until) < 0),
  ).sort(compareChapter);

  const starts = [from, ...changes];
  return starts.flatMap((start, index) => {
    const text = roleNoteOf(entry, contextName, start);
    return text ? [{ text, from: start, until: starts[index + 1] ?? until }] : [];
  });
}

/** 结合 position、epithet 与简要 summary 提取名录短注，统一口径并避免与所在室名/区名重复 */
function roleNoteOf(entry: CharacterEntry, contextName?: string, revealedThrough?: Chapter): string | undefined {
  // 总代表主卡已展示完整简介，不重复短注；在「七大魔法师」卡片下展示其大魔法师称号
  if (entry.id === 'komako-kaurike') {
    return contextName === '七大魔法师' ? '图书馆的大魔法师' : undefined;
  }
  if (entry.id === 'shios-sister') return '西奥之姐';

  const { title, summary = '', infoboxSpoilers } = entry.data;
  const visible = (chapter?: Chapter) => chapter === undefined || compareChapter(revealedThrough, chapter) >= 0;
  const { assignment } = entry.data;
  if (assignment && assignment === contextName && infoboxSpoilers.assignment !== undefined && visible(infoboxSpoilers.assignment)) {
    return '第86期司书';
  }
  const position = visible(infoboxSpoilers.position) ? entry.data.position : undefined;
  const epithet = visible(infoboxSpoilers.epithet) ? entry.data.epithet : undefined;
  const parts: string[] = [];

  if (position) {
    let clean = position.trim();
    if (contextName && clean.startsWith(contextName) && clean.length > contextName.length) {
      clean = clean.slice(contextName.length).trim();
    }
    if (clean.startsWith('中央图书馆') && clean.length > 5) {
      clean = clean.slice(5).trim();
    }
    if (contextName === '司书室') {
      clean = clean
        .replace(/^司书选拔考试主考官、第86期实习司书副班主任$/, '86期副班主任 · 选拔主考官')
        .replace(/^司书选拔考试监考、第86期实习司书副班主任$/, '86期副班主任 · 选拔监考')
        .replace(/^第86期实习司书/, '86期');
    }
    clean = clean
      .replace(/^(?:休伦|拉科塔|可可帕|可多|克里克|霍比)族族长/, '族长')
      .replace(/^旧书店店长（曾任卡夫那）$/, '店长')
      .replace(/^第 9 话笔试监考$/, '笔试监考')
      .replace(/、/g, ' · ');

    // 具体分室内不再重复泛称「司书 / 卡夫那」，让室长、辅佐、队长等明确职衔更突出
    const isGenericInRoom = Boolean(contextName && LIBRARY_ROOMS.has(contextName))
      && (clean === '司书' || clean === '卡夫那');
    if (clean && !isGenericInRoom) parts.push(clean);
  } else if (summary) {
    const fallbackRules: [RegExp, string][] = [
      [/室长/, '室长'],
      [/十二贤者之一/, '十二贤者'],
      [/鲜革党最高长官/, '鲜革党最高长官'],
      [/副教授/, '副教授'],
      [/旧书店的店长/, '店长'],
      [/第三场的主考官/, '选拔主考官'],
      [/远征负责人/, '远征负责人'],
      [/儿童文学作家/, '儿童文学作家'],
      [/小说家/, '小说家'],
      [/发明了望远镜的学者/, '学者'],
      [/女司书/, '女司书'],
      [/中央图书馆实习司书/, '实习司书'],
      [/蒙面旅人/, '蒙面旅人'],
      [/蒙面人物/, '蒙面人物'],
      [/阿蒙图书馆馆长的女儿/, '馆长之女'],
      [/识字者/, '识字者'],
      [/西奥.*相依为命/, '西奥之姐'],
      [/找到发光旧书/, '旧书发现者'],
      [/想研究怎样穿过大陆灰雾/, '计划研究灰雾'],
      [/阿蒙村的学生/, '学生'],
      [/谷之精灵/, '谷之精灵'],
    ];
    for (const [re, label] of fallbackRules) {
      if (re.test(summary)) {
        parts.push(label);
        break;
      }
    }
  }

  if (epithet && !title.includes(epithet) && !parts.some((p) => p.includes(epithet))) {
    parts.push(epithet);
  }

  if (!parts.length) return undefined;
  return parts.join(' · ');
}

export function monogramChar(title: string): string {
  return Array.from(title.replace(/^[《「『（(]/, ''))[0] ?? '人';
}
