export function seeded(seed) {
  let at = seed >>> 0;
  const next = () => {
    at = (at + 0x6d2b79f5) >>> 0;
    let x = at;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  next.below = n => Math.floor(next() * n);
  next.pick = list => list[next.below(list.length)];
  next.mark = () => at;
  next.back = mark => { at = mark; };
  return next;
}
