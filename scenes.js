// What each role was about, as a small working model. Origin is the middle of the island at ground level;
// scenes stay in front of the slab (z > -.6) and low enough to leave its words clear.
// Each returns { group, update(t, k) }: t is seconds, k is progress through the role from 0 to 1.
import * as T from './vendor/three.min.js'
import { laptop } from './devices.js'
import { seeded } from './journey.js'

const { smoothstep: ss, lerp } = T.MathUtils
const TAU = Math.PI * 2, wrap = u => (u % 1 + 1) % 1
const box = (w, h, d, r = .02) => new T.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01))
const tube = (r, h, n = 28) => new T.CylinderGeometry(r, r, h, n)

// Many moving copies of one shape. place(i, o) sets o's position, rotation and scale.
function swarm(kit, geo, material, count) {
  const m = new T.InstancedMesh(geo, material, count), o = new T.Object3D()
  m.castShadow = true; m.frustumCulled = false
  return Object.assign(m, {
    run(place) {
      for (let i = 0; i < count; i++) { o.scale.setScalar(1); o.rotation.set(0, 0, 0); place(i, o); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }
      m.instanceMatrix.needsUpdate = true
    },
  })
}
const glow = (color, power = 1.6) => new T.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: power })

function conveyor({ mesh, mat, metal }, length, y, depth = .8) {
  const g = new T.Group(), steel = metal(0x8d90a0, .38), rubber = mat(0x1c1c22, { roughness: .85 })
  g.add(mesh(box(length, .07, depth, .03), rubber, 0, y))
  for (const z of [-1, 1]) {
    g.add(mesh(box(length + .1, .13, .05, .02), steel, 0, y - .01, z * (depth / 2 + .03)))
    for (const x of [-.42, 0, .42]) g.add(mesh(box(.07, y, .07, .02), steel, x * length, y / 2, z * (depth / 2)))
  }
  const ridges = swarm(null, box(.03, .012, depth - .06, .005), mat(0x34343d, { roughness: .8 }), Math.round(length * 5))
  g.add(ridges)
  g.run = travel => ridges.run((i, o) => o.position.set((wrap(i / ridges.count + travel / length) - .5) * (length - .06), y + .038, 0))
  return g
}

