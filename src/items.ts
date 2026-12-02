import {BUILDINGS, type BuildKind, type CHRISTMAS_STARS} from './buildings.ts'

type BuildingItem = {category: '建築', name: string, description: string, sellPrice: number, building: BuildKind}
function christmasStar(building: keyof typeof CHRISTMAS_STARS): BuildingItem {
  return {
    category: '建築', name: BUILDINGS[building].name, sellPrice: 5, building,
    description: '從雪地寶箱找到的浮空星星，入夜會發光。可在企鵝領地自由放置與旋轉，回收時會返還背包。',
  }
}
export const ITEMS = {
  'gingerbread-house': {category: '建築', name: '糖果屋', sellPrice: 20, building: 'gingerbread-house',
    description: '糖霜屋頂下透出暖暖窗光，門前還有兩根拐杖糖。可在企鵝領地自由擺放與旋轉，回收建物時會返還背包。'},
  'candy-cane': {category: '建築', name: '拐杖糖', sellPrice: 5, building: 'candy-cane',
    description: '紅白相間的節慶拐杖糖，擺在雪地小徑旁也很醒目。可在企鵝領地自由擺放與旋轉，回收建物時會返還背包。'},
  poinsettia: {category: '建築', name: '耶誕紅', sellPrice: 5, building: 'poinsettia',
    description: '在耶誕兌換商店換到的紅葉盆栽。可在企鵝領地自由擺放與旋轉，回收建物時會返還背包。'},
  'aurora-fish-lamp': {category: '建築', name: '極光魚燈', sellPrice: 5, building: 'aurora-fish-lamp',
    description: '夜間發出藍綠光的冰雕魚燈。佔地 1×1 格，回收可返還背包。'},
  'ice-aquarium': {category: '建築', name: '冰晶水族箱', sellPrice: 10, building: 'ice-aquarium',
    description: '透明冰箱裡有魚群游動，靠近可觀賞。佔地 2×2 格，回收可返還背包。'},
  'snow-fish-market': {category: '建築', name: '雪地魚市場', sellPrice: 15, building: 'snow-fish-market',
    description: '在領地就能回收釣獲換取魚幣。佔地 3×2 格，回收可返還背包。'},
  'santa-costume': {category: '企鵝裝飾', name: '聖誕老人服', sellPrice: 10,
    description: '紅外套、白毛帽邊和金扣皮帶。穿戴後，身旁會有輕雪飄落。'},
  'reindeer-costume': {category: '企鵝裝飾', name: '麋鹿服', sellPrice: 10,
    description: '披上帶分岔鹿角和紅鼻子的麋鹿裝，周圍會飄浮紅、綠、藍、金四色小光點，明暗交錯閃爍。'},
  'rocket-pack': {
    category: '企鵝裝飾', name: '火箭背包', sellPrice: 20,
    description: '裝備後在雪地浮空前進，移動速度提高 12%。',
  },
  'cat-costume': {
    category: '企鵝裝飾', name: '貓咪布偶裝', sellPrice: 10,
    description: '穿上帶貓耳、貓爪和尾巴的布偶裝，露出企鵝的臉。',
  },
  'otter-statue': {
    category: '建築', name: BUILDINGS['otter-statue'].name, sellPrice: 10, building: 'otter-statue',
    description: '一隻戴橘色圍巾、正面坐在冰底座上的水瀨雕像。可在企鵝領地使用，佔地 2×2 格。放置時消耗一件，回收後返還背包。',
  },
  'christmas-star-red': christmasStar('christmas-star-red'),
  'christmas-star-green': christmasStar('christmas-star-green'),
  'christmas-star-blue': christmasStar('christmas-star-blue'),
  'christmas-star-white': christmasStar('christmas-star-white'),
  'christmas-wheel': {
    category: '建築', name: '聖誕摩天輪', sellPrice: 50, building: 'christmas-wheel',
    description: '覆雪的摩天輪掛著閃爍的聖誕燈，領地夥伴可以搭乘一圈。佔地 4×2 格。可在企鵝領地使用，完成放置時消耗一件。回收建物時會返還至背包。',
  },
} as const satisfies Record<string, BuildingItem | {category: '企鵝裝飾', name: string, description: string, sellPrice: number}>
export type ItemId = keyof typeof ITEMS
export type AccessoryId = {
  [K in ItemId]: typeof ITEMS[K]['category'] extends '企鵝裝飾' ? K : never
}[ItemId]
export const isAccessory = (id?: string): id is AccessoryId =>
  !!id && Object.hasOwn(ITEMS, id) && ITEMS[id as ItemId].category === '企鵝裝飾'
