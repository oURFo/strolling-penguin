import * as T from 'three'
import { Penguin, type Status } from './penguin'
import { random, type Snowfield, type Footprints, type SnowParticles } from './snow'

const sphere = new T.SphereGeometry(1, 20, 14)
const coat = (color: number) => new T.MeshStandardMaterial({color, roughness: .88})
const gray = coat(0x788193)
const snowWhite = coat(0xf7f8ff)
const silver = coat(0xc0c9d6)
const cream = coat(0xfff9ef)
const pink = coat(0xdca1af)
const dark = coat(0x30303c)

function part(group: T.Group, material: T.Material, x: number, y: number, z: number,
  width: number, height: number, depth: number) {
  const mesh = new T.Mesh(sphere, material)
  mesh.position.set(x, y, z)
  mesh.scale.set(width, height, depth)
  group.add(mesh)
  return mesh
}

export class Rabbit extends Penguin {
  private frame = new T.Group()
  private face = new T.Group()
  private ears: T.Group[] = []
  private paws: T.Mesh[] = []
  private idleOffset: number

  override get formationRadius() { return .64 }

  constructor(scene: T.Scene, x: number, z: number, status: Status, species: 'gray-rabbit' | 'snow-rabbit', seed?: number) {
    super(scene, x, z, status, false, seed, species)
    this.idleOffset = random(this.seed)() * Math.PI * 2
    const white = species === 'snow-rabbit'
    const fur = white ? snowWhite : gray
    const trim = white ? cream : silver
    const earLength = white ? .28 : .44
    this.height = white ? 1.56 : 1.84
    this.radius = .37
    this.shadow.scale.set(1.04, 1, 1.36)
    this.root.add(this.frame)
    this.frame.add(this.face)
    this.face.position.set(0, .78, .33)
    part(this.frame, fur, 0, .41, -.14, .37, .36, .56)
    part(this.frame, trim, 0, .4, .24, .24, .27, .21)
    part(this.frame, trim, 0, .47, -.68, .17, .16, .17)
    part(this.face, fur, 0, 0, 0, .29, .28, .30)
    part(this.face, pink, 0, -.05, .337, .053, .034, .027)
    for (const side of [-1, 1]) {
      const ear = new T.Group()
      ear.position.set(side * .128, .17, -.043)
      ear.rotation.z = -side * .18
      this.face.add(ear)
      this.ears.push(ear)
      part(ear, fur, 0, earLength * .86, 0, .099, earLength, .064)
      part(ear, pink, 0, earLength * .88, .045, .061, earLength * .76, .024)
      if (white) part(ear, silver, 0, earLength * 1.65, -.011, .065, .054, .041)
      part(this.face, trim, side * .079, -.088, .264, .115, .086, .101)
      part(this.face, dark, side * .20, .044, .203, .046, .061, .041)
      part(this.face, cream, side * .204, .063, .235, .014, .018, .012)
      part(this.frame, fur, side * .26, .24, -.32, .19, .22, .29)
      this.paws.push(part(this.frame, trim, side * .24, .091, -.29, .135, .091, .24))
      this.paws.push(part(this.frame, trim, side * .171, .084, .35, .093, .084, .16))
    }
  }

  override animate(dt: number, time: number, snow: Snowfield, prints: Footprints, particles: SnowParticles) {
    const step = super.animate(dt, time, snow, prints, particles)
    const intensity = Math.min(1, this.speed / .6)
    const cycle = this.phase * 2
    const hop = Math.max(0, Math.sin(cycle)) * intensity
    const breath = Math.sin(time * 2.8 + this.idleOffset)
    const paddling = this.swimming ? Math.sin(time * 10 + this.idleOffset) * intensity : 0
    this.frame.position.y = this.swimming ? 0 : hop * .27
    this.frame.scale.y = 1 + breath * .022 + hop * .06
    this.frame.rotation.x = this.swimming ? -.22 : Math.cos(cycle) * intensity * .14
    this.frame.rotation.z = this.status === 'trip' ? this.body.rotation.x * .58 : 0
    this.face.rotation.copy(this.head.rotation)
    this.face.rotation.x += breath * .033
    this.ears.forEach((ear, index) => {
      const side = index ? 1 : -1
      const twitch = Math.max(0, Math.sin(time * 1.15 + this.idleOffset + index)) ** 14
      ear.rotation.x = .07 + hop * .34 + twitch * Math.sin(time * 24) * .14
      ear.rotation.z = -side * (.18 + twitch * .12)
    })
    this.paws.forEach((paw, index) => {
      paw.rotation.x = (index % 2 ? -1 : 1) * (hop * .7 + paddling * (index < 2 ? .62 : -.62))
    })
    return step
  }
}
