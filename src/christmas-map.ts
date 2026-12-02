import { ChristmasAnimal, type ChristmasSpecies } from './christmas-animals'
import { ball, berry, box, candyCane, chocolate, christmasAccents, cookie, gingerbreadHouse, icing, mint, piece, stick, windowLight } from './christmas-props'
import * as T from 'three'
import type { BuildKind } from './buildings'
import { animateDecoration, decorationModel, lightPathLamp } from './decorations'
import { random, softDot, type Snowfield } from './snow'

const region = 64
function garland() {
  const group = new T.Group()
  for (const x of [-2.12, 2.12]) candyCane(group, x, 0, 3.25)
  const points = Array.from({length: 13}, (_, i) => {
    const x = (i - 6) * .335
    return new T.Vector3(x, 2.55 + x * x * .10, 0)
  })
  const wire = new T.TubeGeometry(new T.CatmullRomCurve3(points), 16, .037, 5)
  group.add(new T.Mesh(wire, mint))
  group.userData.ownedGeometry = wire
  for (let i = 0; i < points.length; i++) {
    const {x, y} = points[i]
    piece(group, ball, i % 3 ? windowLight : christmasAccents[i % 2], x, y - .09, 0, .085, .11, .085)
  }
  return group
}

function snowman() {
  const group = new T.Group()
  piece(group, ball, icing, 0, .47, 0, .56, .55, .55)
  piece(group, ball, icing, 0, 1.10, 0, .42, .42, .42)
  piece(group, ball, icing, 0, 1.63, 0, .32, .32, .31)
  piece(group, stick, berry, 0, 1.39, 0, .34, .14, .34)
  piece(group, box, berry, .23, 1.18, .33, .17, .45, .07).rotation.z = -.2
  piece(group, stick, chocolate, 0, 1.91, 0, .36, .08, .36)
  piece(group, stick, mint, 0, 2.07, 0, .24, .28, .24)
  for (const x of [-.11, .11]) piece(group, ball, chocolate, x, 1.67, .28, .038, .042, .037)
  piece(group, ball, cookie, 0, 1.58, .33, .068, .065, .14)
  return group
}

type Prop = {model: T.Group, x: number, z: number, radius: number}
type Village = {props: Prop[]}

