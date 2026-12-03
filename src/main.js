import {
  SAMPLE_TRACE,
  buildMatchUrl,
  parseMatchResponse
} from "./matching.js";

const map = L.map("map", { zoomControl: true }).setView([52.5172, 13.3862], 15);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}).addTo(map);

const rawCoordinates = SAMPLE_TRACE.map(({ coordinates: [longitude, latitude] }) => [
  latitude,
  longitude
]);

const rawLine = L.polyline(rawCoordinates, {
  color: "#e58b48",
  weight: 3,
  opacity: 0.8,
  dashArray: "5 7"
}).addTo(map);

const rawMarkers = SAMPLE_TRACE.map(({ coordinates: [longitude, latitude] }, index) => (
  L.circleMarker([latitude, longitude], {
    radius: 5,
    color: "#8b451f",
    weight: 1.5,
    fillColor: "#f5a66b",
    fillOpacity: 1
  }).bindTooltip(`Raw observation ${index + 1}`)
    .addTo(map)
));

const matchedLayer = L.featureGroup().addTo(map);
map.fitBounds(rawLine.getBounds(), { padding: [28, 28] });

const runButton = document.querySelector("#run-match");
const statusPill = document.querySelector("#status-pill");
const statusMessage = document.querySelector("#status-message");
const matchedCount = document.querySelector("#matched-count");
const confidence = document.querySelector("#confidence");
const segmentCount = document.querySelector("#segment-count");

document.querySelector("#observation-count").textContent = SAMPLE_TRACE.length;

function setStatus(state, message) {
  statusPill.className = `status-pill ${state}`;
  statusPill.textContent = state.toUpperCase();
  statusMessage.textContent = message;
}

function renderMatching(result) {
  matchedLayer.clearLayers();

  for (const geometry of result.geometries) {
    const latLngs = geometry.map(([longitude, latitude]) => [latitude, longitude]);
    L.polyline(latLngs, {
      color: "#4b8fd8",
      weight: 5,
      opacity: 0.95
    }).addTo(matchedLayer);
  }

  matchedCount.textContent = `${result.matchedPointCount}/${SAMPLE_TRACE.length}`;
  confidence.textContent = result.confidence === null
    ? "N/A"
    : `${Math.round(result.confidence * 100)}%`;
  segmentCount.textContent = result.segmentCount;

  const unmatchedMessage = result.unmatchedPointCount > 0
    ? ` ${result.unmatchedPointCount} observation(s) were not assigned to a matching.`
    : "";
  setStatus("success", `OSRM returned ${result.segmentCount} matched segment(s).${unmatchedMessage}`);

  const layers = [rawLine, ...rawMarkers, matchedLayer];
  const visibleLayers = L.featureGroup(layers);
  map.fitBounds(visibleLayers.getBounds(), { padding: [28, 28] });
}

async function runMatching() {
  runButton.disabled = true;
  runButton.textContent = "Matching…";
  setStatus("loading", "Sending the synthetic trace to the OSRM Match service…");

  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15_000);

    let response;
    try {
      response = await fetch(buildMatchUrl(SAMPLE_TRACE), {
        headers: { Accept: "application/json" },
        signal: controller.signal
      });
    } finally {
      window.clearTimeout(timeout);
    }

    if (!response.ok) {
      throw new Error(`OSRM request failed with HTTP ${response.status}.`);
    }

    const payload = await response.json();
    renderMatching(parseMatchResponse(payload));
  } catch (error) {
    const message = error.name === "AbortError"
      ? "The request timed out. The public OSRM demo service may be busy."
      : error.message || "An unexpected error occurred.";
    setStatus("error", message);
    matchedCount.textContent = "—";
    confidence.textContent = "—";
    segmentCount.textContent = "—";
  } finally {
    runButton.disabled = false;
    runButton.innerHTML = '<span aria-hidden="true">↗</span> Run map matching';
  }
}

runButton.addEventListener("click", runMatching);
