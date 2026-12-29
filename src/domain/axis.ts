/** Runde Achsenwerte von unten nach oben, immer mit der Null. */
export function axisTicks(values: readonly number[], percent: boolean) {
  const low = Math.min(0, ...values);
  if (percent) {
    if (low === 0) return [0, 25, 50, 75, 100];
    return low < -50 ? [-100, -50, 0, 50, 100] : [-50, 0, 50, 100];
  }
  const high = Math.max(1, ...values);
  const magnitude = 10 ** Math.floor(Math.log10(high));
  const step = Math.max(
    1,
    [0.2, 0.5, 1, 2, 5].map(n => n * magnitude).find(n => n * 4 >= high) ?? 1
  );
  const count = Math.ceil(high / step);
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}
