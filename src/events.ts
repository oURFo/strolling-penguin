import { ITEMS, type ItemId } from './items.ts'

type CheckInEvent = {
  id: string
  type: 'check-in'
  title: string
  rewards: readonly number[]
}

const checkInEvents: readonly CheckInEvent[] = [
  {id: 'snow-check-in', type: 'check-in', title: '企鵝 7 天簽到', rewards: [30, 30, 30, 50, 50, 70, 100]},
]
type ExchangeReward = {item: ItemId} | {coins: number}
type ExchangeOffer = {cost: number, reward: ExchangeReward}
type ExchangeEvent = {
  id: string
  type: 'exchange'
  title: string
  theme: string
  expiresAt: number
  currencyGuide: string
  currency: {id: string, name: string, thumbnail: ItemId}
  offers: readonly ExchangeOffer[]
}
export type EventWallet = Partial<Record<string, number>>
export const POINSETTIA_CURRENCY = 'poinsettia'
const christmasExchange: ExchangeEvent = {
  id: 'christmas-exchange',
  type: 'exchange',
  title: '耶誕兌換商店',
  theme: 'christmas',
  currencyGuide: '從「活動 → 聖誕雪地開放」進入聖誕雪地。散步時遇到地上的耶誕紅，走近就會自動拾取，並加到右上角的活動貨幣餘額。',
  expiresAt: Date.parse('2027-01-16T00:00:00+08:00'),
  currency: {id: POINSETTIA_CURRENCY, name: '耶誕紅', thumbnail: 'poinsettia'},
  offers: [
    {cost: 20, reward: {item: 'gingerbread-house'}},
    {cost: 5, reward: {item: 'candy-cane'}},
    {cost: 5, reward: {item: 'poinsettia'}},
    {cost: 30, reward: {item: 'santa-costume'}},
    {cost: 30, reward: {item: 'reindeer-costume'}},
    {cost: 1, reward: {coins: 2}},
  ],
}
export const CHRISTMAS_SNOW_END = Date.parse('2027-01-01T00:00:00+08:00')
const christmasSnow = {id: 'christmas-snow', type: 'travel', title: '聖誕雪地開放', expiresAt: CHRISTMAS_SNOW_END} as const
const events = [...checkInEvents, {id: 'christmas-treasure', type: 'promo', title: '聖誕寶箱'} as const, christmasExchange, christmasSnow]

