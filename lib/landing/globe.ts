/**
 * The landing page's dot globe, drawn on a 2D canvas. Pure functions: no DOM beyond the context
 * handed to drawGlobe. Angles are degrees; screen units are fractions of the globe's radius, y up.
 */

/** Globe radius as a share of the canvas width; the rest is the halo. */
export const RADIUS = 0.44;

export type View = { lon: number; lat: number; tilt: number };
type Point = { l: number; s: number; c: number };
export type City = Point & { name: string; country: string };
export type Mark = { ux: number; uy: number; city: City };

const rad = Math.PI / 180;
export const point = (lon: number, lat: number): Point => ({
  l: lon * rad,
  s: Math.sin(lat * rad),
  c: Math.cos(lat * rad),
});

/** Orthographic projection, then rolled clockwise by the tilt so the spin runs down and right. */
export function projector({ lon, lat, tilt }: View) {
  const l0 = lon * rad;
  const s0 = Math.sin(lat * rad);
  const c0 = Math.cos(lat * rad);
  const cr = Math.cos(tilt * rad);
  const sr = Math.sin(tilt * rad);
  return (p: Point) => {
    const cd = Math.cos(p.l - l0);
    const x = p.c * Math.sin(p.l - l0);
    const y = c0 * p.s - s0 * p.c * cd;
    return { ux: x * cr + y * sr, uy: -x * sr + y * cr, z: s0 * p.s + c0 * p.c * cd };
  };
}

/** Turns the globe with the pointer. The tilt never changes, so the spin keeps its direction. */
export function dragView(view: View, dx: number, dy: number): View {
  const cr = Math.cos(view.tilt * rad);
  const sr = Math.sin(view.tilt * rad);
  const east = dx * cr - dy * sr;
  const north = dx * sr + dy * cr;
  return {
    tilt: view.tilt,
    lon: view.lon - east / rad,
    lat: Math.max(-35, Math.min(45, view.lat - north / rad)),
  };
}

/** Coarse hand-drawn continent outlines, [longitude, latitude]. Decorative, not a map. */
const LAND: [number, number][][] = [
  [[-168,65],[-160,71],[-125,70],[-95,72],[-80,68],[-65,60],[-55,50],[-67,45],[-75,35],[-81,25],[-90,30],[-97,26],[-97,20],[-88,21],[-83,9],[-95,16],[-106,23],[-115,30],[-124,40],[-125,50],[-135,58],[-150,60],[-165,55]],
  [[-55,60],[-43,60],[-20,70],[-18,80],[-35,83],[-60,81],[-70,76]],
  [[-81,-5],[-77,8],[-62,11],[-50,0],[-35,-6],[-39,-15],[-48,-26],[-58,-35],[-65,-42],[-68,-55],[-75,-50],[-71,-30],[-70,-18]],
  [[-17,15],[-16,23],[-6,36],[10,37],[11,33],[20,31],[32,31],[37,22],[43,12],[51,12],[40,-3],[40,-15],[35,-24],[26,-34],[18,-34],[12,-18],[13,-5],[8,4],[-8,4],[-13,9]],
  [[43,-25],[44,-16],[50,-15],[47,-25]],
  [[-10,36],[-9,43],[-2,43],[-5,48],[2,51],[8,55],[5,62],[15,69],[30,71],[45,68],[70,73],[105,77],[140,73],[170,70],[180,66],[163,60],[156,51],[142,54],[135,44],[129,35],[122,40],[121,31],[110,20],[106,9],[100,13],[104,1],[98,8],[94,16],[90,22],[87,21],[80,13],[78,8],[73,17],[67,25],[57,25],[48,30],[56,24],[60,22],[52,16],[43,12],[39,21],[35,28],[35,36],[27,37],[22,37],[19,42],[13,45],[18,40],[16,38],[9,44],[3,43],[-1,37]],
  [[-5,50],[1,51],[-2,57],[-6,58],[-4,53]],
  [[130,31],[136,34],[141,36],[142,41],[145,44],[140,43],[139,38],[132,35]],
  [[95,5],[99,4],[106,-6],[102,-5]],
  [[109,1],[117,7],[119,1],[116,-4],[110,-3]],
  [[105,-6],[114,-7],[114,-9],[105,-8]],
  [[131,-1],[141,-3],[150,-10],[141,-9],[135,-4]],
  [[114,-22],[122,-17],[130,-12],[137,-12],[142,-11],[146,-19],[153,-28],[150,-37],[141,-38],[129,-32],[115,-34]],
];

function inside(x: number, y: number, poly: [number, number][]) {
  let hit = false;
  let prev = poly[poly.length - 1]!;
  for (const next of poly) {
    const [ax, ay] = next;
    const [bx, by] = prev;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
    prev = next;
  }
  return hit;
}

