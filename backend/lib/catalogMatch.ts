// ─── Shared catalog matching primitives ────────────────────────────────────────
// Used by both the SmartCart agent (planning/cart building) and the product
// replacement endpoint, so matching behaviour stays consistent. This is search
// aliasing + whole-word matching — NOT product hardcoding.

// Synonym / alias map: concept token → catalog-friendly search terms.
export const SYNONYMS: Record<string, string[]> = {
  monitor: ['monitor', 'display', 'screen'],
  display: ['monitor', 'display', 'screen'],
  screen: ['monitor', 'display', 'screen'],
  keyboard: ['keyboard', 'mechanical', 'membrane'],
  mouse: ['mouse'],
  headset: ['headset', 'headphone', 'headphones', 'earphone', 'earphones', 'audio'],
  headphone: ['headset', 'headphone', 'audio'],
  earphones: ['headset', 'earphone', 'audio'],
  audio: ['headset', 'headphone', 'soundbar', 'speaker', 'audio', 'sound'],
  speaker: ['speaker', 'soundbar', 'audio'],
  soundbar: ['soundbar', 'speaker', 'audio'],
  extension: ['extension', 'socket', 'surge'],
  socket: ['extension', 'socket', 'plug'],
  plug: ['extension', 'socket', 'plug'],
  power: ['extension', 'power', 'socket', 'ups'],
  cable: ['cable', 'wire', 'hdmi'],
  wire: ['cable', 'wire', 'hdmi'],
  hdmi: ['hdmi', 'cable'],
  snacks: ['snack', 'snacks', 'popcorn', 'chips', 'chocolate'],
  snack: ['snack', 'popcorn', 'chips', 'chocolate'],
  popcorn: ['popcorn', 'snack', 'chips'],
  chips: ['chips', 'snack', 'popcorn'],
  drinks: ['drink', 'drinks', 'beverage', 'cola', 'coke', 'juice', 'soda'],
  drink: ['drink', 'beverage', 'cola', 'juice', 'soda'],
  beverage: ['beverage', 'drink', 'cola', 'juice'],
  blanket: ['blanket', 'throw', 'fleece'],
  light: ['light', 'led', 'lamp', 'strip'],
  lamp: ['lamp', 'light', 'led', 'study'],
  strip: ['strip', 'led', 'light'],
  bucket: ['bucket'],
  bedsheet: ['bedsheet', 'bed', 'sheet', 'cotton', 'pillow'],
  bed: ['bedsheet', 'bed', 'sheet'],
  sheet: ['bedsheet', 'sheet', 'cotton'],
  pillow: ['pillow', 'bedsheet', 'cushion'],
  bottle: ['bottle', 'water'],
  water: ['water', 'bottle'],
  laundry: ['laundry', 'basket'],
  basket: ['basket', 'laundry'],
  storage: ['storage', 'basket', 'box', 'organizer'],
  chair: ['chair', 'recliner', 'seat', 'bean bag'],
  recliner: ['recliner', 'chair', 'bean bag'],
  desk: ['desk', 'table'],
  table: ['table', 'desk'],
  webcam: ['webcam', 'camera', 'cam'],
  camera: ['webcam', 'camera'],
  mousepad: ['mousepad', 'pad'],
  pad: ['pad', 'mousepad'],
  ups: ['ups', 'battery', 'backup'],
  projector: ['projector'],
  mug: ['mug', 'cup'],
  cup: ['cup', 'mug', 'disposable'],
  webcamera: ['webcam', 'camera'],

  // ── Phase 7 additions (curated demo catalog) ──────────────────────────────
  // Beverages
  cola: ['cola', 'coke', 'pepsi', 'soda', 'drink', 'beverage'],
  coke: ['cola', 'coke', 'soda', 'drink', 'beverage'],
  pepsi: ['cola', 'pepsi', 'soda', 'drink', 'beverage'],
  soda: ['soda', 'cola', 'drink', 'beverage'],
  juice: ['juice', 'drink', 'beverage'],
  // Snacks / sweets
  candy: ['candy', 'chocolate', 'sweets', 'toffee'],
  chocolate: ['chocolate', 'candy', 'sweets'],
  sweets: ['sweets', 'candy', 'chocolate'],
  // Disposables
  cups: ['cup', 'disposable', 'glass'],
  plates: ['plate', 'disposable'],
  plate: ['plate', 'disposable'],
  napkins: ['napkin', 'tissue', 'disposable'],
  napkin: ['napkin', 'tissue', 'disposable'],
  tissue: ['tissue', 'napkin'],
  disposable: ['disposable', 'cup', 'plate', 'napkin', 'cutlery'],
  // Display / cables
  displayport: ['displayport', 'cable', 'wire', 'hdmi'],
  surge: ['surge', 'extension', 'socket', 'protector'],
  protector: ['protector', 'surge', 'extension'],
  adapter: ['adapter', 'hdmi', 'cable'],
  // Printer
  printer: ['printer', 'inkjet'],
  ink: ['ink', 'cartridge', 'toner', 'printer'],
  cartridge: ['cartridge', 'ink', 'toner'],
  toner: ['toner', 'ink', 'cartridge'],
  paper: ['paper', 'printer'],
  // Baby
  diaper: ['diaper', 'nappy'],
  diapers: ['diaper', 'nappy'],
  nappy: ['nappy', 'diaper'],
  wipes: ['wipe', 'tissue'],
  wipe: ['wipe', 'tissue'],
  rash: ['rash', 'cream', 'ointment'],
  cream: ['cream', 'rash', 'ointment'],
  sterilizer: ['sterilizer', 'steriliser', 'sterilize'],
  swaddle: ['swaddle', 'wrap', 'blanket'],
  // Stationery
  notebook: ['notebook', 'diary', 'register'],
  pen: ['pen', 'gel'],
  organizer: ['organizer', 'organiser'],
  organiser: ['organiser', 'organizer'],
  stationery: ['stationery', 'notebook', 'pen'],
  whiteboard: ['whiteboard', 'board', 'marker'],
  // Kitchen / hostel
  lunchbox: ['lunchbox', 'lunch', 'tiffin'],
  lunch: ['lunch', 'lunchbox', 'tiffin'],
  tiffin: ['tiffin', 'lunchbox', 'lunch'],
  cutlery: ['cutlery', 'spoon', 'fork', 'knife'],
  spoon: ['spoon', 'cutlery'],
  fork: ['fork', 'cutlery'],
  hanger: ['hanger', 'hangers'],
  hangers: ['hanger', 'hangers'],
  lock: ['lock', 'padlock'],
  padlock: ['padlock', 'lock'],
  mosquito: ['mosquito', 'repellent'],
  repellent: ['repellent', 'mosquito'],
  dustbin: ['dustbin', 'bin', 'trash', 'garbage'],
  bin: ['bin', 'dustbin', 'trash'],
  trash: ['trash', 'dustbin', 'bin', 'garbage'],
  garbage: ['garbage', 'trash', 'bin'],
  kettle: ['kettle'],
  dishrack: ['dish', 'rack'],
  rack: ['rack', 'dish'],
  container: ['container', 'storage', 'box'],
  detergent: ['detergent', 'washing'],
  freshener: ['freshener', 'air'],
  cleaner: ['cleaner', 'cleaning'],
  cleaning: ['cleaning', 'cleaner'],
  rice: ['rice', 'staple'],
  dal: ['dal', 'lentil', 'staple'],
  oil: ['oil', 'cooking'],
  // Work / setup accessories
  laptop: ['laptop', 'notebook'],
  stand: ['stand', 'riser'],
  riser: ['riser', 'stand'],
  // Travel / fitness / personal care
  suitcase: ['suitcase', 'luggage', 'trolley'],
  luggage: ['luggage', 'suitcase', 'trolley'],
  toothbrush: ['toothbrush', 'toothpaste'],
  shampoo: ['shampoo', 'conditioner'],
  yoga: ['yoga', 'mat', 'exercise'],
  mat: ['mat', 'yoga'],
  dumbbell: ['dumbbell', 'weights'],
  dumbbells: ['dumbbell', 'weights'],
  towel: ['towel'],
};

