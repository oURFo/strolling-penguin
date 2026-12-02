import { ChristmasMap, renderChristmasVillageBackdrop } from './christmas-map'
import * as T from 'three'
import { Footprints, random, Snowfield, SnowParticles, winterSprite, type Print } from './snow'
import { Colonies, HONK, type ColonySave } from './squads'
import { GameAudio } from './audio'
import { SnowCoins } from './coins'
import { Territory, TerritoryState, type TerritorySave } from './territory'
import { bindCameraZoom } from './camera-zoom'
import { setupMail } from './mail'
import { setupSaveSettings } from './save-settings'
import { CHRISTMAS_SNOW_END, POINSETTIA_CURRENCY, recordEventLogin, setupEvents, type CheckIns, type EventWallet } from './events'
import { setupChat } from './chat'
import { setupInventory } from './inventory'
import { companionEntry, setupCompanionBook } from './companion-book'
import { fishingState, type FishingSave } from './fishing'
import { setupFishing } from './fishing-ui'
import { readTerritoryVisit, setupTerritoryShare } from './territory-share'
import { ITEMS } from './items'
import type { Penguin } from './penguin'
import './style.css'

const get = <E extends HTMLElement>(id: string) => document.getElementById(id) as E
const game = get('game')
const hint = get('message')
const help = get<HTMLDialogElement>('instructions')
const button = get<HTMLButtonElement>('honk')
const sound = get<HTMLButtonElement>('sound')
const cameraDistance = get<HTMLInputElement>('camera-distance')
const cameraPercent = get<HTMLOutputElement>('camera-percent')
const joystick = get('joystick')
const marks = get('markers')
const count = get('count')
const companionTotalNode = get('companion-total')
const strollKey = 'strolling-penguin-stroll'
type SnowArea = 'snow' | 'christmas'
type SnowProgress = {
  position: [number, number]
  offset: [number, number]
  footprints: Print[]
  collectedCoins?: string[]
  openedChests?: string[]
}
const snowArea: SnowArea = new URLSearchParams(location.search).get('map') === 'christmas' && Date.now() < CHRISTMAS_SNOW_END ? 'christmas' : 'snow'
const inChristmas = snowArea === 'christmas'
type StrollSave = {
  version: 1
  time: number
  snowArea?: SnowArea
  snowProgress?: Partial<Record<SnowArea, SnowProgress>>
  offset: [number, number]
  colonies: ColonySave
  footprints: Print[]
  territory?: TerritorySave
  collectedCoins?: string[]
  openedChests?: string[]
  claimedMail?: string[]
  eventCheckIns?: CheckIns
  eventWallet?: EventWallet
  fishing?: FishingSave
  companionBook?: string[]
}

function readStroll(): StrollSave | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(strollKey) ?? 'null') as StrollSave | null
    if (saved?.version === 1 && Number.isFinite(saved.time) && saved.time >= 0 &&
      saved.offset?.length === 2 && saved.offset.every(Number.isFinite) && Array.isArray(saved.footprints)) return saved
  } catch { /* A missing or invalid save starts a new stroll. */ }
}

const audio = new GameAudio()

function syncAudioButton() {
  sound.setAttribute('aria-pressed', String(audio.active))
  sound.setAttribute('aria-label', audio.active ? '關閉音樂與音效' : '開啟音樂與音效')
}

function activateAudio() {
  audio.activate()
  syncAudioButton()
}

