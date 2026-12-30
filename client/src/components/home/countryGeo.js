/** Approximate [lat, lng] marker positions by ISO 3166-1 alpha-2 code (country centres, nudged onto land). */
export const COUNTRY_POINT = {
  AF:[33.9,67.7],AL:[41.1,20.1],DZ:[28.0,2.6],AO:[-12.3,17.5],AR:[-35.4,-65.2],AM:[40.2,45.0],AU:[-25.7,134.5],AT:[47.6,14.1],AZ:[40.3,47.7],
  BD:[23.8,90.3],BY:[53.7,27.9],BE:[50.6,4.6],BJ:[9.6,2.3],BT:[27.4,90.4],BO:[-16.7,-64.7],BA:[44.2,17.8],BW:[-22.2,23.8],BR:[-10.8,-52.9],
  BG:[42.7,25.2],BF:[12.3,-1.7],BI:[-3.4,29.9],KH:[12.6,104.9],CM:[5.7,12.7],CA:[56.1,-101.0],CF:[6.6,20.5],TD:[15.3,18.6],CL:[-35.7,-71.4],
  CN:[35.0,103.0],CO:[4.1,-73.1],CD:[-2.9,23.7],CG:[-0.7,15.2],CR:[9.9,-84.2],CI:[7.6,-5.5],HR:[45.1,15.5],CU:[21.6,-79.0],CY:[35.0,33.2],
  CZ:[49.8,15.5],DK:[56.0,9.5],DO:[18.9,-70.5],EC:[-1.4,-78.4],EG:[26.5,29.8],SV:[13.7,-88.9],ER:[15.4,38.9],EE:[58.7,25.5],ET:[8.6,39.6],
  FI:[63.0,26.3],FR:[46.6,2.5],GA:[-0.7,11.8],GM:[13.5,-15.4],GE:[42.2,43.5],DE:[51.1,10.4],GH:[7.9,-1.0],GR:[39.1,22.9],GT:[15.6,-90.4],
  GN:[10.9,-10.9],GW:[12.0,-15.0],GY:[4.8,-58.9],HT:[19.0,-72.7],HN:[14.8,-86.6],HK:[22.3,114.2],HU:[47.2,19.4],IS:[64.9,-18.6],IN:[22.9,79.6],
  ID:[-2.2,117.2],IR:[32.6,54.3],IQ:[33.0,43.7],IE:[53.2,-8.1],IL:[31.4,35.0],IT:[42.8,12.1],JM:[18.1,-77.3],JP:[36.6,138.6],JO:[31.2,36.8],
  KZ:[48.2,67.3],KE:[0.5,37.9],KW:[29.3,47.6],KG:[41.5,74.6],LA:[18.5,103.8],LV:[56.9,24.9],LB:[33.9,35.9],LS:[-29.6,28.3],LR:[6.5,-9.3],
  LY:[27.0,17.5],LT:[55.3,23.9],LU:[49.8,6.1],MG:[-19.4,46.7],MW:[-13.2,34.2],MY:[3.8,102.2],ML:[17.4,-3.5],MR:[20.3,-10.3],MU:[-20.3,57.6],
  MX:[23.9,-102.5],MD:[47.2,28.5],MN:[46.9,103.0],ME:[42.8,19.2],MA:[31.8,-6.3],MZ:[-17.3,35.5],MM:[21.0,96.5],NA:[-22.1,17.2],NP:[28.3,84.1],
  NL:[52.2,5.6],NZ:[-41.8,172.5],NI:[12.9,-85.0],NE:[17.4,9.4],NG:[9.6,8.1],MK:[41.6,21.7],NO:[61.2,9.1],OM:[20.6,56.1],PK:[29.9,69.4],
  PS:[31.9,35.2],PA:[8.5,-80.1],PG:[-6.5,145.0],PY:[-23.2,-58.4],PE:[-9.2,-74.4],PH:[12.7,122.9],PL:[52.1,19.4],PT:[39.6,-8.0],PR:[18.2,-66.5],
  QA:[25.3,51.2],RO:[45.9,25.0],RU:[58.5,95.0],RW:[-2.0,29.9],SA:[24.0,44.5],SN:[14.4,-14.5],RS:[44.0,20.8],SL:[8.6,-11.8],SG:[1.35,103.8],
  SK:[48.7,19.5],SI:[46.1,14.8],SO:[5.5,46.2],ZA:[-29.0,24.7],KR:[36.5,127.9],SS:[7.3,30.2],ES:[40.2,-3.6],LK:[7.6,80.7],SD:[15.9,29.9],
  SR:[4.0,-55.9],SZ:[-26.5,31.5],SE:[62.8,16.7],CH:[46.8,8.2],SY:[35.0,38.5],TW:[23.7,121.0],TJ:[38.9,71.0],TZ:[-6.3,34.9],TH:[15.1,101.0],
  TL:[-8.8,125.9],TG:[8.6,0.9],TT:[10.5,-61.3],TN:[34.0,9.6],TR:[39.0,35.2],TM:[39.1,59.4],UG:[1.3,32.4],UA:[49.0,31.4],AE:[24.3,54.3],
  GB:[53.0,-1.9],US:[39.8,-98.6],UY:[-32.8,-56.0],UZ:[41.7,63.9],VE:[7.1,-66.2],VN:[16.2,106.3],YE:[15.9,47.6],ZM:[-13.5,27.8],ZW:[-19.0,29.9],
  BH:[26.0,50.55],BN:[4.5,114.7],MV:[3.2,73.2],MT:[35.9,14.4],FJ:[-17.8,178.0],IM:[54.2,-4.5],
};
export const flagEmoji = (code) => /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0))) : "🌐";
export const countryName = (code) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; } catch { return code; } };

