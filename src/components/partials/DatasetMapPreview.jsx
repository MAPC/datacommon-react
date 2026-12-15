import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import PropTypes from "prop-types";
import { useDispatch, useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import mapboxgl from "mapbox-gl";
import MoonLoader from "react-spinners/MoonLoader";
import "mapbox-gl/dist/mapbox-gl.css";

import { MAP_CONFIG } from "../../constants/mapConfig";
import {
  DEFAULT_MAP_COLOR_SCHEME,
  MAP_COLOR_SCHEMES,
  MAP_VIEW_GEOGRAPHY_TYPES,
  buildChoroplethScale,
  buildMapGeographyKeySet,
  buildValueByGeography,
  buildValueByGeographyFromFeatures,
  featureMatchesMapColumnFilters,
  enrichBoundariesWithValues,
  fetchDatasetGeometry,
  fetchGisBoundaryLayer,
  fetchNativeBoundaryGeojson,
  filterRowsForMapPreview, 
  filterRowsByMapDimensions,
  detectMapExtraDimensions,
  areMapDimensionsSelected,
  formatMapValue,
  getColumnHeaderLabel,
  getColumnUnit,
  getMarginColumnForBase,
  getMappableColumns,
  isBoundariesCategory,
  adaptMunicipalBoundaryGeojson,
  mergeMunicipalBoundaryAttributes,
  resolveMapGeographyColumn,
  supportsTabularGeojsonExport,
  fetchMapcMunicipalityPolygons,
  fetchMassgisDistrictOverlay,
  buildMapcRegionIndex,
  dissolvedOutline,
  filterGeojsonByGeographicFrame,
  filterLegendToDrawnFeatures,
  filterMunicipalitiesById,
  municipalityFrameValue,
  municipalityIdFromFrame,
  subregionFrameValue,
  subregionIdFromFrame,
  getMapVariableKind,
  hideShadowsForCapture,
  parseCodedCategoryLabels,
  parsePairedCategoryNameLabels,
} from "../../utils/datasetMapPreview";
import { normalizeGeographicFrame } from "../../utils/datasetViewShareQuery";
import { fetchSubregionData, selectSubregionData, selectSubregionLoading } from "../../reducers/subregionSlice";
import { ExportLoadingMask, useExportFileDownload } from "./ExportLoadingMask";
import axios from "axios";
import html2canvas from "html2canvas";

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_API_TOKEN;

const SOURCE_ID = "dataset-map-preview";
const FILL_LAYER_ID = "dataset-map-preview-fill";
const LINE_LAYER_ID = "dataset-map-preview-line";
const SELECTED_FILL_LAYER_ID = "dataset-map-preview-selected-fill";
const SELECTED_LINE_LAYER_ID = "dataset-map-preview-selected";
const CIRCLE_LAYER_ID = "dataset-map-preview-circle";
const SELECTED_CIRCLE_LAYER_ID = "dataset-map-preview-circle-selected";
const MUNI_SOURCE_ID = "dataset-map-preview-muni";
const MUNI_LINE_LAYER_ID = "dataset-map-preview-muni-line";
const HOUSE_SOURCE_ID = "dataset-map-preview-house";
const HOUSE_LINE_LAYER_ID = "dataset-map-preview-house-line";
const SENATE_SOURCE_ID = "dataset-map-preview-senate";
const SENATE_LINE_LAYER_ID = "dataset-map-preview-senate-line";
const MAPC_SOURCE_ID = "dataset-map-preview-mapc";
const MAPC_LINE_LAYER_ID = "dataset-map-preview-mapc-line";
const SUBREGION_SOURCE_ID = "dataset-map-preview-subregion";
const SUBREGION_LINE_LAYER_ID = "dataset-map-preview-subregion-line";
const EMPTY_FC = { type: "FeatureCollection", features: [] };

const GEOGRAPHIC_FRAME = {
  massachusetts: "massachusetts",
  mapc: "mapc",
  municipality: "municipality",
};

const MAPC_REGION_MUNI_ID = "352";

/** Bounds for the MAPC region in Massachusetts */
const MAPC_REGION_BOUNDS = [
  [-71.6606345781778, 42.0024105200978],
  [-70.7113301211872, 42.7128927511039],
];

function extendBoundsFromCoords(bounds, coords, state) {
  if (!Array.isArray(coords) || !coords.length) return;
  if (typeof coords[0] === "number") {
    if (Number.isFinite(coords[0]) && Number.isFinite(coords[1])) {
      bounds.extend([coords[0], coords[1]]);
      state.hasCoord = true;
    }
    return;
  }
  coords.forEach((item) => extendBoundsFromCoords(bounds, item, state));
}

function boundsFromGeojson(geojson) {
  const features = geojson?.type === "Feature" ? [geojson] : geojson?.features || [];
  if (!features.length) return null;
  const bounds = new mapboxgl.LngLatBounds();
  const state = { hasCoord: false };
  features.forEach((feature) => extendBoundsFromCoords(bounds, feature?.geometry?.coordinates, state));
  return state.hasCoord && !bounds.isEmpty() ? bounds : null;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function geographyEntityLabel(geographyType, { plural = false } = {}) {
  switch (geographyType) {
    case MAP_VIEW_GEOGRAPHY_TYPES.census_tracts:
      return plural ? "census tracts" : "census tract";
    case MAP_VIEW_GEOGRAPHY_TYPES.boundary:
      return plural ? "features" : "feature";
    default:
      return plural ? "municipalities" : "municipality";
  }
}

function formatLegendFilterLine(items = []) {
  return items
    .map((item) => String(item?.value ?? "").trim())
    .filter(Boolean)
    .join(", ");
}

const tabularFilterExcludedMessage = "This area is excluded by the current filters.";

function isMapFilterExcluded(props) {
  const flag = props?.__mapFilterExcluded;
  return flag === true || flag === "true";
}

function buildFeatureDetails(props, {
  mapYear,
  geographyType,
  geometryJoinKey,
  marginColumn,
  extraDimensionLabels = [],
} = {}) {
  if (!props) return null;
  const filterExcluded = isMapFilterExcluded(props);
  const rawValue = filterExcluded ? null : props.__mapValue;
  const value =
    rawValue == null || rawValue === ""
      ? null
      : typeof rawValue === "number" && Number.isFinite(rawValue)
        ? rawValue
        : rawValue;

  const municipalName = props.municipal || props.town || props.NAME || null;
  const formattedMunicipalName = municipalName
    ? String(municipalName)
        .toLowerCase()
        .replace(/\b\w/g, (s) => s.toUpperCase())
    : null;

  const joinKey = String(props.__joinKey || geometryJoinKey || "").toLowerCase();
  const isMunicipal =
    geographyType === MAP_VIEW_GEOGRAPHY_TYPES.municipal ||
    (geographyType !== MAP_VIEW_GEOGRAPHY_TYPES.census_tracts &&
      (joinKey === "muni_id" || joinKey === "municipal" || props.muni_id != null) &&
      geographyType !== MAP_VIEW_GEOGRAPHY_TYPES.school_districts &&
      geographyType !== MAP_VIEW_GEOGRAPHY_TYPES.schools);

  const censusTractLabel =
    geographyType === MAP_VIEW_GEOGRAPHY_TYPES.census_tracts
      ? props.__mapLabel || props.ct20_id || props.ct10_id || props.geoid || props.GEOID
      : null;

  const label =
    (censusTractLabel != null && censusTractLabel !== "" ? String(censusTractLabel) : null) ||
    (isMunicipal && formattedMunicipalName) ||
    props.__mapLabel ||
    formattedMunicipalName ||
    "Area";

  let tractBoundary = null;
  if (geographyType === MAP_VIEW_GEOGRAPHY_TYPES.census_tracts) {
    if (joinKey === "ct20_id" || (props.ct20_id && !props.ct10_id)) {
      tractBoundary = "2020 Census tracts";
    } else if (joinKey === "ct10_id" || (props.ct10_id && !props.ct20_id)) {
      tractBoundary = "2010 Census tracts";
    } else if (props.ct20_id) {
      tractBoundary = "2020 Census tracts";
    } else if (props.ct10_id) {
      tractBoundary = "2010 Census tracts";
    }
  }

  let marginOfError = null;
  if (marginColumn && !filterExcluded) {
    const rawMoe =
      props.__mapMoe ??
      props[marginColumn] ??
      Object.entries(props).find(([key]) => key.toLowerCase() === marginColumn.toLowerCase())?.[1];
    const moeNum = rawMoe == null || rawMoe === "" ? null : Number(rawMoe);
    marginOfError = Number.isFinite(moeNum) ? moeNum : null;
  }

  return {
    label,
    value,
    marginOfError,
    year: mapYear != null ? String(mapYear) : null,
    tractBoundary,
    extraDimensionLabels,
    filterExcluded,
  };
}

function buildRankingRows(features, { geographyType, geometryJoinKey, marginColumn } = {}) {
  const rows = [];
  (features || []).forEach((feature) => {
    const details = buildFeatureDetails(feature.properties, {
      geographyType,
      geometryJoinKey,
      marginColumn,
    });
    if (!details || details.value == null || details.value === "") return;
    const key = String(feature.properties?.__mapKey ?? "");
    if (!key) return;
    rows.push({
      key,
      label: details.label,
      value: details.value,
      marginOfError: details.marginOfError,
    });
  });
  rows.sort((a, b) => compareRankingRows(a, b, "value", "desc"));
  return rows;
}

const RANKING_SORT_DEFAULT = { column: "value", direction: "desc" };

function compareRankingRows(a, b, column, direction) {
  const dir = direction === "asc" ? 1 : -1;
  if (column === "label") {
    const byLabel = String(a.label).localeCompare(String(b.label), undefined, {
      numeric: true,
      sensitivity: "base",
    });
    return byLabel * dir;
  }

  const aValue = a[column];
  const bValue = b[column];
  const aMissing = aValue == null || aValue === "";
  const bMissing = bValue == null || bValue === "";
  if (aMissing || bMissing) {
    if (aMissing && bMissing) {
      return String(a.label).localeCompare(String(b.label), undefined, { numeric: true, sensitivity: "base" });
    }
    return aMissing ? 1 : -1;
  }
  if (aValue !== bValue) {
    if (typeof aValue === "number" && typeof bValue === "number" && Number.isFinite(aValue) && Number.isFinite(bValue)) {
      return (aValue - bValue) * dir;
    }
    return String(aValue).localeCompare(String(bValue), undefined, { numeric: true, sensitivity: "base" }) * dir;
  }
  return String(a.label).localeCompare(String(b.label), undefined, { numeric: true, sensitivity: "base" });
}

function RankingSortHeader({ column, label, sort, onSort }) {
  const isSorted = sort.column === column;
  const ariaSort = !isSorted ? "none" : sort.direction === "asc" ? "ascending" : "descending";
  return (
    <th scope="col" aria-sort={ariaSort}>
      <button
        type="button"
        className="dataset-map-preview__ranking-sort"
        onClick={() => onSort(column)}
      >
        <span>{label}</span>
        <span
          className={`dataset-map-preview__ranking-sort-icon${isSorted ? " is-active" : ""}`}
          aria-hidden="true"
        >
          {isSorted && sort.direction === "asc" ? "▲" : "▼"}
        </span>
      </button>
    </th>
  );
}

function featureDetailsToPopupHtml(details, {
  geographyType,
  activeVariableLabel,
  activeVariableUnit,
  mapValueKind = "quantitative",
  categoryLabels = null,
} = {}) {
  if (!details) return "";
  const placeLabel = geographyEntityLabel(geographyType).replace(/^./, (s) => s.toUpperCase());
  const valueText = formatMapValue(details.value, activeVariableUnit, { kind: mapValueKind, categoryLabels });
  const moeText =
    details.marginOfError != null
      ? ` ± ${formatMapValue(details.marginOfError, activeVariableUnit)}`
      : "";

  const rows = [
    `<div class="dataset-map-preview__hover-tooltip-row"><strong>${escapeHtml(placeLabel)}</strong> <span>${escapeHtml(details.label)}</span></div>`,
  ];
  if (details.year) {
    rows.push(
      `<div class="dataset-map-preview__hover-tooltip-row"><strong>Year</strong> <span>${escapeHtml(details.year)}</span></div>`,
    );
  }
  if (details.tractBoundary) {
    rows.push(
      `<div class="dataset-map-preview__hover-tooltip-row"><strong>Boundary</strong> <span>${escapeHtml(details.tractBoundary)}</span></div>`,
    );
  }
  (details.extraDimensionLabels || []).forEach((item) => {
    rows.push(
      `<div class="dataset-map-preview__hover-tooltip-row dataset-map-preview__hover-tooltip-row--stacked"><strong>${escapeHtml(item.label)}</strong><span>${escapeHtml(item.value)}</span></div>`,
    );
  });
  if (details.filterExcluded) {
    rows.push(
      `<div class="dataset-map-preview__hover-tooltip-row"><span>${escapeHtml(tabularFilterExcludedMessage)}</span></div>`,
    );
  } else if (activeVariableLabel) {
    rows.push(
      `<div class="dataset-map-preview__hover-tooltip-row dataset-map-preview__hover-tooltip-row--metric"><strong>${escapeHtml(activeVariableLabel)}</strong> <span>${escapeHtml(valueText)}${escapeHtml(moeText)}</span></div>`,
    );
  }
  return `<div class="dataset-map-preview__hover-tooltip">${rows.join("")}</div>`;
}

function polygonGeometryFilter() {
  return ["match", ["geometry-type"], ["Polygon", "MultiPolygon"], true, false];
}

function visibleChoroplethFilter(geometryFilter) {
  return [
    "all",
    geometryFilter,
    ["!=", ["to-boolean", ["get", "__mapFilterHidden"]], true],
    ["!=", ["to-boolean", ["get", "__mapAwaitingDimension"]], true],
  ];
}

function selectedKeyFilter(selectedFeatureKey) {
  return selectedFeatureKey != null && selectedFeatureKey !== ""
    ? ["==", ["to-string", ["get", "__mapKey"]], String(selectedFeatureKey)]
    : ["==", ["get", "__mapKey"], "__none__"];
}

function hasDistrictPolygons(geojson, layerKey) {
  const feature = geojson?.features?.[0];
  const geomType = feature?.geometry?.type || "";
  if (!/Polygon$/.test(geomType)) return false;
  const props = feature.properties || {};
  return layerKey === "house"
    ? Boolean(props.REP_DIST || props.DIST_CODE)
    : Boolean(props.SEN_DIST);
}

function syncMapLayerOrder(map) {
  if (!map) return;
  // Bottom → top: fill, outlines, boundary overlays, selected fill/outline.
  [
    FILL_LAYER_ID,
    LINE_LAYER_ID,
    CIRCLE_LAYER_ID,
    MUNI_LINE_LAYER_ID,
    HOUSE_LINE_LAYER_ID,
    SENATE_LINE_LAYER_ID,
    MAPC_LINE_LAYER_ID,
    SUBREGION_LINE_LAYER_ID,
    SELECTED_FILL_LAYER_ID,
    SELECTED_LINE_LAYER_ID,
    SELECTED_CIRCLE_LAYER_ID,
  ].forEach((layerId) => {
    if (map.getLayer(layerId)) map.moveLayer(layerId);
  });
}

function DatasetMapPreview({
  rows = [],
  columnKeys = [],
  queryYearColumn = "",
  selectedYears = [],
  geographyColumn: geographyColumnProp = null,
  selectedGeographies = [],
  availableGeographies = [],
  columnFilters = [],
  filterJoinType = "AND",
  geographyType = null,
  mapVariable = null,
  onMapVariableChange,
  geographicFrame: geographicFrameProp = GEOGRAPHIC_FRAME.mapc,
  onGeographicFrameChange,
  mapDimensionSelections = null,
  onMapDimensionSelectionsChange,
  menu1 = null,
  title = "",
  source = "",
  datasetId = null,
  database = "ds",
  schema = "tabular",
  table = "",
  sidePanelsHost = null,
  mapOnly = false,
  colorScheme = DEFAULT_MAP_COLOR_SCHEME,
  onColorSchemeChange,
}) {
  const location = useLocation();
  const isEmbedView = new URLSearchParams(location.search).get("embed") === "1";
  const dispatch = useDispatch();
  const municipalGeojson = useSelector((state) => state.municipality.geojson);
  const subregionData = useSelector(selectSubregionData);
  const subregionsLoading = useSelector(selectSubregionLoading);
  const mapContainerRef = useRef(null);
  const [mapContainerNode, setMapContainerNode] = useState(null);
  const attachMapContainer = useCallback((node) => {
    mapContainerRef.current = node;
    setMapContainerNode(node);
  }, []);
  const mapRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const [apiBoundaryGeojson, setApiBoundaryGeojson] = useState(null);
  const [geometryJoinKey, setGeometryJoinKey] = useState(null);
  const [geometryYear, setGeometryYear] = useState(null);
  const [boundariesError, setBoundariesError] = useState("");
  const [boundariesLoading, setBoundariesLoading] = useState(false);
  const [overlaysLoading, setOverlaysLoading] = useState(true);
  const [showMunicipalLayer, setShowMunicipalLayer] = useState(geographyType !== 'municipal');
  const [showMapcRegionLayer, setShowMapcRegionLayer] = useState(false);
  const [showHouseDistricts, setShowHouseDistricts] = useState(false);
  const [showSenateDistricts, setShowSenateDistricts] = useState(false);
  const [geographicFrame, setGeographicFrameState] = useState(
    normalizeGeographicFrame(geographicFrameProp) || GEOGRAPHIC_FRAME.mapc,
  );
  const [choosingMunicipality, setChoosingMunicipality] = useState(
    Boolean(municipalityIdFromFrame(geographicFrameProp)),
  );
  const [muniOverlayGeojson, setMuniOverlayGeojson] = useState(EMPTY_FC);
  const [mapcOverlayGeojson, setMapcOverlayGeojson] = useState(EMPTY_FC);
  const [mapcMunicipalityGeojson, setMapcMunicipalityGeojson] = useState(EMPTY_FC);
  const [houseDistricts, setHouseDistricts] = useState(EMPTY_FC);
  const [senateDistricts, setSenateDistricts] = useState(EMPTY_FC);
  const [houseDistrictsLoading, setHouseDistrictsLoading] = useState(false);
  const [senateDistrictsLoading, setSenateDistrictsLoading] = useState(false);
  const [boundariesMenuOpen, setBoundariesMenuOpen] = useState(false);
  const houseDistrictsRef = useRef(houseDistricts);
  const senateDistrictsRef = useRef(senateDistricts);
  houseDistrictsRef.current = houseDistricts;
  senateDistrictsRef.current = senateDistricts;
  const didFitGeographicFrameRef = useRef(false);
  const [selectedFeatureKey, setSelectedFeatureKey] = useState(null);
  const [muniForSelectedCt, setMuniForSelectedCt] = useState(null);
  const [loadingMuniForCt, setLoadingMuniForCt] = useState(false);
  const [dimensionSelections, setDimensionSelections] = useState(
    mapDimensionSelections && typeof mapDimensionSelections === "object" ? mapDimensionSelections : {},
  );
  // Shared stories update these props after the map is already open.
  useEffect(() => {
    const nextFrame = normalizeGeographicFrame(geographicFrameProp);
    if (!nextFrame) return;
    setGeographicFrameState((current) => (current === nextFrame ? current : nextFrame));
    setChoosingMunicipality(Boolean(municipalityIdFromFrame(nextFrame)));
  }, [geographicFrameProp]);
  useEffect(() => {
    if (!Object.keys(subregionData || {}).length && !subregionsLoading) {
      dispatch(fetchSubregionData());
    }
    // Fetch once on mount; a failed request should not retry in a loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const next = mapDimensionSelections && typeof mapDimensionSelections === "object"
      ? mapDimensionSelections
      : {};
    setDimensionSelections((prev) => {
      const prevKeys = Object.keys(prev || {});
      const nextKeys = Object.keys(next);
      if (
        prevKeys.length === nextKeys.length
        && nextKeys.every((key) => prev[key] === next[key])
      ) {
        return prev;
      }
      return { ...next };
    });
  }, [mapDimensionSelections]);
  const hoverPopupRef = useRef(null);
  const { isExporting, exportError, runExportDownload, clearExportError } = useExportFileDownload();

  const filteredRows = useMemo(
    () =>
      filterRowsForMapPreview({
        rows,
        queryYearColumn,
        selectedYears,
        geographyColumn: geographyColumnProp,
        selectedGeographies,
        availableGeographies,
        columnFilters,
        filterJoinType,
      }),
    [
      rows,
      queryYearColumn,
      selectedYears,
      geographyColumnProp,
      selectedGeographies,
      availableGeographies,
      columnFilters,
      filterJoinType,
    ],
  );

  // Join key for choropleth (muni_id / tract id). Do not reuse geographyColumnProp —
  // that is the tabular filter column (municipal / muni_name).
  const geographyColumn = useMemo(
    () =>
      resolveMapGeographyColumn(
        filteredRows[0] ||
          apiBoundaryGeojson?.features?.[0]?.properties ||
          rows[0],
        geographyType,
        geometryJoinKey || null,
      ),
    [filteredRows, rows, geographyType, geometryJoinKey, apiBoundaryGeojson],
  );

  const extraDimensions = useMemo(() => {
    if (isBoundariesCategory(menu1) || geographyType === MAP_VIEW_GEOGRAPHY_TYPES.boundary) {
      return { hasDuplicates: false, dimensions: [] };
    }
    return detectMapExtraDimensions({
      rows,
      geographyColumn,
      yearColumn: queryYearColumn,
      columnKeys,
      tableName: table,
    });
  }, [rows, geographyColumn, queryYearColumn, columnKeys, table, menu1, geographyType]);

  const extraDimensionNames = useMemo(
    () => new Set(extraDimensions.dimensions.map((dimension) => dimension.name)),
    [extraDimensions],
  );

  const mappableColumns = useMemo(() => {
    // Prefer geometry-joined properties when the 15k table preview is missing this year.
    const geometryRows =
      apiBoundaryGeojson?.features?.map((feature) => feature.properties).filter(Boolean) || [];
    const sampleRows = filteredRows.length ? filteredRows : geometryRows.length ? geometryRows : rows;
    return getMappableColumns(columnKeys, sampleRows, geographyColumn, queryYearColumn, table).filter(
      (col) => !extraDimensionNames.has(col.name),
    );
  }, [columnKeys, filteredRows, rows, apiBoundaryGeojson, geographyColumn, queryYearColumn, extraDimensionNames, table]);

  const activeVariable =
    mapVariable && mappableColumns.some((col) => col.name === mapVariable)
      ? mapVariable
      : mappableColumns[0]?.name || null;
  const activeVariableLabel =
    getColumnHeaderLabel(columnKeys, activeVariable) ||
    mappableColumns.find((col) => col.name === activeVariable)?.label ||
    activeVariable ||
    "";

  const activeVariableUnit = useMemo(() => {
    const column =
      columnKeys.find((col) => col.name === activeVariable) ||
      mappableColumns.find((col) => col.name === activeVariable);
    return getColumnUnit(column);
  }, [activeVariable, columnKeys, mappableColumns]);

  const marginColumn = useMemo(
    () => getMarginColumnForBase(columnKeys, activeVariable),
    [columnKeys, activeVariable],
  );

  useEffect(() => {
    if (!activeVariable) return;
    if (mapVariable !== activeVariable) {
      onMapVariableChange?.(activeVariable);
    }
  }, [activeVariable, mapVariable, onMapVariableChange]);

  const mapYear = selectedYears?.[0] ?? null;
  const extraDimensionKey = extraDimensions.dimensions.map((dimension) => dimension.name).join("|");

  useEffect(() => {
    if (!extraDimensions.dimensions.length) return;
    setDimensionSelections((prev) => {
      const next = {};
      extraDimensions.dimensions.forEach((dimension) => {
        const current = prev[dimension.name];
        if (current == null || String(current) === "") return;
        const allowed = (dimension.values || []).some((value) => String(value) === String(current));
        if (allowed) next[dimension.name] = String(current);
      });
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(next);
      if (prevKeys.length === nextKeys.length && nextKeys.every((key) => prev[key] === next[key])) {
        return prev;
      }
      return next;
    });
  }, [extraDimensionKey, table, extraDimensions]);

  useEffect(() => {
    onGeographicFrameChange?.(geographicFrame);
  }, [geographicFrame, onGeographicFrameChange]);

  useEffect(() => {
    onMapDimensionSelectionsChange?.(dimensionSelections);
  }, [dimensionSelections, onMapDimensionSelectionsChange]);

  const needsDimensionPicker = extraDimensions.hasDuplicates && extraDimensions.dimensions.length > 0;
  const dimensionsReady = areMapDimensionsSelected(extraDimensions.dimensions, dimensionSelections);

  const extraDimensionLabels = useMemo(() => {
    if (!needsDimensionPicker || !dimensionsReady) return [];
    return extraDimensions.dimensions.map((dimension) => ({
      label: getColumnHeaderLabel(columnKeys, dimension.name),
      value: String(dimensionSelections[dimension.name] ?? ""),
    }));
  }, [needsDimensionPicker, dimensionsReady, extraDimensions.dimensions, dimensionSelections, columnKeys]);

  const choroplethRows = useMemo(() => {
    if (!needsDimensionPicker) return filteredRows;
    if (!dimensionsReady) return [];
    return filterRowsByMapDimensions(filteredRows, dimensionSelections);
  }, [needsDimensionPicker, dimensionsReady, filteredRows, dimensionSelections]);

  useEffect(() => {
    let cancelled = false;

    const loadOverlays = async () => {
      setOverlaysLoading(true);
      try {
        // Load independently so one failure (e.g. unauthorized MAPC table) does not block both.
        // MAPC clip/outline only. Municipal GIS polygons are fetched when that overlay is turned on.
        const [mapcResult, mapcMuniResult] = await Promise.allSettled([
          fetchGisBoundaryLayer("mapcRegion"),
          fetchMapcMunicipalityPolygons(),
        ]);
        if (cancelled) return;
        if (mapcResult.status === "fulfilled") {
          setMapcOverlayGeojson(mapcResult.value);
        } else {
          console.error("Failed to load MAPC region overlay boundaries:", mapcResult.reason);
        }
        if (mapcMuniResult.status === "fulfilled") {
          setMapcMunicipalityGeojson(mapcMuniResult.value);
        } else {
          console.error("Failed to load MAPC municipality polygons:", mapcMuniResult.reason);
        }
      } finally {
        if (!cancelled) {
          setOverlaysLoading(false);
        }
      }
    };

    loadOverlays();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!showMunicipalLayer) return undefined;
    if (muniOverlayGeojson?.features?.length) return undefined;
    let cancelled = false;
    fetchGisBoundaryLayer("municipal")
      .then((fc) => {
        if (!cancelled) setMuniOverlayGeojson(fc);
      })
      .catch((err) => {
        console.error("Failed to load municipal overlay boundaries:", err);
      });
    return () => {
      cancelled = true;
    };
  }, [showMunicipalLayer, muniOverlayGeojson]);

  useEffect(() => {
    if (!showHouseDistricts) {
      setHouseDistrictsLoading(false);
      return undefined;
    }
    if (hasDistrictPolygons(houseDistrictsRef.current, "house")) {
      setHouseDistrictsLoading(false);
      return undefined;
    }
    let cancelled = false;
    setHouseDistrictsLoading(true);
    fetchMassgisDistrictOverlay("house")
      .then((fc) => {
        if (!cancelled) setHouseDistricts(fc);
      })
      .catch((err) => {
        console.error("Failed to load MA House district overlay:", err);
      })
      .finally(() => {
        if (!cancelled) setHouseDistrictsLoading(false);
      });
    return () => {
      cancelled = true;
      setHouseDistrictsLoading(false);
    };
  }, [showHouseDistricts]);

  useEffect(() => {
    if (!showSenateDistricts) {
      setSenateDistrictsLoading(false);
      return undefined;
    }
    if (hasDistrictPolygons(senateDistrictsRef.current, "senate")) {
      setSenateDistrictsLoading(false);
      return undefined;
    }
    let cancelled = false;
    setSenateDistrictsLoading(true);
    fetchMassgisDistrictOverlay("senate")
      .then((fc) => {
        if (!cancelled) setSenateDistricts(fc);
      })
      .catch((err) => {
        console.error("Failed to load MA Senate district overlay:", err);
      })
      .finally(() => {
        if (!cancelled) setSenateDistrictsLoading(false);
      });
    return () => {
      cancelled = true;
      setSenateDistrictsLoading(false);
    };
  }, [showSenateDistricts]);

  const isBoundaryLoading = boundariesLoading;
  // Boundaries category tables already have polygons in `shape` — no geometry-API join.
  const isBoundariesDataset = isBoundariesCategory(menu1);
  const shapeAttributeColumns = useMemo(
    () => (columnKeys || []).map((col) => col?.name).filter(Boolean),
    [columnKeys],
  );
  const boundaryLayerLabel = title || "Boundaries";

  useEffect(() => {
    const isMunicipalTable =
      geographyType === MAP_VIEW_GEOGRAPHY_TYPES.municipal && !isBoundariesDataset;
    const hasMunicipalFallback = Boolean(isMunicipalTable && municipalGeojson?.features?.length);
    // Map year is single-select: fetch that year's rows already joined to polygons.
    // Skip the Geometry API only for municipal tables with no year (static town polygons).
    const usesGeometryApi =
      !isBoundariesDataset &&
      (geographyType === MAP_VIEW_GEOGRAPHY_TYPES.census_tracts ||
        (isMunicipalTable && (needsDimensionPicker || (queryYearColumn && mapYear != null))));

    if (!usesGeometryApi && !isBoundariesDataset) {
      setApiBoundaryGeojson(null);
      setGeometryJoinKey(hasMunicipalFallback ? "muni_id" : null);
      setGeometryYear(hasMunicipalFallback ? mapYear : null);
      setBoundariesError("");
      setBoundariesLoading(false);
      return undefined;
    }

    if (!table) {
      setBoundariesError("Missing table name for geometry request");
      return undefined;
    }

    let cancelled = false;
    setGeometryJoinKey((current) => current || (hasMunicipalFallback ? "muni_id" : current));
    setBoundariesLoading(true);
    setBoundariesError("");

    const loadBoundaries = async () => {
      try {
        let result;
        if (table === "ma_municipalities" && municipalGeojson?.features?.length) {
          // Static Redux polygons are already WGS84 — avoid a multi‑MB ST_AsText round-trip.
          result = {
            featureCollection: adaptMunicipalBoundaryGeojson(municipalGeojson),
            joinKey: "muni_id",
            boundaryLabel: boundaryLayerLabel,
          };
        } else if (isBoundariesDataset) {
          // Load this table’s own `shape` column.
          result = await fetchNativeBoundaryGeojson({
            database,
            schema,
            table,
            columnNames: shapeAttributeColumns,
            boundaryLabel: boundaryLayerLabel,
          });
        } else {
          const years = mapYear != null ? [mapYear] : [];
          result = await fetchDatasetGeometry({
            database,
            schema,
            table,
            years,
            yearColumn: queryYearColumn || null,
          });
        }
        if (cancelled) return;
        setApiBoundaryGeojson(result.featureCollection);
        setGeometryJoinKey(result.joinKey);
        setGeometryYear(mapYear);
        setBoundariesLoading(false);
      } catch (primaryError) {
        if (cancelled) return;
        if (!hasMunicipalFallback) {
          setApiBoundaryGeojson(null);
          setGeometryJoinKey(null);
          setGeometryYear(null);
        }
        if (geographyType === MAP_VIEW_GEOGRAPHY_TYPES.municipal && !isBoundariesDataset) {
          setBoundariesError(
            primaryError?.message
              ? `Geometry API unavailable (${primaryError.message}); using fallback boundaries`
              : "Geometry API unavailable; using fallback boundaries",
          );
        } else {
          setBoundariesError(
            primaryError?.message || "Unable to load map boundaries",
          );
        }
        setBoundariesLoading(false);
      }
    };

    loadBoundaries();

    return () => {
      cancelled = true;
    };
  }, [
    geographyType,
    database,
    schema,
    table,
    mapYear,
    queryYearColumn,
    municipalGeojson,
    isBoundariesDataset,
    shapeAttributeColumns,
    boundaryLayerLabel,
    needsDimensionPicker,
  ]);

  const massachusettsMunicipalityGeojson = useMemo(
    () => adaptMunicipalBoundaryGeojson(municipalGeojson),
    [municipalGeojson],
  );

  const baseGeojson = useMemo(() => {
    if (geographyType === MAP_VIEW_GEOGRAPHY_TYPES.municipal) {
      return mergeMunicipalBoundaryAttributes(
        massachusettsMunicipalityGeojson,
        apiBoundaryGeojson,
      );
    }
    return apiBoundaryGeojson;
  }, [apiBoundaryGeojson, geographyType, massachusettsMunicipalityGeojson]);

  const mapcRegionIndex = useMemo(
    () => buildMapcRegionIndex(mapcMunicipalityGeojson),
    [mapcMunicipalityGeojson],
  );

  const subregionOptions = useMemo(
    () => Object.entries(subregionData || {})
      .map(([id, region]) => ({ value: subregionFrameValue(id), label: region.subregionName }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    [subregionData],
  );
  const activeSubregion = subregionData?.[subregionIdFromFrame(geographicFrame)] || null;
  const subregionGeojson = useMemo(
    () => (activeSubregion
      ? filterMunicipalitiesById(
        mapcMunicipalityGeojson,
        activeSubregion.municipalities.map((muni) => muni.muni_id),
      )
      : EMPTY_FC),
    [activeSubregion, mapcMunicipalityGeojson],
  );
  const subregionIndex = useMemo(
    () => (subregionGeojson.features.length ? buildMapcRegionIndex(subregionGeojson) : null),
    [subregionGeojson],
  );
  const municipalityOptions = useMemo(
    () => massachusettsMunicipalityGeojson.features
      .map((feature) => ({
        id: String(feature.properties?.muni_id ?? ""),
        label: String(feature.properties?.municipal ?? "").trim(),
      }))
      .filter((option) => option.id && option.label)
      .sort((a, b) => a.label.localeCompare(b.label)),
    [massachusettsMunicipalityGeojson],
  );
  const activeMunicipalityId = municipalityIdFromFrame(geographicFrame);
  const municipalityFrameGeojson = useMemo(
    () => (activeMunicipalityId
      ? filterMunicipalitiesById(massachusettsMunicipalityGeojson, [activeMunicipalityId])
      : EMPTY_FC),
    [activeMunicipalityId, massachusettsMunicipalityGeojson],
  );
  const municipalityIndex = useMemo(
    () => (municipalityFrameGeojson.features.length
      ? buildMapcRegionIndex(municipalityFrameGeojson)
      : null),
    [municipalityFrameGeojson],
  );
  const frameOutlineGeojson = useMemo(
    () => dissolvedOutline(activeMunicipalityId ? municipalityFrameGeojson : subregionGeojson),
    [activeMunicipalityId, municipalityFrameGeojson, subregionGeojson],
  );

  const mapVariableColumn = useMemo(
    () =>
      columnKeys.find((col) => col.name === activeVariable) ||
      mappableColumns.find((col) => col.name === activeVariable) ||
      null,
    [columnKeys, mappableColumns, activeVariable],
  );
  const mapColumnValues = useMemo(
    () => (rows || []).map((row) => row?.[activeVariable]),
    [rows, activeVariable],
  );
  const mapValueKind = useMemo(
    () => getMapVariableKind(mapVariableColumn, mapColumnValues, table),
    [mapVariableColumn, mapColumnValues, table],
  );
  const categoryLabels = useMemo(() => {
    return (
      parseCodedCategoryLabels(mapVariableColumn) ||
      parsePairedCategoryNameLabels(mapVariableColumn, rows)
    );
  }, [mapVariableColumn, rows]);
  const framedBaseGeojson = useMemo(() => {
    if (!baseGeojson) return null;
    return filterGeojsonByGeographicFrame(baseGeojson, {
      frame: geographicFrame,
      mapcIndex: mapcRegionIndex,
      mapcBbox: [-71.6606345781778, 42.0024105200978, -70.7113301211872, 42.7128927511039],
      subregionIndex,
      municipalityIndex,
    });
  }, [baseGeojson, geographicFrame, mapcRegionIndex, subregionIndex, municipalityIndex]);

  const dimensionSelectionsForColor = needsDimensionPicker && dimensionsReady ? dimensionSelections : null;
  const rowsForPlaceMembership = dimensionSelectionsForColor ? choroplethRows : filteredRows;

  const filteredGeographyKeys = useMemo(
    () => buildMapGeographyKeySet(rowsForPlaceMembership, geographyType),
    [rowsForPlaceMembership, geographyType],
  );

  // Places that still match the table column filters, before the map category
  // picker is applied. The exclusion message uses this set only.
  const tabularFilterGeographyKeys = useMemo(
    () => buildMapGeographyKeySet(filteredRows, geographyType),
    [filteredRows, geographyType],
  );
  const tabularIncludedFeatures = useMemo(() => {
    const features = framedBaseGeojson?.features || [];
    if (!columnFilters?.length) return null;
    return new Set(
      features.filter((feature) =>
        featureMatchesMapColumnFilters(
          feature,
          columnFilters,
          filterJoinType,
          tabularFilterGeographyKeys,
          geographyType,
          {
            yearColumn: queryYearColumn,
            selectedYears,
            dimensionSelections: null,
          },
        ),
      ),
    );
  }, [
    framedBaseGeojson,
    columnFilters,
    filterJoinType,
    tabularFilterGeographyKeys,
    geographyType,
    queryYearColumn,
    selectedYears,
  ]);

  const filteredGeometryFeatures = useMemo(() => {
    const features = framedBaseGeojson?.features || [];
    if (!columnFilters?.length && !dimensionSelectionsForColor) return features;
    return features.filter((feature) =>
      featureMatchesMapColumnFilters(
        feature,
        columnFilters,
        filterJoinType,
        filteredGeographyKeys,
        geographyType,
        {
          yearColumn: queryYearColumn,
          selectedYears,
          dimensionSelections: dimensionSelectionsForColor,
        },
      ),
    );
  }, [
    framedBaseGeojson,
    columnFilters,
    filterJoinType,
    filteredGeographyKeys,
    geographyType,
    queryYearColumn,
    selectedYears,
    dimensionSelectionsForColor,
  ]);

  const tractBoundaryLabel = useMemo(() => {
    if (isBoundariesDataset) return null;

    if (geographyType !== MAP_VIEW_GEOGRAPHY_TYPES.census_tracts) return null;
    const joinKey = String(geometryJoinKey || "").toLowerCase();
    const props = baseGeojson?.features?.[0]?.properties || {};
    const featureJoinKey = String(props.__joinKey || "").toLowerCase();
    const key = joinKey || featureJoinKey;

    if (key === "ct20_id" || (props.ct20_id && !props.ct10_id)) {
      return "2020 Census tracts";
    }
    if (key === "ct10_id" || (props.ct10_id && !props.ct20_id)) {
      return "2010 Census tracts";
    }
    if (props.ct20_id) return "2020 Census tracts";
    if (props.ct10_id) return "2010 Census tracts";
    return null;
  }, [isBoundariesDataset, geographyType, geometryJoinKey, baseGeojson]);

  const geometryReadyForSelectedYear =
    Boolean(apiBoundaryGeojson?.features?.length) &&
    (mapYear == null || String(geometryYear) === String(mapYear));

  const valueByGeography = useMemo(() => {
    if (!activeVariable) return new Map();

    if (needsDimensionPicker) {
      if (!dimensionsReady) return new Map();
      // Geometry API has the full selected year (not the 15k table preview).
      if (geometryReadyForSelectedYear) {
        const fromFeatures = buildValueByGeographyFromFeatures({
          features: filteredGeometryFeatures,
          valueColumn: activeVariable,
          geographyType,
          selections: dimensionSelections,
          valueKind: mapValueKind,
          columnFilters,
          filterJoinType,
          yearColumn: queryYearColumn,
          selectedYears,
        });
        if (fromFeatures.size) return fromFeatures;
      }
      if (!geographyColumn || !choroplethRows.length) return new Map();
      return buildValueByGeography({
        rows: choroplethRows,
        geographyColumn,
        valueColumn: activeVariable,
        yearColumn: queryYearColumn,
        geographyType,
        valueKind: mapValueKind,
      });
    }

    // Geometry API features already include full table columns for the selected year
    // and are not subject to the browser's 15k-row preview limit.
    if (geometryReadyForSelectedYear) {
      const fromFeatures = buildValueByGeographyFromFeatures({
        features: filteredGeometryFeatures,
        valueColumn: activeVariable,
        geographyType,
        valueKind: mapValueKind,
        columnFilters,
        filterJoinType,
        yearColumn: queryYearColumn,
        selectedYears,
      });
      if (fromFeatures.size) return fromFeatures;
    }

    if (!geographyColumn) return new Map();
    return buildValueByGeography({
      rows: filteredRows,
      geographyColumn,
      valueColumn: activeVariable,
      yearColumn: queryYearColumn,
      geographyType,
      valueKind: mapValueKind,
    });
  }, [
    needsDimensionPicker,
    dimensionsReady,
    dimensionSelections,
    choroplethRows,
    filteredRows,
    geographyColumn,
    activeVariable,
    queryYearColumn,
    geographyType,
    mapValueKind,
    filteredGeometryFeatures,
    geometryReadyForSelectedYear,
    columnFilters,
    filterJoinType,
    selectedYears,
  ]);

  

  const moeByGeography = useMemo(() => {
    if (!marginColumn) return null;

    if (needsDimensionPicker) {
      if (!dimensionsReady) return null;
      if (geometryReadyForSelectedYear) {
        const fromFeatures = buildValueByGeographyFromFeatures({
          features: filteredGeometryFeatures,
          valueColumn: marginColumn,
          geographyType,
          selections: dimensionSelections,
          columnFilters,
          filterJoinType,
          yearColumn: queryYearColumn,
          selectedYears,
        });
        if (fromFeatures.size) return fromFeatures;
      }
      if (!geographyColumn || !choroplethRows.length) return null;
      return buildValueByGeography({
        rows: choroplethRows,
        geographyColumn,
        valueColumn: marginColumn,
        yearColumn: queryYearColumn,
        geographyType,
      });
    }

    if (geometryReadyForSelectedYear) {
      const fromFeatures = buildValueByGeographyFromFeatures({
        features: filteredGeometryFeatures,
        valueColumn: marginColumn,
        geographyType,
        columnFilters,
        filterJoinType,
        yearColumn: queryYearColumn,
        selectedYears,
      });
      if (fromFeatures.size) return fromFeatures;
    }

    if (!geographyColumn) return null;
    return buildValueByGeography({
      rows: filteredRows,
      geographyColumn,
      valueColumn: marginColumn,
      yearColumn: queryYearColumn,
      geographyType,
    });
  }, [
    marginColumn,
    needsDimensionPicker,
    dimensionsReady,
    dimensionSelections,
    choroplethRows,
    filteredGeometryFeatures,
    geographyType,
    geographyColumn,
    filteredRows,
    queryYearColumn,
    geometryReadyForSelectedYear,
    columnFilters,
    filterJoinType,
    selectedYears,
  ]);

  // Legend classes come from the features inside the current frame, so switching
  // frames re-bins the scale instead of keeping the statewide breaks.
  const framedValues = useMemo(() => {
    if (!framedBaseGeojson) return [...valueByGeography.values()];
    return enrichBoundariesWithValues({
      baseGeojson: framedBaseGeojson,
      valueByGeography,
      geographyType,
      colorForValue: () => null,
      valueKind: mapValueKind,
    }).features
      .map((feature) => feature.properties.__mapValue)
      .filter((value) => value != null && value !== "");
  }, [framedBaseGeojson, valueByGeography, geographyType, mapValueKind]);

  const { colorForValue, legend, binningDescription } = useMemo(() => {
    const values = framedValues;
    if (!values.length && isBoundariesDataset) {
      const boundaryColor = "#7eb8c9";
      return {
        colorForValue: () => boundaryColor,
        legend: [{ label: boundaryLayerLabel, color: boundaryColor }],
        binningDescription: "Classification: Boundary outline",
      };
    }
    return buildChoroplethScale(values, {
      unit: activeVariableUnit,
      kind: mapValueKind,
      categoryLabels,
      columnValues: mapColumnValues,
      colorScheme,
    });
  }, [framedValues, activeVariableUnit, boundaryLayerLabel, isBoundariesDataset, mapValueKind, categoryLabels, mapColumnValues, colorScheme]);

  const paintedGeojson = useMemo(() => {
    // Places with no remaining row and places whose color value is empty both
    // stay in the fill layer. Missing values are painted grey No data.
    // Only places dropped by a tabular column filter are flagged, so the
    // details panel shows the exclusion message instead of an unfiltered value.
    // A map category selection greys out unmatched places without that message.
    if (!framedBaseGeojson?.features?.length) return { type: "FeatureCollection", features: [] };
    const awaitingDimension = Boolean(needsDimensionPicker && !dimensionsReady);
    const baseGeojson = {
      ...framedBaseGeojson,
      features: framedBaseGeojson.features.map((feature) => {
        const filterExcluded = Boolean(tabularIncludedFeatures) && !tabularIncludedFeatures.has(feature);
        if (!awaitingDimension && !filterExcluded) return feature;
        return {
          ...feature,
          properties: {
            ...feature.properties,
            ...(awaitingDimension ? { __mapAwaitingDimension: true } : {}),
            ...(filterExcluded ? { __mapFilterExcluded: true } : {}),
          },
        };
      }),
    };
    return enrichBoundariesWithValues({
      baseGeojson,
      valueByGeography,
      moeByGeography,
      geographyType,
      colorForValue,
      valueKind: mapValueKind,
    });
  }, [
    needsDimensionPicker,
    dimensionsReady,
    framedBaseGeojson,
    tabularIncludedFeatures,
    valueByGeography,
    moeByGeography,
    geographyType,
    colorForValue,
    mapValueKind,
  ]);

  const drawnLegend = useMemo(() => {
    if (needsDimensionPicker && !dimensionsReady) {
      return legend.filter((item) => !item.isNoData && item.label !== "No data");
    }
    const drawnFeatures = paintedGeojson.features.filter(
      (feature) => !feature?.properties?.__mapAwaitingDimension,
    );
    return filterLegendToDrawnFeatures(legend, drawnFeatures);
  }, [legend, paintedGeojson, needsDimensionPicker, dimensionsReady]);

 

  useEffect(() => {

    if (!mapContainerNode || mapRef.current) return undefined;

    const map = new mapboxgl.Map({
      container: mapContainerNode,
      style: MAP_CONFIG.style,
      dragRotate: true,
      touchPitch: false,
      pitchWithRotate: false,
      bounds: MAP_CONFIG.bounds,
      fitBoundsOptions: { padding: { top: 24, bottom: 24, left: 24, right: 24 }, animate: false },
      preserveDrawingBuffer: true, // for export to png
    });

    map.addControl(
      new mapboxgl.NavigationControl({
        showCompass: true,
        showZoom: true,
        visualizePitch: false,
      }),
      "bottom-right",
    );

    // data-map-ready lets image/PDF exports wait until tiles and layers have rendered.
    const mapContainer = mapContainerNode;
    mapContainer.setAttribute("data-map-ready", "false");
    map.on("dataloading", () => mapContainer.setAttribute("data-map-ready", "false"));
    map.on("idle", () => mapContainer.setAttribute("data-map-ready", "true"));

  

    map.on("load", () => {
      map.addSource(SOURCE_ID, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });

      map.addLayer({
        id: FILL_LAYER_ID,
        type: "fill",
        source: SOURCE_ID,
        filter: visibleChoroplethFilter(polygonGeometryFilter()),
        paint: {
          "fill-color": ["coalesce", ["get", "__mapColor"], "#E0E0E0"],
          "fill-opacity": 0.92,
        },
      });

      map.addLayer({
        id: LINE_LAYER_ID,
        type: "line",
        source: SOURCE_ID,
        filter: polygonGeometryFilter(),
        paint: {
          "line-color": "#334155",
          "line-width": 0.7,
          "line-opacity": 0.55,
        },
      });

      map.addLayer({
        id: CIRCLE_LAYER_ID,
        type: "circle",
        source: SOURCE_ID,
        filter: visibleChoroplethFilter(["==", ["geometry-type"], "Point"]),
        paint: {
          "circle-color": ["coalesce", ["get", "__mapColor"], "#E0E0E0"],
          "circle-radius": 7,
          "circle-stroke-width": 1,
          "circle-stroke-color": "#334155",
          "circle-opacity": 0.92,
        },
      });

      map.addLayer({
        id: SELECTED_FILL_LAYER_ID,
        type: "fill",
        source: SOURCE_ID,
        paint: {
          "fill-color": ["coalesce", ["get", "__mapColor"], "#E0E0E0"],
          "fill-opacity": 0.94,
        },
        filter: ["all", visibleChoroplethFilter(polygonGeometryFilter()), ["==", ["get", "__mapKey"], "__none__"]],
      });

      map.addLayer({
        id: SELECTED_LINE_LAYER_ID,
        type: "line",
        source: SOURCE_ID,
        paint: {
          "line-color": "#0f172a",
          "line-width": 2.2,
          "line-opacity": 1,
        },
        filter: [
          "all",
          visibleChoroplethFilter(polygonGeometryFilter()),
          ["==", ["get", "__mapKey"], "__none__"],
        ],
      });

      map.addLayer({
        id: SELECTED_CIRCLE_LAYER_ID,
        type: "circle",
        source: SOURCE_ID,
        paint: {
          "circle-radius": 10,
          "circle-color": "rgba(0,0,0,0)",
          "circle-stroke-width": 2.2,
          "circle-stroke-color": "#0f172a",
        },
        filter: [
          "all",
          visibleChoroplethFilter(["==", ["geometry-type"], "Point"]),
          ["==", ["get", "__mapKey"], "__none__"],
        ],
      });

      map.addSource(MUNI_SOURCE_ID, {
        type: "geojson",
        data: EMPTY_FC,
      });
      map.addLayer({
        id: MUNI_LINE_LAYER_ID,
        type: "line",
        source: MUNI_SOURCE_ID,
        layout: { visibility: "none" },
        paint: {
          "line-color": "#5a5a5a",
          "line-width": 1.6,
          "line-opacity": 1,
        },
      });

      map.addSource(HOUSE_SOURCE_ID, {
        type: "geojson",
        data: EMPTY_FC,
      });
      map.addLayer({
        id: HOUSE_LINE_LAYER_ID,
        type: "line",
        source: HOUSE_SOURCE_ID,
        layout: { visibility: "none" },
        paint: {
          "line-color": "#b45309",
          "line-width": 1.5,
          "line-opacity": 0.95,
        },
      });

      map.addSource(SENATE_SOURCE_ID, {
        type: "geojson",
        data: EMPTY_FC,
      });
      map.addLayer({
        id: SENATE_LINE_LAYER_ID,
        type: "line",
        source: SENATE_SOURCE_ID,
        layout: { visibility: "none" },
        paint: {
          "line-color": "#1d4ed8",
          "line-width": 2,
          "line-opacity": 0.95,
        },
      });

      map.addSource(MAPC_SOURCE_ID, {
        type: "geojson",
        data: EMPTY_FC,
      });
      map.addLayer({
        id: MAPC_LINE_LAYER_ID,
        type: "line",
        source: MAPC_SOURCE_ID,
        layout: { visibility: "none" },
        paint: {
          "line-color": "#000000",
          "line-width": 3.5,
          "line-opacity": 1,
        },
      });

      map.addSource(SUBREGION_SOURCE_ID, {
        type: "geojson",
        data: EMPTY_FC,
      });
      map.addLayer({
        id: SUBREGION_LINE_LAYER_ID,
        type: "line",
        source: SUBREGION_SOURCE_ID,
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#000000",
          "line-width": 2.5,
          "line-opacity": 1,
        },
      });

      syncMapLayerOrder(map);

      map.on("mouseenter", FILL_LAYER_ID, () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", FILL_LAYER_ID, () => {
        map.getCanvas().style.cursor = "";
      });
      map.on("mouseenter", CIRCLE_LAYER_ID, () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", CIRCLE_LAYER_ID, () => {
        map.getCanvas().style.cursor = "";
      });

      map.resize();
      setMapReady(true);
    });

    mapRef.current = map;

    const resizeObserver =
      typeof ResizeObserver !== "undefined" && mapContainerNode
        ? new ResizeObserver(() => {
            map.resize();
          })
        : null;
    if (resizeObserver && mapContainerNode) {
      resizeObserver.observe(mapContainerNode);
    }

    return () => {
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // Create the map when the container mounts. Boundary layers can render the
    // container only after the first paint, once boundary loading has started.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapContainerNode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const source = map.getSource(MUNI_SOURCE_ID);
    if (source) {
      source.setData(muniOverlayGeojson || EMPTY_FC);
    }
    syncMapLayerOrder(map);
  }, [muniOverlayGeojson, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const source = map.getSource(MAPC_SOURCE_ID);
    if (source) {
      source.setData(mapcOverlayGeojson || EMPTY_FC);
    }
    syncMapLayerOrder(map);
  }, [mapcOverlayGeojson, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const source = map.getSource(SUBREGION_SOURCE_ID);
    if (source) {
      source.setData(frameOutlineGeojson);
    }
    syncMapLayerOrder(map);
  }, [frameOutlineGeojson, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const source = map.getSource(HOUSE_SOURCE_ID);
    if (source) {
      source.setData(houseDistricts || EMPTY_FC);
    }
    syncMapLayerOrder(map);
  }, [houseDistricts, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const source = map.getSource(SENATE_SOURCE_ID);
    if (source) {
      source.setData(senateDistricts || EMPTY_FC);
    }
    syncMapLayerOrder(map);
  }, [senateDistricts, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const visibility = showMunicipalLayer ? "visible" : "none";
    if (map.getLayer(MUNI_LINE_LAYER_ID)) {
      map.setLayoutProperty(MUNI_LINE_LAYER_ID, "visibility", visibility);
      if (showMunicipalLayer) syncMapLayerOrder(map);
    }
  }, [showMunicipalLayer, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const visibility = showMapcRegionLayer ? "visible" : "none";
    if (map.getLayer(MAPC_LINE_LAYER_ID)) {
      map.setLayoutProperty(MAPC_LINE_LAYER_ID, "visibility", visibility);
      if (showMapcRegionLayer) syncMapLayerOrder(map);
    }
  }, [showMapcRegionLayer, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const visibility = showHouseDistricts ? "visible" : "none";
    if (map.getLayer(HOUSE_LINE_LAYER_ID)) {
      map.setLayoutProperty(HOUSE_LINE_LAYER_ID, "visibility", visibility);
      if (showHouseDistricts) syncMapLayerOrder(map);
    }
  }, [showHouseDistricts, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const visibility = showSenateDistricts ? "visible" : "none";
    if (map.getLayer(SENATE_LINE_LAYER_ID)) {
      map.setLayoutProperty(SENATE_LINE_LAYER_ID, "visibility", visibility);
      if (showSenateDistricts) syncMapLayerOrder(map);
    }
  }, [showSenateDistricts, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) {
      return;
    }
    const source = map.getSource(SOURCE_ID);
    let setDataError = null;
    if (source) {
      try {
        source.setData(paintedGeojson);
      } catch (err) {
        setDataError = String(err?.message || err);
      }
    }
   
    if (map.getLayer(LINE_LAYER_ID)) {
      map.setPaintProperty(
        LINE_LAYER_ID,
        "line-width",
        geographyType === MAP_VIEW_GEOGRAPHY_TYPES.census_tracts ? 0.4 : 0.7,
      );
    }
    // Keep layer stack: boundaries under selected highlight.
    syncMapLayerOrder(map);
  }, [paintedGeojson, mapReady, geographyType]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return undefined;

    const fitToFrame = () => {
      const container = map.getContainer?.();
      if (!container?.offsetWidth || !container?.offsetHeight) return false;

      let bounds = null;
      let maxZoom = 12;
      if (municipalityIdFromFrame(geographicFrame)) {
        bounds = boundsFromGeojson(municipalityFrameGeojson);
        if (!bounds) return true;
      } else if (subregionIdFromFrame(geographicFrame)) {
        bounds = boundsFromGeojson(subregionGeojson);
        if (!bounds) return true;
        maxZoom = 12;
      } else if (geographicFrame === GEOGRAPHIC_FRAME.mapc) {
        bounds = MAPC_REGION_BOUNDS;
        maxZoom = 11;
      } else {
        bounds = boundsFromGeojson(baseGeojson) || MAP_CONFIG.bounds;
        maxZoom = 8;
      }
      if (!bounds) return false;

      const duration = didFitGeographicFrameRef.current ? 700 : 0;
      didFitGeographicFrameRef.current = true;
      map.fitBounds(bounds, {
        padding: 24,
        duration,
        maxZoom,
      });
      return true;
    };

    if (fitToFrame()) return undefined;
    const frameId = window.requestAnimationFrame(() => {
      fitToFrame();
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [mapReady, geographicFrame, baseGeojson, subregionGeojson, municipalityFrameGeojson]);

  useEffect(() => {
    setSelectedFeatureKey(null);
  }, [table, geographyType, mapYear]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getLayer(SELECTED_LINE_LAYER_ID)) return;
    // Use a non-matching sentinel when nothing is selected — matching "" would
    // highlight every feature whose __mapKey is missing/empty.
    const keyFilter = selectedKeyFilter(selectedFeatureKey);
    if (map.getLayer(SELECTED_FILL_LAYER_ID)) {
      map.setFilter(SELECTED_FILL_LAYER_ID, ["all", visibleChoroplethFilter(polygonGeometryFilter()), keyFilter]);
    }
    map.setFilter(SELECTED_LINE_LAYER_ID, [
      "all",
      visibleChoroplethFilter(polygonGeometryFilter()),
      keyFilter,
    ]);
    if (map.getLayer(SELECTED_CIRCLE_LAYER_ID)) {
      map.setFilter(SELECTED_CIRCLE_LAYER_ID, [
        "all",
        visibleChoroplethFilter(["==", ["geometry-type"], "Point"]),
        keyFilter,
      ]);
    }
    syncMapLayerOrder(map);
  }, [selectedFeatureKey, mapReady, paintedGeojson]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return undefined;

    if (isEmbedView) {
      if (!hoverPopupRef.current) {
        hoverPopupRef.current = new mapboxgl.Popup({
          closeButton: false,
          closeOnClick: false,
          offset: 12,
          maxWidth: "260px",
          className: "dataset-map-preview__mapbox-popup",
        });
      }
      const popup = hoverPopupRef.current;

      const onMouseMove = (e) => {
        const feature = e.features?.[0];
        if (!feature) return;
        map.getCanvas().style.cursor = "pointer";
        const details = buildFeatureDetails(feature.properties, {
          mapYear,
          geographyType,
          geometryJoinKey,
          marginColumn,
          extraDimensionLabels,
        });
        popup
          .setLngLat(e.lngLat)
          .setHTML(
            featureDetailsToPopupHtml(details, {
              geographyType,
              activeVariableLabel,
              activeVariableUnit,
              mapValueKind,
              categoryLabels,
            }),
          )
          .addTo(map);
      };

      const onMouseLeave = () => {
        map.getCanvas().style.cursor = "";
        popup.remove();
      };

      map.on("mousemove", FILL_LAYER_ID, onMouseMove);
      map.on("mouseleave", FILL_LAYER_ID, onMouseLeave);
      map.on("mousemove", CIRCLE_LAYER_ID, onMouseMove);
      map.on("mouseleave", CIRCLE_LAYER_ID, onMouseLeave);
      return () => {
        map.off("mousemove", FILL_LAYER_ID, onMouseMove);
        map.off("mouseleave", FILL_LAYER_ID, onMouseLeave);
        map.off("mousemove", CIRCLE_LAYER_ID, onMouseMove);
        map.off("mouseleave", CIRCLE_LAYER_ID, onMouseLeave);
        popup.remove();
      };
    }

    const interactiveLayers = [FILL_LAYER_ID, CIRCLE_LAYER_ID].filter((id) => map.getLayer(id));

    const onMapClick = (e) => {
      const hits = map.queryRenderedFeatures(e.point, { layers: interactiveLayers });
      if (!hits.length) {
        setSelectedFeatureKey(null);
        return;
      }
      const key = hits[0]?.properties?.__mapKey;
      setSelectedFeatureKey(key != null && key !== "" ? String(key) : null);
    };

    map.on("click", onMapClick);
    return () => {
      map.off("click", onMapClick);
    };
  }, [
    mapReady,
    isEmbedView,
    mapYear,
    geographyType,
    geometryJoinKey,
    marginColumn,
    extraDimensionLabels,
    activeVariableLabel,
    activeVariableUnit,
    mapValueKind,
    categoryLabels,
  ]);

  const selectedFeature = useMemo(() => {
    if (selectedFeatureKey == null) return null;
    const key = String(selectedFeatureKey);
    return (
      paintedGeojson.features.find((feature) => String(feature.properties?.__mapKey ?? "") === key) ||
      null
    );
  }, [selectedFeatureKey, paintedGeojson]);

  const selectedDetails = useMemo(() => {
    if (!selectedFeature?.properties) return null;
    return buildFeatureDetails(selectedFeature.properties, {
      mapYear,
      geographyType,
      geometryJoinKey,
      marginColumn,
      extraDimensionLabels,
    });
  }, [selectedFeature, mapYear, geographyType, geometryJoinKey, marginColumn, extraDimensionLabels]);

  const selectedTractBoundary = selectedDetails?.tractBoundary || null;

  // when viewing a census tract, fetch the muni for that census tract
  useEffect(() => {
    if (geographyType !== "census_tracts" || !selectedFeatureKey || !selectedTractBoundary) {
      setLoadingMuniForCt(false);
      return undefined;
    }

    let tableName;
    let columnName;
    if (selectedTractBoundary === "2020 Census tracts") {
      tableName = "_datakeys_geog_xw_2020";
      columnName = "ct20_id";
    } else if (selectedTractBoundary === "2010 Census tracts") {
      tableName = "_datakeys_geog_xw_2010";
      columnName = "ct10_id";
    }
    if (!tableName || !columnName) {
      setLoadingMuniForCt(false);
      return undefined;
    }

    let cancelled = false;
    const url = `/api?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=${tableName}` +
      `&columns=DISTINCT(muni_id),muni_name,${columnName}&filters=${columnName}:${encodeURIComponent(selectedFeatureKey)}`;
    setLoadingMuniForCt(true);
    setMuniForSelectedCt(null);
    axios.get(url)
      .then((res) => {
        if (cancelled) return;
        const rows = res.data?.rows || [];
        if (rows.length === 0) {
          console.error("Found no muni for selected census tract");
          return;
        }
        const result = rows.map((row) => row.muni_name).join(", ");
        setMuniForSelectedCt(result);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Error while fetching muni for selected census tract", err);
      })
      .finally(() => {
        if (!cancelled) setLoadingMuniForCt(false);
      });

    return () => {
      cancelled = true;
    };
  }, [geographyType, selectedFeatureKey, selectedTractBoundary]);

  const rankingRows = useMemo(
    () =>
      buildRankingRows(
        paintedGeojson.features.filter(
          (feature) => !feature?.properties?.__mapFilterHidden && !feature?.properties?.__mapAwaitingDimension,
        ),
        {
          geographyType,
          geometryJoinKey,
          marginColumn,
        },
      ),
    [paintedGeojson, geographyType, geometryJoinKey, marginColumn],
  );
  const rankingHasMoe = rankingRows.some((row) => row.marginOfError != null);
  const rankingPlaceHeader = geographyEntityLabel(geographyType).replace(/^./, (s) => s.toUpperCase());
  const rankingDimensionColumns = extraDimensionLabels.filter(
    (item) => String(item.label ?? "").trim() && String(item.value ?? "").trim(),
  );
  const rankingScrollRef = useRef(null);
  const [rankingSort, setRankingSort] = useState(RANKING_SORT_DEFAULT);

  useEffect(() => {
    setRankingSort(RANKING_SORT_DEFAULT);
  }, [table, activeVariable]);

  useEffect(() => {
    if (!rankingHasMoe && rankingSort.column === "marginOfError") {
      setRankingSort(RANKING_SORT_DEFAULT);
    }
  }, [rankingHasMoe, rankingSort.column]);

  const sortedRankingRows = useMemo(() => {
    const { column, direction } = rankingSort;
    if (column === "value" && direction === "desc") return rankingRows;
    return [...rankingRows].sort((a, b) => compareRankingRows(a, b, column, direction));
  }, [rankingRows, rankingSort]);

  const handleRankingSort = (column) => {
    setRankingSort((prev) => {
      if (prev.column === column) {
        return { column, direction: prev.direction === "asc" ? "desc" : "asc" };
      }
      return { column, direction: column === "label" ? "asc" : "desc" };
    });
  };

  useEffect(() => {
    if (selectedFeatureKey == null) return;
    const container = rankingScrollRef.current;
    if (!container) return;
    const row = container.querySelector(
      `[data-ranking-key="${CSS.escape(String(selectedFeatureKey))}"]`,
    );
    if (!row) return;

    const containerRect = container.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    const headerHeight = container.querySelector("thead")?.getBoundingClientRect().height ?? 0;
    const visibleTop = containerRect.top + headerHeight;
    if (rowRect.top < visibleTop) {
      container.scrollTop += rowRect.top - visibleTop;
    } else if (rowRect.bottom > containerRect.bottom) {
      container.scrollTop += rowRect.bottom - containerRect.bottom;
    }
  }, [selectedFeatureKey]);

  // Municipal tables carry aggregate rows for MAPC (muni_id 352) and each subregion
  // (muni_id = subregion id, 355–362), so the frame's own total can be shown.
  const frameRegion = useMemo(() => {
    const subregionId = subregionIdFromFrame(geographicFrame);
    if (subregionId) {
      return { muniId: subregionId, label: activeSubregion?.subregionName || null };
    }
    if (geographicFrame === GEOGRAPHIC_FRAME.mapc) {
      return { muniId: MAPC_REGION_MUNI_ID, label: "MAPC region" };
    }
    return null;
  }, [geographicFrame, activeSubregion]);

  const regionRowForYear = useMemo(() => {
    if (geographyType !== MAP_VIEW_GEOGRAPHY_TYPES.municipal || !frameRegion) return null;

    let filtered = rows.filter((row) => String(row.muni_id) === frameRegion.muniId);
    if (queryYearColumn && selectedYears?.length) {
      const yearSet = new Set(selectedYears.map(String));
      filtered = filtered.filter((row) => yearSet.has(String(row[queryYearColumn])));
    }
    if (needsDimensionPicker) {
      filtered = dimensionsReady ? filterRowsByMapDimensions(filtered, dimensionSelections) : [];
    }
    return filtered.length === 1 ? filtered[0] : null;
  }, [
    rows,
    queryYearColumn,
    selectedYears,
    geographyType,
    frameRegion,
    needsDimensionPicker,
    dimensionsReady,
    dimensionSelections,
  ]);
  const regionRowLabel = frameRegion?.label || regionRowForYear?.municipal || "this region";

  const geojsonSupported = supportsTabularGeojsonExport(table, geographyType, { menu1 });
  const canDownloadPng = mapReady && !isExporting && !isBoundaryLoading && Boolean(table);
  const canDownloadGeojson =
    Boolean(table) &&
    !isBoundaryLoading &&
    !isExporting &&
    geojsonSupported;

  const handleDownloadGeojson = async () => {
    if (!canDownloadGeojson) return;

    const params = new URLSearchParams({
      token: import.meta.env.VITE_MAPC_API_TOKEN,
      database: database || "ds",
      schema: schema || "tabular",
      table,
      format: "geojson",
      useMetadataColumns: "true",
    });
    if (mapYear != null && queryYearColumn) {
      params.set("years", String(mapYear));
    }

    clearExportError();
    const yearSuffix = mapYear != null ? `_${mapYear}` : "";
    await runExportDownload(
      `/api/export?${params.toString()}`,
      `${table || "export"}${yearSuffix}.geojson`,
    );
  };

  if (!geographyType) {
    return (
      <div className="dataset-map-preview dataset-map-preview--empty">
        <p>Map preview is available for municipal, census tract, and Boundaries datasets.</p>
      </div>
    );
  }

  // Don't block the whole map on missing geography while geometry is still loading
  // (older years may be absent from the 15k table preview until the geometry API returns).
  if (
    geographyType !== MAP_VIEW_GEOGRAPHY_TYPES.boundary &&
    !geographyColumn &&
    !isBoundaryLoading &&
    !apiBoundaryGeojson
  ) {
    return (
      <div className="dataset-map-preview dataset-map-preview--empty">
        <p>This table does not include a recognizable geography column for mapping.</p>
      </div>
    );
  }

  const handleExportToPng = async () => {
    if (!mapRef.current) return;

    const layersButton = document.getElementById("layer-button-controls-container");
    if (layersButton) layersButton.style.display = "none";

    try {
      const canvas = await html2canvas(document.getElementById("top-level-map-container"), {
        onclone: hideShadowsForCapture,
      });
      const url = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.download = "map-export.png";
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      if (layersButton) layersButton.style.display = "flex";
    }
  };

  // Boundary-only layers (e.g. Boundaries category / ma_municipalities) have no numeric choropleth columns.
  const isBoundaryOnlyMap = isBoundariesDataset || Boolean(apiBoundaryGeojson);
  if (!mappableColumns.length && !isBoundaryLoading && !isBoundaryOnlyMap) {
    return (
      <div className="dataset-map-preview dataset-map-preview--empty">
        <p>Select at least one numeric column to preview on the map.</p>
      </div>
    );
  }

  const geographicFrameControlValue = choosingMunicipality
    ? GEOGRAPHIC_FRAME.municipality
    : geographicFrame;
  const sidePanels = !isEmbedView && !mapOnly ? (
    <div className="dataset-map-preview__side-panels">
      <aside className="dataset-map-preview__detail" aria-label="Map variable">
        <div className="dataset-map-preview__detail-header">
          <h2 className="dataset-map-preview__detail-title">Variable</h2>
        </div>
        <label className="dataset-map-preview__variable-field">
          <span className="dataset-map-preview__variable-field-label">Geographic frame</span>
          <select
            className="dataset-map-preview__variable-select"
            value={geographicFrameControlValue}
            onChange={(e) => {
              const nextFrame = e.target.value;
              if (nextFrame === GEOGRAPHIC_FRAME.municipality) {
                setChoosingMunicipality(true);
                return;
              }
              setChoosingMunicipality(false);
              setGeographicFrameState(nextFrame);
            }}
            aria-label="Geographic frame"
          >
            <option value={GEOGRAPHIC_FRAME.massachusetts}>Massachusetts</option>
            <option value={GEOGRAPHIC_FRAME.municipality}>Municipality</option>
            <option value={GEOGRAPHIC_FRAME.mapc}>MAPC region</option>
            {subregionIdFromFrame(geographicFrame) && !activeSubregion && (
              <option value={geographicFrame}>
                {subregionsLoading ? "Loading subregion…" : "Subregion unavailable"}
              </option>
            )}
            {subregionOptions.length > 0 && (
              <optgroup label="MAPC subregions">
                {subregionOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
        {choosingMunicipality && (
          <label className="dataset-map-preview__variable-field">
            <span className="dataset-map-preview__variable-field-label">Massachusetts municipality</span>
            <select
              className="dataset-map-preview__variable-select"
              value={activeMunicipalityId || ""}
              onChange={(e) => {
                if (!e.target.value) return;
                setGeographicFrameState(municipalityFrameValue(e.target.value));
              }}
              aria-label="Massachusetts municipality"
            >
              <option value="">Select a municipality</option>
              {municipalityOptions.map((option) => (
                <option key={option.id} value={option.id}>{option.label}</option>
              ))}
            </select>
          </label>
        )}
        {mappableColumns.length ? (
          <>
            <label className="dataset-map-preview__variable-field">
              <span className="dataset-map-preview__variable-field-label">Color the map</span>
              <select
                className="dataset-map-preview__variable-select dataset-map-preview__variable-select--truncate"
                value={activeVariable || ""}
                disabled={boundariesLoading}
                onChange={(e) => {
                  if (boundariesLoading) return;
                  onMapVariableChange?.(e.target.value);
                }}
                aria-label="Map variable"
                aria-busy={boundariesLoading || undefined}
                title={boundariesLoading ? "Loading year data" : (activeVariableLabel || undefined)}
              >
                {mappableColumns.map((col) => (
                  <option key={col.name} value={col.name}>
                    {col.label}
                  </option>
                ))}
              </select>
            </label>
            {onColorSchemeChange && (
              <div className="dataset-map-preview__variable-field">
                <span className="dataset-map-preview__variable-field-label" id="dataset-map-color-scheme-label">
                  Color scheme
                </span>
                <div
                  className="dataset-map-preview__color-schemes"
                  role="radiogroup"
                  aria-labelledby="dataset-map-color-scheme-label"
                >
                  {MAP_COLOR_SCHEMES.map((scheme) => {
                    const selected = scheme.id === colorScheme;
                    const categorical = mapValueKind === "categorical";
                    const label = categorical ? scheme.categoricalLabel : scheme.label;
                    const swatches = categorical
                      ? scheme.categorical.slice(0, scheme.colors.length)
                      : scheme.colors;
                    return (
                      <button
                        key={scheme.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={label}
                        title={label}
                        className={`dataset-map-preview__color-scheme${selected ? " is-selected" : ""}`}
                        onClick={() => onColorSchemeChange(scheme.id)}
                      >
                        {swatches.map((color) => (
                          <span key={color} style={{ background: color }} />
                        ))}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {needsDimensionPicker && (
              <div className="dataset-map-preview__dimension-fields">
                <p className="dataset-map-preview__dimension-hint">
                  This dataset reports more than one category for each{" "}
                  {geographyEntityLabel(geographyType)}{" "}
                  in the selected year. Choose a category below so the map compares one value per place.
                </p>
                {extraDimensions.dimensions.map((dimension) => {
                  const dimensionTitle = getColumnHeaderLabel(columnKeys, dimension.name);
                  return (
                    <label key={dimension.name} className="dataset-map-preview__variable-field">
                      <span className="dataset-map-preview__variable-field-label">{dimensionTitle}</span>
                      <select
                        className={`dataset-map-preview__variable-select dataset-map-preview__variable-select--truncate${!dimensionSelections[dimension.name] ? " dataset-map-preview__variable-select--required" : ""}`}
                        value={dimensionSelections[dimension.name] ?? ""}
                        disabled={boundariesLoading}
                        onChange={(e) => {
                          if (boundariesLoading) return;
                          const value = e.target.value;
                          setDimensionSelections((prev) => ({ ...prev, [dimension.name]: value }));
                        }}
                        aria-label={dimensionTitle}
                        aria-busy={boundariesLoading || undefined}
                        title={boundariesLoading ? "Loading year data" : (dimensionSelections[dimension.name] || undefined)}
                      >
                        <option value="">Select {dimensionTitle}</option>
                        {dimension.values.map((value) => (
                          <option key={String(value)} value={String(value)}>
                            {String(value)}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <p className="dataset-map-preview__variable-field-label">
            This boundary layer has no numeric columns to choropleth. Click a feature for details.
          </p>
        )}
      </aside>

      <aside className="dataset-map-preview__detail" aria-label="Selected area details">
        <div className="dataset-map-preview__detail-header">
          <h2 className="dataset-map-preview__detail-title">Details</h2>
          {selectedDetails && (
            <button
              type="button"
              className="dataset-map-preview__detail-close"
              onClick={() => setSelectedFeatureKey(null)}
              aria-label="Clear selection"
            >
              Clear
            </button>
          )}
        </div>
        {!selectedDetails ? (
          <p className="dataset-map-preview__detail-empty">
            Click a {geographyEntityLabel(geographyType)} on the map to view its values.
          </p>
        ) : (
          <dl className="dataset-map-preview__detail-list">
            {geographyType === 'census_tracts' && (
              <div className="dataset-map-preview__detail-row dataset-map-preview__detail-row--inline">
                <dt>Municipality</dt>
                {loadingMuniForCt && <MoonLoader size={14}/>}
                {!loadingMuniForCt && (
                  <dd>{muniForSelectedCt || "Unknown Municipality"}</dd>
                )}
              </div>
            )}
            <div className="dataset-map-preview__detail-row dataset-map-preview__detail-row--inline">
              <dt>
                {geographyEntityLabel(geographyType).replace(/^./, (s) => s.toUpperCase())}
              </dt>
              <dd>{selectedDetails.label}</dd>
            </div>
            {selectedDetails.year && (
              <div className="dataset-map-preview__detail-row dataset-map-preview__detail-row--inline">
                <dt>Year</dt>
                <dd>{selectedDetails.year}</dd>
              </div>
            )}
            {selectedDetails.tractBoundary && (
              <div className="dataset-map-preview__detail-row dataset-map-preview__detail-row--inline">
                <dt>Boundary</dt>
                <dd>{selectedDetails.tractBoundary}</dd>
              </div>
            )}
            {(selectedDetails.extraDimensionLabels || []).map((item) => (
              <div
                key={item.label}
                className="dataset-map-preview__detail-row"
              >
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
            {selectedDetails.filterExcluded ? (
              <div className="dataset-map-preview__detail-excluded">{tabularFilterExcludedMessage}</div>
            ) : (
              <div
                className={`dataset-map-preview__detail-row dataset-map-preview__detail-row--inline dataset-map-preview__detail-row--metric${
                  mapValueKind === "categorical" || mapValueKind === "binary"
                    ? " dataset-map-preview__detail-row--category"
                    : ""
                }`}
              >
                <dt>{activeVariableLabel}</dt>
                <dd>
                  {formatMapValue(selectedDetails.value, activeVariableUnit, { kind: mapValueKind, categoryLabels })}
                  {selectedDetails.marginOfError != null && (
                    <span className="dataset-map-preview__detail-metric-moe">
                      {" "}
                      ± {formatMapValue(selectedDetails.marginOfError, activeVariableUnit)}
                    </span>
                  )}
                </dd>
              </div>
            )}
          </dl>
        )}
        <div className="dataset-map-preview__download-wrap">
          <div className="dataset-map-preview__download-option">
            <button
              type="button"
              className="dataset-map-preview__download-geojson"
              disabled={!canDownloadPng}
              aria-describedby="dataset-map-png-tip"
              onClick={handleExportToPng}
            >
              Download map as PNG
            </button>
            <span id="dataset-map-png-tip" role="tooltip" className="dataset-map-preview__download-tip">
              Download the map image as a PNG.
            </span>
          </div>
          <div className="dataset-map-preview__download-option">
            <button
              type="button"
              className="dataset-map-preview__download-geojson"
              disabled={!canDownloadGeojson}
              aria-describedby="dataset-map-geojson-tip"
              aria-busy={isExporting}
              onClick={handleDownloadGeojson}
            >
              {isExporting ? "Preparing…" : "Download Geojson"}
            </button>
            <span id="dataset-map-geojson-tip" role="tooltip" className="dataset-map-preview__download-tip">
              {geojsonSupported
                ? mapYear != null
                  ? `Download the whole state map data as GeoJSON for selected year ${mapYear}.`
                  : "Download the whole state map data as GeoJSON."
                : "GeoJSON export is not available for this geography type."}
            </span>
          </div>
          {exportError && (
            <p className="dataset-map-preview__download-error" role="alert">
              {exportError}
            </p>
          )}
        </div>
      </aside>
    </div>
  ) : null;

  return (
    <div className={`dataset-map-preview${isEmbedView ? " dataset-map-preview--embed" : ""}${sidePanelsHost || mapOnly ? " dataset-map-preview--external-controls" : ""}`}>
      <div className="dataset-map-preview__map-panel">
        {boundariesError && (
          <span className="dataset-map-preview__status dataset-map-preview__status--error">{boundariesError}</span>
        )}
        {regionRowForYear && (
          <div className="dataset-map-preview__mapc-total-box">
            <div>
              <b>Result for {regionRowLabel}:</b>
            </div>
            <div>
              {activeVariableLabel || 'Selected Variable'} : {regionRowForYear[activeVariable]?.toLocaleString() ?? 'Unknown'}
            </div>
          </div>
        )}
        <div className="dataset-map-preview__map-body">
          <div className="dataset-map-preview__map-column">
          <div className="dataset-map-preview__map-shell" id="top-level-map-container">
            {!isEmbedView && <ExportLoadingMask active={isExporting} />}
            <div className="dataset-map-preview__map-controls">
              <div className="dataset-map-preview__north-arrow" aria-hidden="true" title="North">
                <span className="dataset-map-preview__north-arrow-pointer" />
                <span className="dataset-map-preview__north-arrow-label">N</span>
              </div>
              <div className={`dataset-map-preview__layer-toggles${boundariesMenuOpen ? " is-open" : ""}`} id="layer-button-controls-container">
                <button
                  type="button"
                  className="dataset-map-preview__layer-toggles-header"
                  aria-expanded={boundariesMenuOpen}
                  aria-controls="dataset-map-preview-boundary-layers"
                  aria-label="Boundaries"
                  title="Boundaries"
                  onClick={() => setBoundariesMenuOpen((open) => !open)}
                >
                  <svg className="dataset-map-preview__layer-toggles-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <polygon points="12 3 3 8 12 13 21 8 12 3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                    <polyline points="3 12.5 12 17.5 21 12.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                    <polyline points="3 17 12 22 21 17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                  </svg>
                </button>
                {boundariesMenuOpen && (
                  <div
                    id="dataset-map-preview-boundary-layers"
                    className="dataset-map-preview__layer-toggles-list"
                    role="group"
                    aria-label="Boundary overlay layers"
                  >
                    <label className={`dataset-map-preview__layer-toggle${overlaysLoading ? " dataset-map-preview__layer-toggle--disabled" : ""}`}>
                      <input
                        type="checkbox"
                        checked={showMunicipalLayer}
                        disabled={overlaysLoading}
                        onChange={(e) => setShowMunicipalLayer(e.target.checked)}
                      />
                      <span>Municipal boundaries</span>
                    </label>
                    <label className={`dataset-map-preview__layer-toggle${overlaysLoading ? " dataset-map-preview__layer-toggle--disabled" : ""}`}>
                      <input
                        type="checkbox"
                        checked={showMapcRegionLayer}
                        disabled={overlaysLoading}
                        onChange={(e) => setShowMapcRegionLayer(e.target.checked)}
                      />
                      <span>MAPC region</span>
                    </label>
                    <label className="dataset-map-preview__layer-toggle">
                      <input
                        type="checkbox"
                        checked={showHouseDistricts}
                        aria-busy={houseDistrictsLoading || undefined}
                        onChange={(e) => setShowHouseDistricts(e.target.checked)}
                      />
                      <span>MA House districts</span>
                    </label>
                    <label className="dataset-map-preview__layer-toggle">
                      <input
                        type="checkbox"
                        checked={showSenateDistricts}
                        aria-busy={senateDistrictsLoading || undefined}
                        onChange={(e) => setShowSenateDistricts(e.target.checked)}
                      />
                      <span>MA Senate districts</span>
                    </label>
                  </div>
                )}
              </div>
            </div>
            <div
              ref={attachMapContainer}
              className="dataset-map-preview__map"
              role="img"
              aria-label={`Choropleth map of ${activeVariableLabel}`}
            />
            {isBoundaryLoading && (
              <div
                className="dataset-map-preview__loading"
                role="status"
                aria-live="polite"
                aria-label={
                  mapYear != null
                    ? `Loading ${mapYear} map data`
                    : "Loading map data"
                }
              >
                <MoonLoader size={42} color="#767676" />
                <span className="dataset-map-preview__loading-title">
                  {mapYear != null ? `Loading ${mapYear} map data` : "Loading map data"}
                </span>
                <span className="dataset-map-preview__loading-info">
                  Fetching this year’s records and joining them to the map boundaries.
                </span>
              </div>
            )}
            <div className="dataset-map-preview__legend" aria-label="Map legend">
              {(activeVariableLabel || tractBoundaryLabel) && (
                <div className="dataset-map-preview__legend-header">
                  {activeVariableLabel && (
                    <h3 className="dataset-map-preview__legend-title">
                      {activeVariableLabel}
                    </h3>
                  )}
                  {extraDimensionLabels.length > 0 && (
                    <p className="dataset-map-preview__legend-filters">
                      {formatLegendFilterLine(extraDimensionLabels)}
                    </p>
                  )}
                  {tractBoundaryLabel && (
                    <p className="dataset-map-preview__legend-boundary">{tractBoundaryLabel}</p>
                  )}
                  {needsDimensionPicker && !dimensionsReady && (
                    <p className="dataset-map-preview__legend-boundary">
                      Select a category in the Variable panel to color the map
                    </p>
                  )}
                </div>
              )}
              {drawnLegend.map((item) => (
                <div key={`${item.color}-${item.label}`} className="dataset-map-preview__legend-item">
                  <span className="dataset-map-preview__legend-swatch" style={{ backgroundColor: item.color }} />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="metadata dataset-map-preview__metadata">
            {binningDescription && (
              <span className="dataset-map-preview__metadata-item">{binningDescription}</span>
            )}
            <span className="dataset-map-preview__metadata-item">
              Source:
              {" "}
              {source || "Unknown"}
            </span>
            <span className="dataset-map-preview__metadata-item">
              Years:
              {" "}
              {mapYear != null
                ? String(mapYear)
                : selectedYears?.length
                  ? selectedYears.map(String).join(", ")
                  : "N/A"}
            </span>
            {datasetId != null && datasetId !== "" && title && (
              <span className="dataset-map-preview__metadata-item link">
                Link to:
                {" "}
                <a
                  href={`/browser/datasets/${datasetId}/map${(() => {
                    const params = new URLSearchParams(location.search || "");
                    params.delete("embed");
                    const qs = params.toString();
                    return qs ? `?${qs}` : "";
                  })()}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {title}
                </a>
              </span>
            )}
          </div>
          </div>

          {sidePanelsHost ? createPortal(sidePanels, sidePanelsHost) : sidePanels}
          {!isEmbedView && !mapOnly && rankingRows.length > 0 && (
            <div className="dataset-map-preview__ranking">
              <p className="dataset-map-preview__ranking-caption">
                Ranked by {activeVariableLabel || "selected variable"}
              </p>
              <div ref={rankingScrollRef} className="dataset-map-preview__ranking-scroll">
                <table className="dataset-map-preview__ranking-table">
                  <thead>
                    <tr>
                      <th style={{ borderRight: '1px solid #666666'}}>
                        {/* this is the gutter on the left */}
                      </th>
                      <RankingSortHeader
                        column="label"
                        label={rankingPlaceHeader}
                        sort={rankingSort}
                        onSort={handleRankingSort}
                      />
                      {rankingDimensionColumns.map((item, index) => (
                        <th key={`${item.label}-${index}`} scope="col">{item.label}</th>
                      ))}
                      <RankingSortHeader
                        column="value"
                        label={activeVariableLabel || "Value"}
                        sort={rankingSort}
                        onSort={handleRankingSort}
                      />
                      {rankingHasMoe && (
                        <RankingSortHeader
                          column="marginOfError"
                          label="Margin of error"
                          sort={rankingSort}
                          onSort={handleRankingSort}
                        />
                      )}
                    </tr>
                  </thead>
                  {/* TODO: should this just be the data view table component? Stephen want something like that */}
                  <tbody>
                    {sortedRankingRows.map((row, index) => {
                      const isSelected = selectedFeatureKey != null && String(selectedFeatureKey) === row.key;
                      return (
                        <tr
                          key={row.key}
                          data-ranking-key={row.key}
                          className={isSelected ? "is-selected" : undefined}
                          onClick={() => setSelectedFeatureKey(row.key)}
                        >
                          <th style={{ borderRight: '1px solid #666666', padding: '8px 4px 8px 6px', color: '#666666'}}>
                            {index + 1}
                          </th>
                          <th scope="row">{row.label}</th>
                          {rankingDimensionColumns.map((item, index) => (
                            <td key={`${item.label}-${index}`} className="dataset-map-preview__ranking-dimension">
                              {item.value}
                            </td>
                          ))}
                          <td>{formatMapValue(row.value, activeVariableUnit, { kind: mapValueKind, categoryLabels })}</td>
                          {rankingHasMoe && (
                            <td>
                              {row.marginOfError != null
                                ? formatMapValue(row.marginOfError, activeVariableUnit)
                                : "—"}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

DatasetMapPreview.propTypes = {
  rows: PropTypes.arrayOf(PropTypes.object),
  columnKeys: PropTypes.arrayOf(PropTypes.object),
  queryYearColumn: PropTypes.string,
  selectedYears: PropTypes.arrayOf(PropTypes.oneOfType([PropTypes.string, PropTypes.number])),
  geographyColumn: PropTypes.string,
  selectedGeographies: PropTypes.arrayOf(PropTypes.oneOfType([PropTypes.string, PropTypes.number])),
  availableGeographies: PropTypes.arrayOf(PropTypes.oneOfType([PropTypes.string, PropTypes.number])),
  columnFilters: PropTypes.arrayOf(PropTypes.object),
  filterJoinType: PropTypes.oneOf(["AND", "OR"]),
  geographyType: PropTypes.oneOf([
    MAP_VIEW_GEOGRAPHY_TYPES.municipal,
    MAP_VIEW_GEOGRAPHY_TYPES.census_tracts,
    MAP_VIEW_GEOGRAPHY_TYPES.boundary,
    null,
  ]),
  mapVariable: PropTypes.string,
  onMapVariableChange: PropTypes.func,
  /** "massachusetts", "mapc", "subregion-<id>", or "municipality-<id>" */
  geographicFrame: PropTypes.string,
  onGeographicFrameChange: PropTypes.func,
  mapDimensionSelections: PropTypes.objectOf(PropTypes.string),
  onMapDimensionSelectionsChange: PropTypes.func,
  menu1: PropTypes.string,
  title: PropTypes.string,
  source: PropTypes.string,
  datasetId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  database: PropTypes.string,
  schema: PropTypes.string,
  table: PropTypes.string,
  sidePanelsHost: PropTypes.instanceOf(typeof Element === "undefined" ? Object : Element),
  mapOnly: PropTypes.bool,
  colorScheme: PropTypes.string,
  onColorSchemeChange: PropTypes.func,
};

export default DatasetMapPreview;
