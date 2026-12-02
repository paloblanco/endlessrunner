// neon escape: an endless rooftop runner
// Hold left/right to steer, O or X to jump (hold for higher, let go to drop faster).

// ---------- tuning ----------
const R = 0.3              // player collision radius
const SPEED0 = 0.16        // forward speed at the start, blocks per frame
const SPEED_MAX = 0.34
const SPEED_GAIN = 0.0001  // extra speed per block travelled
const STEER = 0.13         // sideways speed
const JUMP_V = 0.22        // jump launch speed
const G_HOLD = 0.007       // gravity while rising with jump held...
const HOLD_FRAMES = 20     // ...for at most this many frames
const G = 0.016            // normal gravity
const G_RELEASE = 0.024    // gravity once jump is let go (falls faster)
const COYOTE = 6           // frames you can still jump after running off an edge
const BUFFER = 6           // frames a jump press is remembered before landing
const SPAWN_AHEAD = 70     // buildings appear this far ahead (past the fog)
const DESPAWN_BEHIND = 10  // and go away this far behind
const CAM_BACK = 4.5, CAM_UP = 3.3   // camera position behind and above the runner
const FOG_NEAR = 26, FOG_FAR = 50
const SKY = 0, MIST = 18   // black sky overhead, dark purple mist at the horizon
const GLOW = 9             // the orange city glow far below the rooftops
const GLOW_DEPTH = 16      // how far below the current roof it sits
const NEONS = [14, 12, 11, 10, 8]
// the police drone: it flies a bit slower than you, so it falls back while you run cleanly
// and catches up when you snag on something
const DRONE_START = 1.8    // blocks behind you at the start (in view)
const DRONE_MAX = 10       // the furthest back it drops (out of view past about 6.5)
const DRONE_PACE = 0.9     // its speed as a share of yours
const DRONE_WARN = 6       // closer than this: siren and searchlight
const CAUGHT = 0.6         // this close and you're caught
// police on the beat: more of them, and quicker, the further you get
const COPS_FROM = 100      // no troopers or patrol drones before this distance
const COPS_FULL = 1500     // distance at which they reach their most
const COP_CHANCE = 0.7     // at most this share of roofs have a trooper (a second one from halfway)
const PATROL_CHANCE = 0.5  // at most this share of gaps have a patrol drone
const GRAB_FRAMES = 90     // a trooper's grab holds you this long...
const GRAB_COST = 6        // ...and lets the chase drone gain this many blocks
const SAFE_FRAMES = 60     // after a grab or a knock, nothing can grab or knock you for this long
const KNOCK_FRAMES = 40    // a patrol drone knocks you back: no forward speed or steering for this long

// cart maps: building types. top = roof height at the front, end = roof height at the back
const RUNWAY = { m: 0, w: 10, d: 40, top: 10, end: 10 }
const TYPES = [
  { m: 1, w: 8,  d: 16, top: 10, end: 10 },
  { m: 2, w: 6,  d: 26, top: 10, end: 10 },
  { m: 3, w: 12, d: 12, top: 10, end: 10 },
  { m: 4, w: 9,  d: 18, top: 10, end: 10 },
  { m: 5, w: 9,  d: 20, top: 10, end: 11 },
  { m: 6, w: 5,  d: 10, top: 10, end: 10 },
]
const COPIES = 4
// the swinging platform: a metal deck on four parallel cables, so it swings side to side
// in an arc but stays level. It takes a building's place, more often as the heat rises.
const SWING = { m: 7, w: 5, d: 9, top: 1, end: 1, swing: true }
const SWING_FROM = 200     // none before this distance
const SWING_CHANCE = 0.3   // at most this share of buildings become swings
const CABLE = 12           // cable length: the hang point is this far above the deck
const SWING_AMP = [2, 4]   // sideways swing, in blocks either way: at the start, and at full heat
const SWING_PERIOD = [3.4, 2.4]   // seconds for a full swing there and back
const TWIN_FROM = 0.5      // from this heat, a swing may be followed by a second one swinging in step...
const TWIN_CHANCE = 0.5    // ...at most this often (at full heat)
// the glass tower: a tall tower with a giant window front and back and an office floor between
const TOWER = { m: 8, w: 14, d: 24, top: 10, end: 10, tower: true }
const TOWER_FROM = 150     // none before this distance
const TOWER_CHANCE = 0.06  // rare: it looks great but plays like a roof
const WIN_H = 6            // window height above the floor
const CORRIDOR = 14       // buildings stay within this many blocks of x = 0
const SWAY = 8            // how far a building may shift sideways from the last one (before the reach check)
const PAIR_CHANCE = 0.2   // chance of two buildings side by side: parallel paths

