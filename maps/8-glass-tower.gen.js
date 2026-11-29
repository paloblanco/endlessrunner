import { hash } from './building.mjs'
// A tall tower you run through: a giant window front and back, an open office floor inside.
// Floor top at y 10 (like any roof), windows 6 high, ceiling above, facade up to the roof.
// Tiles: 1 roof, 2/3 wall, 4 base fade, 7 carpet, 8 office wall, 9 ceiling.
const FLOOR = 10, WIN = 6
export default (m) => {
  const W = m.w, H = m.h, D = m.d
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) for (let y = 0; y < H; y++) {
    const side = x == 0 || x == W - 1, inner = x == 1 || x == W - 2
    const endWall = z == 0 || z == D - 1
    const room = y >= FLOOR && y < FLOOR + WIN            // the office's height
    let t
    if (y == 0) t = 4
    else if (y == H - 1) t = 1
    else if (room && !side && endWall) t = 0              // the windows, front and back
    else if (room && !side && !inner) t = 0               // the open floor
    else if (room && inner) t = 8                         // office walls inside the facade
    else if (y == FLOOR - 1 && !side) t = 7               // carpet
    else if (y == FLOOR + WIN && !side) t = 9             // ceiling
    else t = hash(x, y, z) < 0.6 ? 2 : 3
    m.set(x, y, z, t)
  }
}
