import * as T from 'three'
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
  return {body, head, paws, flames, tail}
}