let pool = []      // pool[type index] = free map copies; RUNWAY uses pool.runway
let active = []    // placed buildings: { t, m, x0, z0, roof, neon }
let last           // the building placed furthest ahead
let state, p, vy, onGround, airFrames, holdT, buffer, speed, travelled
let shards = []   // flying glass: { x, y, z, vx, vy, vz, life, s, c }
let drift = 0     // sideways speed picked up from a swing: kept through a jump off it
let standOn = -1   // the map the runner is standing on (-1 in the air), so a swing can carry them
let groundY, camX, camY, camPos = [0, 0, 0], deadT, best, frame
let drone        // { gap: blocks behind the player, x, y }
let cause        // 'fell' or 'caught'
// animation only (no effect on movement): a squash/stretch spring and the running step cycle
let sqY = 0, sqV = 0   // the spring: extra vertical scale, and its speed
let stepPh = 0         // steps taken; the fraction is how far through the current step
let vyPre = 0          // vertical speed before collision stopped it (for landing squash)
let patrols = [] // patrol drones over gaps: { cx, y, z, amp, rate, ph, x }
let grab = null  // the trooper holding you
let grabT, safeT, knockT

function _init() {
  for (let i = 0; i < TYPES.length; i++) {
    pool[i] = []
    for (let c = 0; c < COPIES; c++) pool[i].push(map_copy(TYPES[i].m))
  }
  pool.runway = [map_copy(RUNWAY.m)]
  pool.swing = [0, 1, 2].map(() => map_copy(SWING.m))
  pool.tower = [0, 1].map(() => map_copy(TOWER.m))
  best = (load() || { best: 0 }).best
  touch_set_mode(2)   // phones: just left and right on the left side (jump stays on the right)
  reset()
}

function reset() {
  for (let b of active) free(b)
  active = []
  p = { x: 0, y: R, z: 0 }
  vy = 0; onGround = true; airFrames = 0; holdT = 0; buffer = 0
  speed = SPEED0; travelled = 0; groundY = 0
  last = place(RUNWAY, pool.runway.pop(), -5, -10, 0)
  fill()
  camX = 0; camY = 0; deadT = 0; frame = 0
  shards = []; patrols = []; grab = null; grabT = 0; safeT = 0; knockT = 0; standOn = -1; drift = 0
  sqY = 0; sqV = 0; stepPh = 0; vyPre = 0
  drone = { gap: DRONE_START, x: 0, y: 1.8 + DRONE_START * 0.4, z: -DRONE_START }
  cause = null
  state = 'title'
  music(0)   // from the top for each new game (the first time, it starts on the first key press or tap)
}

// ---------- buildings ----------
function place(t, m, x0, z0, roof) {
  map_set_pos(m, [x0, roof - t.top, z0])
  let b = { t, m, x0, z0, roof, neon: rnd(NEONS) }
  active.push(b)
  return b
}

function free(b) {
  if (b.t == RUNWAY) pool.runway.push(b.m)
  else if (b.t == SWING) pool.swing.push(b.m)
  else if (b.t == TOWER) pool.tower.push(b.m)
  else pool[TYPES.indexOf(b.t)].push(b.m)
}

// how far a full, held jump carries you at speed s (about 45 frames in the air)
function airDist(s) { return s * 45 }

// 0 before COPS_FROM, rising to 1 at COPS_FULL
function heat() { return mid(0, (travelled - COPS_FROM) / (COPS_FULL - COPS_FROM), 1) }
// the chance of police: a quarter of the most as soon as they start, rising with heat
function odds(most) { return travelled < COPS_FROM ? 0 : most * (0.25 + 0.75 * heat()) }

