import test from "node:test";
import assert from "node:assert/strict";
import {
  SAMPLE_TRACE,
  buildMatchUrl,
  parseMatchResponse,
  validateTrace
} from "../src/matching.js";

test("sample trace is valid and timestamps increase", () => {
  assert.equal(validateTrace(SAMPLE_TRACE), true);
  for (let index = 1; index < SAMPLE_TRACE.length; index += 1) {
    assert.ok(SAMPLE_TRACE[index].timestamp > SAMPLE_TRACE[index - 1].timestamp);
  }
});

test("buildMatchUrl serializes coordinates in longitude,latitude order", () => {
  const url = new URL(buildMatchUrl(SAMPLE_TRACE));
  const coordinatePath = url.pathname.split("/").at(-1);
  assert.match(coordinatePath, /^13\.378150,52\.516480;/);
  assert.equal(url.searchParams.get("geometries"), "geojson");
  assert.equal(url.searchParams.get("overview"), "full");
  assert.equal(url.searchParams.get("radiuses").split(";").length, SAMPLE_TRACE.length);
  assert.equal(url.searchParams.get("timestamps").split(";").length, SAMPLE_TRACE.length);
});

test("validateTrace rejects non-increasing timestamps", () => {
  const invalid = [
    { coordinates: [13, 52], timestamp: 100, radius: 20 },
    { coordinates: [13.1, 52.1], timestamp: 100, radius: 20 }
  ];
  assert.throws(() => validateTrace(invalid), /strictly increasing/);
});

test("validateTrace rejects invalid coordinates", () => {
  const invalid = [
    { coordinates: [181, 52], timestamp: 100, radius: 20 },
    { coordinates: [13.1, 52.1], timestamp: 105, radius: 20 }
  ];
  assert.throws(() => validateTrace(invalid), /invalid coordinates/);
});

test("parseMatchResponse extracts geometry and matched point counts", () => {
  const parsed = parseMatchResponse({
    code: "Ok",
    matchings: [{
      confidence: 0.87,
      geometry: {
        type: "LineString",
        coordinates: [[13.38, 52.516], [13.39, 52.517]]
      }
    }],
    tracepoints: [{}, {}, null]
  });

  assert.equal(parsed.segmentCount, 1);
  assert.equal(parsed.matchedPointCount, 2);
  assert.equal(parsed.unmatchedPointCount, 1);
  assert.equal(parsed.confidence, 0.87);
  assert.deepEqual(parsed.geometries[0], [[13.38, 52.516], [13.39, 52.517]]);
});

test("parseMatchResponse surfaces OSRM matching errors", () => {
  assert.throws(
    () => parseMatchResponse({ code: "NoMatch", message: "No match found" }),
    /No match found/
  );
});