/** Miller projection into a 1000 x H box, clipped to lat -58..84 (drops Antarctica). */
const LAT_MIN = -58, LAT_MAX = 84;
const miller = (lat) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * (lat * Math.PI / 180)));
const Y_TOP = miller(LAT_MAX), Y_BOT = miller(LAT_MIN);
export const MAP_W = 1000;
export const MAP_H = Math.round(((Y_TOP - Y_BOT) / (2 * Math.PI)) * MAP_W);
export const project = (lat, lng) => [((lng + 180) / 360) * MAP_W, ((Y_TOP - miller(Math.max(LAT_MIN - 5, Math.min(LAT_MAX + 5, lat)))) / (Y_TOP - Y_BOT)) * MAP_H];

/** Decode a TopoJSON "countries" object into arrays of rings ([[lng,lat],...]) per feature. */
export function decodeTopo(topo, objectName = "countries") {
  const { scale, translate } = topo.transform || { scale: [1, 1], translate: [0, 0] };
  const arcs = topo.arcs.map((arc) => { let x = 0, y = 0; return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * scale[0] + translate[0], y * scale[1] + translate[1]]; }); });
  const ring = (idx) => { const pts = []; for (const i of idx) { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; pts.push(...(pts.length ? a.slice(1) : a)); } return pts; };
  const geoms = topo.objects[objectName].geometries;
  return geoms.map((g) => {
    const polys = g.type === "Polygon" ? [g.arcs] : g.type === "MultiPolygon" ? g.arcs : [];
    return { name: g.properties?.name || "", polygons: polys.map((p) => p.map(ring)) };
  });
}
export const ringPath = (r) => { let d = ""; let prev = null; for (const [lng, lat] of r) { const [x, y] = project(lat, lng); if (prev !== null && Math.abs(x - prev) > MAP_W / 2) d += `M${x.toFixed(1)} ${y.toFixed(1)}`; else d += (d ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1); prev = x; } return d; };
export const pointInRing = (lng, lat, r) => { let inside = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside; } return inside; };
