// Lantern Depths — static configuration: the four worlds, the twelve campaign
// mazes, palettes, difficulty knobs and the density counts the title and HUD
// advertise. Pure data, no logic, so balance lives in exactly one place.

export const GAME_TITLE = 'LANTERN DEPTHS';
export const GAME_TAGLINE = '12 mazes · 4 worlds · 6 tools · sentries, traps & secrets';
export const VIEW = { width: 1280, height: 800, topBar: 64, mazeWidth: 928, panelX: 928 };

export const DIRS = [
  { name: 'up', dx: 0, dy: -1, arrow: '▲' },
  { name: 'right', dx: 1, dy: 0, arrow: '▶' },
  { name: 'down', dx: 0, dy: 1, arrow: '▼' },
  { name: 'left', dx: -1, dy: 0, arrow: '◀' },
];
export const DIR_BY_NAME = Object.fromEntries(DIRS.map((d) => [d.name, d]));

// Each world re-skins the same maze bones: wall texture style, floor, fog and
// accent colours all change, so a new world reads as a new place at a glance.
export const WORLDS = [
  {
    name: 'Ember Hedge', sub: 'twilight hedgerows, warm lantern light',
    wallStyle: 'hedge',
    palette: {
      sky: '#1b1026', floorA: '#3a2b3f', floorB: '#33263a', floorSpeck: '#57455e',
      wall: '#1e4d2e', wallDark: '#12331d', wallLight: '#2f7a45', wallAccent: '#e8873a',
      fog: 'rgba(10,6,20,0.62)', accent: '#ffb347', exit: '#ffd76a', text: '#ffe9c9',
      panel: '#241631', panelEdge: '#4a2c5e',
    },
  },
  {
    name: 'Frost Hollow', sub: 'ice crystals and pale blue dark',
    wallStyle: 'ice',
    palette: {
      sky: '#0a1626', floorA: '#22344a', floorB: '#1c2c40', floorSpeck: '#3d5a7a',
      wall: '#7fb6d9', wallDark: '#3d6f96', wallLight: '#cfeefc', wallAccent: '#ffffff',
      fog: 'rgba(4,10,22,0.62)', accent: '#8fe3ff', exit: '#aef2ff', text: '#e2f4ff',
      panel: '#10233a', panelEdge: '#2c4f74',
    },
  },
  {
    name: 'Sunken Grotto', sub: 'wet stone, teal pools, old runes',
    wallStyle: 'stone',
    palette: {
      sky: '#06201e', floorA: '#173b38', floorB: '#12302e', floorSpeck: '#2a5c56',
      wall: '#2c5f57', wallDark: '#173d38', wallLight: '#479184', wallAccent: '#5ff2c8',
      fog: 'rgba(2,14,13,0.64)', accent: '#5ff2c8', exit: '#9dffd9', text: '#dcfff2',
      panel: '#0b2b28', panelEdge: '#1f554d',
    },
  },
  {
    name: 'Starfall Vault', sub: 'violet vaults under a fallen sky',
    wallStyle: 'vault',
    palette: {
      sky: '#140a2e', floorA: '#2c1e52', floorB: '#251945', floorSpeck: '#4a3785',
      wall: '#4a2f8f', wallDark: '#2a1a56', wallLight: '#7a55d6', wallAccent: '#ffd76a',
      fog: 'rgba(8,4,26,0.64)', accent: '#c9a7ff', exit: '#ffe98a', text: '#f0e6ff',
      panel: '#1d123f', panelEdge: '#46307e',
    },
  },
];