export class ChristmasMap {
  private snowfall = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({
    color: 0xffffff, size: .13, opacity: .65, transparent: true, depthWrite: false,
  }))
  private flakes = new Float32Array(150 * 3)
  private villages = new Map<string, Village>()
  private cellX = Infinity
  private cellZ = Infinity

  constructor(private scene: T.Scene, private snow: Snowfield) {
    this.snowfall.geometry.setAttribute('position', new T.BufferAttribute(this.flakes, 3).setUsage(T.DynamicDrawUsage))
    this.snowfall.frustumCulled = false
    this.scene.add(this.snowfall)
  }

  update(x: number, z: number, time: number) {
    this.updateSnowfall(x, z, time)
    const cx = Math.round((x + this.snow.offset.x) / region)
    const cz = Math.round((z + this.snow.offset.y) / region)
    if (cx !== this.cellX || cz !== this.cellZ) {
      this.cellX = cx
      this.cellZ = cz
      for (const [key, village] of this.villages) {
        const [gx, gz] = key.split(',').map(Number)
        if (Math.abs(gx - cx) <= 1 && Math.abs(gz - cz) <= 1) continue
        for (const {model} of village.props) {
          model.removeFromParent()
          model.userData.ownedGeometry?.dispose()
        }
        this.villages.delete(key)
      }
      for (let gz = cz - 1; gz <= cz + 1; gz++) for (let gx = cx - 1; gx <= cx + 1; gx++) {
        const key = gx + ',' + gz
        if (!this.villages.has(key)) this.villages.set(key, this.buildVillage(gx, gz))
      }
    }
    for (const {props} of this.villages.values()) {
      for (const {model, x: px, z: pz} of props) {
        const near = Math.hypot(px - this.snow.offset.x - x, pz - this.snow.offset.y - z) < 42
        model.visible = near
        if (near) animateDecoration(model, time, true, .48)
      }
    }
  }

  private updateSnowfall(x: number, z: number, time: number) {
    const wrap = (value: number, size: number) => value - Math.floor(value / size) * size
    const {x: offsetX, y: offsetZ} = this.snow.offset
    for (let i = 0; i < this.flakes.length; i += 3) {
      const drift = time * (.19 + i % 7 * .026) + Math.sin(time * .7 + i) * .38
      this.flakes[i] = x + wrap(i * 13.817 + drift - x - offsetX, 29) - 14.5
      this.flakes[i + 1] = -.65 + wrap(i * 7.217 - time * (.55 + i % 11 * .036), 12)
      this.flakes[i + 2] = z + wrap(i * 9.518 - z - offsetZ, 29) - 17
    }
    this.snowfall.geometry.attributes.position.needsUpdate = true
  }

  shift(dx: number, dz: number) {
    for (const {props} of this.villages.values()) for (const {model} of props) {
      model.position.x -= dx
      model.position.z -= dz
    }
  }

  blocks(x: number, z: number, clearance: number) {
    const px = x + this.snow.offset.x
    const pz = z + this.snow.offset.y
    for (const {props} of this.villages.values()) for (const prop of props) {
      if (prop.radius && (px - prop.x) ** 2 + (pz - prop.z) ** 2 < (prop.radius + clearance) ** 2) return true
    }
    return false
  }

  private buildVillage(gx: number, gz: number): Village {
    const rng = random(Math.imul(gx, 73856093) ^ Math.imul(gz, 19349663) ^ 202612)
    const first = gx === 0 && gz === 0
    const x = gx * region + (first ? 0 : (rng() - .5) * 25)
    const z = gz * region + (first ? -9 : (rng() - .5) * 25)
    const angle = first ? 0 : Math.floor(rng() * 4) * Math.PI / 2
    const props: Prop[] = []
    const put = (model: T.Group, dx: number, dz: number, radius = 0, facing = 0) => {
      const px = x + dx * Math.cos(angle) + dz * Math.sin(angle)
      const pz = z - dx * Math.sin(angle) + dz * Math.cos(angle)
      const lx = px - this.snow.offset.x
      const lz = pz - this.snow.offset.y
      model.position.set(lx, this.snow.height(lx, lz), lz)
      model.rotation.y = angle + facing
      props.push({model, x: px, z: pz, radius})
      this.scene.add(model)
    }
    buildVillageProps(rng, first, put)
    return {props}
  }
}

type PlaceVillageProp = (model: T.Group, x: number, z: number, radius?: number, facing?: number) => void

function buildVillageProps(rng: () => number, first: boolean, put: PlaceVillageProp) {
  const decorate = (kind: BuildKind, dx: number, dz: number, radius = 0, facing = 0) => {
    const model = decorationModel(kind)
    lightPathLamp(model, 1)
    put(model, dx, dz, radius, facing)
  }
  const accent = Math.floor(rng() * christmasAccents.length)
  const size = first ? 2 : 1 + Math.floor(rng() * 4)
  const theme = first ? 0 : Math.floor(rng() * 4)
  const houseSlots = [
    [[-6, -1], [6, -2], [-4.8, -7.6], [5.4, -8.6]],
    [[-5.8, .8], [-6.3, -5.8], [5.5, -.6], [6, -7.4]],
    [[0, -7], [-6.3, -5.4], [6.1, -6.1], [8.8, .8]],
    [[-6.4, -3.4], [6.4, -3.4], [-7.1, 3.5], [7.1, 3.5]],
  ][theme]
  for (let i = 0; i < size; i++) {
    const [hx, hz] = houseSlots[i]
    const model = gingerbreadHouse(christmasAccents[(accent + i) % christmasAccents.length])
    const scale = .88 + rng() * .21
    model.scale.setScalar(scale)
    put(model, hx, hz, 2.15 * scale, (rng() - .5) * .45)
  }
  decorate('christmas-tree', 0, theme === 1 ? -3.7 : -1.7, 1.63)
  if (size >= 3) decorate('christmas-tree', theme === 2 ? -6 : 0, theme === 2 ? 1.4 : -10.8, 1.63)
  if (theme === 0 || size >= 3) {
    put(garland(), 0, 5.3)
    decorate('snow-lamp', -3.05, 5.55, .24)
    decorate('snow-lamp', 3.05, 5.55, .24)
  }
  if (theme === 0 || theme === 1) {
    decorate('christmas-gifts', -1.85, .05, .63, -.25)
    decorate('christmas-gifts', 1.91, -.22, .62, .34)
    decorate('santa-sleigh', 4.6, 3.0, 1.04, -.34)
  }
  if (theme === 2) {
    decorate('snow-machine', 3.2, 2.2, .75)
    put(snowman(), -3.7, 2.4, .55, .3)
    put(snowman(), -2.5, 3.9, .55, -.3)
  }
  if (theme === 3) {
    decorate('christmas-star-red', -3.25, -1)
    decorate('christmas-star-blue', 3.25, -1)
    decorate('christmas-star-green', -3.2, 4)
    decorate('christmas-star-white', 3.2, 4)
    decorate('aurora-fish-lamp', 1.1, 2.1, .63)
  }
  if (theme === 0) put(snowman(), -4.7, 3.1, .55, .28)
}


