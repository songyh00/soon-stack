/** 카드 순번(소수) ↔ 화면 위치 변환. UI 스레드에서 실행됩니다. */
export const lerpAt = (arr: number[], p: number) => {
  'worklet';
  if (arr.length === 0) return 0;
  const c = Math.min(Math.max(p, 0), arr.length - 1);
  const i = Math.floor(c);
  const next = arr[Math.min(i + 1, arr.length - 1)];
  return arr[i] + (next - arr[i]) * (c - i);
};
/** arr는 오름차순. 같은 값이 이어져도 0으로 나누지 않습니다. */
export const inverseAt = (arr: number[], x: number) => {
  'worklet';
  if (arr.length === 0 || x <= arr[0]) return 0;
  for (let i = 1; i < arr.length; i++) {
    if (x < arr[i]) return i - 1 + (x - arr[i - 1]) / (arr[i] - arr[i - 1]);
  }
  return arr.length - 1;
};

/** 오름차순 위치를 lo~hi 안에서 최소 gap만큼 벌립니다. 자리가 모자라면 간격을 줄입니다. */
export const spread = (arr: number[], lo: number, hi: number, gap: number) => {
  const g = Math.min(gap, (hi - lo) / Math.max(arr.length - 1, 1));
  const out = arr.map((x) => Math.min(Math.max(x, lo), hi));
  for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], out[i - 1] + g);
  if (out.length) out[out.length - 1] = Math.min(out[out.length - 1], hi);
  for (let i = out.length - 2; i >= 0; i--) out[i] = Math.min(out[i], out[i + 1] - g);
  return out;
};