/** Evenly spaced dots over the land. */
export function landDots(step = 2.1): Point[] {
  const dots: Point[] = [];
  for (let lat = -56; lat <= 80; lat += step) {
    const count = Math.round((360 * Math.cos(lat * rad)) / step);
    for (let i = 0; i < count; i++) {
      const lon = -180 + (360 * i) / count;
      if (LAND.some((poly) => inside(lon, lat, poly))) dots.push(point(lon, lat));
    }
  }
  return dots;
}

/** Illustrative cities. They are not member locations, and the page says so. */
export const CITIES: City[] = (
  [
    ["Chittagong", "Bangladesh", 91.8, 22.4],
    ["Dhaka", "Bangladesh", 90.4, 23.8],
    ["Dubai", "United Arab Emirates", 55.3, 25.2],
    ["Riyadh", "Saudi Arabia", 46.7, 24.7],
    ["Jeddah", "Saudi Arabia", 39.2, 21.5],
    ["Doha", "Qatar", 51.5, 25.3],
    ["Kuala Lumpur", "Malaysia", 101.7, 3.1],
    ["Singapore", "Singapore", 103.8, 1.35],
    ["London", "United Kingdom", -0.1, 51.5],
    ["Berlin", "Germany", 13.4, 52.5],
    ["Istanbul", "Turkey", 29, 41],
    ["New York", "United States", -74, 40.7],
    ["Toronto", "Canada", -79.4, 43.7],
    ["Tokyo", "Japan", 139.7, 35.7],
    ["Sydney", "Australia", 151.2, -33.9],
  ] as const
).map(([name, country, lon, lat]) => ({ ...point(lon, lat), name, country }));

/** Draws one frame and returns where the visible city markers landed. */
export function drawGlobe(
  g: CanvasRenderingContext2D,
  size: number,
  dots: Point[],
  view: View,
  time: number,
): Mark[] {
  const mid = size / 2;
  const R = size * RADIUS;
  const project = projector(view);
  const disc = (x: number, y: number, r: number) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };

  g.clearRect(0, 0, size, size);
  g.globalAlpha = 1;
  const halo = g.createRadialGradient(mid, mid, R * 0.92, mid, mid, mid);
  halo.addColorStop(0, "rgba(34,197,94,0.3)");
  halo.addColorStop(1, "rgba(34,197,94,0)");
  g.fillStyle = halo;
  disc(mid, mid, mid);
  const sea = g.createRadialGradient(mid - R * 0.4, mid - R * 0.4, R * 0.1, mid, mid, R);
  sea.addColorStop(0, "#123d29");
  sea.addColorStop(1, "#061a10");
  g.fillStyle = sea;
  disc(mid, mid, R);

  // One path per depth band: six fills a frame instead of a few thousand.
  const bands: [number, number][][] = [[], [], [], [], [], []];
  for (const dot of dots) {
    const q = project(dot);
    if (q.z > 0) bands[Math.min(5, Math.floor(q.z * 6))]!.push([mid + R * q.ux, mid - R * q.uy]);
  }
  const r = R * 0.0065;
  g.fillStyle = "#cfe8d8";
  bands.forEach((band, i) => {
    g.globalAlpha = 0.18 + (0.55 * (i + 0.5)) / 6;
    g.beginPath();
    for (const [x, y] of band) {
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, Math.PI * 2);
    }
    g.fill();
  });

  const marks: Mark[] = [];
  CITIES.forEach((city, i) => {
    const q = project(city);
    if (q.z <= 0.05) return;
    marks.push({ ux: q.ux, uy: q.uy, city });
    const x = mid + R * q.ux;
    const y = mid - R * q.uy;
    const wave = (time / 1800 + i * 0.17) % 1;
    g.globalAlpha = (1 - wave) * 0.7 * q.z;
    g.strokeStyle = "#4ade80";
    g.lineWidth = R * 0.003;
    g.beginPath();
    g.arc(x, y, R * (0.012 + wave * 0.034), 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#22c55e";
    g.globalAlpha = 0.28 * q.z;
    disc(x, y, R * 0.028);
    g.fillStyle = "#4ade80";
    g.globalAlpha = 0.45 + 0.55 * q.z;
    disc(x, y, R * 0.013);
  });
  g.globalAlpha = 1;
  return marks;
}

/** Space kept clear at the top of the settled globe for the floating navbar, in px. */
const NAV_CLEARANCE = 150;

/** Where the globe sits in the hero (progress 0) and in the section after it (progress 1). */
export function placement(width: number, height: number) {
  const wide = width >= 1024;
  const end = wide ? Math.min(height * 0.55, width * 0.32) : Math.min(width * 0.62, height * 0.36);
  const start = Math.min(width * 0.62, height * 0.43);
  // The settled globe sits low and to the right; its top edge stays below the floating navbar.
  const below = (y: number) => Math.max(y, NAV_CLEARANCE + end);
  return {
    hero: { x: width / 2, y: height * 0.55, r: start },
    section: wide
      ? { x: width - end * 0.6, y: below(height - end * 0.7), r: end }
      : { x: width * 0.5 + end * 0.12, y: below(height - end * 0.4), r: end },
  };
}