/* College: a desk late in term. The cap goes up as the degree ends. */
function college(kit) {
  const { mesh, mat, metal, stone, paint, canvasTexture } = kit, g = new T.Group(), top = .5
  const wood = stone(0x8a5c3c, { scale: 3, relief: .15, contrast: .5, roughness: .7 })
  g.add(mesh(box(3.9, .1, 1.35, .03), wood, 0, top))
  for (const x of [-1.8, 1.8]) for (const z of [-.55, .55]) g.add(mesh(box(.12, top, .12, .02), wood, x, top / 2, z))
  const code = canvasTexture(640, 400, c => {
    c.fillStyle = '#12142a'; c.fillRect(0, 0, 640, 400)
    const hues = ['#8f86ff', '#5fe0b0', '#ffc24b', '#c9cbe0']
    for (let r = 0, n = 5; r < 13; r++) { let x = 30 + [0, 1, 2, 2, 1, 2, 3, 3, 2, 1, 1, 2, 0][r] * 34; for (let w = 0; w < 2 + (n = n * 7 % 5) % 3; w++) { const l = 40 + (r * 53 + w * 71) % 110; c.fillStyle = hues[(r + w) % 4]; c.fillRect(x, 26 + r * 28, l, 11); x += l + 14 } }
  })
  const lap = laptop(code)
  lap.scale.setScalar(.56); lap.position.set(.1, top + .05, .1); lap.rotation.y = .12
  g.add(lap)
  const page = mat(0xf2ecdc, { roughness: .9 })
  ;[[0xb23a48, 1.05, .15], [0x2f6690, .98, .12], [0xe0a030, 1.02, .17], [0x3f7d58, .92, .11]].reduce((y, [c, w, h], i) => {
    const book = new T.Group()
    book.add(mesh(box(w, h, .72, .015), paint(c)), mesh(box(w - .05, h - .05, .7, .005), page, .04, 0, .03))
    book.position.set(-1.3, y + h / 2, 0); book.rotation.y = [.1, -.16, .22, -.05][i]
    g.add(book)
    return y + h
  }, top + .05)
  const cap = new T.Group(), black = mat(0x15151c, { roughness: .75 }), gold = mat(0xffc24b, { roughness: .5 })
  cap.add(mesh(new T.CylinderGeometry(.27, .3, .2, 32), black), mesh(box(.86, .035, .86, .01), black, 0, .11), mesh(tube(.035, .03), gold, 0, .14), mesh(box(.44, .014, .014, .005), gold, .21, .137, .0), mesh(new T.CylinderGeometry(.018, .035, .26, 12), gold, .43, .01))
  g.add(cap)
  const lamp = new T.Group(), brass = metal(0xc79a45, .35)
  lamp.add(mesh(tube(.2, .05), brass, 0, .03), mesh(tube(.022, .5), brass, 0, .28), mesh(new T.CylinderGeometry(.09, .22, .2, 28, 1, true), Object.assign(paint(0x2e7d6b), { side: T.DoubleSide }), 0, .56), mesh(new T.SphereGeometry(.07, 16, 12), glow(0xffdf9e, 3), 0, .5))
  lamp.position.set(1.45, top + .05, -.2)
  g.add(lamp)
  return {
    group: g,
    update(t, k) {
      const toss = ss(k, .72, 1)
      cap.position.set(-1.3 + toss * .3, top + .72 + toss * 1.05 + Math.sin(t * 2) * .04 * toss, 0)
      cap.rotation.set(-.08 + toss * .55, .5 + toss * 2.4, .1 - toss * .4)
    },
  }
}

/* Intern: a flood of records. Copies drop off at the gate; the few originals go on. */
function dedupe(kit) {
  const { mesh, mat, metal } = kit, g = new T.Group(), y = .42, n = kit.small ? 34 : 66, rnd = seeded(5)
  const belt = conveyor(kit, 5.8, y), steel = metal(0xa9acba, .3)
  g.add(belt)
  for (const z of [-.52, .52]) g.add(mesh(box(.2, .85, .12, .03), steel, .5, y + .4, z))
  g.add(mesh(box(.24, .14, 1.2, .04), steel, .5, y + .86), mesh(box(.05, .035, 1, .01), glow(0x5fe0b0, 2.4), .5, y + .775))
  const cards = swarm(kit, box(.4, .025, .54, .008), new T.MeshStandardMaterial({ roughness: .55 }), n)
  const jitter = Array.from({ length: n }, () => [rnd() - .5, rnd() - .5, rnd()])
  const keep = i => i % 33 === 0   // about 3 in 100 are originals
  const copy = new T.Color(0xe8776a), original = new T.Color(0x7df0c4)
  for (let i = 0; i < n; i++) cards.setColorAt(i, keep(i) ? original : copy)
  const pile = Array.from({ length: 5 }, (_, i) => { const m = mesh(box(.4, .05, .54, .01), mat(0x7df0c4, { roughness: .5 }), 2.45, y + .07 + i * .055, 0); m.rotation.y = (i % 2 - .5) * .1; g.add(m); return m })
  g.add(cards)
  return {
    group: g,
    update(t, k) {
      belt.run(t * .75)
      cards.run((i, o) => {
        const u = wrap(i / n + t * .13), [a, b, c] = jitter[i], x = lerp(-2.8, 2.45, u), over = ss(x, .5, 1.5)
        o.position.set(x, y + .06 + c * .12 * (1 - ss(x, -.2, .5)), b * .2)
        o.rotation.y = a * .5
        if (!keep(i)) {   // off the front edge
          o.position.z += over * 1.05 + over * over * .5; o.position.y += Math.sin(Math.min(over * 2.2, 1) * Math.PI) * .12 - over * over * 1.1
          o.position.x = Math.min(x, lerp(x, 1, over)); o.rotation.x = over * 3.4 + a * over; o.rotation.z = b * over * 3
          o.scale.setScalar(Math.max(.001, 1 - ss(over, .75, 1)))
        }
        if (u < .04) o.scale.setScalar(Math.max(.001, u / .04))
      })
      pile.forEach((m, i) => { m.visible = k > i * .17 })
    },
  }
}

