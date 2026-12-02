import { CHRISTMAS_ANIMALS, type ChristmasSpecies } from './christmas-animals'
import type {PenguinSave} from './penguin'
import {PENGUIN_STYLES} from './penguin-styles'
import {random} from './snow'

const base = [
  {id: 'penguin', name: '雪地企鵝', species: 'penguin'},
  {id: 'chick', name: '小企鵝', species: 'penguin'},
  {id: 'seal', name: '海豹', species: 'seal'},
  {id: 'mammoth', name: '長毛象', species: 'mammoth'},
  {id: 'saber-tooth', name: '劍齒虎', species: 'saber-tooth'},
] as const
const entries: {id: string, name: string, species: NonNullable<PenguinSave['species']>, style?: number}[] = [
  ...base, ...PENGUIN_STYLES.map(({name}, i) => ({name, id: `style-${i + 1}`, species: 'penguin' as const, style: i + 1})),
  {id: 'gray-rabbit', name: '灰色長耳兔', species: 'gray-rabbit'},
  {id: 'snow-rabbit', name: '白色雪兔', species: 'snow-rabbit'},
  ...(Object.keys(CHRISTMAS_ANIMALS) as ChristmasSpecies[]).map(species => ({id: species, name: CHRISTMAS_ANIMALS[species], species})),
]
const pageSize = 8
const adultSeed = 1000
const chickSeed = 0

export function companionEntry(saved: PenguinSave) {
  const species = saved.species ?? 'penguin'
  if (species !== 'penguin') return species
  if (saved.style && PENGUIN_STYLES[saved.style - 1]) return `style-${saved.style}`
  return random(saved.seed)() < .43 ? 'chick' : 'penguin'
}

export function setupCompanionBook(acquired: ReadonlySet<string>, player: () => PenguinSave,
  portrait: (saved: PenguinSave) => string, beforeOpen: () => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#companion-book')!
  const open = document.querySelector<HTMLButtonElement>('#open-companion-book')!
  const list = document.querySelector('#companion-book-page')!
  const progress = document.querySelector('#companion-book-progress')!
  const prev = document.querySelector<HTMLButtonElement>('#companion-book-prev')!
  const next = document.querySelector<HTMLButtonElement>('#companion-book-next')!
  const pageCount = Math.ceil(entries.length / pageSize)
  let page = 0
  function render() {
    const snapshot = player()
    const view = entries.slice(page * pageSize, (page + 1) * pageSize)
    list.replaceChildren(...view.map(({id, name, species, style}) => {
      const found = acquired.has(id)
      const item = document.createElement('li')
      const art = document.createElement('img')
      const label = document.createElement('strong')
      const number = document.createElement('small')
      number.textContent = String(entries.findIndex(entry => entry.id === id) + 1).padStart(2, '0')
      art.alt = ''
      art.src = portrait({...snapshot, species, style, seed: id === 'chick' ? chickSeed : adultSeed})
      label.textContent = found ? name : '未獲得'
      item.dataset.acquired = String(found)
      item.append(number, art, label)
      return item
    }))
    progress.textContent = `第 ${page + 1}／${pageCount} 頁 · 已收錄 ${entries.filter(entry => acquired.has(entry.id)).length}／${entries.length}`
    prev.disabled = page === 0
    next.disabled = page === pageCount - 1
  }
  prev.onclick = () => { if (page > 0) { page--; render() } }
  next.onclick = () => { if (page < pageCount - 1) { page++; render() } }
  open.onclick = () => {
    beforeOpen()
    render()
    dialog.showModal()
  }
  dialog.addEventListener('close', () => document.querySelector<HTMLButtonElement>('#settings-toggle')?.focus())
  return dialog
}
