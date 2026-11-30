import {fish} from './fishing'

const portraits = new Map<string, string>()
export function fishArt(name: string) {
  const cached = portraits.get(name)
  if (cached) return cached
  const tier = fish.get(name)!.tier
  const seed = [...name].reduce((n, ch) => Math.imul(n ^ ch.charCodeAt(0), 16777619), 2166136261) >>> 0
  const hue = name.includes('紅') || name.includes('焰') ? 9 : name.includes('金') || name.includes('琥珀') ? 39 : seed % 360
  const long = /鰻|龍/.test(name)
  const height = long ? 19 : /鯛|鯉|鯽/.test(name) ? 34 : 23 + seed % 8
  const canvas = document.createElement('canvas')
  canvas.width = 224
  canvas.height = 144
  const ctx = canvas.getContext('2d')!
  const color = (light: number, shift = 0) => `hsl(${hue + shift} ${tier ? 72 : 44}% ${light}%)`
  const ellipse = (x: number, y: number, w: number, h: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  const fin = (x: number, y: number, a: number, b: number, c: number, d: number) => {
    ctx.fillStyle = color(38, 16)
    ctx.beginPath()
    ctx.moveTo(x, y); ctx.quadraticCurveTo(a, b, c, d); ctx.quadraticCurveTo(a + 9, y, x, y); ctx.fill()
  }
  fin(77, 76, 46, 44, 23, 47)
  fin(77, 74, 45, 98, 23, 103)
  fin(124, 65, 115, 22, 89, 30)
  fin(139, 85, 125, 121, 104, 109)
  const scales = ctx.createLinearGradient(0, 72 - height, 0, 74 + height)
  scales.addColorStop(0, color(30))
  scales.addColorStop(.48, color(62))
  scales.addColorStop(1, color(89, -12))
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(53, 75)
  ctx.bezierCurveTo(85, 72 - height * 1.58, 157, 72 - height * 1.36, 193, 70)
  ctx.bezierCurveTo(174, 74 + height * 1.31, 94, 74 + height * 1.29, 53, 75)
  ctx.closePath()
  ctx.fillStyle = scales
  ctx.fill()
  ctx.clip()
  for (let i = 0; i < 16; i++) {
    const x = 67 + i * 6
    const y = 45 + ((seed >>> (i % 20)) % 38)
    ellipse(x, y, 2 + i % 4, 2 + (i + seed) % 4, i % 2 ? '#ffffff89' : color(44, -18))
  }
  ctx.restore()
  fin(150, 81, 135, 110, 115, 99)
  ellipse(170, 65, 7, 7, '#fff3d6')
  ellipse(172, 65, 4.5, 5, '#15263a')
  ellipse(173, 63, 1.5, 1.5, '#fff')
  ctx.strokeStyle = color(29)
  ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(190, 74); ctx.lineTo(181, 77); ctx.stroke()
  if (tier >= 2) {
    for (const [x, y] of [[44, 32], [182, 24], [197, 103]]) {
      ctx.fillStyle = tier === 3 ? '#ffe195' : '#dcfaff'
      ctx.fillRect(x - 1, y - 6, 2, 12)
      ctx.fillRect(x - 6, y - 1, 12, 2)
    }
  }
  const url = canvas.toDataURL('image/png')
  portraits.set(name, url)
  return url
}