/* Engineer at Equilend: several pipelines at once, a million records a day into one database. */
function pipelines(kit) {
  const { mesh, mat, metal } = kit, g = new T.Group(), n = kit.small ? 90 : 180
  const steel = metal(0x9a9db0, .28), glass = new T.MeshPhysicalMaterial({ color: 0xbfd0ff, transparent: true, opacity: .3, roughness: .05, clearcoat: 1, depthWrite: false })
  const hues = [0xb3a6ff, 0x6cc4ff, 0xffc24b]
  const lines = hues.map((h, i) => {
    const z = (i - 1) * .55 + .35, y0 = .3 + (2 - i) * .3
    const path = new T.CatmullRomCurve3([[-4.6, y0, z], [-3, y0, z], [-1.9, y0 + .12, z], [-.6, .42 + (1 - i) * .16, z * .8], [.8, .5 + (1 - i) * .16, lerp(z, .3, .5)], [2.2, .55 + (1 - i) * .1, .35]].map(p => new T.Vector3(...p)))
    const pipe = mesh(new T.TubeGeometry(path, 90, .13, 18), glass)
    pipe.castShadow = false; pipe.renderOrder = 2
    g.add(pipe)
    for (const u of [.02, .27, .52, .77]) {
      const ring = mesh(new T.TorusGeometry(.145, .03, 10, 28), steel), p = path.getPoint(u)
      ring.position.copy(p); ring.lookAt(p.clone().add(path.getTangent(u)))
      g.add(ring, mesh(tube(.03, p.y, 10), steel, p.x, p.y / 2, p.z))
    }
    return { path: path.getSpacedPoints(120), records: swarm(kit, box(.1, .1, .1, .015), glow(h, .95), n / 3) }
  })
  lines.forEach(l => { l.records.castShadow = false; g.add(l.records) })
  const db = new T.Group(), shell = metal(0x565a72, .34), leds = []
  for (let i = 0; i < 3; i++) {
    db.add(mesh(tube(.78, .36, 56), shell, 0, .2 + i * .42), mesh(tube(.72, .06, 56), glow(0x8f7dff, 1.3), 0, .41 + i * .42))
    for (let j = 0; j < 5; j++) { const a = -.5 + j * .25, led = mesh(box(.07, .05, .03, .01), glow(0x5fe0b0, 2), Math.sin(a) * .78, .2 + i * .42, Math.cos(a) * .78); led.rotation.y = a; db.add(led); leds.push(led) }
  }
  db.position.set(2.95, 0, .35)
  g.add(db)
  return {
    group: g,
    update(t) {
      lines.forEach(({ path, records }, l) => records.run((i, o) => {
        const u = wrap(i / records.count + t * [.16, .22, .19][l] + Math.sin(i * 12.9) * .012), f = u * 119, a = Math.floor(f)
        o.position.lerpVectors(path[a], path[a + 1], f - a)
        o.position.y += Math.sin(i * 7.7) * .035; o.position.z += Math.cos(i * 5.3) * .035
        o.rotation.set(i + t, i * 2 + t, 0); o.scale.setScalar(Math.max(.001, Math.min(1, u * 25, (1 - u) * 25)))
      }))
      leds.forEach((m, i) => { m.material.emissiveIntensity = Math.sin(t * (5 + i % 4 * 2) + i * 2.1) > 0 ? 2.4 : .15 })
    },
  }
}

