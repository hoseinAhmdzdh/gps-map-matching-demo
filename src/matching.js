export const OSRM_MATCH_ENDPOINT = "https://router.project-osrm.org/match/v1/driving";

const BASE_TIMESTAMP = 1_735_689_600;

// Synthetic observations loosely follow Unter den Linden in central Berlin.
// Coordinates are [longitude, latitude], as required by GeoJSON and OSRM.
export const SAMPLE_TRACE = [
  { coordinates: [13.37815, 52.51648], timestamp: BASE_TIMESTAMP, radius: 35 },
  { coordinates: [13.38015, 52.51693], timestamp: BASE_TIMESTAMP + 30, radius: 35 },
  { coordinates: [13.38245, 52.51682], timestamp: BASE_TIMESTAMP + 60, radius: 35 },
  { coordinates: [13.38480, 52.51728], timestamp: BASE_TIMESTAMP + 90, radius: 35 },
  { coordinates: [13.38705, 52.51713], timestamp: BASE_TIMESTAMP + 120, radius: 35 },
  { coordinates: [13.38945, 52.51758], timestamp: BASE_TIMESTAMP + 150, radius: 35 },
  { coordinates: [13.39160, 52.51742], timestamp: BASE_TIMESTAMP + 180, radius: 35 },
  { coordinates: [13.39345, 52.51782], timestamp: BASE_TIMESTAMP + 210, radius: 35 }
];

export function validateTrace(trace) {
  if (!Array.isArray(trace) || trace.length < 2) {
    throw new TypeError("A trace must contain at least two observations.");
  }

  for (const [index, point] of trace.entries()) {
    const [longitude, latitude] = point?.coordinates ?? [];
    if (
      !Number.isFinite(longitude) ||
      !Number.isFinite(latitude) ||
      longitude < -180 ||
      longitude > 180 ||
      latitude < -90 ||
      latitude > 90
    ) {
      throw new TypeError(`Observation ${index + 1} has invalid coordinates.`);
    }

    if (!Number.isInteger(point.timestamp) || point.timestamp < 0) {
      throw new TypeError(`Observation ${index + 1} has an invalid timestamp.`);
    }

    if (!Number.isFinite(point.radius) || point.radius <= 0) {
      throw new TypeError(`Observation ${index + 1} has an invalid accuracy radius.`);
    }

    if (index > 0 && point.timestamp <= trace[index - 1].timestamp) {
      throw new TypeError("Observation timestamps must be strictly increasing.");
    }
  }

  return true;
}

export function buildMatchUrl(trace, endpoint = OSRM_MATCH_ENDPOINT) {
  validateTrace(trace);

  const coordinates = trace
    .map(({ coordinates: [longitude, latitude] }) => (
      `${longitude.toFixed(6)},${latitude.toFixed(6)}`
    ))
    .join(";");

  const params = new URLSearchParams({
    geometries: "geojson",
    overview: "full",
    steps: "false",
    tidy: "true",
    radiuses: trace.map(({ radius }) => radius).join(";"),
    timestamps: trace.map(({ timestamp }) => timestamp).join(";")
  });

  return `${endpoint}/${coordinates}?${params.toString()}`;
}

export function parseMatchResponse(payload) {
  if (!payload || payload.code !== "Ok" || !Array.isArray(payload.matchings)) {
    const detail = payload?.message || payload?.code || "Unexpected response";
    throw new Error(`OSRM could not match this trace: ${detail}`);
  }

  const geometries = payload.matchings
    .map((matching) => matching?.geometry?.coordinates)
    .filter((coordinates) => (
      Array.isArray(coordinates) &&
      coordinates.length >= 2 &&
      coordinates.every((pair) => (
        Array.isArray(pair) &&
        pair.length >= 2 &&
        Number.isFinite(pair[0]) &&
        Number.isFinite(pair[1])
      ))
    ));

  if (geometries.length === 0) {
    throw new Error("OSRM returned no usable matched geometry for this trace.");
  }

  const tracepoints = Array.isArray(payload.tracepoints) ? payload.tracepoints : [];
  const matchedPointCount = tracepoints.filter(Boolean).length;
  const confidences = payload.matchings
    .map(({ confidence }) => confidence)
    .filter((value) => Number.isFinite(value));

  const confidence = confidences.length
    ? confidences.reduce((sum, value) => sum + value, 0) / confidences.length
    : null;

  return {
    geometries,
    matchedPointCount,
    unmatchedPointCount: tracepoints.length - matchedPointCount,
    segmentCount: geometries.length,
    confidence
  };
}
