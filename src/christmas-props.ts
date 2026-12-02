import * as T from 'three'

export const box = new T.BoxGeometry(1, 1, 1)
export const ball = new T.SphereGeometry(1, 12, 8)
export const stick = new T.CylinderGeometry(1, 1, 1, 12)
const hook = new T.TorusGeometry(.32, .10, 8, 14, Math.PI)
const material = (color: number) => new T.MeshStandardMaterial({color, roughness: .78})
export const icing = material(0xfff5ee)
export const berry = material(0xbb3b52)
export const mint = material(0x408b76)
export const cookie = material(0xba7850)
export const chocolate = material(0x683d34)
export const windowLight = new T.MeshStandardMaterial({color: 0xffda9a, emissive: 0xff9d55, emissiveIntensity: .55})
export const christmasAccents = [berry, mint, material(0xb08ae3)]

export function piece(group: T.Group, geometry: T.BufferGeometry, finish: T.Material,
  x: number, y: number, z: number, width: number, height: number, depth: number) {
  const mesh = new T.Mesh(geometry, finish)
  mesh.position.set(x, y, z)
  mesh.scale.set(width, height, depth)
  group.add(mesh)
  return mesh
}

export function candyCane(group: T.Group, x: number, z: number, height: number) {
  const cane = new T.Group()
  cane.position.set(x, 0, z)
  cane.scale.setScalar(height / 1.8)
  group.add(cane)
  piece(cane, stick, icing, -.32, .64, 0, .10, 1.28, .10)
  piece(cane, hook, icing, 0, 1.28, 0, 1, 1, 1)
  for (let i = 0; i < 5; i++) {
    piece(cane, stick, berry, -.32, .13 + i * .255, 0, .107, .095, .107).rotation.z = -.32
  }
  for (let i = 0; i < 4; i++) {
    const angle = (i + .5) * Math.PI / 4
    piece(cane, stick, berry, Math.cos(angle) * .32, 1.28 + Math.sin(angle) * .32, 0,
      .104, .075, .104).rotation.z = angle
  }
  return cane
}

export function gingerbreadHouse(accent: T.Material) {
  const house = new T.Group()
  piece(house, box, icing, 0, .02, 0, 4.3, .32, 3.6)
  piece(house, box, cookie, 0, 1.18, 0, 3.7, 2.32, 3.02)
  const gable = piece(house, box, cookie, 0, 2.14, 0, 2.59, 2.59, 3.02)
  gable.rotation.z = Math.PI / 4
  for (const side of [-1, 1]) {
    piece(house, box, chocolate, side, 2.78, 0, 2.83, .23, 3.58).rotation.z = -side * .65
    piece(house, box, icing, side * 1.02, 2.94, 0, 2.82, .21, 3.63).rotation.z = -side * .65
    piece(house, box, chocolate, side * 1.10, 1.40, 1.52, .88, .83, .16)
    piece(house, box, windowLight, side * 1.10, 1.40, 1.61, .72, .68, .04)
    piece(house, box, icing, side * 1.10, 1.40, 1.65, .07, .68, .055)
    piece(house, box, icing, side * 1.10, 1.40, 1.65, .72, .07, .055)
    candyCane(house, side * 1.47, 1.88, 1.22).rotation.y = side < 0 ? 0 : Math.PI
    for (let i = 0; i < 5; i++) {
      piece(house, ball, icing, side * (1.78 - i * .34), 2.29 + i * .26, 1.79, .135, .11, .11)
    }
  }
  piece(house, box, accent, -.84, 3.20, -.76, .61, 1.04, .61)
  piece(house, box, icing, -.84, 3.77, -.76, .73, .18, .73)
  piece(house, box, chocolate, 0, .81, 1.55, .85, 1.51, .19)
  piece(house, box, accent, 0, .79, 1.66, .67, 1.37, .06)
  piece(house, ball, windowLight, .215, .72, 1.72, .052, .052, .052)
  piece(house, ball, mint, 0, 2.38, 1.53, .37, .37, .11)
  piece(house, ball, cookie, 0, 2.38, 1.63, .20, .20, .06)
  piece(house, ball, berry, 0, 2.08, 1.67, .135, .080, .065)
  return house
}


const leaf = new T.SphereGeometry(1, 12, 8)
const pot = new T.CylinderGeometry(.28, .20, .36, 10)
const coral = material(0xe25762)
const gold = material(0xfbd273)

export function poinsettia() {
  const plant = new T.Group()
  piece(plant, pot, cookie, 0, .18, 0, 1, 1, 1)
  piece(plant, stick, chocolate, 0, .35, 0, .25, .025, .25)
  for (let i = 0; i < 7; i++) {
    const angle = i * Math.PI * 2 / 7
    const shoot = new T.Group()
    shoot.rotation.y = angle
    plant.add(shoot)
    piece(shoot, leaf, mint, .19, .48, 0, .25, .052, .106).rotation.z = .3
    piece(shoot, leaf, i % 2 ? berry : coral, .18, .66, 0, .23, .049, .098).rotation.z = -.25
    piece(shoot, ball, gold, .052, .74, 0, .035, .032, .035)
  }
  return plant
}