/* Improving: one bulky old machine hands its work to small services that pass messages. */
function modernise(kit) {
  const { mesh, mat, metal, stone, paint } = kit, g = new T.Group(), old = new T.Group()
  const beige = stone(0xb5a98c, { scale: 2, relief: .06, contrast: .2, roughness: .75 }), dark = mat(0x26262c, { roughness: .6 }), steel = metal(0xa7a7ae, .35), reel = mat(0xd9d6cf, { roughness: .4 })
  old.add(mesh(box(1.7, 1.35, .9, .05), beige, 0, .7), mesh(box(1.5, .62, .04, .02), dark, 0, .98, .45))
  const reels = [-.37, .37].map(x => {
    const r = new T.Group()
    r.add(mesh(tube(.27, .05, 40).rotateX(Math.PI / 2), reel), mesh(tube(.08, .07, 20).rotateX(Math.PI / 2), dark))
    for (let i = 0; i < 3; i++) r.add(mesh(tube(.06, .06, 16).rotateX(Math.PI / 2), dark, Math.cos(i * TAU / 3) * .165, Math.sin(i * TAU / 3) * .165))
    r.position.set(x, .98, .49); old.add(r)
    return r
  })
  for (let i = 0; i < 5; i++) old.add(mesh(box(.95, .035, .03, .01), dark, -.25, .2 + i * .085, .455))
  const lights = [0, 1, 2].map(i => { const m = mesh(tube(.035, .03, 14).rotateX(Math.PI / 2), glow([0xff5a4a, 0xffc24b, 0x5fe0b0][i], 2), .45 + i * .13, .38, .46); old.add(m); return m })
  old.position.set(-2.15, 0, .3); old.rotation.y = .28
  g.add(old)
  const spots = [[-.35, .95], [.75, .15], [1.75, 1], [2.75, .1]].map(([x, z]) => new T.Vector3(x, .34, z)), hues = [0x6d5dfc, 0xe85a4c, 0x3fae88, 0x4aa3dd]
  const services = spots.map((p, i) => {
    const s = new T.Group()
    s.add(mesh(box(.62, .5, .62, .09), paint(hues[i])), mesh(box(.4, .05, .02, .01), glow(0xffffff, 1.4), 0, .06, .31), mesh(tube(.42, .06, 40), steel, 0, -.3))
    s.position.copy(p); g.add(s)
    return s
  })
  const routes = [[0, 1], [1, 2], [2, 3], [0, 2], [1, 3], [3, 1]]
  const notes = swarm(kit, box(.16, .11, .03, .01), glow(0xfff1cf, 1.1), 18)
  g.add(notes)
  const shown = i => ss(shift, .06 + i * .11, .28 + i * .11)
  let shift = 0
  return {
    group: g,
    update(t, k) {
      shift = k
      const fade = ss(k, .35, .95)
      reels.forEach((r, i) => { r.rotation.z = -t * (1.6 - i * .3) * (1 - fade * .85) })
      lights.forEach((l, i) => { l.material.emissiveIntensity = fade > .8 ? (i ? .05 : 1.5) : 1 + Math.sin(t * 4 + i) })
      old.scale.setScalar(Math.max(.001, (1 - fade * .3) * (1 - ss(k, .66, .92))))   // gone once its replacements are up
      services.forEach((s, i) => { const v = shown(i); s.scale.setScalar(Math.max(.001, v)); s.position.y = .34 + Math.sin(t * 1.7 + i * 1.4) * .035 })
      notes.run((i, o) => {
        const [a, b] = routes[i % routes.length], u = wrap(t * .42 + i * .37), ready = Math.min(shown(a), shown(b))
        o.position.lerpVectors(spots[a], spots[b], u); o.position.y += .3 + Math.sin(u * Math.PI) * .55
        o.rotation.y = Math.sin(t + i) * .5
        o.scale.setScalar(Math.max(.001, ready * ss(u, 0, .12) * (1 - ss(u, .88, 1))))
      })
    },
  }
}