// a trooper patrolling across a building's roof, somewhere in its middle
function addCops(b) {
  let n = rnd(1) < odds(COP_CHANCE) ? 1 : 0
  if (n && heat() > 0.5 && b.t.d >= 16 && rnd(1) < heat() - 0.4) n = 2
  b.cops = []
  for (let i = 0; i < n; i++) {
    // kept off the last 30% of the roof, so jumping a trooper never forces an early leap off the edge
    let z = b.z0 + b.t.d * (n == 1 ? 0.3 + rnd(0.4) : 0.15 + i * 0.4 + rnd(0.15))
    let top = b.roof + (z > b.z0 + 10 ? b.t.end - b.t.top : 0)   // the stepped type's back half is higher
    let x0 = b.x0 + 0.5, x1 = b.x0 + b.t.w - 0.5
    b.cops.push({ x: x0 + rnd(x1 - x0), y: top, z, x0, x1, dir: rnd(1) < 0.5 ? -1 : 1,
                  v: 0.03 + 0.04 * heat() + rnd(0.02), done: false, ph: rnd(2), yaw: 0.5 })
  }
}

// a patrol drone sweeping sideways across a gap, at about jump height
function addPatrol(zA, zB, roof, cx) {
  if (rnd(1) >= odds(PATROL_CHANCE)) return
  patrols.push({ cx, z: (zA + zB) / 2, y: roof + 1.2 + rnd(1.3), amp: 3 + rnd(4),
                 rate: 0.004 + 0.006 * heat() + rnd(0.003), ph: rnd(1), x: cx })
}

