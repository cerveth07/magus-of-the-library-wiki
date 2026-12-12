export const atlasSize = { width: 1600, height: 900 };
export const continentSize = { width: 1990, height: 1952 };

// 两个矩形采用大陆底图坐标。局部画板与地标共用 16:9 坐标系。
const stageWidth = 368;
export const storyStage = { x: 453, y: 744, width: stageWidth, height: stageWidth * 900 / 1600 };
export const storyFrame = { x: 400, y: 682, width: 474, height: 332 };

export interface AtlasLandmark {
  id: string;
  x: number;
  y: number;
}

type LabelAnchor = 'n' | 'e' | 's' | 'w';

export interface SpritePlacement {
  href: string;
  width: number;
  height: number;
  dx?: number;
  dy?: number;
  cushion?: [rx: number, ry: number];
}

interface LandmarkArt {
  label: LabelAnchor;
  labelClearance: number;
  labelShift?: number;
  stamp?: string;
  sprite?: SpritePlacement;
  scale?: number;
  tier?: 'capital' | 'regional';
}

// 图标比例按城镇层级和原作剪影安排。手绘墨稿贴图与 SVG 自然地标共用精确坐标。
export const atlasLandmarkArt: Readonly<Partial<Record<string, LandmarkArt>>> = {
  amun: {
    label: 'e',
    labelClearance: .054,
    labelShift: -2,
    sprite: { href: '/images/atlas-stamps/amun.webp', width: 162, height: 137, dy: -12, cushion: [78, 58] },
  },
  hamse: {
    label: 'n',
    labelClearance: .048,
    labelShift: 2,
    sprite: { href: '/images/atlas-stamps/hamse.webp', width: 164, height: 152, dy: -8, cushion: [78, 66] },
  },
  'aikaiku-gorge': {
    label: 'e',
    labelClearance: .052,
    labelShift: 4,
    sprite: { href: '/images/atlas-stamps/aikaiku-gorge.webp', width: 152, height: 138, dy: 2, cushion: [72, 58] },
  },
  izhamna: {
    label: 'n',
    labelClearance: .044,
    labelShift: 0,
    sprite: { href: '/images/atlas-stamps/izhamna.webp', width: 170, height: 136, dy: 0, cushion: [82, 60] },
  },
  esupuleo: {
    label: 'e',
    labelClearance: .046,
    labelShift: -12,
    sprite: { href: '/images/atlas-stamps/esupuleo.webp', width: 148, height: 103, dy: -6, cushion: [72, 48] },
  },
  'tata-lake': { label: 's', labelClearance: .042, labelShift: -6, stamp: 'tata-lake' },
  'tuohexier-plain': { label: 's', labelClearance: .028, labelShift: -14, stamp: 'tuohexier-plain', scale: .88 },
  aftzaak: {
    label: 'w',
    labelClearance: .076,
    labelShift: 10,
    tier: 'capital',
    sprite: { href: '/images/atlas-stamps/aftzaak.webp', width: 236, height: 196, dy: -32, cushion: [112, 80] },
  },
  'omen-wall': { label: 'w', labelClearance: .026, labelShift: -6, stamp: 'omen-wall' },
  kala: {
    label: 'w',
    labelClearance: .062,
    labelShift: 14,
    tier: 'regional',
    sprite: { href: '/images/atlas-stamps/kala.webp', width: 194, height: 166, dy: -26, cushion: [92, 72] },
  },
  beilaihaibeizi: {
    label: 's',
    labelClearance: .040,
    labelShift: 16,
    tier: 'regional',
    sprite: { href: '/images/atlas-stamps/beilaihaibeizi.webp', width: 188, height: 145, dy: -22, cushion: [90, 62] },
  },
};

export const atlasRegions = [
  { id: 'lakota-autonomous-region', title: '拉科塔自治区', x: 30, y: 17 },
  { id: 'huron-autonomous-region', title: '休伦自治区', x: 101.5, y: 44 },
  { id: 'kodo-autonomous-region', title: '可多自治区', x: 33, y: 81.5, summary: '第 11 话的六区交会小图将可多自治区标在阿法察克西南方。' },
  { id: 'creek-autonomous-region', title: '克里克自治区', x: 58, y: 84, summary: '第 50 话的题签标出克里克自治区南部与灰白色之死相邻。' },
];

interface AtlasArea {
  x: number;
  y: number;
  width: number;
  note: string;
}

