// The scene: toy planets under one warm sun, devices showing the real apps, and a rocket that flies the route with you.
import * as T from './vendor/three.min.js'
import { seeded } from './journey.js'
import { bake, fbm, spaceLight, stone } from './surfaces.js'
import { laptop, loadScreen, phone } from './devices.js'
import { along, buildCareer, hold, STOP } from './career.js'

const C = { violet: 0x6d5dfc, lilac: 0xb7adff, sun: 0xffc24b, coral: 0xe85a4c, mint: 0x3fae88, sky: 0x4aa3dd, white: 0xf1eef8, navy: 0x231d5c, ink: 0x15123a }
const { smoothstep: ss, lerp, clamp } = T.MathUtils
const TAU = Math.PI * 2

export default function build({ renderer, camera, stations, eyePath, small }) {
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  const scene = new T.Scene(), rnd = seeded(3)
  scene.environment = spaceLight(renderer)
  scene.environmentIntensity = .55

  scene.add(new T.HemisphereLight(0x8f86e8, 0x24143f, .55))
  const sun = new T.DirectionalLight(0xffe6c4, 3.9)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048)
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 40 })
  sun.shadow.normalBias = .03
  sun.shadow.radius = 3
  const rim = new T.DirectionalLight(0x7d6bff, 1.5)
  scene.add(sun, sun.target, rim, rim.target)

  const mats = {}
  const mat = (color, o) => o ? new T.MeshStandardMaterial({ color, roughness: .55, ...o })
    : mats[color] ??= new T.MeshStandardMaterial({ color, roughness: .55 })
  const metal = (color, roughness = .28) => mat(color, { metalness: 1, roughness, envMapIntensity: 2 })
  const paint = color => new T.MeshPhysicalMaterial({ color, roughness: .42, clearcoat: 1, clearcoatRoughness: .08 })
  const mesh = (geo, color, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(geo, color.isMaterial || Array.isArray(color) ? color : mat(color))
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    return m
  }
  const box = (w, h, d, r = .08) => new T.RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01))
  const ball = (r, d = 32) => new T.SphereGeometry(r, d, d * .75)
  const canvasTexture = (w, h, draw) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d')
    draw(g)
    const tex = new T.CanvasTexture(c)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    return Object.assign(tex, { redraw() { draw(g); tex.needsUpdate = true } })
  }

  // One springy group per stop: tapping it makes everything hop.
  const stops = stations.slice(0, 6).map(s => {
    const g = new T.Group()
    g.position.copy(s)
    scene.add(g)
    return Object.assign(g, { hop: 0, hopV: 0, lift: 0 })
  })

  // Weathered boulder shape from noise; `shape` may reshape each point afterwards.
  function boulder(r, detail, seed, shape) {
    const raw = new T.IcosahedronGeometry(r, detail)
    raw.deleteAttribute('uv'); raw.deleteAttribute('normal')
    const g = T.mergeVertices(raw), a = g.attributes.position, p = new T.Vector3()
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i)
      const x = p.x / r * 1.5 + seed, y = p.y / r * 1.5, z = p.z / r * 1.5
      const ridge = 1 - Math.abs(fbm(x * 1.7, y * 1.7, z * 1.7, 4) * 2.1 - 1)
      p.multiplyScalar(.72 + fbm(x, y, z, 4) * .5 + ridge * .14)
      shape?.(p)
      a.setXYZ(i, p.x, p.y, p.z)
    }
    g.computeVertexNormals()
    return g
  }
  // Floating island to stand things on: broken rock below, level ground at y = 0.
  function rock(r, color, depth = 1) {
    const top = r * .28
    return mesh(boulder(r, small ? 26 : 42, r * 7.3, p => {
      p.y -= top
      if (p.y > -.12) p.y = Math.max(-.12, Math.min(p.y, 0)) + (p.y > 0 ? (fbm(p.x * 2.2, 3, p.z * 2.2, 3) - .5) * .07 : 0)
      else { p.y *= .85 * depth; const taper = 1 + p.y * .12 / depth; p.x *= taper; p.z *= taper }
    }), stone(color, { scale: 1.6, relief: .5 }))
  }
  const bark = stone(0x5b4031, { scale: 9 }), needles = [0x23563f, 0x2f6a4b].map(c => stone(c, { scale: 14, relief: .7, contrast: .8 }))
  const tree = (x, z, s = 1) => {
    const g = new T.Group()
    g.add(mesh(new T.CylinderGeometry(.035, .06, .3, 8), bark, 0, .13))
    for (let i = 0; i < 5; i++) {
      const cone = new T.ConeGeometry(.3 - i * .05, .36, 18, 3, true), a = cone.attributes.position
      for (let k = 0; k < a.count; k++) { const low = .5 - a.getY(k) / .36, j = 1 + low * (k % 2 ? .22 : -.16); a.setXYZ(k, a.getX(k) * j, a.getY(k) - (k % 2 ? .05 * low : 0), a.getZ(k) * j) }
      cone.computeVertexNormals()
      g.add(mesh(cone, needles[i % 2], 0, .36 + i * .15))
      g.children[i + 1].rotation.y = i * 1.3
    }
    g.position.set(x, 0, z)
    g.scale.setScalar(s)
    return g
  }

  /* 0. Home: a banded gas giant with dust rings */
  const planet = mesh(new T.SphereGeometry(2.75, 96, 64), mat(0xffffff, { roughness: .8, map: bake(renderer, small ? 1024 : 2048, small ? 512 : 1024, `
    float warp = fbm(d * vec3(2.2, 5., 2.2)) - .5;
    float lat = d.y + warp * .16 + (fbm(d * vec3(7., 16., 7.) + 9.) - .5) * .07;
    float band = fbm(vec3(lat * 7.5, 1.7, 4.)), streak = fbm(vec3(d.x * 3. + warp * 5., lat * 34., d.z * 3.));
    vec3 c = mix(vec3(.10, .055, .36), vec3(.27, .20, .82), smoothstep(.28, .52, band));
    c = mix(c, vec3(.60, .52, .95), smoothstep(.5, .66, band));
    c = mix(c, vec3(.93, .72, .66), smoothstep(.62, .8, band) * .75);
    c *= .72 + streak * .6;
    vec2 st = vec2(atan(d.z, d.x) - 1.75, (d.y + .34) * 2.6); float eye = length(st * vec2(1., 1.7));
    float swirl = fbm(vec3(eye * 14. + atan(st.y, st.x) * 1.2, eye * 5., 2.));
    c = mix(c, mix(vec3(.96, .62, .50), vec3(1., .86, .74), swirl), smoothstep(.36, .24, eye) * .85);
    o.rgb = pow(c, vec3(1.25));`) }))
  // Thin lit air at the limb.
  const air = new T.Mesh(new T.SphereGeometry(2.83, 64, 48), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec3 n, e; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 n, e; void main(){ vec3 m = normalize(n); float r = 1. - max(dot(m, normalize(e)), 0.); float l = smoothstep(-.3, .8, dot(m, normalize(vec3(-.45, .75, .5)))); gl_FragColor = vec4(vec3(.45, .42, 1.) * smoothstep(.25, .78, r) * smoothstep(1., .76, r) * (.08 + l * .7), 1.); }',
  }))
  const ringGeo = new T.RingGeometry(3.3, 4.75, 180, 1), rp = ringGeo.attributes.position
  for (let i = 0; i < rp.count; i++) ringGeo.attributes.uv.setXY(i, (Math.hypot(rp.getX(i), rp.getY(i)) - 3.3) / 1.45, .5)
  const rings = mesh(ringGeo, mat(0xffffff, { side: T.DoubleSide, roughness: 1, transparent: true, alphaTest: .22, map: bake(renderer, 1024, 4, `
    float r = uv.x, f = fbm(vec3(r * 38., 2., 5.)), g = fbm(vec3(r * 150., 7., 1.));
    vec3 c = mix(vec3(.62, .38, .30), vec3(.98, .82, .60), smoothstep(.3, .65, f)) * (.6 + g * .8);
    float gap = smoothstep(.0, .018, abs(r - .63) - .022) * smoothstep(.0, .008, abs(r - .87) - .006);
    o = vec4(c, clamp((.25 + f * .95 + g * .25) * gap, 0., 1.) * smoothstep(0., .03, r) * smoothstep(1., .96, r));`) }))
  rings.receiveShadow = false   // a flat sheet only shadows itself here
  rings.rotation.set(-Math.PI / 2 + .3, .3, 0)   // tipped toward the camera, so its sunlit side shows
  const pits = Array.from({ length: 26 }, () => { const y = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - y * y); return [new T.Vector3(Math.cos(a) * q, y, Math.sin(a) * q), .1 + rnd() ** 2 * .38] })
  const moonGeo = T.mergeVertices((g => (g.deleteAttribute('uv'), g.deleteAttribute('normal'), g))(new T.IcosahedronGeometry(1, small ? 20 : 34))), mp = moonGeo.attributes.position
  for (let i = 0, v = new T.Vector3(); i < mp.count; i++) {
    v.fromBufferAttribute(mp, i).normalize()
    let lift = (fbm(v.x * 2 + 4, v.y * 2, v.z * 2, 4) - .5) * .1
    for (const [c, r] of pits) { const d = v.distanceTo(c) / r; if (d < 1.3) lift += r * (d < 1 ? (d * d - 1) * .28 + .05 : (1.3 - d) * .16) }
    v.multiplyScalar(.44 * (1 + lift)); mp.setXYZ(i, v.x, v.y, v.z)
  }
  moonGeo.computeVertexNormals()
  const moon = mesh(moonGeo, stone(0xb9b4c4, { scale: 5, relief: .4, contrast: .4 }))
  stops[0].add(planet, air, rings, moon)

  /* 1. Paisa: the app, with the month's spending sorted into coins beside it */
  const paisa = stops[1]
  const ground1 = rock(3.1, 0x8f86a8, .62)
  paisa.lift = -.75
  const rupeeMark = (bg, fg) => g => {
    g.fillStyle = bg; g.fillRect(0, 0, 256, 256)
    g.strokeStyle = g.fillStyle = fg; g.lineWidth = 9
    g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke()
    g.font = '700 150px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₹', 128, 138)
  }
  const upright = t => { t.center.set(.5, .5); t.rotation = Math.PI / 2; return t }   // cylinder caps map sideways
  const face = mat(0xffffff, { metalness: .7, roughness: .38, envMapIntensity: 1.8 })
  face.map = upright(canvasTexture(256, 256, rupeeMark('#ffcf6b', '#a8690f'))); face.bumpMap = upright(canvasTexture(256, 256, rupeeMark('#333', '#fff'))); face.bumpScale = 1.5
  const milled = mat(0xffc65a, { metalness: .85, roughness: .4, envMapIntensity: 2 })
  milled.bumpMap = canvasTexture(1024, 4, g => { for (let i = 0; i < 1024; i += 8) { g.fillStyle = '#fff'; g.fillRect(i, 0, 4, 4); g.fillStyle = '#000'; g.fillRect(i + 4, 0, 4, 4) } }); milled.bumpScale = .5
  const coinGeo = new T.LatheGeometry([[0, -.07], [.4, -.07], [.44, -.045], [.44, .045], [.4, .07], [0, .07]].map(q => new T.Vector2(...q)), 56)
  const capGeo = new T.CylinderGeometry(.4, .4, .142, 56)
  const trays = [[C.coral, 7], [C.mint, 4], [C.sky, 6], [C.violet, 3]]
  const coins = []
  const paisaScreen = loadScreen('screens/paisa.webp')
  paisaScreen.repeat.x = 1 / 3   // three screens side by side; sliding the offset swipes between them
  const phone1 = phone(paisaScreen, { w: 1.86, h: 4.03 })
  phone1.position.set(-1.35, 1.97, -.55)
  phone1.rotation.set(-.07, .3, 0)
  paisa.add(ground1, phone1)
  trays.forEach(([c, n], i) => {
    const x = -.35 + i * .93, z = 1.05 - Math.abs(i - 1) * .22
    ground1.add(mesh(new T.CylinderGeometry(.53, .56, .1, 48), paint(c), x, .06, z))
    for (let k = 0; k < n; k++) {
      const m = mesh(coinGeo, milled)
      m.add(mesh(capGeo, [milled, face, face]))
      m.userData = { from: new T.Vector3(-1.1, 2.9 - i * .5, -.2), to: new T.Vector3(x + (rnd() - .5) * .035, .185 + k * .143, z + (rnd() - .5) * .035), at: .52 + (k * 4 + i) / 28 * .3, spin: rnd() * TAU }
      coins.push(m)
      paisa.add(m)
    }
  })
  ground1.add(tree(2.3, -.8, 1.35), tree(1.7, -1.45, 1), tree(.95, -1.3, .8))

  /* 2. Bridge: a laptop, a tablet, and a footbridge carrying parcels between them */
  const bridge = stops[2]
  const left = rock(1.75, 0x6d8a7c), right = rock(1.6, 0x97705f)
  left.position.x = -2.3; right.position.set(2.35, .2, 0)
  const lap = laptop(loadScreen('screens/bridge-mac.webp'))
  lap.position.set(-2.45, -.01, -.05); lap.rotation.y = .42; lap.scale.setScalar(.94)
  const tablet = phone(loadScreen('screens/bridge-tablet.webp'), { w: 1.6, h: 2.2, d: .11, color: 0x6c6f78, island: false })
  tablet.position.set(2.55, 1.3, -.2); tablet.rotation.set(-.14, -.4, 0)
  bridge.add(left, right, lap, tablet)
  const deck = k => new T.Vector3(lerp(-1.35, 1.5, k), .08 + .14 * k + Math.sin(k * Math.PI) * .75, .62)
  const steel = metal(0x9a9ca8, .4), rope = mat(0xc9b48c, { roughness: .9 })
  const planks = [0x8a5a3a, 0x9c6a45, 0x7a4f33].map(c => stone(c, { scale: 6, relief: .35, roughness: .8 }))
  for (let k = 0; k < 19; k++) {
    const u = k / 18, a = deck(u), b = deck(u + .01), tilt = Math.atan2(b.y - a.y, b.x - a.x)
    const plank = mesh(box(.155, .06, 1 + rnd() * .06, .015), planks[k % 3], a.x, a.y, a.z)
    plank.rotation.z = tilt + (rnd() - .5) * .03
    bridge.add(plank)
    if (k % 3 === 0) for (const z of [-.5, .5]) bridge.add(mesh(new T.CylinderGeometry(.022, .022, .52, 10), steel, a.x, a.y + .25, a.z + z))
  }
  for (const z of [-.5, .5]) for (const [y, r] of [[.5, .024], [.28, .014], [-.03, .03]]) {
    const line = new T.CatmullRomCurve3(Array.from({ length: 13 }, (_, k) => deck(k / 12).add(new T.Vector3(0, y, z))))
    bridge.add(mesh(new T.TubeGeometry(line, 60, r, 8), y > 0 ? rope : steel))
  }
  const card = stone(0xb98a5a, { scale: 7, relief: .12, contrast: .25, roughness: .85 })
  const parcels = [C.sky, C.coral, C.violet, C.mint].map(c => {
    const m = mesh(box(.4, .32, .4, .02), card)
    m.add(mesh(box(.405, .325, .08, .01), mat(c, { roughness: .35 })))
    bridge.add(m)
    return m
  })
  const lock = new T.Group()
  const arch = new T.CatmullRomCurve3([[-.2, -.05], [-.2, .2], [-.14, .36], [0, .43], [.14, .36], [.2, .2], [.2, -.05]].map(q => new T.Vector3(q[0], q[1] + .2, 0)))
  lock.add(mesh(box(.7, .58, .26, .06), metal(0xd9a441, .32)), mesh(new T.TubeGeometry(arch, 40, .055, 14), metal(0xd6d8e0, .16)), mesh(new T.CylinderGeometry(.075, .075, .02, 24).rotateX(Math.PI / 2), metal(0x6e4d17, .5), 0, .03, .13), mesh(box(.045, .16, .02, .01), 0x0d0b12, 0, -.03, .135))
  bridge.add(lock)

  /* 3. Time Flow: the app itself. Its water stays level however the phone turns. */
  const flow = stops[3]
  const ground3 = rock(2.3, 0x9c6a5c, .6)
  ground3.position.y = -2.25
  flow.lift = .1
  // The app counts one minute by default and the water rises as it goes.
  const water = { left: 27, level: .55, angle: 0, t: 0 }
  const W = 440, H = 954
  const drawTimer = g => {
    const label = water.left > 0 ? (water.left > 59.99 ? '01:00' : String(Math.floor(water.left)).padStart(2, '0')) : "Time's Up"
    const words = color => {
      g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '-5px'
      g.font = `700 ${water.left <= 0 ? 88 : label.length > 2 ? 140 : 190}px system-ui, sans-serif`
      g.fillText(label, W / 2, H / 2)
    }
    g.fillStyle = '#1c3d5a'; g.fillRect(0, 0, W, H); words('#80deea')
    g.save(); g.translate(W / 2, H / 2); g.rotate(water.angle); g.beginPath(); g.moveTo(-1300, 1300)
    const y = (.5 - water.level) * H
    for (let x = -700; x <= 700; x += 20) g.lineTo(x, y + Math.sin(x * .013 + water.t * 2.4) * 7 + Math.sin(x * .031 - water.t * 3.1) * 3)
    g.lineTo(1300, 1300); g.closePath(); g.restore()
    g.save(); g.clip(); g.fillStyle = '#80deea'; g.fillRect(0, 0, W, H); words('#1c3d5a'); g.restore()
  }
  const timerScreen = canvasTexture(W, H, drawTimer)
  timerScreen.generateMipmaps = false; timerScreen.minFilter = T.LinearFilter
  const tank = new T.Group()
  tank.add(phone(timerScreen, { w: 2.05, h: 4.44, d: .2, color: 0x5d6675 }))
  flow.add(ground3, tank)
  ground3.add(tree(-1.5, -.5, 1.1), tree(1.5, -.75, .85))
  const slosh = { a: 0, v: 0, spin: 0, spinTo: 0 }

  /* 4. Split Tracker: the app, one bill in five shares, five services passing messages */
  const split = stops[4], plate = new T.Group()
  const hues = [C.sun, C.coral, C.violet, C.mint, C.sky]
  plate.add(rock(3.2, 0x85809c, .6))
  const pawn = new T.LatheGeometry(new T.SplineCurve([[.24, 0], [.25, .06], [.17, .13], [.1, .3], [.09, .52], [.17, .6], [.1, .64]].map(q => new T.Vector2(...q))).getPoints(40), 36)
  const wedges = hues.map((c, i) => {
    const a = TAU / 5, shape = new T.Shape()
    shape.moveTo(0, 0); shape.absarc(0, 0, 1.55, -a / 2, a / 2); shape.lineTo(0, 0)
    const geo = new T.ExtrudeGeometry(shape, { depth: .42, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 5, curveSegments: 40 }).rotateX(-Math.PI / 2)
    const g = new T.Group(), lacquer = paint(c)
    g.rotation.y = i * a + .3
    const slice = mesh(geo, lacquer, 0, .08)
    slice.add(mesh(new T.CylinderGeometry(.24, .24, .03, 40), mat(0xf4f1fa, { roughness: .3 }), .98, .47))
    const peg = new T.Group()
    peg.add(mesh(pawn, lacquer), mesh(ball(.19, 32), lacquer, 0, .76))
    peg.position.x = 2.55
    g.add(slice, peg)
    plate.add(g)
    return { slice, peg }
  })
  const letters = hues.map(() => {
    const m = mesh(box(.36, .03, .25, .008), mat(0xf3efe6, { roughness: .8 }))
    m.add(mesh(new T.CylinderGeometry(.045, .045, .02, 18), paint(0xb3261e), 0, .02))
    plate.add(m)
    return m
  })
  plate.scale.setScalar(.8)
  plate.position.set(.95, -1.15, -.1)
  plate.rotation.x = .5
  const phone4 = phone(loadScreen('screens/split-tracker.webp'), { w: 1.72, h: 3.73, color: 0xa7a3b5 })
  phone4.position.set(-2.05, .1, 1.1); phone4.rotation.set(-.05, .34, .05)
  split.add(plate, phone4)

  /* 5. Cab Aggregator: the app, and three cabs racing its fares round the globe */
  const cabs = stops[5], globe = new T.Group()
  const R = 2.25
  globe.add(mesh(new T.SphereGeometry(R, 96, 64), stone(0x4f8a5c, { scale: 2.4, relief: .5, contrast: .8 })))
  const tar = stone(0x2b2b33, { scale: 9, relief: .25, contrast: .3, roughness: .9 }), rubber = mat(0x111114, { roughness: .85 }), glass = new T.MeshPhysicalMaterial({ color: 0x0b0e16, roughness: .06, clearcoat: 1 }), chrome = metal(0xd5d7de, .2)
  const outline = new T.Shape()
  outline.moveTo(-.46, 0); outline.lineTo(-.46, .16); outline.quadraticCurveTo(-.45, .23, -.36, .235); outline.lineTo(-.27, .245); outline.lineTo(.2, .235); outline.quadraticCurveTo(.44, .21, .47, .12); outline.lineTo(.47, 0); outline.closePath()
  const cabin = new T.Shape()
  cabin.moveTo(-.31, 0); cabin.lineTo(-.2, .19); cabin.quadraticCurveTo(-.17, .215, -.1, .215); cabin.lineTo(.03, .21); cabin.quadraticCurveTo(.08, .2, .22, 0); cabin.closePath()
  const press = (shape, w, b) => new T.ExtrudeGeometry(shape, { depth: w - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 12 }).translate(0, 0, -w / 2 + b)
  const bodyGeo = press(outline, .44, .035), cabinGeo = press(cabin, .38, .03), roofGeo = box(.24, .025, .33, .012), wheelGeo = new T.CylinderGeometry(.095, .095, .08, 28).rotateX(Math.PI / 2), hubGeo = new T.CylinderGeometry(.052, .052, .085, 18).rotateX(Math.PI / 2)
  const lamp = mat(0xfff3d0, { emissive: 0xffe2a0, emissiveIntensity: 1.6 }), tail = mat(0x7a0d0d, { emissive: 0xff2a1a, emissiveIntensity: .9 })
  const lanes = [[-1.05, C.coral, .34], [0, 0xf2b21c, .5], [1.05, C.sky, .42]].map(([z, c, speed], i) => {
    const r = Math.sqrt(R * R - z * z) + .05
    globe.add(mesh(new T.CylinderGeometry(r, r, .7, 128, 1).rotateX(Math.PI / 2), tar, 0, 0, z))
    const dashes = new T.InstancedMesh(box(.2, .012, .045, .005), mat(0xd9d6cc, { roughness: .8 }), 26), o = new T.Object3D()
    for (let k = 0; k < 26; k++) {
      const a = k / 26 * TAU
      o.position.set(Math.cos(a) * r, Math.sin(a) * r, z); o.rotation.z = a + Math.PI / 2; o.updateMatrix()
      dashes.setMatrixAt(k, o.matrix)
    }
    const pivot = new T.Group(), cab = new T.Group(), coat = paint(c)
    pivot.position.z = z
    cab.position.y = r + .06
    cab.scale.setScalar(1.35)
    cab.add(mesh(bodyGeo, coat, 0, .05), mesh(cabinGeo, glass, 0, .26), mesh(roofGeo, coat, -.06, .49), mesh(box(.17, .07, .1, .02), lamp, -.06, .535), mesh(box(.02, .035, .46, .008), chrome, .5, .09))
    for (const w of [-.15, .15]) cab.add(mesh(box(.03, .045, .09, .012), lamp, .49, .17, w), mesh(box(.02, .04, .09, .01), tail, -.49, .2, w))
    for (const x of [-.27, .28]) for (const w of [-.2, .2]) cab.add(mesh(wheelGeo, rubber, x, .07, w), mesh(hubGeo, chrome, x, .07, w))
    globe.add(dashes, pivot)
    for (let k = 0; k < 3; k++) { const arm = new T.Group(); arm.add(k ? cab.clone() : cab); arm.rotation.z = k * TAU / 3; pivot.add(arm) }
    return { pivot, speed, phase: .5 - i * .55 }
  })
  for (const [x, y, s] of [[.25, .3, .85], [.42, .16, .7], [.33, .02, .6], [-.3, -.2, .8], [-.16, -.38, .7], [-.36, .34, .75], [-.05, .12, .6]]) for (const z of [1, -1]) {
    const n = new T.Vector3(x, y, z).normalize(), tr = tree(0, 0, s)
    tr.position.copy(n).multiplyScalar(R - .02); tr.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), n)
    globe.add(tr)
  }
  const pin = new T.Group()
  const drop = new T.SplineCurve([[0, 0], [.1, .22], [.33, .62], [.42, .98], [.3, 1.28], [0, 1.4]].map(q => new T.Vector2(...q))).getPoints(48)
  pin.add(mesh(new T.LatheGeometry(drop, 48), paint(0xd93a2b)), mesh(ball(.2), mat(C.white, { roughness: .3 }), 0, .96, .28))
  globe.add(pin)
  globe.rotation.set(.42, -.95, 0)
  globe.scale.setScalar(.76)
  globe.position.set(1.15, .05, -.3)
  cabs.lift = -.4
  const phone5 = phone(loadScreen('screens/cab-aggregator.webp'), { w: 1.72, h: 3.73, color: 0x4a4a55 })
  phone5.position.set(-1.75, .35, 1); phone5.rotation.set(-.05, .3, -.04)
  cabs.add(globe, phone5)

  /* 6. Career: a station along +x */
  const career = buildCareer({ mesh, mat, metal, paint, stone, canvasTexture, small })
  const base = stations[STOP].clone().setY(stations[STOP].y - 2.05)
  scene.add(career.group, career.lamp)

  /* The rocket, its route, and the rocks along the way */
  const rocket = new T.Group(), hull = new T.Group()
  const curve = pts => new T.SplineCurve(pts.map(p => new T.Vector2(...p))).getPoints(40)
  const white = paint(0xe9e7ef), red = paint(0xc93a2c), dark = metal(0x4b4d57, .35)
  const seams = canvasTexture(1024, 512, g => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#777'
    for (const y of [90, 210, 330, 430]) g.fillRect(0, y, 1024, 3)
    for (let i = 0; i < 12; i++) g.fillRect(i * 85.3, i % 2 ? 90 : 210, 2, 120)
    for (let i = 0; i < 128; i++) for (const y of [84, 204, 324]) g.fillRect(i * 8, y, 2, 2)
  })
  white.bumpMap = seams; white.bumpScale = 1.5
  hull.add(mesh(new T.LatheGeometry(curve([[.33, 0], [.46, .3], [.5, .75], [.42, 1.25], [.27, 1.62]]), 64), white), mesh(new T.LatheGeometry(curve([[.275, 1.6], [.2, 1.82], [.1, 2.05], [0, 2.2]]), 48), red), mesh(new T.TorusGeometry(.19, .045, 16, 40), chrome, 0, .98, .43), mesh(new T.SphereGeometry(.18, 32, 24).scale(1, 1, .45), glass, 0, .98, .42), mesh(new T.LatheGeometry(curve([[.16, .02], [.2, -.08], [.31, -.24]]), 40), Object.assign(dark, { side: T.DoubleSide })), mesh(new T.TorusGeometry(.335, .03, 12, 48).rotateX(Math.PI / 2), dark, 0, .02))
  for (let i = 0; i < 3; i++) {
    const f = new T.Group(), s = new T.Shape()
    s.moveTo(0, .62); s.quadraticCurveTo(.5, .4, .56, -.32); s.quadraticCurveTo(.3, -.06, 0, 0); s.closePath()
    f.add(mesh(new T.ExtrudeGeometry(s, { depth: .03, bevelSize: .02, bevelThickness: .02, bevelSegments: 4, curveSegments: 20 }), red, .4, .06, -.015))
    f.rotation.y = i * TAU / 3 + .5
    hull.add(f)
  }
  const plume = (r, l, inner, outer) => new T.Mesh(new T.CylinderGeometry(r, r * .3, l, 32, 1, true).translate(0, -l / 2, 0), new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { a: { value: new T.Color(inner) }, b: { value: new T.Color(outer) } },
    vertexShader: 'varying float y; varying vec3 n, e; void main(){ y = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 a, b; varying float y; varying vec3 n, e; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 1.6); gl_FragColor = vec4(mix(b, a, y * y) * f * y * 1.6, 1.); }',
  }))
  const flame = plume(.25, 1.5, 0xffd9a0, 0xff5a1f), core = plume(.13, .9, 0xffffff, 0x9fb4ff)
  flame.position.y = core.position.y = -.2
  hull.add(flame, core)
  hull.rotation.x = Math.PI / 2   // nose along +z, so lookAt steers it
  hull.position.z = -.7
  rocket.add(hull)
  rocket.scale.setScalar(.55)
  scene.add(rocket)

  const way = []
  stations.slice(0, 6).forEach((s, i) => {
    const side = i % 2 ? -1 : 1
    way.push(s.clone().add(new T.Vector3([3.1, 2.7, 3.35, -2.7, 2.9, -2.9][i], [2.5, 2.7, 3.15, 1.9, 2.5, 2.4][i], .6)))
    if (i < 5) way.push(s.clone().lerp(stations[i + 1], .5).add(new T.Vector3(side * 1.2, .6, -3)))
  })
  for (const [x, y, z] of [[-6, 4.6, 9], [0, 5, .2], [14, 9, 4], [30, 20, 6]]) way.push(stations[STOP].clone().add(new T.Vector3(x, y - 1.7, z)))
  const route = new T.CatmullRomCurve3(way), LAST = stations.length - 1
  const routeAt = (p, out) => { route.getPoint(clamp(hold(p) / LAST, 0, 1), out); out.x += along(p); return out }
  const dots = new T.InstancedMesh(ball(.035, 10), new T.MeshBasicMaterial({ color: 0xffe2a6 }), 280), o = new T.Object3D()
  // Laid from the far end back, so dropping the count makes the rocket swallow the dots behind it.
  const walk = Array.from({ length: 2801 }, (_, i) => routeAt(i / 2800 * LAST, new T.Vector3())), far = [0]
  walk.forEach((v, i) => { if (i) far.push(far[i - 1] + v.distanceTo(walk[i - 1])) })
  const picks = Array.from({ length: 280 }, (_, i) => far.findIndex(f => f >= far.at(-1) * (1 - i / 279) - 1e-6))
  const dotAt = picks.map(i => i / 2800 * LAST), dotPos = picks.map(i => walk[i])
  dots.frustumCulled = false
  scene.add(dots)

  const eyes = eyePath.getSpacedPoints(160), rocks = new T.InstancedMesh(boulder(1, small ? 6 : 10, 3), stone(0xffffff, { scale: 1.6, relief: .55 }), small ? 90 : 150)
  const tint = [0x7d7596, 0x9a8f8a, 0x5c5674, 0x8a6a60, 0x6b7788].map(c => new T.Color(c))
  // Keep anything big out of the half of the frame where a stop's text sits.
  const crowdsWords = (at, size) => stations.slice(0, 6).some((s, i) => {
    const e = eyePath.getPoint(i / LAST), depth = e.z - at.z, side = i === 2 || i === 4 ? -1 : 1
    return depth > 0 && Math.abs((at.x - e.x) / depth) < .9 && size / depth > (side * (at.x - e.x) / depth < -.14 ? .004 : .014)
  })
  for (let i = 0; i < rocks.count;) {
    const a = eyePath.getPoint(rnd() * 5 / LAST), ang = rnd() * TAU, d = 3 + rnd() ** 1.6 * 15
    o.position.set(a.x + Math.cos(ang) * d, a.y + Math.sin(ang) * d, a.z + rnd() * 6 - 3)
    if (eyes.some(e => e.distanceTo(o.position) < 2.6) || stations.slice(0, 6).some(s => Math.hypot(s.x - o.position.x, s.y - o.position.y) < 8 && o.position.z > s.z - 7 && o.position.z < s.z + 13)) continue
    const size = .12 + rnd() ** 3 * .95
    if (crowdsWords(o.position, size)) continue
    o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6)
    o.scale.set(1, .6 + rnd() * .5, .7 + rnd() * .4).multiplyScalar(size)
    o.updateMatrix(); rocks.setMatrixAt(i, o.matrix); rocks.setColorAt(i, tint[Math.floor(rnd() * tint.length)]); i++
  }
  scene.add(rocks)

  /* Tap a toy */
  const ray = new T.Raycaster(), ndc = new T.Vector2(), canvas = renderer.domElement
  let at = 0
  const hit = e => {
    if (e.target.closest?.('.panel, header') || !stops[at]) return false
    ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2)
    ray.setFromCamera(ndc, camera)
    return ray.intersectObject(stops[at], true).length > 0
  }
  addEventListener('click', e => {
    if (!hit(e)) return
    stops[at].hopV = 7
    if (at === 3) { slosh.spinTo += TAU; water.left = 60.9 }
  })
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') document.body.style.cursor = hit(e) ? 'pointer' : '' })

  const tmp = new T.Vector3(), ahead = new T.Vector3()
  let heading = 1, rest = 1, went = 0
  return {
    scene,
    skies: [['#0a0a1c', '#1d1650'], ['#0d0a22', '#2a1a5e'], ['#08101f', '#12305a'], ['#0a0c22', '#0f3a66'], ['#130a22', '#3a1a58'], ['#080b20', '#16265c'], ['#0b0a20', '#2a1d5a'], ['#0a0a1c', '#1d1650']],
    update({ p, t, dt, speed, focus, calm }) {
      at = Math.round(p)
      sun.target.position.copy(focus); sun.position.copy(focus).add(tmp.set(-6, 10, 9))
      rim.target.position.copy(focus); rim.position.copy(focus).add(tmp.set(7, 1, -8))

      stops.forEach((s, i) => {
        // The next stop grows into view as you leave this one, so it never sits behind the words.
        const seen = Math.max(1 - ss(Math.abs(p - i), .55, .88), ss(p, 6.15, 6.7)) * (1 + ss(p, 6.3, 7) * .8)
        s.visible = seen > .001
        s.hopV += (-90 * s.hop - 6 * s.hopV) * dt
        s.hop += s.hopV * dt
        s.position.y = stations[i].y + s.lift + s.hop * .7 + Math.sin(t * .8 + i) * .08
        s.rotation.y = i && ss(p, 6.3, 7) * Math.PI / 2   // the last view is from the side; turn to face it
        s.scale.set(1 - s.hop * .12, 1 + s.hop * .22, 1 - s.hop * .12).multiplyScalar(seen || .001)
      })

      planet.rotation.y = t * .05 + p * .8 + .4
      moon.position.set(Math.cos(t * .35 + 2.2) * 4, 1.9 + Math.sin(t * .35) * .5, Math.sin(t * .35 + 2.2) * 3.4)

      for (const c of coins) {
        const u = c.userData, k = ss(p, u.at, u.at + .2)
        c.position.lerpVectors(u.from, u.to, k)
        c.position.y += Math.sin(k * Math.PI) * 1.5
        c.rotation.set((1 - k) * (Math.PI / 2 + 6), 0, (1 - k) * u.spin)
        c.scale.setScalar(ss(k, 0, .12) || .001)
      }

      // Swipe through Paisa's three screens, a few seconds each.
      const page = t / 4.5, turnPage = Math.floor(page) + ss(page % 1, .86, 1)
      paisaScreen.offset.x = (turnPage % 3 < 2 ? turnPage % 3 : 2 * (3 - turnPage % 3)) / 3

      parcels.forEach((m, i) => {
        const dir = i % 2 ? -1 : 1, u = ((t * .11 + p * .6 + i / 4) % 1 + 1) % 1
        m.position.copy(deck(dir > 0 ? u : 1 - u))
        m.position.y += .195
        m.position.z += dir * .22
        m.scale.setScalar(Math.max(.001, ss(u, 0, .08) * (1 - ss(u, .92, 1))))
      })
      lock.position.set(.08, 2.15 + Math.sin(t * 1.4) * .08, .55)
      lock.rotation.y = Math.sin(t * .7) * .5

      // Turning the phone over restarts its timer, as in the app; the water stays level with the world.
      slosh.spin += (slosh.spinTo - slosh.spin) * (1 - Math.exp(-dt * 3.2))
      const turn = ss(p, 2.45, 2.92) * TAU + slosh.spin
      const lean = clamp(speed * .25, -.4, .4) + (calm ? 0 : Math.sin(t * .9) * .1)
      tank.rotation.set(-.03, .3, -turn + lean * .5)
      slosh.v += (-34 * (slosh.a - lean * .9) - 2.4 * slosh.v) * dt
      slosh.a += slosh.v * dt
      if (flow.visible) {
        if (!calm) water.left -= dt
        if (water.left < -2.5) { slosh.spinTo += TAU; water.left = 60.9 }
        const level = 1 - clamp(water.left, 0, 60) / 60
        water.level += (level - water.level) * (1 - Math.exp(-dt * 5))
        water.angle = tank.rotation.z + slosh.a; water.t = t
        timerScreen.redraw()
      }

      const open = ss(p, 3.55, 4)
      wedges.forEach(({ slice, peg }, i) => {
        slice.position.x = open * .55
        slice.position.y = .08 + Math.sin(open * Math.PI) * .5
        peg.position.y = Math.abs(Math.sin(t * 2.2 + i * 1.25)) * .13 * open
        const u = (t * .3 + i / 5) % 1, a = i * TAU / 5 + .3, r = lerp(.1, 2.4, u)
        letters[i].position.set(Math.cos(a) * r, 1 + Math.sin(u * Math.PI) * 1.1, -Math.sin(a) * r)
        letters[i].rotation.set(.3, a, Math.sin(u * 6) * .3)
        letters[i].scale.setScalar(Math.max(.001, open * ss(u, 0, .12) * (1 - ss(u, .85, 1))))
      })
      plate.rotation.y = t * .1

      lanes.forEach(l => { l.pivot.rotation.z = l.phase - (t * l.speed + p * 3 * l.speed) })
      pin.position.y = R + .06 + Math.abs(Math.sin(t * 1.8)) * .16

      career.update(p, dt, t, calm)
      // In the last view the track turns side-on and shrinks to sit at the end of the row.
      const back = ss(p, 6.3, 7), k = lerp(1, .5, back)
      career.group.rotation.y = back * Math.PI / 2
      career.group.scale.setScalar(k)
      career.group.position.set(lerp(base.x, 14, back), base.y - back * 4, lerp(base.z, -103, back))

      // The rocket leads the camera, and turns round when you scroll back.
      const q = clamp(p + .02, 0, LAST - .1), gone = along(p)
      routeAt(q, rocket.position)
      rocket.position.x += gone - along(q)   // lead along the route, but keep level on the track
      routeAt(q + .08, ahead)
      const pace = speed + (dt ? (gone - went) / dt / 9 : 0)   // on the track most of the movement is the track's
      went = gone
      if (Math.abs(pace) > .06) heading += (Math.sign(pace) - heading) * (1 - Math.exp(-dt * 7))
      tmp.copy(ahead).sub(rocket.position).normalize().multiplyScalar(heading || .01)
      tmp.y += (1 - Math.abs(heading)) * .8
      // While a stop is held the rocket shows its side instead of its exhaust.
      rest += ((Math.abs(pace) < .08 ? 1 : 0) - rest) * (1 - Math.exp(-dt * 3))
      tmp.lerp(o.position.set((Math.sign(ahead.x - rocket.position.x) || 1) * (at === STOP ? Math.sign(heading) || 1 : 1), .35, .4).normalize(), rest)
      const eaten = dotAt.findIndex(u => u < q + .03)
      // Dots passing behind a stop's words shrink away while those words are up.
      const held = at < LAST ? 1 - ss(Math.abs(p - at), .2, .4) : 0, words = at === 2 || at === 4 ? 1 : -1
      camera.updateMatrixWorld()
      dotAt.forEach((u, i) => {
        o.position.copy(dotPos[i]).project(camera)
        const over = camera.aspect < .9 ? ss(-o.position.y, -.1, .1) : ss(o.position.x * words, -.12, .04)
        dots.setMatrixAt(i, o.matrix.makeScale(1 - held * over, 1 - held * over, 1 - held * over).setPosition(dotPos[i]))
      })
      dots.instanceMatrix.needsUpdate = true
      dots.count = p > 6.3 || eaten < 0 ? 280 : eaten
      rocket.position.y += Math.sin(t * 1.7) * .07
      rocket.lookAt(tmp.add(rocket.position))
      hull.rotation.y = t * .5
      const thrust = .5 + Math.min(Math.abs(pace), 1.6) * 1.1
      flame.scale.set(1, thrust * (1 + Math.sin(t * 41) * .1), 1)
      core.scale.y = flame.scale.y
    },
  }
}