function nextBuilding() {
  // a pair needs two free copies of one type, and never comes right after another pair
  let pair = rnd(1) < PAIR_CHANCE && last.t != RUNWAY && !last.span
  let need = pair ? 2 : 1
  let ti = flr(rnd(TYPES.length))
  for (let k = 0; k < TYPES.length && pool[ti].length < need; k++) ti = (ti + 1) % TYPES.length
  if (pool[ti].length < need) pair = false
  let t = TYPES[ti]
  // sometimes a swinging platform instead (never two in a row, never as a pair)
  let ok = !pair && last.t != RUNWAY && !last.t.tower
  let swing = ok && !last.swing && pool.swing.length > 0 &&
    travelled >= SWING_FROM && rnd(1) < SWING_CHANCE * (0.25 + 0.75 * heat())
  // at higher heat, a second swing right after the first, in step with it
  let twin = ok && last.swing && !last.twin && pool.swing.length > 0 && heat() >= TWIN_FROM &&
    rnd(1) < TWIN_CHANCE * heat()
  if (swing || twin) t = SWING
  let tower = ok && !swing && !twin && !last.swing && pool.tower.length > 0 &&
    travelled >= TOWER_FROM && rnd(1) < TOWER_CHANCE
  if (tower) t = TOWER
  let prevRoof = last.roof + (last.t.end - last.t.top)
  // roof height change: down 2 to up 1, kept within a band
  let dy = mid(-4, prevRoof + flr(rnd(4)) - 2, 4) - prevRoof
  if (tower) dy = -flr(rnd(2))   // the floor inside is level with or a step below: a full jump clears the window top
  if (twin) dy = 0
  if (swing) dy = -flr(rnd(2))
  // the gap grows with distance: a bigger share of what a full jump can clear
  let k = mid(0.3, 0.3 + travelled / 2500, 0.62) + rnd(0.1)
  if (dy > 0) k *= 0.6
  if (dy < 0) k += 0.05 * -dy
  let gap = max(3, airDist(speed) * k)
  // a swing's deck is short: size the gap so a full jump from the edge lands about mid-deck
  if (swing || twin) gap = max(3, airDist(speed) * 0.75 - t.d / 2)
  let z0 = last.z0 + last.t.d + gap

  // sideways: where you could be jumping from (both buildings of a pair), and how far
  // you can steer during the jump, with room to spare
  let [px0, px1] = last.span || [last.x0, last.x0 + last.t.w]
  let reach = STEER * (gap / speed) * 0.6
  let sep = 2 + flr(rnd(3))                       // the space between a pair
  let w = pair ? t.w * 2 + sep : t.w
  let pcx = (px0 + px1) / 2
  let cx = last.span ? pcx + rnd(4) - 2           // after a pair: between them, so both paths lead on
    : pcx * 0.7 + rnd(SWAY * 2) - SWAY            // the pull to the middle keeps it from wandering off
  let x0 = flr(cx - w / 2 + 0.5)
  x0 = mid(-CORRIDOR, x0, CORRIDOR - w)
  x0 = mid(flr(px0 - reach) - w + 2, x0, flr(px1 + reach) - 2)   // always at least 2 blocks of roof within reach

  addPatrol(z0 - gap, z0, max(prevRoof, prevRoof + dy), (px0 + px1) / 2 * 0.5 + (x0 + w / 2) * 0.5)
  if (twin) {
    // same swing, a step or less to the side, and within a few percent of the same phase
    let s = last.swing
    x0 = last.x0 + flr(rnd(3)) - 1
    last = place(t, pool.swing.pop(), x0, z0, prevRoof)
    last.swing = { amp: s.amp, rate: s.rate, ph: s.ph + rnd(0.06) - 0.03, ox: 0, oy: 0 }
    last.twin = true; last.cops = []
    return
  }
  if (swing) {
    last = place(t, pool.swing.pop(), x0, z0, prevRoof + dy)
    let h = heat()
    last.swing = { amp: lerp(SWING_AMP[0], SWING_AMP[1], h) * (0.8 + rnd(0.2)),
                   rate: 1 / (lerp(SWING_PERIOD[0], SWING_PERIOD[1], h) * 60), ph: rnd(1), ox: 0, oy: 0 }
    last.cops = []
    return
  }
  if (tower) {
    last = place(t, pool.tower.pop(), x0, z0, prevRoof + dy)
    last.glass = [z0 + 0.5, z0 + t.d - 0.5].map(z => ({ z, broken: false }))
    addCops(last)   // the office has its own security
    return
  }
  if (!pair) { last = place(t, pool[ti].pop(), x0, z0, prevRoof + dy); addCops(last); return }
  let a = place(t, pool[ti].pop(), x0, z0, prevRoof + dy)
  let b = place(t, pool[ti].pop(), x0 + t.w + sep, z0, prevRoof + dy + flr(rnd(3)) - 1)
  addCops(a); addCops(b)
  last = rnd(1) < 0.5 ? a : b
  last.span = [x0, x0 + w]
}

function fill() {
  while (last.z0 + last.t.d < p.z + SPAWN_AHEAD) nextBuilding()
}

function cull() {
  for (let i = active.length - 1; i >= 0; i--) {
    let b = active[i]
    if (b.z0 + b.t.d < p.z - DESPAWN_BEHIND) { free(b); active.splice(i, 1) }
  }
  patrols = patrols.filter(d => d.z > p.z - DESPAWN_BEHIND)
}

// ---------- game loop ----------
function jumpHeld() { return btn(4) || btn(5) }
function jumpPressed() { return btnp(4) || btnp(5) }

