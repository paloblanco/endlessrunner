import { tower } from './building.mjs'
// low front half, then a one-block step up
export default (m) => {
  tower(m, 0, m.w - 1, 0, 9, 10)
  tower(m, 0, m.w - 1, 10, m.d - 1, 11)
}
