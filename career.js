// The career track: a space station that gains a module per role, and a date counter that rolls as the rocket passes.
// The travelling titles and counting years come from the career road on bruno-simon.com (MIT).
import * as T from './vendor/three.min.js'
import { HOLD } from './progress.js'
import { dateAt, layout, roleAt } from './timeline.js'
import { scenes } from './scenes.js'

const { smoothstep: ss, lerp, clamp } = T.MathUtils
export const STOP = 6   // position of the Career section on the route
export const items = [...document.querySelectorAll('#career li')]
export const track = layout(items.map(el => ({ from: el.dataset.from, to: el.dataset.to, size: +el.dataset.size })))
export const LENGTH = track.at(-1).end
// How far along the track the flight is at route position p.
// The route itself waits at the track's start while the flight along the track happens.
export const hold = p => {
  const d = p - STOP, reach = 1 - 2 * HOLD
  if (Math.abs(d) <= HOLD) return STOP
  return Math.abs(d) >= 1 - HOLD ? p : STOP + Math.sign(d) * (Math.abs(d) - HOLD) * (1 - HOLD) / reach
}
export const along = p => clamp((p - STOP + HOLD) / (2 * HOLD), 0, 1) * LENGTH

const WIDE = 4.3, TALL = 2, R0 = 2.35, AXIS = 1   // sign size; module radius and the height of its centre line
const COLORS = ['#6cc4ff', '#5fe0b0', '#b3a6ff', '#ff8a7a', '#ffc24b']
const box = (w, h, d, r = .04) => new T.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01))
const onWall = (deg, r) => [AXIS + Math.sin(deg * Math.PI / 180) * r, Math.cos(deg * Math.PI / 180) * r]   // [y, z]

