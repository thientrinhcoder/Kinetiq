// Chọn phiên bản công thức để đọc trong các phiên bản đã lưu của một ngày; dùng chung giữa API và worker.

function semverParts(version: string): number[] {
  return version.split(".").map((part) => Number.parseInt(part, 10) || 0);
}

/** So sánh semver theo từng số (`1.10.0` mới hơn `1.9.0`); âm khi `a` cũ hơn `b`. */
export function compareSemver(a: string, b: string): number {
  const x = semverParts(a);
  const y = semverParts(b);
  for (let index = 0; index < Math.max(x.length, y.length); index += 1) {
    const diff = (x[index] ?? 0) - (y[index] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Phiên bản để đọc trong các phiên bản đã có của một ngày: `current` nếu có, không thì phiên bản mới
 * nhất. Chưa có phiên bản nào thì `null`.
 */
export function pickAlgoVersion(available: Iterable<string>, current: string): string | null {
  let newest: string | null = null;
  for (const version of available) {
    if (version === current) return current;
    if (newest === null || compareSemver(version, newest) > 0) newest = version;
  }
  return newest;
}
