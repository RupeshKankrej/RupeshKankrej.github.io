// Time Flow's own screen, live: its water shader (time_rise/shaders/liquid.frag) ported to WebGL.
// The one change: the surface is worked out in a frame turned with gravity, so the phone can roll right over.
import * as T from './vendor/three.min.js'
import { depthOf } from './tank.js'

const W = 393, H = 852
const srgb = c => new T.Vector3(...c)
// The app's Atlantic palette in dark mode, with the shader's dark-mode strengths.
const COLORS = { uWall: srgb([.102, .1059, .2078]), uInk: srgb([.9255, .9451, .9725]), uWetInk: srgb([.9647, .9843, .9882]), uShallow: srgb([.0745, .4588, .5804]), uDeep: srgb([.1176, .1333, .4706]) }

const LIQUID = `
uniform float uTime, uFlow, uSurface, uAngle; uniform vec4 uModes;
uniform vec3 uWall, uInk, uWetInk, uShallow, uDeep; uniform sampler2D uDigits;
varying vec2 vUv;
const vec2 uSize = vec2(${W}., ${H}.); const float PI = 3.14159265;
float hash(vec2 p){ p = fract(p * vec2(.12334, .45621)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
// Light focused by the ripples above, as it lands on the wall.
float lightNet(vec2 p, float focus, float t){
  const mat2 turn = mat2(-.737, .676, -.676, -.737);
  float bendBy = .36 * focus, k = .030; vec2 dir = vec2(.966, .259), q = p;
  for (int i = 0; i < 6; i++) { q -= dir * (bendBy / k) * cos(dot(p, dir) * k + t * (.55 + 9. * k) + float(i) * 1.9); dir = turn * dir; k *= 1.27; }
  dir = vec2(.966, .259); k = .030; float xx = 1., yy = 1., xy = 0.;
  for (int i = 0; i < 6; i++) { float h = bendBy * sin(dot(q, dir) * k + t * (.55 + 9. * k) + float(i) * 1.9); xx -= h * dir.x * dir.x; yy -= h * dir.y * dir.y; xy -= h * dir.x * dir.y; dir = turn * dir; k *= 1.27; }
  return clamp((1. / (abs(xx * yy - xy * xy) + .16) - .55) * .30, 0., 1.5); }
float surfaceAt(float x){
  float u = x / uSize.x, h = uModes.x * cos(PI * u) + uModes.y * cos(2. * PI * u) + uModes.z * cos(3. * PI * u) + uModes.w * cos(4. * PI * u);
  float ripple = 1.5 * sin(u * 8. + uTime * 1.5) + .8 * sin(u * 19. - uTime * 2.4) + .4 * sin(u * 43. + uTime * 3.9);
  return uSurface - h * uSize.x - ripple * mix(.35, 1., uFlow); }
vec3 wall(vec2 p){
  float light = smoothstep(1.25, -.1, length((p - uSize * vec2(.18, .12)) / (uSize * vec2(1.3, 1.))));
  float across = (p.x * .8 + p.y * .42) * 860. / uSize.y;
  return uWall * mix(.70, 1.55, light) * mix(.80, 1.02, smoothstep(0., 34., abs(mod(across, 230.) - 115.) - 7.)); }
float paintAt(vec2 p){ vec2 uv = p / uSize; return uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1. ? texture2D(uDigits, vec2(uv.x, 1. - uv.y)).a : 0.; }
float bubbles(vec2 p){
  float light = 0.;
  for (int i = 0; i < 9; i++) { float k = float(i), r = 1.2 + 2.8 * pow(hash(vec2(k, 2.) * 7.3), 2.), span = uSize.y + 60.;
    vec2 c = vec2(hash(vec2(k, 9.) * 5.1) * uSize.x + sin(uTime * 1.4 + k * 2.) * 4., mod(hash(vec2(k, 5.) * 3.7) * span - uTime * (16. + r * 9.), span));
    float d = length(p - c); light += smoothstep(r, r - .8, d) * smoothstep(r * .4, r, d) + smoothstep(r * .4, 0., length(p - c + vec2(r * .35, r * .4))); }
  return light; }
vec3 dryWall(vec2 p, float d){
  vec3 c = wall(p); float shade = dot(c, vec3(1)) / dot(uWall, vec3(1));
  c = mix(c, uInk * mix(.86, 1., clamp(shade, 0., 1.)), paintAt(p));
  c += uShallow * lightNet(vec2(p.x, d * .45), .8, uTime) * .10 * exp(-d / 70.);
  return c * (1. - .10 * exp(-d / 9.)); }
vec3 underWater(vec2 p, vec2 g, float depth, float edge){
  vec2 n = vec2(noise(p * .020 + vec2(uTime * .25, 0.)), noise(p * .024 + vec2(4., uTime * .2))) - .5;
  float stir = .35 + .65 * exp(-depth / 60.);
  vec2 r = p + n * 9. * stir + stir * vec2(1.6 * sin(p.y * .045 + uTime * 1.3), 1.2 * cos(p.x * .040 - uTime * 1.1));
  r.x = (r.x - uSize.x * .5) * .97 + uSize.x * .5; r.y -= 7. * smoothstep(0., 30., depth);
  float net = lightNet(r, .75, uTime * .7), fade = exp(-depth / 300.);
  vec3 col = mix(uShallow, uDeep, smoothstep(0., uSize.y * .85, depth));
  col *= mix(1., dot(wall(r), vec3(1)) / dot(uWall, vec3(1)), .60) * (.96 + .16 * net * fade);
  col += uShallow * (net * .30 + .04) * fade;
  col = mix(col, mix(uWetInk * (.96 + .08 * net * fade), col, .03 + .05 * depth / uSize.y), paintAt(r));
  col += mix(uShallow, vec3(1), .6) * bubbles(g) * .45 * step(8., depth);
  col *= (1. - .30 * exp(-edge / 16.)) * (1. - .42 * exp(-depth / 3.2));
  col += mix(uShallow, vec3(1), .7) * .75 * smoothstep(1.9, .2, depth);
  return col + uShallow * .12 * exp(-depth / 26.); }
void main(){
  vec2 p = vec2(vUv.x, 1. - vUv.y) * uSize, c = p - uSize * .5;
  vec2 g = vec2(cos(uAngle) * c.x + sin(uAngle) * c.y, cos(uAngle) * c.y - sin(uAngle) * c.x) + uSize * .5;
  float edge = min(p.x, uSize.x - p.x), d = g.y - surfaceAt(g.x) + 6. * exp(-edge / 7.);
  vec3 col = mix(dryWall(p, max(-d, 0.)), underWater(p, g, max(d, 0.), edge), smoothstep(-.5, .5, d));
  float peak = max(col.r, max(col.g, col.b));
  if (peak > 1.) col = mix(col / peak, vec3(1), min((peak - 1.) * .8, .7));
  gl_FragColor = vec4(pow(clamp(col, 0., 1.), vec3(2.2)), 1.);   // linear, as the phone's display expects
}`