// A length of tube, cut open toward the viewer: from just behind the top, round the back, to the front lip of the floor.
function shell(outer, inner, length, from = 100, to = 335) {
  const s = new T.Shape(), n = 64, at = (r, i) => { const [y, z] = onWall(lerp(from, to, i / n), r); return [-z, y] }
  s.moveTo(...at(outer, 0))
  for (let i = 1; i <= n; i++) s.lineTo(...at(outer, i))
  for (let i = n; i >= 0; i--) s.lineTo(...at(inner, i))
  return new T.ExtrudeGeometry(s, { depth: length, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-length / 2, 0, 0)
}

export function buildCareer(kit) {
  const { mesh, mat, metal, canvasTexture } = kit
  const group = new T.Group()
  const tile = (tex, u, v = u) => { tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(u, v); return tex }
  const panels = (base, line, spot) => tile(canvasTexture(512, 512, g => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512)
    ;[[0, 0, 300, 180], [300, 0, 212, 250], [0, 180, 180, 332], [180, 250, 332, 130], [180, 380, 190, 132], [370, 380, 142, 132]].forEach(([x, y, w, h], i) => {
      g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '20,24,60'},.05)`; g.fillRect(x, y, w, h)
      g.strokeStyle = line; g.lineWidth = 3; g.strokeRect(x, y, w, h)
      g.fillStyle = spot; for (const [a, b] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) { g.beginPath(); g.arc(x + a, y + b, 3, 0, 7); g.fill() }
    })
  }), .3)
  const maps = {
    hull: panels('#e9e8ee', '#a9a9b8', '#8f8fa0'), liner: panels('#7f84a3', '#4d5170', '#c3c6da'),
    deck: tile(canvasTexture(128, 128, g => { g.fillStyle = '#5b5f78'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#3a3d52'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.fillRect(i * 32 + 5, j * 32 + 5, 22, 22) }), 9, 4),
    cells: canvasTexture(512, 256, g => {
      const f = g.createLinearGradient(0, 0, 512, 256); f.addColorStop(0, '#1c3f9c'); f.addColorStop(.5, '#0f2468'); f.addColorStop(1, '#2a58c4')
      g.fillStyle = f; g.fillRect(0, 0, 512, 256); g.fillStyle = '#c9d2f2'
      for (let i = 0; i <= 8; i++) g.fillRect(i * 64 - 1, 0, 3, 256); for (let i = 0; i <= 4; i++) g.fillRect(0, i * 64 - 1, 512, 3)
      g.globalAlpha = .25; for (let i = 0; i < 64; i++) g.fillRect(i * 8, 0, 1, 256)
    }),
  }

  const roles = track.map((r, i) => {
    const size = r.end - r.start, len = size - .55, color = COLORS[i % COLORS.length]
    // Every module owns its materials, so it can be lit or dark on its own.
    const skin = o => mat(0xffffff, o), lit = (c, power) => Object.assign(mat(0x0b0b12, { emissive: c, roughness: .5 }), { userData: { power } })
    const hull = skin({ map: maps.hull, roughness: .42, metalness: .15 }), liner = skin({ map: maps.liner, roughness: .7 }), deck = skin({ map: maps.deck, roughness: .75 })
    const frame = metal(0xb9bccb, .32), wing = skin({ map: maps.cells, roughness: .3, metalness: 1 }), dark = mat(0x23263a, { roughness: .5 })
    const strip = lit(0xfff0d6, 2.6), accent = lit(color, 1.7)
    const body = new T.Group()
    body.add(mesh(shell(R0, R0 - .07, len), hull), mesh(shell(R0 - .075, R0 - .11, len - .02), liner), mesh(box(len - .06, .08, 4.02, .02), deck, 0, -.05, .04))
    for (const x of [-len / 2, len / 2]) body.add(mesh(shell(R0 + .07, R0 - .24, .2), frame, x))
    body.add(mesh(shell(R0 + .03, R0 - .05, .1), dark, -len / 6), mesh(shell(R0 + .03, R0 - .05, .1), dark, len / 6))
    const lip = onWall(335, R0 - .02), top = onWall(104, R0 - .2)
    body.add(mesh(box(len - .3, .05, .06, .02), accent, 0, lip[0] + .03, lip[1] + .02), mesh(box(len - .7, .05, .16, .02), strip, 0, top[0], top[1]))
    // Round windows either side of the sign.
    for (const x of [-len / 2 + .75, len / 2 - .75]) {
      const [y, z] = onWall(157, R0 - .13), w = new T.Group()
      w.add(mesh(new T.TorusGeometry(.36, .06, 14, 40), frame), mesh(new T.CircleGeometry(.35, 36), new T.MeshPhysicalMaterial({ color: 0x070b22, roughness: .06, clearcoat: 1 }), 0, 0, .01))
      w.position.set(x, y, z); w.lookAt(x, AXIS, 0); body.add(w)
    }
    // Tunnel to the module before it.
    if (i) body.add(mesh(shell(1.75, 1.6, .75), frame, -size / 2), mesh(shell(1.82, 1.6, .14), dark, -size / 2))
    // Solar wings hang below, clear of the scene.
    for (const x of len > 9 ? [-len * .28, len * .28] : [0]) {
      const y = AXIS - R0
      body.add(mesh(new T.CylinderGeometry(.06, .06, .6, 14), frame, x, y - .25), mesh(new T.CylinderGeometry(.13, .13, .16, 20).rotateZ(Math.PI / 2), dark, x, y - .55))
      for (const side of [-1, 1]) {
        const p = new T.Group()
        p.add(mesh(box(1.75, .035, 1, .01), wing), mesh(box(1.8, .025, .05, .01), frame, 0, 0, .5), mesh(box(1.8, .025, .05, .01), frame, 0, 0, -.5))
        p.position.set(x + side * 1.08, y - .55, 0); p.rotation.x = .85; body.add(p)
      }
    }
    if (i === track.length - 1) {
      // A free docking port: room for whatever comes next.
      const port = new T.Group(), ring = r => new T.TorusGeometry(r, .09, 14, 48).rotateY(Math.PI / 2)
      port.add(mesh(new T.CylinderGeometry(1.02, 1.3, .6, 48, 1, true).rotateZ(-Math.PI / 2), Object.assign(frame.clone(), { side: T.DoubleSide }), .2), mesh(ring(1.02), dark, .52), mesh(ring(.8), accent, .56))
      for (let k = 0; k < 3; k++) { const petal = mesh(box(.34, .34, .07, .03), frame, .66, Math.cos(k * 2.094) * .82, Math.sin(k * 2.094) * .82); petal.rotation.x = -k * 2.094; port.add(petal) }
      for (const [y, z] of [[1.12, .35], [-1.12, .55]]) port.add(mesh(new T.SphereGeometry(.09, 18, 14), accent, .5, y, z))
      port.position.set(len / 2 + .1, AXIS, -.1); body.add(port)
    }
    const scene = scenes[i]?.(kit)   // a role without a scene still gets its module and sign
    if (scene) { scene.group.position.z = .55; scene.group.position.y = -.01; body.add(scene.group) }

    const sign = new T.Group(), rimGlow = lit(color, 1.5)
    sign.add(mesh(box(WIDE, TALL, .1, .05), new T.MeshBasicMaterial({ color: 0x0b0c1b })), mesh(box(WIDE + .1, .045, .12, .02), rimGlow, 0, -TALL / 2 - .02), mesh(box(WIDE + .1, .045, .12, .02), rimGlow, 0, TALL / 2 + .02))
    for (const x of [-1.5, 1.5]) sign.add(mesh(box(.12, .5, .3, .03), frame, x, .5, -.2))
    const title = items[i].querySelector('.role').textContent, place = items[i].querySelector('h3').textContent
    const words = canvasTexture(1024, 476, g => {
      g.clearRect(0, 0, 1024, 476)
      g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.font = '700 90px Sora, system-ui, sans-serif'
      const lines = ['']
      for (const w of title.split(' ')) { const next = (lines.at(-1) + ' ' + w).trim(); g.measureText(next).width > 920 ? lines.push(w) : lines[lines.length - 1] = next }
      const y = 238 - (lines.length * 100 + 60) / 2 + 78
      lines.forEach((l, k) => g.fillText(l, 58, y + k * 100))
      g.font = '600 54px Figtree, system-ui, sans-serif'
      g.fillText(place, 62, y + lines.length * 100 - 18)
    })
    const face = new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { map: { value: words }, tint: { value: new T.Color(color) }, reveal: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D map; uniform vec3 tint; uniform float reveal; varying vec2 vUv;
        void main(){ float a = texture2D(map, vUv).a * smoothstep(0., .04, reveal * 1.04 - vUv.x); gl_FragColor = vec4(mix(tint, vec3(1.), .12) * 1.15, a);
        #include <colorspace_fragment>
        }`,
    })
    const plate = new T.Mesh(new T.PlaneGeometry(WIDE - .1, TALL - .05), face)
    plate.position.z = .056
    sign.add(plate)
    sign.position.set(0, 1.86, -1.3); sign.rotation.x = .2   // leans with the curve of the wall
    body.add(sign)
    group.add(body)
    const day = [hull, liner, deck, frame, wing, dark].map(m => [m, m.color.clone()])
    return { ...r, mid: (r.start + r.end) / 2, body, scene, sign, face, words, day, lamps: [strip, accent, rimGlow], color: new T.Color(color), up: 0 }
  })
  // One warm lamp that is always in whichever module you are passing.
  const lamp = new T.PointLight(0xffe7c8, 0, 9, 1.6)
  // Redraw once the web fonts are in.
  document.fonts?.ready.then(() => roles.forEach(r => r.words.redraw()))

  /* The counter: number drums in a metal case, like an old odometer */
  const counter = new T.Group(), dark = metal(0x3a3b44, .42), R = .43
  const drum = (labels, width, size) => {
    const n = labels.length, cell = 160, across = Math.round(cell * width / (2 * Math.PI * R / n))
    const strip = canvasTexture(n * cell, across, g => {
      g.fillStyle = '#f2eee2'; g.fillRect(0, 0, n * cell, across)
      g.fillStyle = '#cfc9b8'; for (let k = 0; k < n; k++) g.fillRect(k * cell - 1, 0, 2, across)
      g.fillStyle = '#17151f'; g.font = `700 ${size}px Sora, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
      labels.forEach((l, k) => { g.save(); g.translate((k + .5) * cell, across / 2); g.rotate(-Math.PI / 2); g.fillText(l, 0, 8); g.restore() })
    })
    document.fonts?.ready.then(() => strip.redraw())
    const m = mesh(new T.CylinderGeometry(R, R, width, 64, 1, true).rotateZ(-Math.PI / 2), new T.MeshStandardMaterial({ map: strip, roughness: .55 }))
    return Object.assign(m, { turn: 2 * Math.PI / n, shown: null })
  }
  const casing = (parent, w, x) => {
    parent.add(mesh(box(w, .2, 1.02), dark, x, .43), mesh(box(w, .2, 1.02), dark, x, -.43), mesh(box(.09, 1.05, 1.02), dark, x - w / 2, 0), mesh(box(.09, 1.05, 1.02), dark, x + w / 2, 0))
  }
  const digits = Array.from({ length: 10 }, (_, k) => String(k))
  const years = [0, 1, 2, 3].map(k => { const d = drum(digits, .46, 128); d.position.x = (k - 1.5) * .48; counter.add(d); return d })
  casing(counter, 2.06, 0)
  const side = new T.Group(), months = drum(['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'], 1.02, 104)
  side.add(months); casing(side, 1.16, 0)
  counter.add(side)
  counter.rotation.x = .04
  counter.scale.setScalar(.86)
  group.add(counter)

  let shut = 1
  const roll = (d, value, ease) => {
    d.shown = d.shown === null ? value : lerp(d.shown, value, ease)
    d.rotation.x = -(d.shown + .5) * d.turn
  }
  return {
    group, lamp,
    update(p, dt, t, calm) {
      const away = p > STOP + .3, s = along(p), now = roleAt(track, s), ease = calm ? 1 : 1 - Math.exp(-dt * 7)
      group.visible = p > STOP - .75
      lamp.intensity = 0
      if (!group.visible) return
      roles.forEach((r, i) => {
        // Each module flies in and docks just before you reach it. The first is already there.
        const docked = away || !i ? 1 : ss(s, r.start - 5.2, r.start - .8), out = 1 - docked
        r.body.visible = docked > .001
        r.body.position.set(r.mid + out * out * 7, -out * 2.2, out * 1.5)
        r.body.rotation.set(out * .25, 0, -out * .22)

        const on = away || (i === now && p > STOP - HOLD - .12)
        r.up += ((on ? 1 : 0) - r.up) * (calm ? 1 : 1 - Math.exp(-dt * (on ? 3.2 : 5)))
        // Lights go down behind you, which also keeps passed modules quiet behind the words.
        const passed = away ? 0 : ss(s - r.end, -.4, 1.6), light = lerp(.5 + r.up * .5, .07, passed)
        r.day.forEach(([m, c]) => { m.color.copy(c).multiplyScalar(light); m.envMapIntensity = (m.metalness === 1 ? 2 : 1) * (1 - passed * .9) })
        const flicker = r.up > .05 && r.up < .8 && !calm ? .6 + .4 * Math.sin(t * 60) : 1
        r.lamps.forEach(m => { m.emissiveIntensity = m.userData.power * lerp(.06 * (1 - passed), 1, r.up) * flicker })
        r.face.uniforms.reveal.value = ss(r.up, .45, .98)
        if (r.scene) {
          const keep = 1 - ss(passed, .1, .8)
          r.scene.group.visible = keep > .01 && docked > .2 && (!away || i === roles.length - 1 || p < STOP + .6)
          r.scene.group.scale.setScalar(Math.max(.001, keep))
          if (r.scene.group.visible) r.scene.update(t, away ? 1 : clamp((s - r.start) / (r.end - r.start), 0, 1))
        }
        // The sign rides its rail with the rocket, but only within its own module.
        const reach = (r.end - r.start - WIDE) / 2 - .35, x = away ? 0 : clamp(s - r.mid, -reach, reach)
        r.sign.position.x += (x - r.sign.position.x) * ease
        r.sign.visible = passed < .9
        if (i === now && !away) { lamp.intensity = 13 * r.up; lamp.position.set(clamp(s - r.mid, -reach, reach) + r.mid, 2.3, 1.5); group.localToWorld(lamp.position) }
      })
      const m = dateAt(track, s), y = Math.floor(m / 12)
      years.forEach((d, k) => roll(d, Math.floor(y / 10 ** (3 - k)), ease))
      roll(months, m, ease)
      // College is known by year only, so the month drum waits until the first dated role.
      shut += ((track[now].yearsOnly ? 1 : 0) - shut) * ease
      side.scale.setScalar(Math.max(.001, 1 - shut))
      side.position.x = 1.72 - shut * .5
      counter.position.set(clamp(s, 1.4, LENGTH - 1.4) - .55 * (1 - shut), 3.86 + Math.sin(t * 1.1) * .02, -.75)
    },
  }
}
