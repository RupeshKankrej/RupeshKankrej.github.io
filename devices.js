// Phones, a tablet and a laptop with working-looking screens. Front faces +z, centred on the origin.
import * as T from './vendor/three.min.js'

const box = (w, h, d, r = .02) => new T.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01))
const metal = (color, roughness = .3) => new T.MeshStandardMaterial({ color, metalness: 1, roughness, envMapIntensity: 2 })
const black = new T.MeshPhysicalMaterial({ color: 0x050507, roughness: .12, clearcoat: 1, clearcoatRoughness: .04 })
const solid = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true
  return m
}
function rounded(w, h, r) {
  const s = new T.Shape(), x = w / 2, y = h / 2
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2)
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5)
  return s
}
function face(w, h, r, material, z) {
  const g = new T.ShapeGeometry(rounded(w, h, r), 16), p = g.attributes.position
  for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5)
  const m = new T.Mesh(g, material)
  m.position.z = z
  return m
}
// Lit from inside, glossy on the outside.
const display = map => new T.MeshPhysicalMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: map, toneMapped: false, roughness: .25, clearcoat: 1, clearcoatRoughness: .03 })

export function loadScreen(url) {
  const t = new T.TextureLoader().load(url)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 16
  return t
}

export function phone(map, { w = 1.72, h = 3.73, d = .17, color = 0x9b97a6, island = true, r = w * .15 } = {}) {
  const g = new T.Group()
  const body = new T.ExtrudeGeometry(rounded(w - .05, h - .05, r), { depth: d - .05, bevelSize: .025, bevelThickness: .025, bevelSegments: 5, curveSegments: 20 }).translate(0, 0, -d / 2 + .025)
  g.add(solid(body, metal(color)), face(w - .035, h - .035, r, black, d / 2 + .001), face(w - .11, h - .11, r - .035, display(map), d / 2 + .003))
  if (island) { g.add(face(w * .27, w * .075, w * .037, new T.MeshBasicMaterial({ color: 0x000000 }), d / 2 + .005)); g.children.at(-1).position.y = h / 2 - w * .105 }
  for (const [x, y, l] of [[1, .55, .5], [-1, .85, .3], [-1, .45, .3]]) g.add(solid(box(.03, l * h / 3.73, .07, .012), metal(color), x * (w / 2 + .005), y * h / 3.73))
  return g
}

export function laptop(map) {
  const g = new T.Group(), lid = new T.Group(), silver = metal(0xb4b5bd, .36), key = new T.MeshStandardMaterial({ color: 0x15151a, roughness: .7 })
  g.add(solid(box(2.2, .085, 1.5, .04), silver, 0, .045))
  const keys = new T.InstancedMesh(box(.118, .02, .108, .01), key, 70), o = new T.Object3D()
  for (let i = 0; i < 70; i++) { o.position.set((i % 14 - 6.5) * .138, .092, -.47 + Math.floor(i / 14) * .13); o.updateMatrix(); keys.setMatrixAt(i, o.matrix) }
  g.add(keys, solid(box(.8, .006, .46, .003), metal(0xa2a3ac, .28), 0, .09, .43))
  lid.add(solid(box(2.2, 1.42, .05, .024), silver, 0, .71), face(2.15, 1.37, .05, black, .0265), face(2.07, 1.294, .03, display(map), .028))
  lid.children[1].position.y = lid.children[2].position.y = .71
  lid.position.set(0, .07, -.73); lid.rotation.x = -.26
  g.add(lid)
  return g
}