/* THG Ingenuity: returned parcels are scanned, then routed to the right crate. */
function returns(kit) {
  const { mesh, mat, metal, stone } = kit, g = new T.Group(), y = .42
  const belt = conveyor(kit, 4.7, y, .85), steel = metal(0xa9acba, .3)
  belt.position.x = -.75; g.add(belt)
  for (const z of [-.56, .56]) g.add(mesh(box(.3, 1.15, .12, .03), steel, -.6, y + .5, z))
  g.add(mesh(box(.36, .16, 1.26, .04), steel, -.6, y + 1.1))
  const beam = mesh(box(.02, .95, .86, .005), new T.MeshBasicMaterial({ color: 0xff4438, transparent: true, opacity: .3, blending: T.AdditiveBlending, depthWrite: false }), -.6, y + .53)
  const eye = mesh(box(.2, .05, .7, .02), glow(0xff4438, 2.4), -.6, y + 1.01)
  beam.castShadow = false; g.add(beam, eye)
  const card = stone(0xb98a5a, { scale: 7, relief: .12, contrast: .25, roughness: .85 }), wood = stone(0x8f6844, { scale: 5, relief: .2, roughness: .85 })
  const lanes = [[0x3fae88, -.6], [0xffc24b, .06], [0xe85a4c, .72]], crates = lanes.map(([c, z]) => {
    const b = new T.Group(), sign = mesh(box(.5, .16, .03, .01), mat(c, { roughness: .4 }), 0, .27, .46)
    b.add(mesh(box(1.05, .06, .84), wood, 0, .06), mesh(box(1.05, .48, .06), wood, 0, .26, .41), mesh(box(1.05, .48, .06), wood, 0, .26, -.41), mesh(box(.06, .48, .84), wood, .5, .26), mesh(box(.06, .48, .84), wood, -.5, .26), sign)
    b.scale.setScalar(.72); b.position.set(2.45, 0, z); g.add(b)
    return b
  })
  const parcels = Array.from({ length: 9 }, (_, i) => {
    const w = .34 + i * 7 % 4 * .05, h = .24 + i * 5 % 3 * .06, p = mesh(box(w, h, .36, .02), card), tape = mesh(box(w + .006, h + .006, .07, .008), mat(lanes[i % 3][0], { roughness: .35 }))
    p.add(tape, mesh(box(.14, .004, .12, .001), mat(0xf6f3ea), w * .2, h / 2 + .002, .1))
    g.add(p)
    return { p, tape, h, lane: lanes[i % 3] }
  })
  return {
    group: g,
    update(t) {
      belt.run(t * .85)
      let scanning = 0
      parcels.forEach(({ p, tape, h, lane }, i) => {
        const u = wrap(i / parcels.length + t * .085), x = lerp(-3, 1.55, Math.min(u / .78, 1)), go = ss(u, .78, .94)
        p.position.set(x + go * .9, y + .04 + h / 2 + Math.sin(go * Math.PI) * .45 - go * .3, go * lane[1])
        p.rotation.y = (i % 3 - 1) * .12 + go * .5
        p.scale.setScalar(Math.max(.001, Math.min(1, u * 22) * (1 - ss(u, .86, .98) * .5) * (u > .985 ? 0 : 1)))
        tape.visible = x > -.6   // routed once scanned
        scanning = Math.max(scanning, 1 - Math.min(1, Math.abs(x + .6) / .3))
      })
      beam.material.opacity = .1 + scanning * .5
      eye.material.emissiveIntensity = .8 + scanning * 3
    },
  }
}

export const scenes = [college, dedupe, pipelines, modernise, returns]
