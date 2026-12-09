// Compares this generator's planetary longitudes with NASA JPL Horizons.
//   node validation/check-against-horizons.mjs
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as E from '../pipeline/ephemeris.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ref = JSON.parse(fs.readFileSync(path.join(here, 'horizons-reference.json'), 'utf8'));
const arcsec = (a, b) => Math.abs(E.wrap180(a - b)) * 3600;
let worst = 0;
const lines = ['Body      Date         Horizons (deg)   This generator   Difference'];
const row = (body, d, h, o) => {
  const diff = arcsec(o, h);
  worst = Math.max(worst, diff);
  lines.push(`${body.padEnd(9)} ${d}   ${h.toFixed(7).padStart(12)}    ${o.toFixed(7).padStart(12)}    ${diff.toFixed(1).padStart(5)}″`);
};
for (const [body, vals] of Object.entries(ref.lon)) {
  ref.dates.forEach((d, i) => row(body, d, vals[i], E.longitude(body, new Date(d + 'T00:00:00Z'))));
}
ref.mercury_daily.dates.forEach((d, i) => row('mercury', d, ref.mercury_daily.lon[i], E.longitude('mercury', new Date(d + 'T00:00:00Z'))));

// Station time from Horizons: vertex of the parabola through three 3-hourly longitudes.
const [a, b, c] = ref.mercury_station_feb_2027.lon;
const h = ref.mercury_station_feb_2027.step_hours;
const offsetH = (h * (a - c)) / (2 * (a - 2 * b + c));
const horizonsStation = new Date(new Date(ref.mercury_station_feb_2027.times[1]).getTime() + offsetH * 3600000);
const ours = E.findStations('mercury', new Date('2027-02-01'), new Date('2027-02-20'))[0];
const minutes = Math.abs(ours.date - horizonsStation) / 60000;
lines.push('', `Mercury stations retrograde, February 2027`,
  `  Horizons (interpolated): ${horizonsStation.toISOString().slice(0, 16)} UT`,
  `  This generator:          ${ours.date.toISOString().slice(0, 16)} UT  at ${E.formatLon(ours.lon)}`,
  `  Difference: ${minutes.toFixed(1)} minutes`);
lines.push('', `Largest longitude difference: ${worst.toFixed(1)} arcseconds (${(worst / 60).toFixed(3)} arcminutes).`);
console.log(lines.join('\n'));
fs.writeFileSync(path.join(here, 'validation-report.txt'), ref.source + '\n\n' + lines.join('\n') + '\n');
