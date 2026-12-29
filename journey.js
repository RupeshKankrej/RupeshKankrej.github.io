import * as T from './vendor/three.min.js'
import { HOLD, progressAt } from './progress.js'
import { bake } from './surfaces.js'
import { along, hold, items, LENGTH, STOP, track } from './career.js'
import { roleAt } from './timeline.js'

const root = document.documentElement

const sections = [...document.querySelectorAll('main > section')]
const panels = sections.map(s => s.firstElementChild)
const links = [...document.querySelectorAll('nav a')]
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const v = (x, y, z) => new T.Vector3(x, y, z)

// The six places, the start of the career track, then the point the last shot looks back at.
// Everything past the track is written LENGTH short on x, because the flight along it adds that distance.
export const stations = [v(0, 0, 0), v(8, -3, -19), v(-8, -5, -38), v(7, -9, -57), v(-8, -12, -76), v(8, -16, -95), v(20, -17.4, -116), v(-LENGTH, -12, -63)]
const eyes = [
  v(0, 1.6, 13), v(3, .6, -4),
  v(8, -.6, -7.5), v(0, -2.6, -20),
  v(-8, -2.6, -25.2), v(-1, -5.5, -39),
  v(7, -7.6, -45.5), v(0, -9.4, -58),
  v(-8, -8.6, -64.5), v(0, -13, -77),
  v(8, -13.6, -83.5), v(16, -14.2, -92),
  v(20, -15.6, -102.4), v(104 - LENGTH, -2, -88),
  v(188 - LENGTH, 41, -65),
]
const eyePath = new T.CatmullRomCurve3(eyes)
const lookPath = new T.CatmullRomCurve3(stations)
const N = stations.length - 1

start().catch(e => {
  // No WebGL: the page stays an ordinary, fully readable document.
  root.classList.remove('live')
  console.warn('3D scene unavailable, showing the plain page.', e)
})

async function start() {
  const canvas = document.getElementById('space')
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const camera = new T.PerspectiveCamera(40, 1, .1, 600)
  const small = Math.min(innerWidth, innerHeight) < 700
  const { default: build } = await import('./playful.js')
  const world = build({ renderer, camera, stations, eyePath, small })
  const sky = makeSky(world.skies, renderer)
  world.scene.add(sky.group)
  root.classList.add('live')

  let boxes, portrait, last = performance.now(), t = 0
  const measure = () => {
    const w = innerWidth, h = innerHeight
    portrait = w / h < .9
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // Portrait keeps the same width of scene in frame that a stop needs.
    camera.fov = portrait ? 2 * T.MathUtils.radToDeg(Math.atan(.36 / camera.aspect)) : 2 * T.MathUtils.radToDeg(Math.atan(Math.max(.364, .582 / camera.aspect)))
    camera.updateProjectionMatrix()
    boxes = sections.map(s => ({ top: s.offsetTop, height: s.offsetHeight }))
  }
  measure()
  addEventListener('resize', measure)

  const target = () => {
    const p = progressAt(scrollY, innerHeight, boxes)
    if (!calm.matches) return p
    if (Math.abs(p - STOP) > HOLD) return Math.round(p)
    // Without motion, the career track steps from role to role.
    const r = track[roleAt(track, along(p))]
    return STOP - HOLD + (r.start + r.end) / LENGTH * HOLD
  }
  let p = target(), current = -1, role = -1
  const pointer = { x: 0, y: 0, on: false }, drift = { x: 0, y: 0 }
  addEventListener('pointermove', e => {
    pointer.x = e.clientX / innerWidth * 2 - 1
    pointer.y = 1 - e.clientY / innerHeight * 2
    pointer.on = e.pointerType === 'mouse'
  })
  document.addEventListener('pointerleave', () => { pointer.on = false })

  // Off-stage panels are still in the tab order; focusing one flies there.
  document.querySelector('main').addEventListener('focusin', e => {
    const i = sections.indexOf(e.target.closest('section'))
    if (i !== current) sections[i].scrollIntoView()
  })

  const lookAt = v(0, 0, 0)
  renderer.setAnimationLoop(now => {
    const dt = Math.min((now - last) / 1000, .05)
    last = now
    const goal = target(), before = p
    p = calm.matches ? goal : p + (goal - p) * (1 - Math.exp(-dt * 5))
    if (!calm.matches) t += dt

    eyePath.getPoint(hold(p) / N, camera.position)
    lookPath.getPoint(hold(p) / N, lookAt)
    camera.position.x += along(p); lookAt.x += along(p)
    if (pointer.on && !calm.matches) {
      drift.x += (pointer.x - drift.x) * dt * 3
      drift.y += (pointer.y - drift.y) * dt * 3
    }
    camera.position.x += drift.x * .5
    camera.position.y += drift.y * .35
    camera.lookAt(lookAt)
    // Push the near plane out as the stops recede: thin layers, like a screen on its glass, need the depth precision.
    camera.near = Math.max(.1, (Math.min(...stations.slice(0, N).map(s => s.distanceTo(camera.position))) - 7) * .1)

    // Slide the frame so the object sits beside the words, or above them in portrait.
    const w = innerWidth, h = innerHeight, i = Math.floor(p)
    const side = k => (sections[Math.min(k, N)].classList.contains('right') ? -1 : 1)
    const s = T.MathUtils.lerp(side(i), side(i + 1), T.MathUtils.smoothstep(p - i, .2, .8))
    camera.setViewOffset(w, h, portrait ? 0 : -s * Math.min(w, h * 2) * .2, portrait ? h * .22 : 0, w, h)

    panels.forEach((el, k) => {
      const d = hold(p) - k, show = 1 - T.MathUtils.smoothstep(Math.abs(d), .16, .36)
      el.style.setProperty('--show', show)
      el.style.setProperty('--zoom', calm.matches ? 1 : 1 + d * (d > 0 ? .9 : .4))
      el.classList.toggle('here', show > .5)
    })
    const near = Math.round(p)
    if (near !== current) {
      current = near
      links.forEach(a => a.hash === '#' + sections[near].id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))
    }

    const inRole = roleAt(track, along(p))
    if (inRole !== role) items.forEach((el, k) => el.classList.toggle('now', k === (role = inRole)))

    sky.update(p, camera)
    world.update({ p, t, dt, speed: dt ? (p - before) / dt : 0, focus: lookAt, pointer, calm: calm.matches })
    renderer.render(world.scene, camera)
  })
}