function _update() {
  frame++
  if (state == 'title') {
    if (jumpPressed()) { state = 'run'; sfx(4) }
    return
  }
  if (state == 'dead') {
    deadT++
    if (cause == 'fell') { vy -= G; p.y += vy; p.z += speed * 0.5 }   // keep falling, no collision
    else drone.gap = max(1, drone.gap - 0.05)                          // the drone settles just behind you
    moveDrone()
    if (deadT > 45 && jumpPressed()) reset()
    return
  }

  moveSwings()
  movePolice()
  updateGlass()

  // held by a trooper: you can't move, and the chase drone closes in
  if (grab) {
    grabT--
    drone.gap -= GRAB_COST / GRAB_FRAMES
    moveDrone()
    if (frame % 24 == 0) sfx(5, 3)
    if (drone.gap < CAUGHT) { die('caught'); return }
    if (grabT <= 0) { grab.done = true; grab = null; safeT = SAFE_FRAMES }
    return
  }
  if (safeT > 0) safeT--

  // forward, faster the further you go (none while knocked back)
  speed = min(SPEED_MAX, SPEED0 + travelled * SPEED_GAIN)
  let z0 = p.z, x0 = p.x, y0 = p.y   // where this frame's move starts
  if (knockT > 0) knockT--
  else {
    p.z += speed
    p.x -= stick(0)[0] * STEER   // +x is screen-left with the camera looking down +z
  }

  // jumping: coyote time and a small input buffer make it feel fair
  if (jumpPressed()) buffer = BUFFER
  else if (buffer > 0) buffer--
  if (buffer > 0 && airFrames <= COYOTE && vy <= 0) {
    vy = JUMP_V; holdT = 0; buffer = 0; airFrames = COYOTE + 1; sfx(0)
    sqV += 0.12   // takeoff pop
  }
  let g = G
  if (vy > 0 && jumpHeld() && holdT < HOLD_FRAMES) { g = G_HOLD; holdT++ }
  else if (!jumpHeld()) g = G_RELEASE
  vy = max(vy - g, -0.6)
  p.y += vy
  vyPre = vy

  if (!onGround) p.x += drift   // leaving a swing, you keep its sideways motion

  // collide with every placed building, in small steps. mpush pushes a sphere out through the
  // nearest face of a block, so a move longer than the radius (a fast fall) could sink the centre
  // into a roof block near its edge and push it out sideways: a snap to the side on landing.
  // Steps of at most half the radius keep the centre out of the blocks.
  let wasGround = onGround
  let maps = active.map(b => b.m)
  let dx = p.x - x0, dy = p.y - y0, dz = p.z - z0
  let steps = max(1, ceil(max(abs(dx), abs(dy), abs(dz)) / (R * 0.5)))
  p.x = x0; p.y = y0; p.z = z0
  let nx = 0, ny = 0, nz = 0, gm = -1
  for (let i = 0; i < steps; i++) {
    let r = mpush(maps, p.x + dx / steps, p.y + dy / steps, p.z + dz / steps, R)
    p.x = r[0]; p.y = r[1]; p.z = r[2]
    if (r[3] || r[4] || r[5]) { nx = r[3]; ny = r[4]; nz = r[5]; gm = r[6] }   // the last push this frame
  }
  onGround = gm >= 0 && ny > 0.5 && vy <= 0
  standOn = onGround ? gm : -1
  if (onGround && !active.some(b => b.swing && b.m == gm)) drift = 0
  if (onGround) {
    vy = 0; airFrames = 0; groundY = p.y - R
    if (!wasGround) {
      sfx(1)
      if (vyPre < -0.05) sqV -= min(0.3, -vyPre * 1.3)   // landing thump: harder after longer falls
    }
    // the step cycle runs faster as you speed up; a footstep sound on each foot-down
    let before = flr(stepPh)
    stepPh += 0.1 + speed * 0.25
    if (flr(stepPh) != before) sfx(3)
  } else airFrames++
  if (ny < -0.5 && vy > 0) vy = 0   // bonked a ceiling

  // squash/stretch spring: stretched in the air by how fast you're going up or down,
  // pulled back to normal on the ground; kicks at takeoff and landing make it wobble
  let target = onGround ? 0 : min(0.35, abs(vyPre) * 1.5)
  sqV += (target - sqY) * 0.3   // stiffness
  sqV *= 0.65                   // damping
  sqY += sqV

  // how far you really got this frame: less than speed when a box or wall holds you back
  let moved = max(0, p.z - z0)
  travelled += moved
  drone.gap = min(DRONE_MAX, drone.gap + moved - speed * DRONE_PACE)
  moveDrone()
  if (drone.gap < DRONE_WARN && frame % 24 == 0) sfx(5, 3)
  if (drone.gap < CAUGHT) { die('caught'); return }

  checkPolice()

  // fell between buildings
  if (p.y < groundY - 5) die('fell')

  fill(); cull()
}

