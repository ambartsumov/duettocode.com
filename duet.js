// The logo of Duetto as two bodies in one drop of light: a bar (Claude) and a bow (Codex), with a task that goes from
// one to the other. They live in one canvas behind the text and move to the place the page keeps for them: [data-a], [data-b].
const canvas = document.querySelector('canvas.duet'), calm = matchMedia('(prefers-reduced-motion: reduce)')
const gl = canvas?.getContext('webgl', { premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' })
const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }'
const FRAGMENT = `
precision highp float;
uniform vec2 size; uniform float ratio;
uniform vec4 a, b, ball;      // where: x, y, z in points of the page, and the size
uniform mat3 ra, rb; uniform float melt, shade;
const vec3 CORAL = vec3(1., .3, .15), BLUE = vec3(.1, .42, 1.), TASK = vec3(1., .93, .84), INK = vec3(.05, .02, .05);

float bar(vec3 p) { p.y -= clamp(p.y, -.19, .19); return length(p) - .078; }
float bow(vec3 p) {
  p.x += .1; p.y = abs(p.y);
  float k = p.x > 0. ? length(p.xy) : p.y;
  return sqrt(max(dot(p, p) + .0361 - .38 * k, 0.)) - .078;
}
vec4 blend(vec4 m, vec4 n, float k) {
  float h = clamp(.5 + .5 * (n.x - m.x) / k, 0., 1.);
  return vec4(mix(n.x, m.x, h) - k * h * (1. - h), mix(n.yzw, m.yzw, h));
}
vec4 world(vec3 p) {
  vec4 m = blend(vec4(bar(ra * (p - a.xyz) / a.w) * a.w, CORAL), vec4(bow(rb * (p - b.xyz) / b.w) * b.w, BLUE), melt);
  return ball.w > .5 ? blend(m, vec4(length(p - ball.xyz) - ball.w, TASK), ball.w * .9) : m;
}
vec3 studio(vec3 r) {           // what a glossy body mirrors: a window above, a long lamp at the side, a warm floor
  float window = smoothstep(.0, .12, .42 - abs(r.x + .38)) * smoothstep(.0, .12, .3 - abs(r.y - .66));
  float bars = 1. - .75 * smoothstep(.03, .015, abs(r.x + .38));
  float lamp = smoothstep(.0, .1, .1 - abs(r.x - .8)) * smoothstep(-.6, .1, r.y);
  return vec3(1., .98, .95) * window * bars * 1.5 + vec3(.9, .95, 1.) * lamp + mix(vec3(.2, .1, .1), vec3(.45, .47, .55), smoothstep(-.6, .8, r.y)) * .5;
}
void main() {
  vec2 at = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
  vec3 q = vec3(at.x, -at.y, 0.), rd = normalize(vec3((q.xy - vec2(size.x, -size.y) * .5) / size.y * .5, -1.));
  float t = 0., near = 9.; bool hit = false; vec4 m; vec3 tint = INK;
  vec3 ro = q - rd * max(a.w, b.w) * .75;
  // Nothing is near most of the points: do not walk there.
  float reach = min(min(length(q.xy - a.xy) - a.w * .52, length(q.xy - b.xy) - b.w * .52), length(q.xy - ball.xy) - ball.w * 2.);
  if (reach < 0.) for (int i = 0; i < 56; i++) {
    m = world(ro + rd * t);
    if (m.x < .35) { hit = true; break; }
    if (m.x < near) { near = m.x; tint = m.yzw; }
    t += m.x * .92;
    if (t > max(a.w, b.w) * 1.6) break;
  }
  if (hit) {
    vec3 p = ro + rd * t; vec2 e = vec2(.9, -.9);
    vec3 n = normalize(e.xyy * world(p + e.xyy).x + e.yyx * world(p + e.yyx).x + e.yxy * world(p + e.yxy).x + e.xxx * world(p + e.xxx).x);
    vec3 sun = normalize(vec3(-.45, .8, .62)), r = reflect(rd, n), c = m.yzw;
    float u = max(a.w, b.w), light = dot(n, sun), rim = pow(1. - max(dot(n, -rd), 0.), 4.);
    float dark = 1., s = u * .03;
    for (int i = 0; i < 9; i++) { float d = world(p + n * 2. + sun * s).x; dark = min(dark, 7. * d / s); s += clamp(d, u * .015, u * .08); }
    dark = clamp(dark, 0., 1.);
    float open = clamp(world(p + n * u * .06).x / (u * .06), 0., 1.);
    vec3 lit = c * (.34 + .3 * smoothstep(-1., 1., n.y)) * mix(.55, 1., open) + c * smoothstep(-.25, 1., light) * mix(.25, .85, dark);
    lit += c * c * .22 * smoothstep(.5, -.4, light);                         // light that comes through the wax
    lit += studio(r) * mix(.16, .75, rim) * mix(.5, 1., open);
    lit += vec3(1., .95, .9) * pow(max(dot(r, sun), 0.), 90.) * .9 * dark;
    lit = pow(clamp(lit, 0., 1.), vec3(.86));
    gl_FragColor = vec4(lit, 1.);
    return;
  }
  // The shadow on the wall behind.
  float u = max(a.w, b.w);
  vec3 wall = vec3(at.x - u * .1, -at.y + u * .16, -u * .1);
  float d = world(wall).x;
  float dim = shade * .5 * pow(clamp(1. - d / (u * .3), 0., 1.), 2.4);
  float edge = 1. - smoothstep(.35, 1.5, near);              // a soft outline: the last point is half a body, half the wall
  gl_FragColor = vec4(mix(INK * dim, min(tint + .1, 1.), edge), mix(dim, 1., edge));
}`

const lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.min(b, Math.max(a, v))
function turn([x, y, z]) {
  const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)]
  // Rows of Rz * Ry * Rx, given by columns of its inverse: the shader turns the point, not the body.
  return [c * e, b * d * e - a * f, a * d * e + b * f, c * f, b * d * f + a * e, a * d * f - b * e, -d, b * c, a * c]
}

