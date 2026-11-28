import { tower, box } from './building.mjs'
// a roof with a few boxes to jump over or steer around
export default (m) => {
  tower(m, 0, m.w - 1, 0, m.d - 1, 10)
  box(m, 2, 10, 6); box(m, 3, 10, 6)
  box(m, 7, 10, 11)
  box(m, 1, 10, 14); box(m, 5, 10, 15); box(m, 6, 10, 15)
}
