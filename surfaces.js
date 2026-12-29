// Real-looking surfaces without image files: GPU-baked maps, procedural stone, light to reflect.
import * as T from './vendor/three.min.js'

export const NOISE = `
  float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ float s = 0., a = .5; for (int i = 0; i < OCT; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }`

// The same kind of noise on the CPU, for shaping geometry.
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }
const lerp = (a, b, t) => a + (b - a) * t
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k)
  const e = (a, b) => lerp(hash(i, j + a, k + b), hash(i + 1, j + a, k + b), u)
  return lerp(lerp(e(0, 0), e(1, 0), v), lerp(e(0, 1), e(1, 1), v), w)
}
export function fbm(x, y, z, octaves = 5) {
  let s = 0, a = .5
  for (; octaves--; a /= 2) { s += a * noise(x, y, z); x = x * 2.03 + 17.1; y = y * 2.03 + 17.1; z = z * 2.03 + 17.1 }
  return s
}

// Run a fragment body once into a texture. `d` is the direction on a sphere, `uv` the raw coordinate.
export function bake(renderer, w, h, body, srgb = true) {
  const target = new T.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, anisotropy: 8, wrapS: T.RepeatWrapping, colorSpace: srgb ? T.SRGBColorSpace : T.NoColorSpace })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    defines: { OCT: 6 }, depthTest: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; ${NOISE}
      void main(){ vec2 uv = vUv; float a = uv.x * 6.2831853, b = (1. - uv.y) * 3.1415927; vec3 d = vec3(-cos(a) * sin(b), cos(b), sin(a) * sin(b)); vec4 o = vec4(1.); ${body} gl_FragColor = o; }`,
  }))
  const scene = new T.Scene().add(quad), old = renderer.getRenderTarget()
  renderer.setRenderTarget(target); renderer.render(scene, new T.Camera()); renderer.setRenderTarget(old)
  quad.geometry.dispose(); quad.material.dispose()
  return target.texture
}

// Stone, soil and asphalt: colour variation and fine relief from 3D noise, so there are no seams or stretching.
export function stone(color, { scale = 3, relief = .35, roughness = .95, contrast = .55 } = {}) {
  const m = new T.MeshStandardMaterial({ color, roughness })
  const own = { grain: { value: new T.Vector3(scale, relief, contrast) } }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, own)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStone;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vStone = position;
        #ifdef USE_INSTANCING
          vStone += instanceMatrix[3].xyz;
        #endif`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        #define OCT 4
        varying vec3 vStone; uniform vec3 grain; uniform mat3 normalMatrix; ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float big = fbm(vStone * grain.x * .45 + 5.), fine = fbm(vStone * grain.x * 3.);
        diffuseColor.rgb *= 1. + grain.z * ((big - .47) * 2.2 + (fine - .47) * 1.6);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 q = vStone * grain.x * 2.; float e = .06, n0 = fbm(q);
        vec3 slope = vec3(fbm(q + vec3(e, 0., 0.)) - n0, fbm(q + vec3(0., e, 0.)) - n0, fbm(q + vec3(0., 0., e)) - n0) / e;
        normal = normalize(normal - grain.y * normalize(normalMatrix * slope + 1e-5) * min(length(slope), 1.6));`)
  }
  return m
}

// What metal and glass see: a hard warm sun, a wide violet glow, darkness elsewhere.
export function spaceLight(renderer) {
  const s = new T.Scene()
  s.background = new T.Color('#0c0a22')
  const lamp = (color, power, w, h, x, y, z) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }))
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m)
  }
  lamp('#ffeccf', 14, 5, 5, -6, 9, 7)
  lamp('#8f86ff', 3, 10, 6, 9, 1, -6)
  lamp('#c9d4ff', 1.6, 12, 3, 2, -8, 5)
  lamp('#ffffff', 2.4, 1.5, 9, 8, 4, 6)
  const gen = new T.PMREMGenerator(renderer), map = gen.fromScene(s, .02).texture
  gen.dispose()
  return map
}