function start() {
  const program = gl.createProgram()
  for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(program, s)
  }
  gl.linkProgram(program); gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0)
  const at = Object.fromEntries(['size', 'ratio', 'a', 'b', 'ball', 'ra', 'rb', 'melt', 'shade'].map(n => [n, gl.getUniformLocation(program, n)]))
  const scenes = [...document.querySelectorAll('[data-a]')].map(a => ({ a, b: a.closest('section').querySelector('[data-b]'), section: a.closest('section') }))
  const angles = el => (el.dataset.a ?? el.dataset.b).split(' ').map(v => v * Math.PI / 180)
  let quality = Math.min(devicePixelRatio, 1.75), W, H, slow = 0, seen = 0, running = false
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 }
  // What is pulled away or pushed comes back like on a spring.
  const bodies = ['a', 'b'].map(name => ({ name, x: 0, y: 0, vx: 0, vy: 0, spin: 0, vs: 0, at: [0, 0, 1], held: null }))
  const task = { from: 0, t: 0, rest: 0 }

  function fit() {
    W = innerWidth; H = canvas.clientHeight || innerHeight
    canvas.width = Math.round(W * quality); canvas.height = Math.round(H * quality); gl.viewport(0, 0, canvas.width, canvas.height)
  }
  function place(which) {
    // Every scene holds its bodies while its section fills the screen; between two of them they fly.
    const mid = H / 2, boxes = scenes.map(s => s.section.getBoundingClientRect())
    let i = boxes.findIndex((r, n) => r.bottom > mid || n === boxes.length - 1)
    const fly = H * .42, left = boxes[i].bottom - mid, end = i === scenes.length - 1
    // The logo at the end is whole before its middle reaches the middle of the window, and before the page is over.
    const logo = scenes[i].a.parentElement.getBoundingClientRect(), rest = document.documentElement.scrollHeight - H - scrollY
    const land = end ? clamp(Math.min(Math.max(H * .2, logo.y + logo.height / 2 - boxes[i].top - H * .1), mid - boxes[i].top + rest - 24), 1, fly) : fly
    const one = scenes[i][which], next = scenes[Math.min(i + 1, scenes.length - 1)][which]
    const f = !end ? ease(clamp(.5 - left / fly / 2, 0, .5)) : 0, back = i ? ease(clamp(.5 + (mid - boxes[i].top) / land / 2, .5, 1)) : 1
    const spot = el => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.height, ...angles(el)] }
    const P = spot(one)
    if (f > 0) { const Q = spot(next); return P.map((v, n) => lerp(v, Q[n], f)) }
    if (back < 1) { const Q = spot(scenes[i - 1][which]); return P.map((v, n) => lerp(Q[n], v, back)) }
    return P
  }
  function frame(now) {
    const dt = Math.min((now - seen) / 1000, .05); seen = now
    const still = calm.matches, time = still ? 0 : now / 1000
    mouse.sx += (mouse.x - mouse.sx) * .07; mouse.sy += (mouse.y - mouse.sy) * .07
    const set = bodies.map((o, n) => {
      const p = place(o.name)
      if (o.held) { o.vx = (o.held.x - o.x) * 14; o.vy = (o.held.y - o.y) * 14 } else { o.vx += (-o.x * 90 - o.vx * 7) * dt; o.vy += (-o.y * 90 - o.vy * 7) * dt }
      o.x += o.vx * dt; o.y += o.vy * dt
      o.vs += (-o.spin * 60 - o.vs * 5) * dt; o.spin += o.vs * dt
      const float = still ? 0 : 1, k = p[2]
      o.at = [p[0] + o.x, p[1] + o.y + Math.sin(time * 1.1 + n * 2) * k * .012 * float, k]
      const turnTo = [p[3] + mouse.sy * .35 + Math.sin(time * .7 + n) * .07 * float + o.y / k, p[4] + mouse.sx * .5 + Math.sin(time * .5 + n * 2) * .12 * float + o.x / k + o.spin, p[5] - o.x / k * .5]
      return { p: [o.at[0], -o.at[1], 0, k], r: turn(turnTo) }
    })
    // The task goes over when the bodies stand apart.
    const [A, B] = bodies.map(o => o.at), u = Math.min(A[2], B[2]), apart = Math.hypot(A[0] - B[0], A[1] - B[1])
    let ball = [0, 0, 0, 0]
    if (apart > u * .35 && !still) {
      const [P, Q] = task.from ? [B, A] : [A, B]
      if (task.rest > 0) task.rest -= dt
      else {
        task.t += dt / 1.15
        const upright = Math.abs(A[0] - B[0]) > Math.abs(A[1] - B[1])
        const x = lerp(P[0], Q[0], task.t), y = lerp(P[1], Q[1], task.t), up = Math.sin(task.t * Math.PI) * u * .42
        const body = Math.sin(clamp(task.t, 0, 1) * Math.PI) ** .5
        ball = [upright ? x : x + up, -(upright ? y - up : y), 0, u * .085 * body]
        if (task.t >= 1) {
          const to = bodies[task.from ? 0 : 1]
          to.vs += 3.2 * (task.from ? -1 : 1); if (upright) to.vx += (task.from ? -1 : 1) * u * .5; else to.vy += (task.from ? -1 : 1) * u * .5
          task.from ^= 1; task.t = 0; task.rest = 1.5
          document.dispatchEvent(new CustomEvent('passed', { detail: task.from }))
        }
      }
    }
    gl.uniform2f(at.size, W, H); gl.uniform1f(at.ratio, quality)
    gl.uniform4fv(at.a, set[0].p); gl.uniform4fv(at.b, set[1].p); gl.uniform4fv(at.ball, ball)
    gl.uniformMatrix3fv(at.ra, false, set[0].r); gl.uniformMatrix3fv(at.rb, false, set[1].r)
    gl.uniform1f(at.melt, u * .05); gl.uniform1f(at.shade, 1)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    document.documentElement.classList.add('alive')
    // A weak graphics card draws fewer points rather than fewer pictures.
    slow = dt > .03 ? slow + 1 : Math.max(0, slow - .5)
    if (slow > 20 && quality > .6) { quality *= .75; slow = 0; fit() }
    if (!still && running) requestAnimationFrame(frame)
  }
  const go = () => { if (running || document.hidden) return; running = true; seen = performance.now(); requestAnimationFrame(frame) }
  document.addEventListener('visibilitychange', () => { running = false; go() })
  addEventListener('resize', () => { fit(); if (calm.matches) requestAnimationFrame(frame) })
  if (calm.matches) addEventListener('scroll', () => requestAnimationFrame(frame), { passive: true })
  addEventListener('pointermove', e => {
    mouse.x = e.clientX / W * 2 - 1; mouse.y = e.clientY / H * 2 - 1
    for (const o of bodies) if (o.held) { o.held.x = e.clientX - o.held.x0; o.held.y = e.clientY - o.held.y0 }
    if (e.pointerType === 'mouse') document.documentElement.classList.toggle('near', bodies.some(o => o.held) || !!under(e))
  }, { passive: true })
  const under = e => e.target.closest('a,button,input,iframe,summary,code,.window,.toy') ? null
    : bodies.find(o => Math.hypot(e.clientX - o.at[0], e.clientY - o.at[1]) < o.at[2] * .32)
  addEventListener('pointerdown', e => {
    const o = under(e)
    if (!o || calm.matches) return
    if (e.pointerType !== 'mouse') { o.vs += 9; return }
    e.preventDefault(); o.held = { x: o.x, y: o.y, x0: e.clientX - o.x, y0: e.clientY - o.y }
  })
  addEventListener('pointerup', () => bodies.forEach(o => { o.held = null }))
  fit(); go()
}
if (gl) try { start() } catch (e) { console.warn(e.message) }