export function renderChristmasVillageBackdrop(renderer: T.WebGLRenderer) {
  const scene = new T.Scene()
  scene.background = new T.Color(0xc8e2f1)
  scene.fog = new T.FogExp2(0xc8e2f1, .012)
  scene.add(new T.HemisphereLight(0xf5f8ff, 0x99b3c9, 2.12))
  const sun = new T.DirectionalLight(0xffe3bb, 1.68)
  sun.position.set(-8, 10, 7)
  scene.add(sun)
  const terrain = new T.PlaneGeometry(90, 90).rotateX(-Math.PI / 2)
  const snow = new T.MeshStandardMaterial({color: 0xe7f4ff, roughness: .96})
  const ground = new T.Mesh(terrain, snow)
  ground.position.y = -.09
  scene.add(ground)
  const village = new T.Group()
  scene.add(village)
  buildVillageProps(random(202612), true, (model, x, z, _radius, facing = 0) => {
    model.position.set(x, 0, z)
    model.rotation.y = facing
    animateDecoration(model, .55, false, .45)
    village.add(model)
  })
  for (const [x, z, scale] of [[-12, -5, .81], [11, -6, .93], [-10, 3, .56], [10, 1, .5]]) {
    const pine = decorationModel('christmas-tree')
    pine.position.set(x, -.12, z)
    pine.scale.setScalar(scale)
    village.add(pine)
  }

  const shadowTexture = softDot()
  const shadowMaterial = new T.MeshBasicMaterial({
    color: 0x5a7895, map: shadowTexture, transparent: true, opacity: .28, depthWrite: false,
  })
  const shadowPlane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const subjects = [
    {species: 'moose', x: -5.1, z: 6.7, size: 1.02, angle: .40, shadow: 2.5},
    {species: 'snow-robin', x: .1, z: 8.9, size: 2, angle: -.34, shadow: 1.55},
    {species: 'snow-turkey', x: 5.1, z: 7.0, size: 1.5, angle: -.48, shadow: 1.85},
  ] satisfies {species: ChristmasSpecies, x: number, z: number, size: number, angle: number, shadow: number}[]
  const animals = subjects.map(({species, x, z, size, angle, shadow}) => {
    const animal = new ChristmasAnimal(scene, x, z, 'solo', species, 202612)
    animal.showInCabin(x, 0, z, angle)
    animal.root.scale.setScalar(size)
    const contact = new T.Mesh(shadowPlane, shadowMaterial)
    contact.position.set(x, -.065, z)
    contact.scale.set(shadow, 1, shadow * .69)
    scene.add(contact)
    return animal
  })

  const width = 960, height = 440
  const camera = new T.OrthographicCamera(-11, 11, 5.04, -5.04, .1, 100)
  camera.position.set(1.5, 8, 23)
  camera.lookAt(0, 1.1, 1.6)
  const target = new T.WebGLRenderTarget(width, height)
  target.texture.colorSpace = T.SRGBColorSpace
  const previous = renderer.getRenderTarget()
  const pixels = new Uint8Array(width * height * 4)
  try {
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels)
  } finally {
    renderer.setRenderTarget(previous)
    target.dispose()
    terrain.dispose()
    snow.dispose()
    animals.forEach(animal => animal.dispose(scene))
    shadowPlane.dispose()
    shadowMaterial.dispose()
    shadowTexture.dispose()
    for (const model of village.children) model.userData.ownedGeometry?.dispose()
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  const image = context.createImageData(width, height)
  for (let row = 0; row < height; row++) {
    const start = (height - row - 1) * width * 4
    image.data.set(pixels.subarray(start, start + width * 4), row * width * 4)
  }
  context.putImageData(image, 0, 0)
  return canvas.toDataURL('image/png')
}
