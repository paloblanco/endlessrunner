// the swinging platform: a flat metal deck, one block thick
export default (m) => { for (let x = 0; x < m.w; x++) for (let z = 0; z < m.d; z++) m.set(x, 0, z, 6) }