export const atlasApproximateLocations: Readonly<Partial<Record<string, AtlasArea>>> = {
  'akanumu-mountain-road': { x: 67.5, y: 40, width: 15, note: '第 6 话的行旅顺序将这段山路放在艾凯库峡谷与依扎姆纳之间。' },
  'east-seat': { x: 92, y: 44, width: 18, note: '第 15 话先标出休伦的「东大街」玛库依鲁玛丽纳力，再画到东之台座和当地公共图书馆。' },
  kedakasa: { x: 58, y: 51.5, width: 15, note: '第 30 话的题签将科达卡萨标在休伦自治区西部。' },
  'yaxin-papa': { x: 76, y: 61, width: 12, note: '第 49 话的题签标明亚辛帕帕在贝莱海贝兹以西。' },
  kamuyi: { x: 50, y: 34, width: 23, note: '第 49 话标出卡姆依在自治区边界附近。' },
};

// 条目未填写城市指向时，按画页确认的同城关系定位。
export const atlasLocationHosts: Readonly<Partial<Record<string, string>>> = {
  'aludebala-temple': 'aftzaak',
  'huobunilu-dormitory': 'aftzaak',
  'west-citizens-hall': 'aftzaak',
  'makuyiruma-public-library': 'east-seat',
};

// 第 11 话交会小图的六条短虚线，以书都城标为原点。末段渐隐，不闭合政区。
export const atlasDivides = [
  'M-38 -18 Q-68 -26 -88 -54 T-192 -106',
  'M-54 0 Q-84 -2 -114 -22 T-212 -32',
  'M-46 20 Q-74 22 -104 44 T-186 80',
  'M-18 28 Q-36 48 -52 76 T-96 142',
  'M22 26 Q32 48 32 78 T54 142',
  'M46 -12 Q74 -34 86 -66 T158 -144',
];

export interface TerrainPlate {
  href: string;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity?: number;
  flipX?: boolean;
}

// 仅在原作已确认山岭与林带区域布置手绘钢笔地貌组，未详区域保持古纸留白。
export const atlasTerrainPlates: readonly TerrainPlate[] = [
  // 拉科塔山区（卡拉周缘）
  { href: '/images/atlas-stamps/mountain-range-a.webp', x: 252, y: 244, width: 236, height: 171, opacity: .76 },
  { href: '/images/atlas-stamps/mountain-range-b.webp', x: 446, y: 264, width: 184, height: 165, opacity: .72 },
  { href: '/images/atlas-stamps/woodland-hills.webp', x: 356, y: 392, width: 196, height: 142, opacity: .54 },
  // 第 6 话北缘山地与先兆之壁两侧岩脊
  { href: '/images/atlas-stamps/mountain-range-b.webp', x: 866, y: 176, width: 188, height: 169, opacity: .64, flipX: true },
  { href: '/images/atlas-stamps/mountain-range-a.webp', x: 1138, y: 182, width: 214, height: 155, opacity: .70 },
  { href: '/images/atlas-stamps/mountain-range-b.webp', x: 848, y: 318, width: 166, height: 149, opacity: .56 },
  { href: '/images/atlas-stamps/mountain-range-a.webp', x: 1094, y: 306, width: 186, height: 135, opacity: .60, flipX: true },
  // 阿蒙村周边林坡与休伦东侧低丘
  { href: '/images/atlas-stamps/woodland-hills.webp', x: 1368, y: 242, width: 192, height: 139, opacity: .58 },
  { href: '/images/atlas-stamps/woodland-hills.webp', x: 1372, y: 454, width: 178, height: 129, opacity: .48, flipX: true },
];

type TerrainPosition = [x: number, y: number, size: number, opacity?: number];
type TerrainSymbol = 'sedge' | 'ledge';

// 保留细腻的托赫希尔平原草纹与第 50 话塔塔湖南侧层状台地。
export const atlasTerrain = {
  sedge: [
    [454, 532, .88, .58], [506, 518, .74, .68], [564, 524, .84, .58], [616, 526, .66, .56],
    [606, 600, .82, .56], [636, 552, .74, .82], [654, 580, .82, .76], [692, 562, .80, .78],
    [714, 598, .96, .82], [750, 626, .64, .46], [806, 594, .84, .72], [826, 568, .74, .58],
    [860, 612, .74, .66], [872, 532, .68, .64], [904, 606, .60, .48], [924, 636, .72, .54],
    [1190, 574, .66, .48], [1246, 606, .70, .42],
  ],
  ledge: [
    // 低地的层状台地取形于第 50 话。
    [932, 676, .88, .62], [998, 668, .72, .58], [1068, 692, 1.02, .68], [1144, 682, .66, .48],
  ],
} satisfies Record<TerrainSymbol, TerrainPosition[]>;