// Tokens that should never be used as search terms on their own.
export const STOPWORDS = new Set([
  'and', 'the', 'for', 'with', 'your', 'any', 'set', 'setup', 'items',
  'item', 'general', 'etc', 'plus', 'more', 'good', 'best', 'cheap',
  'optional', 'comfort', 'management', 'board', 'kit', 'pack', 'accessories',
  'accessory', 'essentials', 'essential', 'gear', 'stuff', 'things',
]);

export function productHaystack(product: any): string {
  const attrs = product.attributes ? JSON.stringify(product.attributes) : '';
  return (
    product.name + ' ' +
    product.description + ' ' +
    (product.category?.name || '') + ' ' +
    attrs
  ).toLowerCase();
}

/**
 * Normalize a word for matching: lowercase + naive singular (strip trailing 's'
 * only for words longer than 3 chars, so "ups" stays "ups" but "snacks" → "snack").
 */
export function normalizeWord(w: string): string {
  const s = w.toLowerCase();
  return s.length > 3 && s.endsWith('s') ? s.slice(0, -1) : s;
}

/**
 * Build the set of normalized word tokens for a product. Whole-word matching
 * avoids false positives like "light" matching "lightweight".
 */
export function productWordSet(product: any): Set<string> {
  const words = productHaystack(product)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map(normalizeWord);
  return new Set(words);
}

/**
 * Expand a label into catalog-friendly search terms using the synonym map.
 */
export function expandTerms(label: string): string[] {
  const tokens = (label || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(t => t.length > 2 && !STOPWORDS.has(t));

  const terms = new Set<string>();
  for (const t of tokens) {
    terms.add(t);
    (SYNONYMS[t] || []).forEach(s => terms.add(s));
  }
  return [...terms].filter(t => t.length > 2);
}

/**
 * Relevance score = number of distinct expanded terms present as whole words.
 */
export function relevanceScoreForTerms(product: any, terms: string[]): number {
  const words = productWordSet(product);
  return terms.filter(t => words.has(normalizeWord(t))).length;
}

/**
 * Returns products that contain any expanded term of the label as a WHOLE WORD.
 */
export function searchByLabel(label: string, products: any[]): any[] {
  const terms = expandTerms(label).map(normalizeWord);
  if (terms.length === 0) return [];
  return products.filter(p => {
    const words = productWordSet(p);
    return terms.some(t => words.has(t));
  });
}
