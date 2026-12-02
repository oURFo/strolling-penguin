import * as T from 'three'
import { Penguin, type Status } from './penguin'
import type { Footprints, Snowfield, SnowParticles } from './snow'

export const CHRISTMAS_ANIMALS = {
  moose: '麋鹿', 'snow-robin': '雪地知更鳥', 'snow-turkey': '雪地火雞',
} as const
export type ChristmasSpecies = keyof typeof CHRISTMAS_ANIMALS
export function isChristmasAnimal(species: string): species is ChristmasSpecies {
  return Object.hasOwn(CHRISTMAS_ANIMALS, species)
}

const sphere = new T.SphereGeometry(1, 16, 12)
const cylinder = new T.CylinderGeometry(.75, 1, 1, 8)
const coat = (color: number) => new T.MeshStandardMaterial({color, roughness: .85})
const brown = coat(0x805442), beige = coat(0xb38a70), dark = coat(0x3a3034), ivory = coat(0xe6cc9e)
const white = coat(0xfff8ee), frost = coat(0xb9c8da), slate = coat(0x647489), red = coat(0xc45250), amber = coat(0xe5a359)

function oval(group: T.Group, material: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
  const mesh = new T.Mesh(sphere, material)
  mesh.position.set(x, y, z)
  mesh.scale.set(w, h, d)
  group.add(mesh)
  return mesh
}

function branch(group: T.Group, start: number[], end: number[], radius: number) {
  const a = new T.Vector3().fromArray(start), b = new T.Vector3().fromArray(end)
  const axis = b.clone().sub(a)
  const mesh = new T.Mesh(cylinder, ivory)
  mesh.position.copy(a).lerp(b, .5)
  mesh.scale.set(radius, axis.length(), radius)
  mesh.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP, axis.normalize())
  group.add(mesh)
}

export class ChristmasAnimal extends Penguin {
  private frame = new T.Group()
  private face = new T.Group()
  private limbs: T.Object3D[] = []
  override get formationRadius() { return this.species === 'moose' ? 1.6 : .68 }

  constructor(scene: T.Scene, x: number, z: number, status: Status, species: ChristmasSpecies, seed?: number) {
    super(scene, x, z, status, false, seed, species)
    this.root.add(this.frame)
    this.frame.add(this.face)
    if (species === 'moose') {
      this.height = 2.87
      this.radius = .62
      this.shadow.scale.set(1.58, 1, 2.54)
      oval(this.frame, brown, 0, 1.06, -.14, .53, .56, .92)
      oval(this.frame, beige, 0, 1.36, .47, .40, .61, .43)
      this.face.position.set(0, 1.78, .67)
      oval(this.face, brown, 0, .13, .11, .35, .36, .44)
      oval(this.face, beige, 0, -.04, .40, .31, .23, .39)
      oval(this.face, dark, 0, .006, .70, .23, .092, .10)
      for (const side of [-1, 1]) {
        oval(this.face, dark, side * .258, .19, .36, .055, .068, .043)
        oval(this.face, beige, side * .38, .22, -.03, .26, .09, .13).rotation.z = side * .40
        branch(this.face, [side * .22, .38, .02], [side * .64, .77, -.06], .072)
        oval(this.face, ivory, side * .64, .78, -.08, .22, .24, .080).rotation.z = -side * .68
        for (const [dx, dy] of [[.30, .14], [.21, .32], [-.04, .35]]) {
          branch(this.face, [side * .63, .76, -.08], [side * (.63 + dx), .76 + dy, -.10], .052)
        }
        for (const pz of [-.72, .49]) {
          const leg = new T.Group()
          leg.position.set(side * .33, .95, pz)
          this.frame.add(leg)
          oval(leg, brown, 0, -.37, 0, .116, .44, .123)
          oval(leg, dark, 0, -.82, .038, .135, .12, .16)
          this.limbs.push(leg)
        }
      }
      return
    }

    const turkey = species === 'snow-turkey'
    const scale = turkey ? 1 : .67
    this.radius = .36 * scale
    this.height = turkey ? 1.42 : .68
    this.shadow.scale.setScalar(.94 * scale)
    this.frame.scale.setScalar(scale)
    oval(this.frame, turkey ? white : slate, 0, .48, -.11, .37, .34, .47)
    oval(this.frame, turkey ? frost : red, 0, .48, .245, .255, .27, .19)
    this.face.position.set(0, turkey ? .92 : .76, .22)
    if (turkey) {
      oval(this.frame, white, 0, .73, .24, .16, .27, .17)
      oval(this.face, red, .04, -.13, .14, .061, .115, .055)
      for (let i = -3; i <= 3; i++) {
        const a = i * .27
        oval(this.frame, i % 2 ? frost : white, Math.sin(a) * .49, .57 + Math.cos(a) * .43, -.51, .115, .44, .105).rotation.z = -a
      }
    } else {
      oval(this.frame, slate, 0, .53, -.53, .115, .09, .29).rotation.x = .23
      oval(this.frame, white, 0, .31, .18, .23, .15, .17)
    }
    oval(this.face, turkey ? white : slate, 0, 0, 0, .22, .21, .20)
    oval(this.face, amber, 0, -.036, .213, .081, .047, .104)
    for (const side of [-1, 1]) {
      oval(this.face, dark, side * .148, .046, .126, .044, .051, .036)
      this.limbs.push(oval(this.frame, turkey ? frost : beige, side * .286, .49, -.10, .108, .18, .31))
      this.limbs.push(oval(this.frame, amber, side * .115, .105, .045, .065, .105, .112))
    }
  }

  override animate(dt: number, time: number, snow: Snowfield, prints: Footprints, particles: SnowParticles) {
    const step = super.animate(dt, time, snow, prints, particles)
    const effort = Math.min(1, this.speed / .66)
    const cycle = this.phase * 1.6
    const stride = Math.sin(cycle) * effort
    this.face.rotation.copy(this.head.rotation)
    this.frame.rotation.z = this.status === 'trip' ? this.body.rotation.x * .66 : 0
    this.frame.position.y = this.species === 'snow-robin' && !this.swimming ? Math.max(0, stride) * .19 : 0
    this.limbs.forEach((limb, index) => {
      const phase = index === 0 || index === 3 ? stride : -stride
      limb.rotation.x = this.swimming ? Math.sin(time * 9 + index * Math.PI) * .32 : phase * .36
    })
    return step
  }
}
