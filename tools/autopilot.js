// autopilot for testing: steer to the building you're on or heading for, full jump near each edge
function under(z) { return active.find(b => z >= b.z0 && z <= b.z0 + b.t.d && p.x >= b.x0 + 0.4 && p.x <= b.x0 + b.t.w - 0.4) }
function aim() {
  let on = onGround ? under(p.z) : null
  if (on && !under(p.z + speed * 10)) on = null   // near the edge: line up with the next one
  return on || active.filter(b => b.z0 + b.t.d > p.z + 2 && b.z0 > p.z - b.t.d).sort((a, b) => a.z0 - b.z0)[0]
}
jumpPressed = () => state != 'run' || (onGround && !under(p.z + speed * 4))
jumpHeld = () => vy > 0
stick = (i) => { let b = aim(); if (!b || state != 'run') return [0, 0]; let cx = b.x0 + b.t.w / 2; return [mid(-1, -(cx - p.x) * 2, 1), 0] }
