import {baits, buyFishingProduct, fish, fishingAccessories, fishingBuildings, hookFish, reelProfile, reelStep, rods, tiers, type FishingProduct, type FishingSave, type Reel} from './fishing'
import {fishArt} from './fish-art'
import {ITEMS, type ItemId} from './items'

const today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Taipei', dateStyle: 'short'})
const get = <E extends HTMLElement>(id: string) => document.getElementById(id) as E

export function setupFishing(state: FishingSave, gold: () => number, credit: (amount: number) => void, save: () => boolean,
  activateAudio: () => void, biteSound: () => void, catchSound: (tier: number) => void,
  inventory: Partial<Record<ItemId, number>>, thumbnail: (item: ItemId) => string) {
  const dialog = get<HTMLDialogElement>('fishing')
  const guide = get<HTMLDialogElement>('fishing-guide')
  const help = get<HTMLButtonElement>('fishing-help')
  const guideKey = 'strolling-penguin-guide-fishing'
  const rod = get<HTMLButtonElement>('fishing-rod'), bait = get<HTMLButtonElement>('fishing-bait')
  const action = get<HTMLButtonElement>('fishing-action')
  const result = get('fishing-result'), jump = get<HTMLImageElement>('fishing-jump')
  const burst = get('fishing-burst')
  const supply = get<HTMLButtonElement>('fishing-supply')
  const status = get('fishing-status'), products = get('fishing-products'), catches = get('fishing-catch')
  const reel = get('fishing-reel'), meter = get('fishing-tension'), progress = get<HTMLProgressElement>('fishing-progress')
  const pages = [...dialog.querySelectorAll<HTMLButtonElement>('[data-fishing-page]')]
  const shopTabs = [...dialog.querySelectorAll<HTMLButtonElement>('[data-fishing-shop]')]
  let page = 'water', category = 0
  type Phase = 'idle' | 'cast' | 'wait' | 'bite' | 'reel' | 'land'
  let phase: Phase = 'idle'
  let holding = false, timer = 0, frame = 0
  let expanded: 'rod' | 'bait' | undefined
  let hooked: ReturnType<typeof hookFish>
  let rodId = 0
  let guideSeen = false
  try { guideSeen = localStorage.getItem(guideKey) === '1' } catch { /* Keep the guide available this session. */ }
  help.onclick = () => guide.showModal()
  guide.addEventListener('close', () => {
    guideSeen = true
    try { localStorage.setItem(guideKey, '1') } catch { /* Keep the completion for this session. */ }
  })

  function celebrate(tier: number) {
    burst.dataset.tier = String(tier)
    burst.replaceChildren(...Array.from({length: 12 + tier * 6}, (_, i) => {
      const spark = document.createElement('i')
      const angle = i * 2.39996
      const distance = 44 + (i * 29 % 80) + tier * 13
      spark.style.setProperty('--spark-x', `${Math.cos(angle) * distance}px`)
      spark.style.setProperty('--spark-y', `${-Math.abs(Math.sin(angle)) * distance - 16}px`)
      spark.style.setProperty('--spark-delay', `${i % 5 * 24}ms`)
      spark.style.setProperty('--spark-size', `${4 + i % 7}px`)
      return spark
    }))
  }

  function transaction(change: () => void, cost = 0) {
    const before = structuredClone(state)
    change()
    if (cost) credit(-cost)
    if (save()) return true
    Object.assign(state, before)
    if (cost) credit(cost)
    status.textContent = '存檔失敗，這次操作未生效。'
    return false
  }

  const canSupply = () => gold() < baits[0].price && state.stock.every(n => !n) && today.format() !== state.supplied
  function renderGear() {
    const busy = phase !== 'idle'
    dialog.dataset.phase = phase
    for (const [id, amount, unit] of [['fishing-gold', gold(), '企鵝金幣'], ['fishing-coins', state.coins, '魚幣']] as const) {
      const balance = get(id)
      balance.querySelector('strong')!.textContent = amount.toLocaleString('zh-TW')
      balance.setAttribute('aria-label', `${amount} ${unit}`)
    }
    for (const [kind, toggle, items] of [['rod', rod, rods], ['bait', bait, baits]] as const) {
      const list = get(`fishing-${kind}-options`)
      const open = !busy && expanded === kind
      toggle.disabled = busy
      toggle.setAttribute('aria-expanded', String(open))
      const label = kind === 'rod' ? rods[state.rod].name : `${baits[state.bait].name} ×${state.stock[state.bait]}`
      toggle.setAttribute('aria-label', `${kind === 'rod' ? '選擇魚竿' : '選擇魚餌'}：${label}`)
      toggle.dataset.gear = kind
      toggle.dataset.level = String(state[kind])
      toggle.textContent = kind === 'bait' ? String(state.stock[state.bait]) : ''
      get(`fishing-${kind}-label`).textContent = label
      list.hidden = !open
      if (!open) continue
      const choices = items.flatMap((item, i) => {
        if (kind === 'rod' ? !state.owned.includes(i) : !state.stock[i]) return []
        const choice = document.createElement('div')
        const caption = document.createElement('span')
        const option = document.createElement('button')
        option.type = 'button'
        option.dataset.gear = kind
        option.dataset.level = String(i)
        option.textContent = kind === 'bait' ? String(state.stock[i]) : ''
        caption.textContent = item.name
        option.setAttribute('aria-label', kind === 'rod' ? item.name : `${item.name}，剩 ${state.stock[i]} 個`)
        option.setAttribute('aria-pressed', String(state[kind] === i))
        option.onclick = () => {
          if (transaction(() => { state[kind] = i })) expanded = undefined
          renderGear()
          toggle.focus()
        }
        choice.append(option, caption)
        return [choice]
      })
      list.replaceChildren(...choices)
      if (!choices.length) list.textContent = '目前沒有魚餌'
    }
    const labels: Record<Phase, string> = {idle: '拋竿', cast: '拋竿', wait: '等待', bite: '拉桿', reel: '收線', land: '收線'}
    action.textContent = labels[phase]
    action.disabled = phase === 'idle' ? !state.stock[state.bait] : phase !== 'bite' && phase !== 'reel'
    action.setAttribute('aria-label', phase === 'reel' ? '收線，按住拉線，放開鬆線' : labels[phase])
    reel.hidden = phase !== 'reel'
    supply.hidden = busy || !canSupply()
    for (const tab of pages) tab.disabled = busy
    help.disabled = busy
  }

  function card(title: string, description: string) {
    const row = document.createElement('article')
    const copy = document.createElement('div')
    const name = document.createElement('strong')
    const detail = document.createElement('small')
    name.textContent = title
    detail.textContent = description
    copy.append(name, detail)
    row.append(copy)
    return row
  }

  function renderShop() {
    products.replaceChildren()
    shopTabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === category)))
    if (category >= 2) {
      const catalog = category === 2 ? fishingBuildings : fishingAccessories
      for (const [item, price] of Object.entries(catalog) as [FishingProduct, number][]) {
        const {name, description} = ITEMS[item]
        const row = card(name, description)
        row.className = 'fishing-accessory'
        const icon = new Image()
        icon.alt = ''
        icon.src = thumbnail(item)
        const buy = document.createElement('button')
        buy.type = 'button'
        buy.textContent = `購買 · ${price} 魚幣`
        buy.setAttribute('aria-label', `購買${name}，${price} 魚幣`)
        buy.disabled = state.coins < price
        buy.onclick = () => {
          if (state.coins < price) return
          status.textContent = buyFishingProduct(state, inventory, item, save)
            ? `已購買${name}，物品已放入背包。` : '存檔失敗，這次購買未生效。'
          renderGear()
          renderShop()
        }
        row.prepend(icon)
        row.append(buy)
        products.append(row)
      }
      return
    }
    const isRod = category === 0
    for (const [i, item] of (isRod ? rods : baits).entries()) {
      const owned = isRod && state.owned.includes(i)
      const row = card(item.name, owned ? '已持有' : `${item.price} 企鵝金幣`)
      const buy = document.createElement('button')
      buy.textContent = owned ? '已擁有' : '購買'
      buy.disabled = owned || gold() < item.price
      buy.onclick = () => {
        if (gold() < item.price || (isRod && state.owned.includes(i))) return
        if (transaction(() => { if (isRod) state.owned.push(i); else state.stock[i]++ }, item.price))
          status.textContent = `已購買${item.name}。`
        renderGear()
        renderShop()
      }
      row.append(buy)
      products.append(row)
    }
  }

  function renderCatches() {
    catches.replaceChildren()
    for (const [name, count] of Object.entries(state.catches)) {
      if (!count) continue
      const tier = tiers[fish.get(name)!.tier]
      const row = card(`${name} ×${count}`, `${tier.name} · 每尾 ${tier.value} 魚幣`)
      const image = new Image()
      image.alt = ''
      image.src = fishArt(name)
      row.prepend(image)
      const amount = document.createElement('input')
      amount.type = 'number'
      amount.min = '1'
      amount.max = String(count)
      amount.value = '1'
      amount.setAttribute('aria-label', `${name}回收數量`)
      const sell = document.createElement('button')
      const update = () => {
        const n = amount.valueAsNumber
        sell.disabled = !Number.isInteger(n) || n < 1 || n > count
        sell.textContent = sell.disabled ? '回收' : `回收 +${n * tier.value} 魚幣`
      }
      amount.oninput = update
      update()
      sell.onclick = () => {
        const n = amount.valueAsNumber
        if (!Number.isInteger(n) || n < 1 || n > state.catches[name]) return
        if (transaction(() => { state.catches[name] -= n; state.coins += n * tier.value }))
          status.textContent = `已回收 ${n} 尾${name}，獲得 ${n * tier.value} 魚幣。`
        renderGear()
        renderCatches()
      }
      row.append(amount, sell)
      catches.append(row)
    }
    if (!catches.childElementCount) catches.textContent = '目前沒有可回收的魚。'
  }

  function changePage(next: string) {
    page = next
    status.textContent = ''
    expanded = undefined
    for (const tab of pages) {
      const active = tab.dataset.fishingPage === page
      tab.setAttribute('aria-pressed', String(active))
      get(`fishing-${tab.dataset.fishingPage}`).hidden = !active
    }
    renderGear()
    if (page === 'shop') renderShop()
    if (page === 'catch') renderCatches()
  }
  pages.forEach(tab => { tab.onclick = () => changePage(tab.dataset.fishingPage!) })
  shopTabs.forEach((tab, i) => { tab.onclick = () => { category = i; renderShop() } })
  rod.onclick = () => { expanded = expanded === 'rod' ? undefined : 'rod'; renderGear() }
  bait.onclick = () => { expanded = expanded === 'bait' ? undefined : 'bait'; renderGear() }
  supply.onclick = () => {
    if (canSupply() && transaction(() => { state.stock[0] += 3; state.supplied = today.format(); state.bait = 0 }))
      status.textContent = '已補充 3 個普通魚餌。'
    renderGear()
  }
  action.onpointerdown = event => {
    if (event.button !== 0 || phase !== 'reel') return
    action.setPointerCapture(event.pointerId)
    holding = true
  }
  action.onpointerup = action.onpointercancel = action.onlostpointercapture = () => { holding = false }
  dialog.addEventListener('keydown', event => {
    if (event.code !== 'Space' || phase !== 'reel') return
    event.preventDefault()
    holding = true
  })
  window.addEventListener('keyup', event => { if (event.code === 'Space') holding = false })
  window.addEventListener('blur', () => { holding = false })

  action.onclick = () => {
    if (phase === 'bite') { startReel(); return }
    if (phase !== 'idle' || !state.stock[state.bait]) return
    rodId = state.rod
    hooked = hookFish(rodId, state.bait)
    if (!transaction(() => { state.stock[state.bait]-- })) return
    activateAudio()
    expanded = undefined
    result.hidden = true
    burst.replaceChildren()
    phase = 'cast'
    renderGear()
    status.textContent = '浮標飛向冰洞…'
    timer = window.setTimeout(() => {
      if (!dialog.open || phase !== 'cast') return
      phase = 'wait'
      renderGear()
      status.textContent = '浮標已入水，等待咬鉤…'
      timer = window.setTimeout(() => {
        if (!dialog.open || phase !== 'wait') return
        phase = 'bite'
        biteSound()
        status.textContent = '有魚咬鉤！按「拉桿」開始收線。'
        renderGear()
        action.focus()
      }, 2000 + Math.random() * 8000)
    }, 780)
  }
  function startReel() {
      phase = 'reel'
      holding = false
      const run: Reel = {tension: 46, progress: 0, elapsed: 0, danger: 0, slack: 0}
      progress.value = 0
      meter.style.setProperty('--tension', '46%')
      meter.setAttribute('aria-valuenow', '46')
      meter.dataset.warning = 'safe'
      const {low, high} = reelProfile(rodId, hooked.tier)
      meter.style.setProperty('--low', `${low}%`)
      meter.style.setProperty('--high', `${high}%`)
      const instruction = '按住收線，放開鬆線，將拉力維持在綠色區間。'
      status.textContent = instruction
      renderGear()
      action.focus()
      let previous = performance.now()
      const tick = (now: number) => {
        if (!dialog.open || phase !== 'reel') return
        const outcome = reelStep(run, Math.min(.05, (now - previous) / 1000), holding, rodId, hooked.tier)
        previous = now
        meter.style.setProperty('--tension', `${run.tension}%`)
        meter.setAttribute('aria-valuenow', String(Math.round(run.tension)))
        const warning = run.tension <= 18 ? 'slack' : run.tension >= 84 ? 'tight' : 'safe'
        if (meter.dataset.warning !== warning) {
          meter.dataset.warning = warning
          status.textContent = warning === 'tight' ? '魚線過緊！快放開。' : warning === 'slack' ? '魚線太鬆！快按住收線。' : instruction
        }
        progress.value = run.progress
        if (!outcome) { frame = requestAnimationFrame(tick); return }
        phase = 'idle'
        holding = false
        if (outcome === 'caught') {
          if (transaction(() => { state.catches[hooked.name] = (state.catches[hooked.name] ?? 0) + 1 })) {
            phase = 'land'
            jump.src = fishArt(hooked.name)
            jump.hidden = false
            celebrate(hooked.tier)
            status.textContent = '魚出水了！'
            timer = window.setTimeout(() => {
              if (!dialog.open || phase !== 'land') return
              phase = 'idle'
              jump.hidden = true
              const tier = tiers[hooked.tier]
              result.querySelector('img')!.src = fishArt(hooked.name)
              result.querySelector('strong')!.textContent = hooked.name
              result.querySelector('span')!.textContent = `${tier.name} · 回收價 ${tier.value} 魚幣`
              result.dataset.tier = String(hooked.tier)
              result.hidden = false
              catchSound(hooked.tier)
              status.textContent = `釣到${hooked.name}！已加入釣獲。`
              renderGear()
            }, 850)
          }
        } else status.textContent = outcome === 'broken' ? '拉力太高，魚線斷了。' : '魚線太鬆，魚脫鉤了。'
        renderGear()
      }
      frame = requestAnimationFrame(tick)
  }
  dialog.addEventListener('close', () => {
    window.clearTimeout(timer)
    cancelAnimationFrame(frame)
    phase = 'idle'
    holding = false
    result.hidden = jump.hidden = true
    burst.replaceChildren()
  })
  return {dialog, open(initial: 'water' | 'catch' = 'water') {
    for (const tab of pages) tab.hidden = initial === 'catch'
    help.hidden = initial === 'catch'
    changePage(initial)
    dialog.showModal()
    if (initial === 'water' && !guideSeen) guide.showModal()
  }}
}
