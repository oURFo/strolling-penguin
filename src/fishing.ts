import type {AccessoryId, ItemId} from './items'

export const rods = [{name: '基礎魚竿', price: 0}, {name: '進階魚竿', price: 60}, {name: '專業魚竿', price: 180}]
export const baits = [{name: '普通魚餌', price: 1}, {name: '精製魚餌', price: 3}, {name: '特製魚餌', price: 6}]
export const tiers = [
  {name: '普通', value: 1}, {name: '稀有', value: 2}, {name: '史詩', value: 4}, {name: '傳說', value: 10},
]
const common = '雪地小銀魚 冰紋鯽 薄冰鯉 珠點鱸 雪鬚魚 霜尾鰷 淺水鰈 白腹鱒 冰洞小鯰 藍鰭小鱈'.split(' ')
const pools = [
  [common, '藍冰鱸 紅尾鱒 霜花鰈 銀背鯉 岩洞鯰'.split(' '), '月紋鱈 冰晶鰻 雪冠鱒'.split(' '), '初雪金鯉 冰洞銀王'.split(' ')],
  [common, '冰葉鱈 青斑鯛 長鬚鰻 雪線鰹 霜刃鰈'.split(' '), '極光鱒 鏡冰鱸 紫霧鰻'.split(' '), '極夜藍鯛 雪脊龍魚'.split(' ')],
  [common, '深冰鱈 琥珀鰈 黑潮鱸 紅冠鯛 寒淵鯰'.split(' '), '星砂鰻 深海琉璃魚 霜焰旗魚'.split(' '), '北極星龍魚 極光冠鯨魚'.split(' ')],
]
export const fish = new Map(pools.flatMap(pool => pool.flatMap((names, tier) =>
  names.map(name => [name, {name, tier}] as const))))
const odds = [
  [[800, 170, 28, 2], [720, 220, 55, 5], [630, 270, 90, 10]],
  [[720, 220, 55, 5], [640, 270, 80, 10], [550, 320, 110, 20]],
  [[630, 270, 90, 10], [550, 320, 110, 20], [440, 360, 160, 40]],
]

export function hookFish(rod: number, bait: number, random = Math.random) {
  let roll = Math.floor(random() * 1000)
  const tier = odds[rod][bait].findIndex(weight => (roll -= weight) < 0)
  const names = pools[rod][tier]
  return fish.get(names[Math.floor(random() * names.length)])!
}

export type FishingSave = {coins: number, owned: number[], rod: number, bait: number, stock: number[],
  catches: Record<string, number>, supplied?: string}

export const fishingAccessories = {'rocket-pack': 200, 'cat-costume': 100} as const satisfies Partial<Record<AccessoryId, number>>

export const fishingBuildings = {'aurora-fish-lamp': 50, 'ice-aquarium': 120, 'snow-fish-market': 200} as const
export type FishingProduct = keyof typeof fishingAccessories | keyof typeof fishingBuildings
const productPrices = {...fishingAccessories, ...fishingBuildings} satisfies Partial<Record<ItemId, number>>

export function buyFishingProduct(state: FishingSave, inventory: Partial<Record<ItemId, number>>,
  item: FishingProduct, save: () => boolean) {
  const price = productPrices[item]
  if (state.coins < price) return false
  const previous = inventory[item]
  state.coins -= price
  inventory[item] = (previous ?? 0) + 1
  if (save()) return true
  state.coins += price
  if (previous === undefined) delete inventory[item]
  else inventory[item] = previous
  return false
}
export function fishingState(saved?: FishingSave): FishingSave {
  const owned = [0, ...[1, 2].filter(id => saved?.owned?.includes(id))]
  const count = (n?: number) => Number.isSafeInteger(n) && n! > 0 ? n! : 0
  return {
    coins: count(saved?.coins), owned, rod: owned.includes(saved?.rod ?? 0) ? saved?.rod ?? 0 : 0,
    bait: baits[saved?.bait ?? 0] ? saved?.bait ?? 0 : 0,
    stock: saved ? baits.map((_, i) => count(saved.stock?.[i])) : [10, 0, 0],
    catches: Object.fromEntries([...fish.keys()].map(name => [name, count(saved?.catches?.[name])]).filter(([, n]) => n)),
    supplied: saved?.supplied,
  }
}

export type Reel = {tension: number, progress: number, danger: number, slack: number, elapsed: number}
const reelProfiles = [
  {low: 27, high: 73, pull: 29, release: 23},
  {low: 34, high: 70, pull: 34, release: 28},
  {low: 40, high: 67, pull: 40, release: 34},
  {low: 46, high: 64, pull: 47, release: 40},
]

export function reelProfile(rod: number, tier: number) {
  const profile = reelProfiles[tier]
  const center = (profile.low + profile.high) / 2
  const halfWidth = (profile.high - profile.low + rod * 8) / 4
  return {...profile, low: center - halfWidth, high: center + halfWidth}
}

export function reelStep(state: Reel, dt: number, holding: boolean, rod: number, tier: number) {
  state.elapsed += dt
  const {low, high, pull, release} = reelProfile(rod, tier)
  const struggle = Math.sin(state.elapsed * (2.5 + tier)) * (7 + tier * 4)
  state.tension = Math.max(0, Math.min(100, state.tension + dt * ((holding ? pull : -release) + struggle)))
  if (state.tension >= low && state.tension <= high) state.progress += dt * (26 - tier * 4)
  state.danger = state.tension >= 89 ? state.danger + dt : 0
  state.slack = state.tension <= 13 ? state.slack + dt : 0
  if (state.danger >= .55) return 'broken'
  if (state.slack >= .75) return 'escaped'
  if (state.progress >= 100) return 'caught'
}
