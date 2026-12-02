import * as T from 'three'
import { glowMaterial } from './glow'
import type {AccessoryId} from './items'

const sphere = new T.SphereGeometry(1, 20, 14)
const cone = new T.ConeGeometry(1, 1, 18)
const cylinder = new T.CylinderGeometry(1, 1, 1, 18)
const box = new T.BoxGeometry(1, 1, 1)
const fur = new T.MeshStandardMaterial({color: 0xc89068, roughness: 1})
const cream = new T.MeshStandardMaterial({color: 0xffdec3, roughness: .91})
const pink = new T.MeshStandardMaterial({color: 0xe5909c, roughness: .95})
const steel = new T.MeshStandardMaterial({color: 0x9db8c9, metalness: .46, roughness: .42})
const navy = new T.MeshStandardMaterial({color: 0x3c5875, roughness: .47})
const flameColor = new T.MeshBasicMaterial({color: 0xff9c4b})
const flameCore = new T.MeshBasicMaterial({color: 0xffefad})

const velvet = new T.MeshStandardMaterial({color: 0xbe2438, roughness: .79})
const snowTrim = new T.MeshStandardMaterial({color: 0xfff7e9, roughness: .93})
const belt = new T.MeshStandardMaterial({color: 0x292536, roughness: .81})
const buckle = new T.MeshStandardMaterial({color: 0xffc552, roughness: .32, metalness: .42})
const antler = new T.MeshStandardMaterial({color: 0xd3aa7c, roughness: .87})
const glowSteps = 16
const holidayGlows = [0xd93645, 0x078964, 0x246acf, 0xda820e].map(color =>
  Array.from({length: glowSteps}, (_, step) => {
    const glow = glowMaterial(color, .88 * step / (glowSteps - 1))
    glow.blending = T.NormalBlending
    return glow
  }))
const fallingSnow = new T.MeshBasicMaterial({color: 0xffffff})
const buckleRing = new T.TorusGeometry(1, .22, 10, 24)

function part(group: T.Group, geometry: T.BufferGeometry, material: T.Material,
  x: number, y: number, z: number, sx: number, sy: number, sz: number) {
  const mesh = new T.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.scale.set(sx, sy, sz)
  group.add(mesh)
  return mesh
}

