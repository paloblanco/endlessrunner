// autopilot for testing: steer to the building you're on or heading for, full jump near each edge
function bx(b) { return b.x0 + (b.swing ? b.swing.ox : 0) }   // where a building is now (swings move)
function under(z) { return active.find(b => z >= b.z0 && z <= b.z0 + b.t.d && p.x >= bx(b) + 0.4 && p.x <= bx(b) + b.t.w - 0.4) }
function aim() {
  let on = onGround ? under(p.z) : null
  if (on && !under(p.z + speed * 35)) on = null   // near the edge: line up with the next one
  let ahead = active.filter(b => b.z0 + b.t.d > p.z + 2 && b.z0 > p.z - b.t.d)
  let z = Math.min(...ahead.map(b => b.z0))
  // of the next row (one building, or a side-by-side pair), the one nearest sideways
  return on || ahead.filter(b => b.z0 < z + 0.5).sort((a, b) => abs(a.x0 + a.t.w / 2 - p.x) - abs(b.x0 + b.t.w / 2 - p.x))[0]
}
function blocked() { for (let d = 0.5; d <= 0.5 + speed * 8; d += 0.25) for (let b of active) if (mgetw(b.m, p.x, p.y, p.z + d)[0]) return true; return false }
function copAhead() { for (let b of active) for (let c of b.cops || []) if (!c.done && c.z > p.z && c.z - p.z < speed * 9 && abs(c.x - p.x) < 1.5) return true; return false }
jumpPressed = () => state != 'run' || (onGround && (!under(p.z + speed * 4) || blocked() || copAhead()))
jumpHeld = () => vy > 0
stick = (i) => { let b = aim(); if (!b || state != 'run') return [0, 0]; let cx = bx(b) + b.t.w / 2; return [mid(-1, -(cx - p.x) * 2, 1), 0] }