// Twelve campaign mazes, three per world. Size, braid (loops), traps, sentries
// and tools all climb; the last vault is 41x31 with four sentries hunting.
export const LEVELS = [
  { name: 'First Hedge', w: 15, h: 11, braid: 0.05, traps: 2, sentries: 0, gems: 3, gates: 0, oneways: 0, crumbles: 0, runes: 0 },
  { name: 'Brass Gate', w: 17, h: 13, braid: 0.06, traps: 3, sentries: 0, gems: 4, gates: 1, oneways: 0, crumbles: 2, runes: 0 },
  { name: 'Wisp Crossing', w: 19, h: 13, braid: 0.08, traps: 4, sentries: 1, gems: 4, gates: 1, oneways: 1, crumbles: 3, runes: 1 },
  { name: 'Cold Entrance', w: 21, h: 15, braid: 0.09, traps: 5, sentries: 1, gems: 5, gates: 1, oneways: 1, crumbles: 3, runes: 1 },
  { name: 'Crystal Thicket', w: 23, h: 15, braid: 0.10, traps: 6, sentries: 1, gems: 5, gates: 1, oneways: 2, crumbles: 4, runes: 1 },
  { name: 'The Pale Watch', w: 25, h: 17, braid: 0.11, traps: 7, sentries: 2, gems: 6, gates: 1, oneways: 2, crumbles: 5, runes: 1 },
  { name: 'Drowned Steps', w: 27, h: 19, braid: 0.12, traps: 8, sentries: 2, gems: 6, gates: 1, oneways: 3, crumbles: 5, runes: 1 },
  { name: 'Teal Labyrinth', w: 29, h: 19, braid: 0.13, traps: 9, sentries: 2, gems: 7, gates: 1, oneways: 3, crumbles: 6, runes: 1 },
  { name: 'Grotto Heart', w: 31, h: 21, braid: 0.14, traps: 10, sentries: 3, gems: 7, gates: 1, oneways: 4, crumbles: 7, runes: 1 },
  { name: 'Vault Antechamber', w: 33, h: 23, braid: 0.15, traps: 11, sentries: 3, gems: 8, gates: 2, oneways: 4, crumbles: 8, runes: 1 },
  { name: 'Starfall Galleries', w: 37, h: 27, braid: 0.17, traps: 13, sentries: 3, gems: 8, gates: 2, oneways: 5, crumbles: 9, runes: 1 },
  { name: 'The Last Lantern', w: 41, h: 31, braid: 0.18, traps: 14, sentries: 4, gems: 9, gates: 2, oneways: 6, crumbles: 10, runes: 1 },
].map((level, i) => ({ ...level, index: i, world: Math.floor(i / 3), seed: 1200 + i * 137 }));

export const FEATURE_INFO = {
  key: { label: 'Brass key', glyph: '🔑', blurb: 'opens one locked gate' },
  gate: { label: 'Locked gate', glyph: '▦', blurb: 'needs a brass key' },
  oneway: { label: 'Ivy one-way', glyph: '➤', blurb: 'pass only along the arrow' },
  crumble: { label: 'Crumbling floor', glyph: '✕', blurb: 'collapses after you leave' },
  trap: { label: 'Ember trap', glyph: '♨', blurb: 'costs a heart and 5 seconds' },
  gem: { label: 'Secret gem', glyph: '◆', blurb: 'hidden in dead-end alcoves, +100' },
  oil: { label: 'Lantern oil', glyph: '✦', blurb: 'widens your light radius' },
  compass: { label: 'Compass relic', glyph: '✜', blurb: 'reveals the map and exit bearing' },
  heart: { label: 'Heart ember', glyph: '♥', blurb: 'restores one heart' },
  rune: { label: 'Teleport rune', glyph: '◎', blurb: 'steps to its twin rune' },
};

export const RANK_TITLES = [
  [0, 'Lantern Novice'], [1500, 'Hedge Walker'], [3500, 'Wisp Dodger'],
  [6000, 'Grotto Keeper'], [9000, 'Vault Runner'], [13000, 'Keeper of Starfall'],
];

export function rankTitleForScore(score) {
  let title = RANK_TITLES[0][1];
  for (const [floor, name] of RANK_TITLES) if (score >= floor) title = name;
  return title;
}

export function worldOf(levelIndex) {
  return WORLDS[LEVELS[levelIndex].world];
}