export function playerAccessory(id: AccessoryId) {
  const body = new T.Group(), head = new T.Group(), flames: T.Group[] = []
  const paws = [new T.Group(), new T.Group()]
  let tail: T.Group | undefined
  const snow: T.Mesh[] = [], sparkles: T.Sprite[] = []
  if (id === 'rocket-pack') {
    part(body, box, navy, 0, .54, -.36, .43, .35, .19)
    for (const x of [-.185, .185]) {
      part(body, cylinder, steel, x, .53, -.43, .12, .47, .12)
      part(body, cone, navy, x, .82, -.43, .12, .13, .12)
      part(body, cylinder, navy, x, .29, -.43, .098, .13, .098)
      part(body, cylinder, navy, x, .66, -.43, .126, .044, .126)
      const flame = new T.Group()
      flame.position.set(x, .22, -.43)
      body.add(flame)
      part(flame, cone, flameColor, 0, -.15, 0, .085, .30, .085).rotation.z = Math.PI
      part(flame, cone, flameCore, 0, -.075, 0, .049, .19, .049).rotation.z = Math.PI
      flames.push(flame)
    }
  } else if (id === 'santa-costume') {
    part(body, sphere, velvet, 0, .51, -.01, .380, .49, .33)
    part(body, sphere, snowTrim, 0, .61, .284, .065, .31, .046)
    part(body, sphere, belt, 0, .43, .022, .396, .082, .377)
    part(body, buckleRing, buckle, 0, .43, .398, .069, .057, .071)
    part(body, sphere, buckle, -.019, .43, .414, .042, .010, .011)
    part(head, sphere, snowTrim, 0, .211, -.017, .332, .085, .281)
    part(head, cone, velvet, -.04, .402, -.032, .279, .39, .247).rotation.z = .29
    part(head, sphere, snowTrim, -.11, .583, -.03, .085, .082, .081)
    for (let i = 0; i < 15; i++) snow.push(part(body, sphere, fallingSnow, 0, 0, 0, .022, .022, .022))
  } else if (id === 'reindeer-costume') {
    part(body, sphere, fur, 0, .49, -.025, .38, .49, .34)
    part(body, sphere, cream, 0, .51, .224, .27, .31, .14)
    part(head, sphere, fur, 0, .025, -.075, .316, .32, .264)
    part(head, sphere, velvet, 0, -.005, .316, .074, .052, .048)
    for (const side of [-1, 1]) {
      part(head, sphere, fur, side * .29, .20, -.055, .14, .059, .09).rotation.z = side * .38
      part(head, cylinder, antler, side * .175, .37, -.061, .046, .36, .044).rotation.z = -side * .31
      part(head, cylinder, antler, side * .243, .445, -.06, .033, .20, .032).rotation.z = -side * .72
      part(head, cylinder, antler, side * .172, .444, -.025, .03, .15, .03).rotation.z = side * .39
    }
    for (let i = 0; i < 12; i++) {
      const sparkle = new T.Sprite(holidayGlows[i % holidayGlows.length][0])
      body.add(sparkle)
      sparkles.push(sparkle)
    }
  } else {
    part(body, sphere, fur, 0, .50, -.022, .386, .48, .336)
    part(body, sphere, cream, 0, .49, .22, .273, .342, .137)
    part(head, sphere, fur, 0, .022, -.063, .321, .323, .276)
    for (const side of [-1, 1]) {
      part(head, cone, fur, side * .218, .286, -.022, .125, .252, .081).rotation.z = -side * .25
      part(head, cone, pink, side * .217, .29, .043, .070, .156, .026).rotation.z = -side * .25
      const paw = paws[side === -1 ? 0 : 1]
      part(paw, sphere, fur, 0, 0, .022, .126, .079, .181)
      for (const toe of [-1, 0, 1]) part(paw, sphere, pink, toe * .045, .039, .151, .019, .014, .027)
    }
    tail = new T.Group()
    tail.position.set(.17, .29, -.29)
    body.add(tail)
    part(tail, sphere, fur, .076, .055, -.111, .087, .089, .20).rotation.y = -.55
    part(tail, sphere, fur, .184, .139, -.243, .075, .15, .091).rotation.z = -.55
    part(tail, sphere, cream, .227, .237, -.264, .067, .071, .065)
  }
  const gear = {body, head, paws, flames, tail, snow, sparkles}
  animateHolidayAccessory(gear, .45)
  return gear
}


export function animateHolidayAccessory(gear: ReturnType<typeof playerAccessory>, time: number) {
  gear.snow.forEach((flake, i) => {
    const phase = (i * .618 + time * (.23 + i % 3 * .045)) % 1
    const angle = i * 2.4 + time * .34
    const radius = .48 + i % 5 * .12
    flake.position.set(Math.cos(angle) * radius, 1.62 - phase * 1.58, Math.sin(angle) * radius)
    flake.scale.setScalar((.025 + i % 3 * .006) * Math.sin(Math.PI * phase))
  })
  gear.sparkles.forEach((sparkle, i) => {
    const angle = i * 2.4 + time * (i % 2 ? .29 : -.22)
    const radius = .56 + i % 4 * .105 + Math.sin(time * .8 + i) * .055
    const height = .23 + i % 6 * .235 + Math.sin(time * 1.35 + i) * .085
    const pulse = (.5 + .5 * Math.sin(time * (2.7 + i % 4 * .32) + i * 1.61)) ** 2
    sparkle.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius)
    sparkle.scale.setScalar(.23 + pulse * .13)
    sparkle.material = holidayGlows[i % holidayGlows.length][Math.round(pulse * (glowSteps - 1))]
  })
}