export function timerScreen(renderer, small) {
  const k = small ? .85 : 1.3
  const target = new T.WebGLRenderTarget(W * k, H * k, { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, anisotropy: 8 })
  const canvas = Object.assign(document.createElement('canvas'), { width: 590, height: 1278 }), g = canvas.getContext('2d'), digits = new T.CanvasTexture(canvas)
  const uniforms = { uDigits: { value: digits }, uTime: { value: 8 }, uFlow: { value: 1 }, uSurface: { value: 0 }, uAngle: { value: 0 }, uModes: { value: new T.Vector4() } }
  for (const [n, value] of Object.entries(COLORS)) uniforms[n] = { value }
  const scene = new T.Scene().add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms, depthTest: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: LIQUID })))
  const camera = new T.Camera(), atlas = new Image()   // the app's digits, drawn from its own typeface
  let shown
  atlas.onload = () => { shown = null }
  atlas.src = 'screens/time-flow-digits.webp'
  const paint = label => {
    const s = 1278 * .234 / 238, put = (cell, row, cx, wide = 1) => g.drawImage(atlas, cell * 204, row * 260, 204 * wide, 260, cx - 102 * wide * s, 0, 204 * wide * s, 260 * s)
    const line = (y, draw) => { g.save(); g.translate(0, 1278 * y - 11 * s); draw(); g.restore() }
    g.clearRect(0, 0, 590, 1278)
    if (label === 'up') { line(.229, () => put(3, 1, 295, 2)); line(.505, () => put(5, 1, 295, 2)) }
    else [...label].forEach((d, i) => line(i < 2 ? .229 : .505, () => put(d % 7, d / 7 | 0, 590 * (i % 2 ? .7 : .3))))
    digits.needsUpdate = true
  }
  return {
    texture: target.texture,
    // left: seconds to go. level: 0 to 1. angle: phone roll against gravity. swing: a passing slosh.
    render({ left, level, angle, swing, t, calm }) {
      const s = Math.min(60, Math.ceil(left - .001)), label = left <= 0 ? 'up' : String(Math.floor(s / 60)).padStart(2, '0') + String(s % 60).padStart(2, '0')
      if (label !== shown && atlas.complete) paint(shown = label)
      const reach = (Math.abs(H * Math.cos(angle)) + Math.abs(W * Math.sin(angle))) / 2
      // 8 px past either end, so it is fully dry at the start and full at the end.
      uniforms.uSurface.value = H / 2 + reach - depthOf(level, angle, W, H) + 8 - 16 * level
      uniforms.uAngle.value = angle; uniforms.uTime.value = 8 + t; uniforms.uFlow.value = calm ? 0 : 1
      const body = Math.min(1, Math.max(0, Math.min(level / .06, (1 - level) / .04)))
      uniforms.uModes.value.set(swing * .3, swing * -.1, swing * .08, 0).multiplyScalar(body)
      const old = renderer.getRenderTarget()
      renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(old)
    },
  }
}
