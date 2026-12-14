/**
 * Convert NAD83 / Massachusetts Mainland (EPSG:26986, meters) → WGS84 lon/lat.
 * Geometry API returns State Plane coordinates; Mapbox needs EPSG:4326.
 * @param {number} x
 * @param {number} y
 * @returns {[number, number]}
 */
export function massachusettsStatePlaneToWgs84(x, y) {
  // GRS80 ellipsoid
  const a = 6378137.0;
  const f = 1 / 298.257222101;
  const e2 = 2 * f - f * f;
  const e = Math.sqrt(e2);

  const deg2rad = Math.PI / 180;
  const lat1 = 42.68333333333333 * deg2rad;
  const lat2 = 41.71666666666667 * deg2rad;
  const lat0 = 41 * deg2rad;
  const lon0 = -71.5 * deg2rad;
  const falseEasting = 200000.0;
  const falseNorthing = 750000.0;

  const m = (lat) => {
    const sinLat = Math.sin(lat);
    return (
      (Math.cos(lat) / Math.sqrt(1 - e2 * sinLat * sinLat))
    );
  };
  const t = (lat) => {
    const sinLat = Math.sin(lat);
    return (
      Math.tan(Math.PI / 4 - lat / 2) /
      Math.pow((1 - e * sinLat) / (1 + e * sinLat), e / 2)
    );
  };

  const m1 = m(lat1);
  const m2 = m(lat2);
  const t0 = t(lat0);
  const t1 = t(lat1);
  const t2 = t(lat2);
  const n = Math.log(m1 / m2) / Math.log(t1 / t2);
  const f0 = m1 / (n * Math.pow(t1, n));
  const rho0 = a * f0 * Math.pow(t0, n);

  const xPrime = x - falseEasting;
  const yPrime = y - falseNorthing;
  const rho = Math.sign(n) * Math.sqrt(xPrime * xPrime + (rho0 - yPrime) * (rho0 - yPrime));
  const theta = Math.atan2(xPrime, rho0 - yPrime);
  const tVal = Math.pow(rho / (a * f0), 1 / n);

  let lat = Math.PI / 2 - 2 * Math.atan(tVal);
  for (let i = 0; i < 5; i += 1) {
    const sinLat = Math.sin(lat);
    lat =
      Math.PI / 2 -
      2 *
        Math.atan(
          tVal * Math.pow((1 - e * sinLat) / (1 + e * sinLat), e / 2),
        );
  }
  const lon = theta / n + lon0;
  return [(lon * 180) / Math.PI, (lat * 180) / Math.PI];
}

function isProjectedCoord(coord) {
  if (!Array.isArray(coord) || coord.length < 2) return false;
  const [x, y] = coord;
  return Math.abs(x) > 180 || Math.abs(y) > 90;
}

function reprojectPosition(coord) {
  if (!Array.isArray(coord) || coord.length < 2) return coord;
  if (!isProjectedCoord(coord)) return [coord[0], coord[1]];
  return massachusettsStatePlaneToWgs84(coord[0], coord[1]);
}

function reprojectCoords(coords) {
  if (!Array.isArray(coords) || coords.length === 0) return coords;
  if (typeof coords[0] === "number") return reprojectPosition(coords);
  return coords.map(reprojectCoords);
}

export function reprojectGeometry(geometry) {
  if (!geometry?.type || !geometry.coordinates) return geometry;
  return {
    ...geometry,
    coordinates: reprojectCoords(geometry.coordinates),
  };
}