// swing each platform; whoever stands on one rides along
function moveSwings() {
  for (let b of active) {
    let s = b.swing
    if (!s) continue
    // the cables stay parallel, so the deck moves along an arc: sideways, and up a little at each end
    let a = Math.asin(s.amp / CABLE) * Math.sin(2 * Math.PI * (frame * s.rate + s.ph))
    let ox = CABLE * Math.sin(a), oy = CABLE * (1 - Math.cos(a))
    if (standOn == b.m && state == 'run' && !grab) { p.x += ox - s.ox; p.y += oy - s.oy; drift = ox - s.ox }
    s.ox = ox; s.oy = oy
    map_set_pos(b.m, [b.x0 + ox, b.roof - b.t.top + oy, b.z0])
  }
}

// break a window as the runner goes through it; move the flying glass
function updateGlass() {
  for (let b of active) for (let g of b.glass || []) {
    if (g.broken || p.z < g.z - 0.45 || p.z > g.z + 1) continue
    if (p.x < b.x0 + 1 || p.x > b.x0 + b.t.w - 1 || p.y < b.roof - 1 || p.y > b.roof + WIN_H) continue
    g.broken = true; g.flash = 2
    sfx(22); sfx(23)   // two layers at once: the crack and the tinkle
    freeze(2)          // a two-frame hit-stop for impact (the pane flashes white meanwhile)
    for (let i = 0; i < 40; i++) {
      shards.push({ x: b.x0 + 1 + rnd(b.t.w - 2), y: b.roof + rnd(WIN_H), z: g.z,
        vx: rnd(0.1) - 0.05, vy: rnd(0.08), vz: speed * (0.6 + rnd(0.6)),
        life: 40 + rnd(40), s: 0.08 + rnd(0.12), c: rnd([12, 12, 7, 6, 13]) })
    }
  }
  for (let d of shards) { d.x += d.vx; d.y += d.vy; d.z += d.vz; d.vy -= 0.01; d.life-- }
  shards = shards.filter(d => d.life > 0)
}

function movePolice() {
  for (let b of active) for (let c of b.cops || []) {
    if (c == grab || c.done) continue
    c.x += c.dir * c.v
    if (c.x < c.x0 || c.x > c.x1) { c.dir = -c.dir; c.x = mid(c.x0, c.x, c.x1) }
    c.ph += 0.06 + c.v * 0.8                              // step cycle, quicker for quicker troopers
    c.yaw += angdiff(c.yaw, c.dir > 0 ? 0.25 : 0.75) * 0.2   // turn around smoothly at the ends
  }
  for (let d of patrols) d.x = d.cx + sin(frame * d.rate + d.ph) * d.amp
}

function checkPolice() {
  if (safeT > 0) return
  let feet = p.y - R
  for (let b of active) for (let c of b.cops || []) {
    // a trooper is about 1.25 blocks tall: jump over it and it can't reach you
    if (c.done || abs(c.z - p.z) > 0.7 || abs(c.x - p.x) > 0.7 || feet > c.y + 1.25 || feet < c.y - 0.5) continue
    grab = c; grabT = GRAB_FRAMES; vy = 0; sfx(7)
    c.x = p.x + (c.x < p.x ? -0.6 : 0.6); c.z = p.z + 0.6   // holds you from just in front, to one side so you can see it
    return
  }
  for (let d of patrols) {
    if (dist([d.x, d.y, d.z], [p.x, p.y, p.z]) < 0.85) {
      knockT = KNOCK_FRAMES; safeT = SAFE_FRAMES; vy = min(vy, -0.05); sfx(8)
      p.z -= 0.3
      return
    }
  }
}

function die(why) {
  state = 'dead'; cause = why
  music(-1, 400)
  sfx(why == 'fell' ? 2 : 6)
  let m = flr(travelled)
  if (m > best) { best = m; save({ best }) }
}

function moveDrone() {
  drone.x = lerp(drone.x, p.x, 0.06)
  // higher the further back it is, so it swoops in over the camera rather than through the view
  drone.y = lerp(drone.y, groundY + 1.8 + drone.gap * 0.4, 0.15)
  if (!(state == 'dead' && cause == 'fell')) drone.z = p.z - drone.gap   // after a fall it hovers where it was
}

