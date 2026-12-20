const R = Math.PI / 180;
export function km(aLat: number, aLon: number, bLat: number, bLon: number) {
  const s = Math.sin(((bLat - aLat) * R) / 2) ** 2 + Math.cos(aLat * R) * Math.cos(bLat * R) * Math.sin(((bLon - aLon) * R) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(s)));
}
/** Points along the great circle, as [lon, lat]. */
export function arc(aLat: number, aLon: number, bLat: number, bLon: number, n = 64): [number, number][] {
  const v = (la: number, lo: number) => [Math.cos(la * R) * Math.cos(lo * R), Math.cos(la * R) * Math.sin(lo * R), Math.sin(la * R)];
  const a = v(aLat, aLon), b = v(bLat, bLon), w = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  if (w < 1e-6) return [[aLon, aLat], [bLon, bLat]];
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, p = Math.sin((1 - t) * w) / Math.sin(w), q = Math.sin(t * w) / Math.sin(w);
    const x = p * a[0] + q * b[0], y = p * a[1] + q * b[1], z = p * a[2] + q * b[2];
    return [Math.atan2(y, x) / R, Math.atan2(z, Math.hypot(x, y)) / R] as [number, number];
  });
}
/** Hours between sunrise and sunset, from the sun's declination on that date. */
export function daylight(lat: number, date: Date) {
  const doy = (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 0)) / 864e5;
  const d = -23.44 * R * Math.cos((2 * Math.PI / 365.24) * (doy + 10));
  const c = (Math.sin(-0.833 * R) - Math.sin(lat * R) * Math.sin(d)) / (Math.cos(lat * R) * Math.cos(d));
  return c <= -1 ? 24 : c >= 1 ? 0 : (2 * Math.acos(c)) / R / 15;
}