// Graded backdrop plus stars. skies: one [low, high] colour pair per stop.
function makeSky(skies, renderer) {
  const pairs = skies.map(s => s.map(c => new T.Color(c)))
  // Faint band of distant gas and star dust: r is light, g is dark dust.
  const milky = bake(renderer, 2048, 1024, `
    float off = dot(d, normalize(vec3(.35, .8, -.5))) + (fbm(d * 2.2) - .5) * .5, core = exp(-off * off * 9.);
    float gas = fbm(d * 3.1 + fbm(d * 5.) * 1.4), dust = smoothstep(.42, .68, fbm(d * 6.5 + 20.));
    o = vec4(core * smoothstep(.22, .8, gas), dust * core, 0., 1.);`, false)
  const uniforms = { low: { value: new T.Color() }, high: { value: new T.Color() }, milky: { value: milky } }
  const dome = new T.Mesh(new T.SphereGeometry(400, 32, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 low, high; uniform sampler2D milky; varying vec3 d;
      float n(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 c = mix(low, high, smoothstep(-.55, .75, normalize(d).y + .25 * normalize(d).x));
        vec3 u = normalize(d), m = texture2D(milky, vec2(atan(u.z, -u.x) / 6.2831853, 1. - acos(u.y) / 3.1415927), -8.).rgb;
        c *= .62;
        c += (high * .85 + vec3(.012, .008, .014)) * m.r * (1. - m.g * .8);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (n(gl_FragCoord.xy) - .5) / 128.;   // dither, hides banding
      }`,
  }))
  dome.renderOrder = -2
  const count = 1800, pos = new Float32Array(count * 3), size = new Float32Array(count), rnd = seeded(7)
  for (let i = 0; i < count; i++) {
    const y = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - y * y)
    pos.set([Math.cos(a) * r * 380, y * 380, Math.sin(a) * r * 380], i * 3)
    size[i] = 1 + rnd() ** 6 * 3.2
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(pos, 3))
  g.setAttribute('size', new T.BufferAttribute(size, 1))
  const stars = new T.Points(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { dpr: { value: Math.min(devicePixelRatio, 1.75) } },
    vertexShader: 'attribute float size; uniform float dpr; varying float s; varying vec3 tint; void main(){ s = size; tint = mix(vec3(.72, .8, 1.), vec3(1., .82, .66), fract(position.x * 7.13)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = (size + .6) * dpr; }',
    fragmentShader: 'varying float s; varying vec3 tint; void main(){ float a = smoothstep(.5, .2, length(gl_PointCoord - .5)); gl_FragColor = vec4(mix(vec3(1.), tint, .7), a * min(.35 + s * .16, 1.)); }',
  }))
  stars.renderOrder = -1
  const group = new T.Group()
  group.add(dome, stars)
  return {
    group,
    update(p, camera) {
      group.position.copy(camera.position)
      const i = Math.min(Math.floor(p), pairs.length - 1), j = Math.min(i + 1, pairs.length - 1)
      uniforms.low.value.lerpColors(pairs[i][0], pairs[j][0], p - i)
      uniforms.high.value.lerpColors(pairs[i][1], pairs[j][1], p - i)
    },
  }
}

export function seeded(a) {
  return () => {
    a = a + 0x6D2B79F5 | 0
    let x = Math.imul(a ^ a >>> 15, 1 | a)
    x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x
    return ((x ^ x >>> 14) >>> 0) / 4294967296
  }
}
