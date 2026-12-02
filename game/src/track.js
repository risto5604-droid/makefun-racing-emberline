// Emberline GP — track geometry and off-track detection.
// Pure logic, no DOM: builds a smooth closed loop from control points,
// samples it into a polyline, and answers "where on the track is this point?"
// (distance to centreline, progress along the lap, curvature ahead).
// The same module runs in the browser and in the Node lap test.

export function catmullRomClosed(points, samplesPerSegment) {
  const n = points.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let s = 0; s < samplesPerSegment; s++) {
      const t = s / samplesPerSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return out;
}

export class Track {
  constructor(points, width, samplesPerSegment = 24) {
    this.width = width;
    this.halfWidth = width / 2;
    this.centerline = catmullRomClosed(points, samplesPerSegment);
    this.count = this.centerline.length;
    // Cumulative arc length per sample, so progress is in real distance.
    this.cum = new Float64Array(this.count + 1);
    for (let i = 0; i < this.count; i++) {
      const a = this.centerline[i];
      const b = this.centerline[(i + 1) % this.count];
      this.cum[i + 1] = this.cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    this.length = this.cum[this.count];
    // Precompute segment directions for curvature / heading lookups.
    this.dirs = new Float64Array(this.count * 2);
    for (let i = 0; i < this.count; i++) {
      const a = this.centerline[i];
      const b = this.centerline[(i + 1) % this.count];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      this.dirs[i * 2] = (b[0] - a[0]) / d;
      this.dirs[i * 2 + 1] = (b[1] - a[1]) / d;
    }
  }

  // Nearest sample index to (x, y). Linear scan is fine: the loop is small
  // and this runs once per car per frame.
  nearestIndex(x, y) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < this.count; i++) {
      const p = this.centerline[i];
      const dx = p[0] - x;
      const dy = p[1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  // Full query: signed lateral offset from centreline (positive = left of
  // travel direction), distance from centreline, arc-length progress, and
  // whether the point is on the asphalt.
  query(x, y) {
    const i = this.nearestIndex(x, y);
    const p = this.centerline[i];
    const dx = this.dirs[i * 2];
    const dy = this.dirs[i * 2 + 1];
    const rx = x - p[0];
    const ry = y - p[1];
    const along = rx * dx + ry * dy;
    const lateral = rx * -dy + ry * dx;
    const progress = this.cum[i] + along;
    return {
      index: i,
      progress: ((progress % this.length) + this.length) % this.length,
      lateral,
      distance: Math.abs(lateral),
      onTrack: Math.abs(lateral) <= this.halfWidth,
      heading: Math.atan2(dy, dx),
    };
  }

  pointAt(progress) {
    const p = ((progress % this.length) + this.length) % this.length;
    // Binary search the cumulative lengths.
    let lo = 0;
    let hi = this.count;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] < p) lo = mid + 1;
      else hi = mid;
    }
    const i = Math.max(0, lo - 1);
    const segLen = this.cum[i + 1] - this.cum[i] || 1;
    const t = (p - this.cum[i]) / segLen;
    const a = this.centerline[i];
    const b = this.centerline[(i + 1) % this.count];
    return {
      x: a[0] + (b[0] - a[0]) * t,
      y: a[1] + (b[1] - a[1]) * t,
      heading: Math.atan2(this.dirs[i * 2 + 1], this.dirs[i * 2]),
      index: i,
    };
  }

  // How much the track turns over the next `distance` ahead of `progress`
  // (radians, absolute). AI uses it to pick a cornering speed.
  curvatureAhead(progress, distance) {
    const a = this.pointAt(progress);
    const b = this.pointAt(progress + distance);
    let d = b.heading - a.heading;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return Math.abs(d);
  }

  // True where the track bends hard — curbs are painted there.
  isCorner(progress) {
    return this.curvatureAhead(progress, 60) > 0.28;
  }
}