const exchangeDeadline = new Intl.DateTimeFormat('zh-TW', {
  timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
const isEventOpen = (event: typeof events[number]) => !('expiresAt' in event) || Date.now() < event.expiresAt

type ExchangeStore = {
  wallet: EventWallet
  inventory: Partial<Record<ItemId, number>>
  thumbnail: (item: ItemId) => string
}

export function exchangeOffer(event: ExchangeEvent, offer: ExchangeOffer, store: ExchangeStore,
  credit: (amount: number) => void, save: () => boolean) {
  const key = event.currency.id
  const balance = store.wallet[key] ?? 0
  if (!isEventOpen(event) || !event.offers.includes(offer) || balance < offer.cost) return false
  store.wallet[key] = balance - offer.cost
  const {reward} = offer
  if ('coins' in reward) {
    credit(reward.coins)
    if (save()) return true
    credit(-reward.coins)
  } else {
    const old = store.inventory[reward.item]
    store.inventory[reward.item] = (old ?? 0) + 1
    if (save()) return true
    if (old === undefined) delete store.inventory[reward.item]
    else store.inventory[reward.item] = old
  }
  store.wallet[key] = balance
  return false
}

function renderExchange(event: ExchangeEvent, store: ExchangeStore, onBuy: (offer: ExchangeOffer, name: string, index: number) => void) {
  const shop = document.createElement('section')
  shop.className = 'event-exchange'
  shop.dataset.theme = event.theme
  const banner = document.createElement('header')
  const heading = document.createElement('h2')
  heading.textContent = event.title
  const wallet = document.createElement('div')
  wallet.className = 'event-exchange-wallet'
  const token = new Image()
  token.alt = ''
  token.src = store.thumbnail(event.currency.thumbnail)
  const balance = store.wallet[event.currency.id] ?? 0
  wallet.append(token, `${event.currency.name} × ${balance}`)
  const intro = document.createElement('div')
  intro.className = 'event-exchange-intro'
  const deadline = document.createElement('p')
  const time = document.createElement('time')
  const lastMinute = new Date(event.expiresAt - 60_000)
  time.dateTime = lastMinute.toISOString()
  time.textContent = exchangeDeadline.format(lastMinute)
  deadline.append('兌換至 ', time, '（台灣時間）')
  intro.append(heading, deadline)
  banner.append(intro, wallet)
  const list = document.createElement('ul')
  event.offers.forEach((offer, index) => {
    const reward = offer.reward
    const item = 'item' in reward ? ITEMS[reward.item] : undefined
    const name = 'coins' in reward ? `企鵝金幣 × ${reward.coins}`
      : reward.item === event.currency.thumbnail ? `${ITEMS[reward.item].name}盆栽` : ITEMS[reward.item].name
    const row = document.createElement('li')
    const icon = document.createElement('span')
    icon.className = 'event-exchange-product'
    if ('item' in reward) {
      const image = new Image()
      image.alt = ''
      image.src = store.thumbnail(reward.item)
      icon.append(image)
    } else {
      const coin = document.createElement('span')
      coin.className = 'penguin-coin'
      icon.append(coin)
    }
    const copy = document.createElement('div')
    const title = document.createElement('strong')
    title.textContent = name
    copy.append(title)
    if (item) {
      const detail = document.createElement('small')
      detail.textContent = item.description
      copy.append(detail)
    }
    const buy = document.createElement('button')
    buy.type = 'button'
    buy.dataset.offer = String(index)
    const priceIcon = new Image()
    priceIcon.alt = ''
    priceIcon.src = token.src
    const amount = document.createElement('span')
    amount.textContent = String(offer.cost)
    buy.append(priceIcon, amount)
    buy.setAttribute('aria-label', `兌換${name}，需 ${event.currency.name} ${offer.cost} 個`)
    buy.disabled = balance < offer.cost
    buy.title = buy.disabled ? `${event.currency.name}不足` : `兌換${name}`
    buy.onclick = () => onBuy(offer, name, index)
    row.append(icon, copy, buy)
    list.append(row)
  })
  const guide = document.createElement('p')
  guide.className = 'event-exchange-guide'
  guide.textContent = event.currencyGuide
  shop.append(banner, guide, list)
  return shop
}

type CheckIn = {days: number, lastDay: string, claimed: number[], completedDay?: string}
export type CheckIns = Record<string, CheckIn>
const dayClock = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit'})

export function recordEventLogin(book: CheckIns, today = dayClock.format()) {
  let changed = false
  for (const event of checkInEvents) {
    const previous = book[event.id]
    if (previous && (today <= previous.lastDay ||
      (previous.completedDay ? today <= previous.completedDay : previous.days >= event.rewards.length))) continue
    book[event.id] = {
      days: previous && !previous.completedDay ? previous.days + 1 : 1,
      lastDay: today,
      claimed: previous && !previous.completedDay ? previous.claimed : [],
    }
    changed = true
  }
  return changed
}

export function claimCheckIn(book: CheckIns, id: string, day: number,
  credit: (amount: number) => void, save: () => boolean, today = dayClock.format()) {
  const previous = book[id]
  const reward = checkInEvents.find(event => event.id === id)?.rewards
  if (!previous || !reward || !Number.isInteger(day) || day < 1 || day > previous.days ||
      day > reward.length || previous.claimed.includes(day)) return false
  const claimed = [...previous.claimed, day]
  book[id] = {...previous, claimed, completedDay: claimed.length === reward.length ? today : undefined}
  const amount = reward[day - 1]
  credit(amount)
  if (save()) return true
  credit(-amount)
  book[id] = previous
  return false
}

function renderCheckIn(event: CheckInEvent, progress: CheckIn | undefined, onClaim: (day: number) => void) {
  const schedule = document.createElement('div')
  schedule.className = 'check-in'
  const banner = document.createElement('header')
  banner.className = 'check-in-banner'
  const title = document.createElement('h2')
  title.textContent = event.title
  const art = document.createElement('div')
  art.className = 'check-in-art'
  art.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < 3; i++) {
    const penguin = document.createElement('span')
    penguin.className = 'check-in-penguin'
    art.append(penguin)
  }
  banner.append(title, art)
  const description = document.createElement('p')
  description.className = 'check-in-progress'
  description.textContent = progress?.completedDay ? '這輪已領完，下個登入日開啟新一輪。'
    : `累計 ${progress?.days ?? 0} / ${event.rewards.length} 天 · 登入日可累計，漏天不扣進度`
  const days = document.createElement('ol')
  days.className = 'check-in-days'
  for (const [index, reward] of event.rewards.entries()) {
    const day = index + 1
    const cell = document.createElement('li')
    const label = document.createElement('span')
    label.textContent = `第 ${day} 天`
    const button = document.createElement('button')
    const collected = progress?.claimed.includes(day)
    const stateName = collected ? 'claimed' : day > (progress?.days ?? 0) ? 'locked' : 'available'
    button.disabled = stateName !== 'available'
    button.dataset.state = stateName
    button.className = 'check-in-reward'
    const coins = document.createElement('strong')
    coins.textContent = `${reward} 金幣`
    const state = document.createElement('small')
    state.textContent = collected ? '✓ 已領取' : button.disabled ? '未解鎖' : '可領取'
    button.append(label, coins, state)
    button.onclick = () => onClaim(day)
    cell.append(button)
    days.append(cell)
  }
  schedule.append(banner, description, days)
  return schedule
}

type ChristmasTravel = {
  here: boolean
  enter: () => boolean
  backdrop: () => string
}

function renderChristmasTravel(travel: ChristmasTravel, onTravel: () => void) {
  const view = document.createElement('section')
  view.className = 'christmas-travel'
  const title = document.createElement('h2')
  title.textContent = christmasSnow.title
  const deadline = document.createElement('p')
  deadline.className = 'christmas-travel-deadline'
  deadline.textContent = '開放至 12/31 23:59（台灣時間）'
  const backdrop = new Image()
  backdrop.className = 'christmas-travel-village'
  backdrop.alt = '麋鹿、雪地知更鳥和雪地火雞站在聖誕聚落的糖果拱門前。'
  backdrop.src = travel.backdrop()
  const description = document.createElement('p')
  description.textContent = '穿過飄雪的糖果聚落，遇見麋鹿、雪地知更鳥和雪地火雞，沿途收集耶誕紅。'
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = travel.here ? '已在聖誕雪地' : '前往聖誕雪地'
  button.onclick = onTravel
  view.append(title, deadline, backdrop, description, button)
  return view
}

export function setupEvents(pauseInput: () => void, book: CheckIns, credit: (amount: number) => void, save: () => boolean, exchange: ExchangeStore, travel: ChristmasTravel) {
  const launch = document.querySelector<HTMLButtonElement>('#open-events')!
  const dot = launch.querySelector<HTMLElement>('.event-dot')!
  const dialog = document.querySelector<HTMLDialogElement>('#events-dialog')!
  const tabs = document.querySelector<HTMLElement>('#event-tabs')!
  const panel = document.querySelector<HTMLElement>('#event-panel')!
  const status = document.querySelector<HTMLElement>('#event-status')!
  const treasureBanner = document.querySelector<HTMLTemplateElement>('#christmas-treasure-banner')!
  const rewardDialog = document.createElement('dialog')
  rewardDialog.className = 'event-exchange-reward'
  rewardDialog.setAttribute('aria-labelledby', 'event-exchange-reward-title')
  dialog.append(rewardDialog)

  function showExchangeReward(offer: ExchangeOffer, name: string) {
    const title = document.createElement('h2')
    title.id = 'event-exchange-reward-title'
    title.textContent = '兌換成功'
    const art = document.createElement('div')
    art.className = 'event-exchange-reward-art'
    if ('item' in offer.reward) {
      const image = new Image()
      image.alt = ''
      image.src = exchange.thumbnail(offer.reward.item)
      art.append(image)
    } else {
      const coin = document.createElement('span')
      coin.className = 'penguin-coin'
      art.append(coin)
    }
    const label = document.createElement('p')
    label.textContent = 'item' in offer.reward ? `${name} × 1` : name
    const done = document.createElement('button')
    done.type = 'button'
    done.textContent = '收下'
    done.autofocus = true
    done.onclick = () => rewardDialog.close()
    rewardDialog.replaceChildren(title, art, label, done)
    rewardDialog.showModal()
  }
  let active = 0
  const buttons = events.map((event, index) => {
    const button = document.createElement('button')
    button.id = 'event-tab-' + event.id
    button.setAttribute('role', 'tab')
    button.setAttribute('aria-controls', panel.id)
    button.textContent = event.title
    button.onclick = () => select(index)
    tabs.append(button)
    return button
  })
  function select(index: number) {
    buttons.forEach((button, i) => { button.hidden = !isEventOpen(events[i]) })
    if (buttons[index].hidden) index = buttons.findIndex(button => !button.hidden)
    const available = checkInEvents.some(event => {
      const progress = book[event.id]
      return progress && event.rewards.some((_, index) => index < progress.days && !progress.claimed.includes(index + 1))
    })
    dot.hidden = !available
    launch.setAttribute('aria-label', available ? '活動，有獎勵可領取' : '活動')
    active = index
    buttons.forEach((button, i) => {
      button.setAttribute('aria-selected', String(i === active))
      button.tabIndex = i === active ? 0 : -1
    })
    panel.setAttribute('aria-labelledby', buttons[active].id)
    const event = events[active]
    status.textContent = ''
    if (event.type === 'travel') {
      panel.replaceChildren(renderChristmasTravel(travel, () => {
        if (!isEventOpen(event)) {
          closeExpiredEvent()
        } else if (travel.here) {
          status.textContent = '你已經在聖誕雪地囉！'
        } else if (travel.enter()) {
          dialog.close()
        } else {
          status.textContent = '存檔未完成，請重新整理後再試。'
        }
      }))
      return
    }
    if (event.type === 'exchange') {
      panel.replaceChildren(renderExchange(event, exchange, (offer, name, index) => {
        if (!isEventOpen(event)) {
          closeExpiredEvent()
          return
        }
        if (!exchangeOffer(event, offer, exchange, credit, save)) {
          status.textContent = '兌換未完成，請確認餘額或重新整理後再試。'
          return
        }
        select(active)
        const next = panel.querySelector<HTMLButtonElement>(`button[data-offer="${index}"]:enabled`)
        const focusTarget = next ?? buttons[active]
        focusTarget.focus()
        showExchangeReward(offer, name)
      }))
      return
    }
    if (event.type === 'promo') {
      panel.replaceChildren(treasureBanner.content.cloneNode(true))
      return
    }
    panel.replaceChildren(renderCheckIn(event, book[event.id], day => {
      if (!claimCheckIn(book, event.id, day, credit, save)) {
        status.textContent = '領取結果未能儲存，請重新整理後再試。'
        return
      }
      select(active)
      panel.focus()
      status.textContent = `已領取 ${event.rewards[day - 1]} 枚企鵝金幣。`
    }))
  }
  function closeExpiredEvent() {
    const event = events[active]
    const expired = !isEventOpen(event)
    if (!expired) {
      buttons.forEach((button, i) => { button.hidden = !isEventOpen(events[i]) })
      return
    }
    if (rewardDialog.open) rewardDialog.close()
    select(0)
    if (dialog.open) buttons[active].focus()
  }
  function scheduleExpiration() {
    const next = events.reduce((soonest, event) =>
      'expiresAt' in event && isEventOpen(event) ? Math.min(soonest, event.expiresAt) : soonest, Infinity)
    if (!Number.isFinite(next)) return
    window.setTimeout(() => {
      closeExpiredEvent()
      scheduleExpiration()
    }, Math.max(1, Math.min(next - Date.now(), 2_147_483_647)))
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) closeExpiredEvent()
  })
  scheduleExpiration()
  tabs.addEventListener('keydown', e => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    const visible = events.map((_, i) => i).filter(i => isEventOpen(events[i]))
    const position = Math.max(0, visible.indexOf(active))
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? visible.length - 1 : (position + step + visible.length) % visible.length
    select(visible[next])
    buttons[active].focus()
  })
  select(0)
  launch.onclick = () => {
    pauseInput()
    select(active)
    dialog.showModal()
    buttons[active].focus()
  }
  dialog.addEventListener('close', () => launch.focus())
  return {dialog, refresh: () => select(active)}
}
