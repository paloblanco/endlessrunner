// Shared builder for the building maps: a box of wall tiles with a roof on top
// and a base that fades into the orange sky at the bottom.
// Tiles: 1 roof, 2 lit wall, 3 dim wall, 4 base fade, 5 rooftop box.
export function hash(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// fill a box (x0..x1, z0..z1) from y 0 up to height top (roof surface at y = top)
export function tower(map, x0, x1, z0, z1, top) {
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = 0; y < top; y++) {
    let t = y == 0 ? 4 : y == top - 1 ? 1 : hash(x, y, z) < 0.6 ? 2 : 3
    map.set(x, y, z, t)
  }
}

export function box(map, x, y, z, t = 5) { map.set(x, y, z, t) }