// the highest roof straight below the player, or null over a gap
function groundBelow() {
  let best = null
  for (let b of active) {
    let [t, , , , , , , d] = mray(b.m, p.x, p.y, p.z, 0, -1, 0, 40)
    if (t && (best == null || d < best)) best = d
  }
  return best == null ? null : p.y - best
}

function _draw() {
  // camera: behind and above, easing sideways and to the current roof height
  if (state != 'dead') {
    camX = lerp(camX, p.x, 0.12)
    camY = lerp(camY, groundY, 0.08)
  }
  let cz = state == 'dead' ? deadZ() : p.z
  cam_set_fov(0.24 + (speed - SPEED0) * 0.35)   // widens as you speed up
  camPos = [camX, camY + CAM_UP, cz - CAM_BACK]
  cam_set_pos(camPos)
  cam_set_lookat([camX, camY + 0.5, cz + 9])

  bg(SKY, MIST)
  // the glow: one huge orange slab far below, fading into the mist at the horizon
  fog(MIST, 30, 140)
  cube(camX, camY - GLOW_DEPTH - 1000, cz, 2000, GLOW)
  fog(MIST, FOG_NEAR, FOG_FAR)
  for (let b of active) {
    pal(14, b.neon)
    outline(b.neon, false)   // neon silhouette; fogged pixels get none, so far ones stay soft
    map(b.m)
    if (b.swing) {
      // four cables from the deck's corners up to their hang points, which stay put
      let s = b.swing, y = b.roof + s.oy
      for (let [cx, cz] of [[0.3, 0.3], [b.t.w - 0.3, 0.3], [0.3, b.t.d - 0.3], [b.t.w - 0.3, b.t.d - 0.3]])
        line3(b.x0 + cx + s.ox, y, b.z0 + cz, b.x0 + cx, b.roof + CABLE, b.z0 + cz, b.neon)
    }
  }
  pal(); outline()
  // unbroken windows: a see-through pane of glass across each tower's window
  for (let b of active) for (let g of b.glass || []) {
    if (g.broken && !(g.flash > 0)) continue
    if (g.flash > 0) {
      // just broken: the whole pane flashes solid white for two frames
      for (let i = 0; i < 32; i++) pal(i, 7)
      vox(8, b.x0 + b.t.w / 2, b.roof, g.z, 0, 0, 0, b.t.w - 2, WIN_H, 1)
      pal(); g.flash--
      continue
    }
    fillp(0.6, -1)
    vox(8, b.x0 + b.t.w / 2, b.roof, g.z, 0, 0, 0, b.t.w - 2, WIN_H, 1)
    fillp()
  }
  for (let d of shards) cube(d.x, d.y, d.z, d.s, d.c)
  fog()

  // the shadow: a see-through yellow disc on the roof below, smaller the higher you are
  let gy = groundBelow()
  if (gy != null && !(state == 'dead' && cause == 'fell')) {
    let s = mid(0.35, 0.95 - (p.y - R - gy) * 0.08, 0.95)
    fillp(0.5, -1)
    vox(4, p.x, gy + 0.02, p.z, 0, 0, 0, s, 0.1, s)
    fillp()
  }

  // troopers: neon cyan outlines, walking their beat; the one holding you reaches out
  outline(12, false)
  for (let b of active) for (let c of b.cops || []) {
    // the same hop as the runner: up through each step, a quick squash as each foot lands
    let u = c.ph % 1, cyc = u * (1 - u)
    let f = [5, 6][flr(c.ph) % 2], yaw = c.yaw + 0.035 * sin(c.ph / 2), sq = 1 + 0.3 * cyc - 0.12 * Math.exp(-u * 9), bob = 0.35 * cyc
    if (c == grab) { f = 7; yaw = yaw_to(p.x - c.x, p.z - c.z); sq = 1.1 + 0.05 * sin(frame / 6); bob = 0 }   // lunging, straining
    if (c.done) { f = 5; sq = 1; bob = 0; fillp(0.5, -1) }   // a trooper that grabbed you fades: it won't again
    let w = 1.25 / sqrt(sq)
    vox(f, c.x, c.y + bob, c.z, 0, yaw, 0, w, 1.25 * sq, w)
    fillp()
  }
  // patrol drones: the drone model with a red neon outline, sweeping across the gaps
  outline(8, false)
  for (let d of patrols) {
    if (flr(frame / 8) % 2) { pal(8, 12); pal(12, 8) }
    vox(3, d.x, d.y - 0.5, d.z, 0, 0, sin(frame * d.rate + d.ph + 0.25) * 0.05, 1.3)
    pal()
  }
  outline()

  // the drone: bobbing, siren flashing, tilted forward like it's chasing
  let dy = drone.y + sin(frame / 50) * 0.12
  if (drone.gap < DRONE_WARN) {
    // searchlight: a few lines from the pod to a ring around the runner's feet
    let fy = gy != null ? gy : p.y - R
    for (let i = 0; i < 8; i++) {
      let a = i / 8 + frame / 200
      line3(drone.x, dy + 0.1, drone.z, p.x + cos(a) * 0.7, fy + 0.03, p.z + sin(a) * 0.7, i % 2 ? 10 : 23)
    }
  }
  if (flr(frame / 8) % 2) { pal(8, 12); pal(12, 8) }
  // see-through when it's close to the camera, so it never hides the runner
  let near = dist([drone.x, dy, drone.z], camPos)
  let see = mid(0, (3 - near) / 1.5, 0.75)
  if (see > 0) fillp(see, -1); else outline(0, false)
  vox(3, drone.x, dy, drone.z, -0.04, 0, 0, 1.05)
  pal(); fillp(); outline()

  // the runner. Each step is a little hop: rising through the step (a parabola), with a quick
  // squash as the foot lands that dies away; yaw sways toward each foot; the spring adds
  // stretch in the air and squash on landing. Width shrinks as height grows, to keep volume.
  let u = stepPh % 1, cyc = u * (1 - u)       // cyc: 0 at foot-down, 0.25 mid-step
  let running = state == 'run' && onGround && !grab && knockT == 0
  let f = running ? flr(stepPh) % 2 : 2
  let sq = 1, bob = 0, yaw = 0, pitch = 0, roll = 0
  if (running) {
    sq = 1 + 0.4 * cyc - 0.14 * Math.exp(-u * 9)
    bob = 0.5 * cyc
    yaw = 0.035 * sin(stepPh / 2)              // one full sway over two steps: toward each foot in turn
    pitch = -0.025                             // leaning into the run
  } else if (state == 'run' && !onGround) pitch = mid(-0.06, -0.03 - vyPre * 0.15, 0.02)   // tips forward as it falls
  if (state == 'title') { f = 0; sq = 1 + 0.03 * sin(frame / 90) }   // breathing
  if (grab) { roll = 0.03 * sin(frame / 5); yaw = 0.02 * sin(frame / 7) }   // struggling
  if (knockT > 0) roll = 0.06 * sin(frame / 8)                              // dazed
  sq = max(0.55, sq + sqY)
  let w = 1.1 / sqrt(sq)
  if (grab || knockT > 0) { f = 2; if (flr(frame / 4) % 2) pal(12, 7) }   // flashing while held or knocked
  outline(0, false)
  vox(f, p.x, p.y - R + bob, p.z, pitch, yaw, roll, w, 1.1 * sq, w)
  outline()

  // HUD
  let m = flr(travelled)
  print(`${m}m`, 4, 4, 7, 0)
  let bs = `best ${max(best, m)}m`
  print(bs, 252 - textw(bs), 4, 10, 0)
  if (state == 'title') {
    printc('NEON ESCAPE', 28, 14, 0, 2)
    printc('O / X to run and jump', 58, 7, 0)
    printc('hold to jump higher', 72, 6, 0)
  }
  if (state == 'dead') {
    printc(cause == 'fell' ? 'YOU FELL' : 'BUSTED', 80, 8, 0, 2)
    printc(`${m}m`, 108, 7, 0)
    if (deadT > 45) printc('O / X to try again', 126, 6, 0)
  }
}

// the camera holds where you fell
let _deadZ = null
function deadZ() {
  if (deadT <= 1 || _deadZ == null) _deadZ = p.z
  return _deadZ
}