async function boot() {
  let visit: Awaited<ReturnType<typeof readTerritoryVisit>>
  let invalidVisit = false
  try {
    visit = await readTerritoryVisit(location.hash)
  } catch {
    invalidVisit = true
  }
  const scene = new T.Scene()
  scene.background = new T.Color(0xd9e8f6)
  scene.fog = new T.FogExp2(0xd9e8f6, .020)
  const renderer = new T.WebGLRenderer({antialias: true, powerPreference: 'high-performance'})
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65))
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.domElement.setAttribute('aria-hidden', 'true')
  game.prepend(renderer.domElement)
  const camera = new T.PerspectiveCamera(45, 1, .1, 180)
  scene.add(new T.HemisphereLight(0xf6f7ff, 0xa2bbce, 2.12))
  const sun = new T.DirectionalLight(0xffe4ce, 1.42)
  sun.position.set(-7, 9, 4)
  scene.add(sun)
  const snow = new Snowfield(scene, inChristmas)
  const christmas = inChristmas ? new ChristmasMap(scene, snow) : undefined
  const blockedByChristmasProp = christmas?.blocks.bind(christmas)
  if (christmas) {
    game.querySelector('h1')!.textContent = '聖誕雪地'
    game.classList.add('in-christmas-snow')
    game.setAttribute('aria-label', '聖誕雪地')
  }
  const prints = new Footprints(scene, snow)
  const particles = new SnowParticles(scene)
  const farIce = new T.Group()
  const rng = random(818)
  const iceberg = winterSprite('iceberg')
  iceberg.color.set(0xe1ecff)
  iceberg.opacity = .52
  iceberg.alphaTest = .24
  iceberg.transparent = true
  iceberg.depthWrite = false
  for (let i = 0; i < 15; i++) {
    const angle = i * Math.PI * 2 / 15
    const size = 13 + rng() * 17
    const peak = new T.Sprite(iceberg)
    peak.position.set(Math.sin(angle) * 49, size * .18, Math.cos(angle) * 49)
    peak.scale.set(size, size * .44, 1)
    farIce.add(peak)
  }
  scene.add(farIce)

  let time = 0
  let hintUntil = 0
  const notify = (value: string, chime = false) => {
    hint.textContent = value
    hintUntil = time + 5
    if (chime) audio.play('join')
  }
  let saved = readStroll()
  const snowProgress = {...saved?.snowProgress}
  const switchingSnow = !!saved && (saved.snowArea ?? 'snow') !== snowArea
  const arrival = switchingSnow ? snowProgress[snowArea] : undefined
  let colonies: Colonies
  if (saved) {
    const existing = new Set(scene.children)
    try {
      const previous = saved.colonies
      const position = arrival?.position ?? [0, 0]
      const travellingParty = previous.squads[0]
      const travellingMembers = [travellingParty, ...previous.squads.slice(1).filter(squad => squad.recallable)]
        .flatMap(squad => squad.members)
      const arrivalColony = switchingSnow ? {
        penguins: travellingMembers.map((id, index) => ({
          ...previous.penguins[id], position, target: position, route: [position],
          status: index === 0 ? 'leader' as const : 'follow' as const,
          recruit: 0, joy: 0, slide: 0,
        })),
        squads: [{members: travellingMembers.map((_, i) => i), roll: travellingParty.roll}],
        solos: [], populated: [],
      } : previous
      colonies = new Colonies(scene, snow, particles, notify, arrivalColony, !inChristmas)
      snow.offset.fromArray(switchingSnow ? arrival?.offset ?? [0, 0] : saved.offset)
      time = saved.time
      prints.restore(switchingSnow ? arrival?.footprints ?? [] : saved.footprints, time)
    } catch {
      for (const object of [...scene.children]) if (!existing.has(object)) scene.remove(object)
      saved = undefined
      snow.offset.set(0, 0)
      time = 0
      colonies = new Colonies(scene, snow, particles, notify, undefined, !inChristmas)
    }
  } else {
    colonies = new Colonies(scene, snow, particles, notify, undefined, !inChristmas)
  }
  const player = colonies.player
  const territoryState = new TerritoryState(visit ?? saved?.territory)
  player.equipAccessory(visit ? new TerritoryState(saved?.territory).accessory : territoryState.accessory)
  const claimedMail = new Set(Array.isArray(saved?.claimedMail) ? saved.claimedMail : [])
  const storedPoinsettias = saved?.eventWallet?.[POINSETTIA_CURRENCY]
  const eventWallet: EventWallet = {
    [POINSETTIA_CURRENCY]: typeof storedPoinsettias === 'number' && Number.isSafeInteger(storedPoinsettias) && storedPoinsettias >= 0
      ? storedPoinsettias : 0,
  }
  let savedEventWallet = JSON.stringify(saved?.eventWallet ?? {})
  const checkIns: CheckIns = saved?.eventCheckIns ?? {}
  let savedCheckIns = JSON.stringify(checkIns)
  const fishing = fishingState(saved?.fishing)
  let savedFishing = JSON.stringify(saved?.fishing)
  const discovered = new Set<string>(Array.isArray(saved?.companionBook) ? saved.companionBook : [])
  const snowCoins = new SnowCoins(scene, snow, switchingSnow ? arrival?.collectedCoins : saved?.collectedCoins,
    switchingSnow ? arrival?.openedChests : saved?.openedChests, inChristmas, blockedByChristmasProp)
  const chestReward = get('chest-reward')
  let chestRewardTimer: number | undefined
  let nextSave = time + 3
  function saveStroll() {
    if (visit) return false
    const {x, y: z} = player.position
    const collected = new Set(discovered)
    for (const squad of colonies.squads) {
      if (squad !== colonies.party && !squad.recallable) continue
      for (const member of squad.members) {
        if (member !== player) collected.add(companionEntry(member.snapshot()))
      }
    }
    for (const home of territoryState.houses) {
      for (const resident of home.residents) collected.add(companionEntry(resident))
    }
    const state: StrollSave = {
      version: 1, time, offset: snow.offset.toArray(), colonies: colonies.snapshot(),
      footprints: prints.snapshot(time, x, z),
      territory: territoryState, collectedCoins: [...snowCoins.collected],
      openedChests: [...snowCoins.openedChests],
      claimedMail: [...claimedMail],
      eventCheckIns: checkIns,
      eventWallet,
      fishing,
      companionBook: [...collected],
    }
    state.snowArea = snowArea
    state.snowProgress = {...snowProgress, [snowArea]: {
      position: player.position.toArray(), offset: state.offset, footprints: state.footprints,
      collectedCoins: state.collectedCoins, openedChests: state.openedChests,
    }}
    try {
      const previous = readStroll()
      if (Array.isArray(previous?.claimedMail) && previous.claimedMail.some(id => !claimedMail.has(id))) return false
      if (JSON.stringify(previous?.eventCheckIns ?? {}) !== savedCheckIns) return false
      if (JSON.stringify(previous?.eventWallet ?? {}) !== savedEventWallet) return false
      if (JSON.stringify(previous?.fishing) !== savedFishing) return false
      for (const id of previous?.companionBook ?? []) collected.add(id)
      state.companionBook = [...collected]
      localStorage.setItem(strollKey, JSON.stringify(state))
      savedCheckIns = JSON.stringify(checkIns)
      savedFishing = JSON.stringify(fishing)
      savedEventWallet = JSON.stringify(eventWallet)
      for (const id of collected) discovered.add(id)
      return true
    } catch { return false }
  }
  const keys = new Set<string>()
  const movement = new T.Vector2()
  const drag = new T.Vector2()
  const start = new T.Vector2()
  const focus = new T.Vector3()
  const view = new T.Vector3()
  const projected = new T.Vector3()
  const indicators = new Map<Penguin, HTMLElement>()
  const controls = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'Space', 'KeyE'])
  let pointer: number | undefined
  const territoryPage = get('territory')
  const loading = get('territory-loading')
  const snowLoading = get('snow-travel-loading')
  const backToSnow = get('return-normal-snow')
  backToSnow.hidden = !inChristmas
  function travelTo(area: SnowArea) {
    if (!snowLoading.hidden) return true
    if (!saveStroll()) return false
    pauseGameInput()
    snowLoading.hidden = false
    const url = new URL(location.href)
    url.hash = ''
    if (area === 'christmas') url.searchParams.set('map', area)
    else url.searchParams.delete('map')
    window.setTimeout(() => location.assign(url), 350)
    return true
  }
  backToSnow.onclick = () => {
    if (!travelTo('snow')) notify('存檔未完成，請重新整理後再試。')
  }
  window.addEventListener('pageshow', event => {
    if (event.persisted) location.reload()
  })
  const territory = new Territory(territoryState, () => colonies.party.members,
    member => colonies.storeMember(member), member => colonies.releaseMember(member, time), saveStroll,
    renderer, player, activateAudio, () => audio.step(),
    (selected, style) => colonies.research(selected, style, time, saveStroll), page => fishingUI.open(page), !!visit)
  setupTerritoryShare(() => territoryState.houses, () => territory.capture())
  const settleStallIncome = () => { if (!visit) territory.settleStallIncome() }
  settleStallIncome()
  window.setInterval(settleStallIncome, 1000)
  function saveOnLeave() {
    settleStallIncome()
    saveStroll()
  }
  window.addEventListener('pagehide', saveOnLeave)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveOnLeave()
    else settleStallIncome()
  })
  const pauseGameInput = () => {
    keys.clear()
    resetDrag()
  }
  const companionBook = setupCompanionBook(discovered, () => player.snapshot(), entry => territory.companionPortrait(entry), () => {
    pauseGameInput()
    saveStroll()
  })
  const fishingUI = setupFishing(fishing, () => territoryState.coins,
    amount => territory.addCoins(amount, false), saveStroll, activateAudio, () => audio.play('join'),
    tier => audio.fishingCatch(tier), territoryState.inventory, item => territory.inventoryThumbnail(item))
  fishingUI.dialog.addEventListener('close', () => {
    if (!territoryPage.hidden) get('territory-view').focus()
  })
  const guideKey = (area: string) => `strolling-penguin-guide-${area}`
  const guideSeen = new Set<string>()
  function showGuide(area: 'snow' | 'territory', automatic = false) {
    if (automatic) {
      if (guideSeen.has(area)) return
      try {
        if (localStorage.getItem(guideKey(area))) return
      } catch { /* Keep the guide available when storage is disabled. */ }
    }
    pauseGameInput()
    get('snow-guide').hidden = area !== 'snow'
    get('territory-guide').hidden = area !== 'territory'
    get('guide-title').textContent = area === 'snow' ? '雪地散步教學' : '企鵝領地教學'
    get('finish-guide').textContent = area === 'snow' ? '繼續散步' : '探索領地'
    help.showModal()
    guideSeen.add(area)
    try {
      localStorage.setItem(guideKey(area), '1')
    } catch { /* The guide remains available through the help button. */ }
  }
  const {dialog: mailbox, refresh: refreshMail} = setupMail(claimedMail, (reward, amount) => {
    if (reward.kind === 'penguin-coins') territory.addCoins(amount, false)
    else territoryState.inventory[reward.item] = territoryState.itemCount(reward.item) + amount
  },
    id => !readStroll()?.claimedMail?.includes(id) && saveStroll(), pauseGameInput)
  const saveDialog = setupSaveSettings(pauseGameInput)
  const chatDialog = setupChat(pauseGameInput)
  const inventoryDialog = setupInventory(pauseGameInput, id => territoryState.itemCount(id),
    () => !territoryPage.hidden, id => territory.useInventoryItem(id), id => territory.sellInventoryItem(id),
    id => territory.inventoryThumbnail(id), () => territoryState.accessory)
  let christmasBackdrop: string | undefined
  const {dialog: eventsDialog, refresh: refreshEvents} = setupEvents(
    pauseGameInput, checkIns, amount => territory.addCoins(amount, false), saveStroll,
    {wallet: eventWallet, inventory: territoryState.inventory, thumbnail: item => territory.inventoryThumbnail(item)},
    {here: inChristmas, enter: () => travelTo('christmas'),
      backdrop: () => christmasBackdrop ??= renderChristmasVillageBackdrop(renderer)})
  let checkInTimer: number
  function refreshDailyCheckIn() {
    if (visit) return
    window.clearTimeout(checkInTimer)
    const now = Date.now()
    // Taiwan uses UTC+8 year-round.
    const day = 24 * 60 * 60 * 1000
    const taiwanOffset = 8 * 60 * 60 * 1000
    const nextMidnight = day - (now + taiwanOffset) % day
    checkInTimer = window.setTimeout(refreshDailyCheckIn, nextMidnight)
    const previous = readStroll()?.eventCheckIns ?? {}
    if (JSON.stringify(previous) !== savedCheckIns) {
      for (const id of Object.keys(checkIns)) delete checkIns[id]
      Object.assign(checkIns, previous)
      savedCheckIns = JSON.stringify(checkIns)
    }
    if (recordEventLogin(checkIns) && !saveStroll()) {
      for (const id of Object.keys(checkIns)) delete checkIns[id]
      Object.assign(checkIns, JSON.parse(savedCheckIns) as CheckIns)
    }
    refreshEvents()
  }
  refreshDailyCheckIn()
  window.addEventListener('pageshow', refreshDailyCheckIn)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshDailyCheckIn()
  })
  get('open-territory').onclick = () => {
    keys.clear()
    resetDrag()
    saveStroll()
    game.hidden = true
    loading.hidden = false
    window.setTimeout(() => {
      territory.open()
      loading.hidden = true
      territoryPage.hidden = false
      void refreshMail()
      get('return-snow').focus()
      showGuide('territory', true)
    }, 480)
  }
  get('return-snow').onclick = () => {
    if (visit) {
      history.replaceState(null, '', location.pathname + location.search)
      location.reload()
      return
    }
    territoryPage.hidden = true
    territory.close()
    game.hidden = false
    void refreshMail()
    game.prepend(renderer.domElement)
    resize()
    saveStroll()
    get('open-territory').focus()
  }
  let nextHonk = 0
  const cameraZoom = bindCameraZoom(cameraDistance, cameraPercent, 'strolling-penguin-camera-distance')
  let zoom = 1
  let initialized = false
  let previousCount = 0
  let previousTotal = 0
  const waveMaterial = new T.MeshBasicMaterial({color: 0xe58557, transparent: true, depthWrite: false, side: T.DoubleSide})
  const wave = new T.Mesh(new T.RingGeometry(.91, 1, 90).rotateX(-Math.PI / 2), waveMaterial)
  const echo = new T.Mesh(wave.geometry, waveMaterial)
  wave.renderOrder = echo.renderOrder = 4
  wave.visible = echo.visible = false
  scene.add(wave, echo)

  const honk = () => {
    if (time < nextHonk || help.open) return
    nextHonk = time + 1.45
    player.honk = .6
    const {x, y: z} = player.position
    const originX = x + Math.sin(player.angle) * .34
    const originZ = z + Math.cos(player.angle) * .34
    wave.position.set(originX, snow.surface(x, z) + .68, originZ)
    echo.position.copy(wave.position)
    if (colonies.rescue(time)) notify('叫回夥伴了，一起繼續散步。')
    audio.play('honk')
  }

  button.addEventListener('click', () => {
    activateAudio()
    honk()
  })
  sound.addEventListener('click', () => {
    audio.toggle()
    syncAudioButton()
  })
  get('help').addEventListener('click', () => showGuide('snow'))
  get('territory-help').addEventListener('click', () => showGuide('territory'))
  window.addEventListener('keydown', e => {
    if (game.hidden || !controls.has(e.code) || help.open || mailbox.open || saveDialog.open || eventsDialog.open || chatDialog.open || inventoryDialog.open || fishingUI.dialog.open || companionBook.open ||
        e.target === cameraDistance || e.ctrlKey || e.altKey || e.metaKey) return
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return
    e.preventDefault()
    if (!e.repeat) activateAudio()
    keys.add(e.code)
    if (!e.repeat && (e.code === 'Space' || e.code === 'KeyE')) honk()
  })
  window.addEventListener('keyup', e => keys.delete(e.code))
  window.addEventListener('blur', () => { keys.clear(); resetDrag() })
  const canvas = renderer.domElement
  canvas.addEventListener('wheel', e => {
    if (!game.hidden && !help.open) cameraZoom.wheel(e)
  }, {passive: false})
  canvas.addEventListener('pointerdown', e => {
    if (game.hidden || pointer !== undefined || e.button !== 0 || help.open) return
    if (e.pointerType === 'mouse') activateAudio()
    pointer = e.pointerId
    start.set(e.clientX, e.clientY)
    canvas.setPointerCapture(pointer)
    joystick.style.left = start.x + 'px'
    joystick.style.top = start.y + 'px'
    joystick.classList.add('active')
  })
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== pointer) return
    drag.set(e.clientX - start.x, e.clientY - start.y).clampLength(0, 42)
    joystick.firstElementChild!.setAttribute('style', 'transform:translate(' + drag.x + 'px,' + drag.y + 'px)')
  })
  function resetDrag() {
    const previous = pointer
    pointer = undefined
    if (previous !== undefined && canvas.hasPointerCapture(previous)) canvas.releasePointerCapture(previous)
    drag.set(0, 0)
    joystick.firstElementChild!.removeAttribute('style')
    joystick.classList.remove('active')
  }
  canvas.addEventListener('pointerup', e => {
    if (e.pointerId === pointer) activateAudio()
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    canvas.addEventListener(type, e => { if (e.pointerId === pointer) resetDrag() })
  }

  function resize() {
    if (game.hidden) return
    const w = game.clientWidth
    const h = game.clientHeight
    renderer.setSize(w, h, false)
    camera.aspect = w / Math.max(h, 1)
    camera.fov = camera.aspect < .85 ? 55 : 45
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize', resize)
  resize()

  function updateCamera(dt: number) {
    const {x, y: z} = player.position
    const y = snow.surface(x, z)
    view.set(x, y + .26, z - 2.4)
    const t = initialized ? 1 - Math.exp(-dt * 5.8) : 1
    focus.lerp(view, t)
    const portrait = camera.aspect < .85
    const desiredZoom = cameraZoom.scale * (1 + Math.min(.68, (colonies.party.members.length - 1) * .047))
    zoom = T.MathUtils.lerp(zoom, desiredZoom, t)
    const distance = 2 * zoom * (portrait ? 1.15 : 1)
    camera.position.set(focus.x, focus.y + 9.15 * distance, focus.z + 12.8 * distance)
    camera.lookAt(focus)
    camera.updateMatrixWorld()
    farIce.position.set(x, y, z)
    initialized = true
  }

  function updateMarkers() {
    const w = game.clientWidth
    const h = game.clientHeight
    const waiting = colonies.waitingSquad
    const showsMarker = (p: Penguin) => p.recruit || p.joy > .34 || p.restPose === 'chat' || colonies.showsIncidentMarker(p)
    for (const [p, item] of indicators) {
      if (!colonies.penguins.has(p) || !showsMarker(p)) {
        item.remove()
        indicators.delete(p)
      }
    }
    for (const p of colonies.penguins) {
      const needsHelp = waiting?.members.includes(p)
      if (!showsMarker(p)) continue
      projected.copy(p.root.position)
      projected.y += (p.status === 'trip' ? p.height * .52 : p.height) + .44
      projected.project(camera)
      const x = (projected.x * .5 + .5) * w
      const y = (-projected.y * .5 + .5) * h
      const behind = projected.z > 1
      const off = behind || x < 24 || x > w - 24 || y < 24 || y > h - 24
      let marker = indicators.get(p)
      if (!marker) {
        marker = document.createElement('div')
        indicators.set(p, marker)
        marks.append(marker)
      }
      marker.hidden = off && !needsHelp
      marker.style.display = marker.hidden ? 'none' : ''
      marker.className = 'marker' + (p.recruit ? ' progress' : off ? ' edge' : p.restPose === 'chat' ? ' social' : '')
      marker.textContent = p.recruit ? '' : p.status === 'trip' ? '✷' : p.status === 'dream' ? '?'
        : p.status === 'stray' ? '!' : p.restPose === 'chat' ? '…' : '♥'
      marker.style.setProperty('--progress', p.recruit * 100 + '%')
      if (off) {
        const dx = behind ? w / 2 - x : x - w / 2
        const dy = behind ? Math.abs(y - h / 2) : y - h / 2
        const scale = Math.min((w / 2 - 26) / Math.max(1, Math.abs(dx)), (h / 2 - 31) / Math.max(1, Math.abs(dy)))
        marker.style.left = w / 2 + dx * scale + 'px'
        marker.style.top = h / 2 + dy * scale + 'px'
        marker.style.setProperty('--angle', Math.atan2(dx, -dy) + 'rad')
      } else {
        marker.style.left = x + 'px'
        marker.style.top = y + 'px'
      }
    }
  }

  function shiftWorld() {
    const {x, y: z} = player.position
    if (Math.hypot(x, z) < 10000) return
    snow.shift(x, z)
    christmas?.shift(x, z)
    prints.shift(x, z)
    particles.shift(x, z)
    for (const p of colonies.penguins) p.shift(x, z)
    for (const spot of [focus, wave.position, echo.position]) {
      spot.x -= x
      spot.z -= z
    }
  }

  let previous = performance.now()
  snow.update(player.position.x, player.position.y)
  christmas?.update(player.position.x, player.position.y, time)
  updateCamera(0)
  if (visit) {
    game.hidden = true
    territoryPage.classList.add('territory-visit')
    territoryPage.querySelector('h1')!.textContent = '參觀企鵝領地'
    territoryPage.hidden = false
    territory.open()
    get('return-snow').focus()
  } else if (!saved && !inChristmas && !invalidVisit) {
    renderer.render(scene, camera)
    showGuide('snow', true)
  }
  if (invalidVisit) notify('無法開啟這個領地分享網址。')
  renderer.setAnimationLoop(now => {
    const dt = Math.min(.045, Math.max(.001, (now - previous) / 1000))
    previous = now
    if (game.hidden) {
      territory.tick(dt)
      return
    }
    if (help.open || eventsDialog.open || fishingUI.dialog.open || companionBook.open) return
    time += dt
    const pressed = (...values: string[]) => values.some(key => keys.has(key))
    movement.set(Number(pressed('KeyD', 'ArrowRight')) - Number(pressed('KeyA', 'ArrowLeft')),
      Number(pressed('KeyS', 'ArrowDown')) - Number(pressed('KeyW', 'ArrowUp')))
    movement.addScaledVector(drag, 1 / 42).clampLength(0, 1)
    colonies.update(dt, time, movement, camera, territoryState.houses.some(house => house.kind === 'school'),
      blockedByChristmasProp)
    shiftWorld()
    const {x, y: z} = player.position
    const ground = snow.surface(x, z)
    snow.animate(time)
    snow.update(x, z)
    christmas?.update(x, z, time)
    const {picked, opened, flowers} = snowCoins.update(x, z, time)
    if (flowers) {
      eventWallet[POINSETTIA_CURRENCY] = (eventWallet[POINSETTIA_CURRENCY] ?? 0) + flowers
      notify(`獲得活動貨幣：耶誕紅 × ${flowers}。`, true)
    }
    if (picked || opened.length) {
      let coins = picked
      for (const reward of opened) {
        if (reward.kind === 'coins') coins += reward.amount
        else territoryState.inventory[reward.item] = territoryState.itemCount(reward.item) + 1
      }
      territory.addCoins(coins)
      if (opened.length) {
        const rewards = opened.map(reward => reward.kind === 'coins'
          ? `${reward.amount} 枚企鵝金幣` : `${ITEMS[reward.item].name} × 1`)
        chestReward.textContent = `寶箱獎勵　${rewards.join('、')}`
        window.clearTimeout(chestRewardTimer)
        chestRewardTimer = window.setTimeout(() => { chestReward.textContent = '' }, 4400)
        audio.play('join')
      } else {
        notify(`拾取了 ${picked} 枚企鵝金幣。`, true)
      }
    }
    if (flowers && !picked && !opened.length) saveStroll()
    updateCamera(dt)
    for (const p of colonies.penguins) {
      if (!p.animate(dt, time, snow, prints, particles)) continue
      if (p === player) {
        audio.step()
      } else {
        const distance = p.position.distanceTo(player.position)
        if (distance < 5) audio.step(.26 * (1 - distance / 5))
      }
    }
    prints.update(time)
    particles.update(dt, x, z, ground)
    const untilReady = Math.max(0, nextHonk - time)
    const progress = (1.45 - untilReady) / .78
    wave.visible = progress >= 0 && progress < 1
    echo.visible = progress > .13 && progress < 1
    if (wave.visible) {
      wave.scale.setScalar(.24 + HONK * progress)
      echo.scale.setScalar(.24 + HONK * (progress - .13))
      waveMaterial.opacity = (1 - progress) * .46
    }
    button.style.setProperty('--cooldown', untilReady / 1.45 * 100 + '%')
    button.disabled = untilReady > 0
    button.classList.toggle('ready', untilReady === 0 && colonies.ready())
    if (hintUntil <= time) {
      const status = colonies.waitingSquad
      hint.textContent = status ? '沿著雪地腳印，回去找夥伴。'
        : colonies.rest.active && colonies.party.members.length > 1 ? '夥伴們在休息。移動就會重新集合。' : inChristmas ? '沿著雪原散步，找找聖誕聚落和新夥伴。' : '靠近落單的動物，邀牠一起散步。'
    }
    const total = colonies.party.members.length
    if (previousCount !== total) {
      previousCount = total
      count.textContent = String(total)
    }
    const companions = total + territoryState.residentCount
    if (previousTotal !== companions) {
      previousTotal = companions
      companionTotalNode.textContent = String(companions)
    }
    updateMarkers()
    if (time >= nextSave) {
      nextSave = time + 3
      saveStroll()
    }
    renderer.render(scene, camera)
  })
}

void boot().catch(error => {
  console.error(error)
  hint.textContent = '無法啟動 3D 雪原。請確認瀏覽器已啟用 WebGL 2。'
  button.disabled = true
})
