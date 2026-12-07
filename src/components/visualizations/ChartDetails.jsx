import { useState, useEffect, useRef, useMemo, useContext, Children, cloneElement, isValidElement } from "react";
import PropTypes from "prop-types";
import styled, { css } from "styled-components";
import { useSelector } from "react-redux";
import { createSelector } from "@reduxjs/toolkit";
import DownloadChartButton from "../field/DownloadChartButton";
import DownloadChartImageButton from "../field/DownloadChartImageButton";
import CopyChartImageButton from "../field/CopyChartImageButton";
import CommunityValuesModal from "../field/CommunityValuesModal";
import { communityMetricsForChart } from "../../constants/regionCommunityMetrics";
import { MemberMunicipalitiesContext, chartAnchorId, muniProfileHref } from "../../utils/profileLinks";
import { resolveChartTitle } from "../../utils/chartTitle";
const ChartHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 1rem;

  &.gauge-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.5rem;
  }

  &.chart-header--stat-toolbar {
    flex-direction: row;
    justify-content: flex-end;
    align-items: center;
    margin-bottom: 0.65rem;
    gap: 0.5rem;
  }

  &.chart-header--compact-metric {
    margin-bottom: 0.5rem;
  }
`;

const ScreenReaderOnlyTitle = styled.h3`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
`;

const ChartTitle = styled.h3`
  margin: 0;
  flex: 3;
  ${props => props.hideButtons ? 'min-height: 60px;' : ''};
  ${props => props.isGauge ? 'min-height: 52px;' : ''};
`;

const ButtonGroup = styled.div`
  display: flex;
  gap: 8px;
  flex: ${({ $treemap }) => ($treemap ? "0 0 auto" : 3)};
`;

const ViewButton = styled.button`
  background: transparent;
  border: 1px solid #555555;
  border-radius: 4px;
  color: #555555;
  cursor: pointer;
  font-family: "skolar-sans-latin", Helvetica, sans-serif;
  font-weight: 400;
  font-size: 12px;
  padding: 4px 8px;

  &:hover {
    color: #6fc68e;
    border-color: #6fc68e;
  }

  i {
    color: inherit;
    font-size: 14px;
  }
`;

const GroupByToggle = styled.div`
  display: inline-flex;
  align-items: stretch;
  border: 1px solid rgba(85, 85, 85, 0.28);
  border-radius: 5px;
  overflow: hidden;
  background: #fff;
  margin: 0 0 1rem;

  ${(props) =>
    props.$compact &&
    css`
      margin: 0;
      border-radius: 4px;
    `}
`;

const GroupByButton = styled.button`
  border: none;
  background: ${(props) => (props.$active ? "linear-gradient(90deg, #64c08d, #5aba8c)" : "#fff")};
  color: ${(props) => (props.$active ? "#fff" : "#333")};
  font-family: "skolar-sans-latin", Helvetica, sans-serif;
  font-size: 12px;
  font-weight: 500;
  padding: 6px 10px;
  cursor: pointer;

  &:not(:last-child) {
    border-right: 1px solid rgba(85, 85, 85, 0.22);
  }

  &:hover {
    background: ${(props) => (props.$active ? "linear-gradient(90deg, #64c08d, #5aba8c)" : "rgba(68, 173, 137, 0.08)")};
  }

  ${(props) =>
    props.$compact &&
    css`
      font-size: 11px;
      font-weight: 600;
      padding: 3px 9px;
      min-width: 2.6rem;
    `}
`;

const ValueModeToolbar = styled.div`
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
  margin: ${(props) => (props.$aboveTitle ? "0 0 0.85rem" : "0 0 0.65rem")};
`;

const ValueModeLabel = styled.span`
  font-family: "skolar-sans-latin", Helvetica, sans-serif;
  font-size: 11px;
  font-weight: 600;
  color: #666;
  letter-spacing: 0.02em;
  line-height: 1.2;
`;

const makeSelectChartData = (tables, muni) =>
  createSelector([(state) => state.chart.cache], (cache) =>
    tables.reduce(
      (acc, table) => ({
        ...acc,
        [table]: cache[table]?.[muni] || [],
      }),
      {},
    ),
  );

// Some Digital Equity charts back their views with table variants like:
// `tabular.s2801_computer_internet_acs_m_noint`, but the column alias metadata
// we want to display lives under the base table `tabular.s2801_computer_internet_acs_m`.
const normalizeDigitalEquityTableKeyForMetadata = (tableKey) => {
  if (!tableKey || typeof tableKey !== "string") return tableKey;

  // Capture `schema` and the base `s2801_computer_internet_acs_m`, then drop any `_*` suffix.
  // Example:
  //   tabular.s2801_computer_internet_acs_m_no_internet -> tabular.s2801_computer_internet_acs_m
  const m = tableKey.match(/^([^.\s]+)\.(s2801_computer_internet_acs_m)(?:_.+)?$/);
  if (!m) return tableKey;

  const schema = m[1];
  const baseTable = m[2];
  return `${schema}.${baseTable}`;
};

const normalizeMuniFinanceTableKeyForMetadata = (tableKey) => {
  if (!tableKey || typeof tableKey !== "string") return tableKey;

  // handle the case where data comes from econ_municipal_taxes_revenue_m not muni_finance_m
  if (tableKey.includes('econ_municipal_taxes_revenue_m')){
    return 'tabular.econ_municipal_taxes_revenue_m'
  }

  const m = tableKey.match(/^([^.\s]+)\.(muni_finance_m)(?:_.+)?$/);
  if (!m) return tableKey;
  return `${m[1]}.${m[2]}`;
};

const normalizeTableKeyForMetadata = (tableKey) => {
  const digitalEquity = normalizeDigitalEquityTableKeyForMetadata(tableKey);
  if (digitalEquity !== tableKey) return digitalEquity;
  return normalizeMuniFinanceTableKeyForMetadata(tableKey);
};

const ChartDetails = ({
  chart,
  children,
  muni,
  onViewData,
  isSubregion,
  isRPAregion,
  displayName,
  hideButtons,
  wrapperClassName,
  valueMode: controlledValueMode,
  onValueModeChange,
}) => {
  const [timeframe, setTimeframe] = useState(typeof chart.timeframe === 'string' ? chart.timeframe : 'Unknown');
  const [showCommunities, setShowCommunities] = useState(false);
  const [groupBy, setGroupBy] = useState(chart.defaultGroupBy || chart.groupByOptions?.[0]?.key || "");
  const defaultValueMode = chart.defaultValueMode || chart.valueModeOptions?.[0]?.key || "";
  const [internalValueMode, setInternalValueMode] = useState(defaultValueMode);
  const isValueModeControlled =
    controlledValueMode !== undefined && typeof onValueModeChange === "function";
  const valueMode = isValueModeControlled ? controlledValueMode : internalValueMode;
  const setValueMode = (next) => {
    if (isValueModeControlled) {
      onValueModeChange(next);
    } else {
      setInternalValueMode(next);
    }
  };
  const chartWrapperRef = useRef(null);
  const communityMetrics = isRPAregion ? communityMetricsForChart(chart) : null;
  const memberMunicipalities = useContext(MemberMunicipalitiesContext);
  const memberMunis = useMemo(
    () => [...(memberMunicipalities?.municipalities || [])].sort((a, b) =>
      String(a.muni_name || "").localeCompare(String(b.muni_name || ""), undefined, { sensitivity: "base" }),
    ),
    [memberMunicipalities],
  );

  const handleOpenMemberChart = (event) => {
    const muniName = event.target.value;
    event.target.value = "";
    if (!muniName) return;
    window.open(muniProfileHref(muniName, memberMunicipalities.tab, chart), "_blank", "noopener");
  };

  // Used by the "View data table" modal to fetch column alias metadata.
  // If the chart has multiple backing tables, we use the first one.
  const primaryTableKey = Object.keys(chart.tables || {})[0];
  const primaryTableKeyForMetadata = chart.metadataTableKey
    ?? normalizeTableKeyForMetadata(primaryTableKey);

  const selectChartData = useMemo(
    () => makeSelectChartData(Object.keys(chart.tables), muni),
    [chart.tables, muni]
  );
  
  const chartData = useSelector(selectChartData);
  const tableName = Object.keys(chartData)[0];
  const data = chartData[tableName];

  const resolvedChart = useMemo(() => {
    let resolved = chart;

    const options = chart.groupByOptions;
    if (options?.length) {
      const option = options.find((entry) => entry.key === groupBy) || options[0];
      resolved = {
        ...resolved,
        groupBy: option.key,
        title: chart.groupByTitle ? chart.groupByTitle(option.label) : chart.title,
        methodology: option.methodology ?? chart.methodology,
        xAxis: {
          ...(chart.xAxis || { label: option.label }),
          label: option.label,
        },
      };
    }

    const groupKey = resolved.groupBy || chart.defaultGroupBy;
    const valueOptions =
      chart.valueModeOptionsByGroup?.[groupKey] || chart.valueModeOptions;
    if (valueOptions?.length) {
      const valueOption = valueOptions.find((entry) => entry.key === valueMode) || valueOptions[0];
      resolved = {
        ...resolved,
        valueMode: valueOption.key,
        valueModeOptions: valueOptions,
        yAxis: valueOption.yAxis
          ? { ...(resolved.yAxis || chart.yAxis), ...valueOption.yAxis }
          : resolved.yAxis || chart.yAxis,
      };
    }

    return resolved;
  }, [chart, groupBy, valueMode]);

  const resolvedTitle = useMemo(() => {
    const baseTitle = resolveChartTitle(resolvedChart, { muni, displayName, tableRow: data?.[0] });
    if (!chart.valueModeTitleSuffix || !resolvedChart.valueMode) return baseTitle;
    const valueOption = chart.valueModeOptions?.find((entry) => entry.key === resolvedChart.valueMode);
    const suffix = valueOption?.titleSuffix || valueOption?.label;
    if (!suffix || !baseTitle) return baseTitle;
    return `${baseTitle} (${suffix})`;
  }, [resolvedChart, chart.valueModeOptions, chart.valueModeTitleSuffix, muni, displayName, data]);

  const injectResolvedChart = (child) => {
    if (!isValidElement(child)) return child;
    if (child.type === ChartDetails) return child;

    const shouldInjectChart = child.props?.chart != null;
    if (child.props?.children) {
      const mapped = Children.map(child.props.children, injectResolvedChart);
      return cloneElement(child, shouldInjectChart ? { chart: resolvedChart } : {}, mapped);
    }
    if (shouldInjectChart) {
      return cloneElement(child, { chart: resolvedChart });
    }
    return child;
  };

  const chartChildren = Children.map(children, injectResolvedChart);

  // Add selector for subregion cache
  const selectSubregionCache = createSelector(
    [(state) => state.subregion.cache],
    (cache) => {
      if (isSubregion) {
        const tableName = Object.keys(chart.tables)[0];
        return cache[tableName]?.[muni] || [];
      }
      return [];
    }
  );

  const selectRPAregionCache = createSelector(
    [(state) => state.rparegion.cache],
    (cache) => {
      if (isRPAregion) {
        const tableName = Object.keys(chart.tables)[0];
        return cache[tableName]?.[muni] || [];
      }
      return [];
    }
  );

  const subregionCache = useSelector(selectSubregionCache);
  const rpaCache = useSelector(selectRPAregionCache);

  useEffect(() => {
    if (typeof chart.timeframe === "function") {
      chart.timeframe(muni).then(setTimeframe);
    }
  }, [chart.timeframe, muni]);

  const viewDataRows = useMemo(() => {
    const rows = isSubregion ? subregionCache : isRPAregion ? rpaCache : data;
    if (typeof resolvedChart.filterViewData === "function") {
      return resolvedChart.filterViewData(rows, resolvedChart);
    }
    return rows;
  }, [data, isRPAregion, isSubregion, resolvedChart, rpaCache, subregionCache]);

  const handleViewData = () => {
    onViewData(viewDataRows, resolvedTitle, primaryTableKeyForMetadata);
  };

  const makeDatasetLink = (datasetId, useTimeframe, timeframe) => {
    const timeframeParam = useTimeframe ? `?year=${timeframe}` : '';
    return `${window.location.origin}/browser/datasets/${datasetId}${timeframeParam}`;
  };

  const isGauge =
    chart.type === "gauge"
    || chart.type === "profile-metric"
    || chart.type === "cultural-parcels-metric";
  const culturalParcelsToolbar = chart.metricToolbarVariant === "cultural-parcels";
  const hideOuterTitle = Boolean(chart.hideOuterTitle);
  const culturalParcelsSplitLayout = culturalParcelsToolbar && !hideOuterTitle;
  const headerClassName = [
    culturalParcelsSplitLayout
      ? "chart-header--cultural-parcels-title"
      : isGauge
        ? hideOuterTitle
          ? "chart-header--stat-toolbar"
          : "gauge-header"
        : "",
    !isGauge && chart.valueModePlacement === "above-title" && chart.valueModeOptions?.length
      ? "chart-header--compact-metric"
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const valueModeAboveTitle = chart.valueModePlacement === "above-title";
  const valueModeCompact = chart.valueModeCompact ?? valueModeAboveTitle;

  const activeValueModeOptions =
    resolvedChart.valueModeOptions
    || chart.valueModeOptionsByGroup?.[resolvedChart.groupBy || chart.defaultGroupBy]
    || chart.valueModeOptions;

  const valueModeToolbarStacked = Boolean(chart.valueModeToolbarStacked);
  const valueModeMetricLabelId = `${chartAnchorId(chart)}-metric-label`;

  const valueModeToggleButtons = activeValueModeOptions?.length ? (
    <GroupByToggle
      role="group"
      aria-labelledby={
        chart.valueModeToolbarLabel ? valueModeMetricLabelId : undefined
      }
      aria-label={chart.valueModeToolbarLabel ? undefined : chart.valueModeToggleAriaLabel || "Chart value display"}
      $compact={valueModeCompact}
    >
      {activeValueModeOptions.map((option) => (
        <GroupByButton
          key={option.key}
          type="button"
          title={option.toggleTitle || option.label}
          $active={resolvedChart.valueMode === option.key}
          $compact={valueModeCompact}
          aria-pressed={resolvedChart.valueMode === option.key}
          onClick={() => setValueMode(option.key)}
        >
          {option.label}
        </GroupByButton>
      ))}
    </GroupByToggle>
  ) : null;

  const valueModeToggle = activeValueModeOptions?.length ? (
    valueModeToolbarStacked && chart.valueModeToolbarLabel ? (
      <div className="cultural-parcels-metric__toolbar-group chart-metric-toolbar">
        <ValueModeLabel id={valueModeMetricLabelId}>{chart.valueModeToolbarLabel}</ValueModeLabel>
        {valueModeToggleButtons}
      </div>
    ) : (
      <ValueModeToolbar className="chart-metric-toolbar" $aboveTitle={valueModeAboveTitle}>
        {chart.valueModeToolbarLabel ? (
          <ValueModeLabel id={valueModeMetricLabelId}>{chart.valueModeToolbarLabel}</ValueModeLabel>
        ) : null}
        {valueModeToggleButtons}
      </ValueModeToolbar>
    )
  ) : null;

  const culturalParcelsMeasureToggle = chart.groupByOptions?.length ? (
    <GroupByToggle
      role="group"
      aria-label={chart.groupByToggleAriaLabel || "Measure chart data by"}
      $compact
    >
      {chart.groupByOptions.map((option) => (
        <GroupByButton
          key={option.key}
          type="button"
          $active={resolvedChart.groupBy === option.key}
          $compact
          aria-pressed={resolvedChart.groupBy === option.key}
          onClick={() => setGroupBy(option.key)}
        >
          {option.label}
        </GroupByButton>
      ))}
    </GroupByToggle>
  ) : null;

  const culturalParcelsMetricToolbars = culturalParcelsToolbar ? (
    <div className="cultural-parcels-metric__toolbar-row">
      <div className="cultural-parcels-metric__toolbar-group" aria-label="Measure by">
        <ValueModeLabel>MEASURE BY</ValueModeLabel>
        {culturalParcelsMeasureToggle}
      </div>
      <div className="cultural-parcels-metric__toolbar-group">
        <ValueModeLabel id={`${chartAnchorId(chart)}-show-as-label`}>SHOW AS</ValueModeLabel>
        <GroupByToggle
          role="group"
          aria-labelledby={`${chartAnchorId(chart)}-show-as-label`}
          $compact
        >
          {activeValueModeOptions?.map((option) => (
            <GroupByButton
              key={option.key}
              type="button"
              $active={resolvedChart.valueMode === option.key}
              $compact
              aria-pressed={resolvedChart.valueMode === option.key}
              onClick={() => setValueMode(option.key)}
            >
              {option.label}
            </GroupByButton>
          ))}
        </GroupByToggle>
      </div>
    </div>
  ) : null;

  const chartActionButtons = !hideButtons ? (
    <ButtonGroup
      className={[
        "chart-details-buttons",
        culturalParcelsSplitLayout ? "chart-details-buttons--above-metric-card" : null,
      ].filter(Boolean).join(" ")}
      $treemap={chart.type === "tree-map"}
    >
      {chart.hideViewDataButton ? null : (
      <ViewButton
        onClick={handleViewData}
        title={`View ${(isSubregion || isRPAregion) ? 'aggregated ' : ''}chart data in table format`}
        aria-label={`View ${(isSubregion || isRPAregion) ? 'aggregated ' : ''}chart data in table format`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
        >
          <title>View chart data in table format</title>
          <path d="M0 2a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2zm15 2h-4v3h4zm0 4h-4v3h4zm0 4h-4v3h3a1 1 0 0 0 1-1zm-5 3v-3H6v3zm-5 0v-3H1v2a1 1 0 0 0 1 1zm-4-4h4V8H1zm0-4h4V4H1zm5-3v3h4V4zm4 4H6v3h4z" />
        </svg>
      </ViewButton>
      )}
      {communityMetrics && (
        <ViewButton
          type="button"
          onClick={() => setShowCommunities(true)}
          title="View values for each community in this region"
          aria-label="View values for each community in this region"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M5 11.5a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5m0-4a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5m0-4a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5"
            />
            <path d="M1.713 11.865v-.474H2c.217 0 .363-.137.363-.317 0-.185-.158-.31-.361-.31-.223 0-.367.152-.373.31h-.59c.016-.467.373-.787.986-.787.588-.002.954.291.957.703a.595.595 0 0 1-.492.594v.033a.615.615 0 0 1 .569.631c.003.533-.502.8-1.051.8-.656 0-1-.37-1.008-.794h.582c.008.178.186.306.422.309.254 0 .424-.145.422-.35-.002-.195-.155-.348-.414-.348h-.3zm-.004-4.699h-.604v-.035c0-.408.295-.844.958-.844.583 0 .96.326.96.756 0 .389-.257.617-.476.848l-.537.572v.03h1.054V9H1.143v-.395l.957-.99c.138-.142.293-.304.293-.508 0-.18-.147-.32-.342-.32a.33.33 0 0 0-.342.338zM2.564 5h-.635V2.924h-.031l-.598.42v-.567l.629-.443h.635z" />
          </svg>
        </ViewButton>
      )}
      <DownloadChartButton
        chart={resolvedChart}
        muni={muni}
        isSubregion={isSubregion}
        isRPAregion={isRPAregion}
        displayName={displayName}
      />
      {chart.hideImageDownload ? null : (
      <DownloadChartImageButton
        chartRef={chartWrapperRef}
        chartTitle={resolvedTitle || 'Chart'}
        muni={muni}
        isSubregion={isSubregion}
        isRPAregion={isRPAregion}
        displayName={displayName}
        hideTitle={hideOuterTitle}
      />
      )}
      {chart.hideCopyImage ? null : (
      <CopyChartImageButton
        chartRef={chartWrapperRef}
        chartTitle={resolvedTitle || 'Chart'}
        hideTitle={hideOuterTitle}
      />
      )}
    </ButtonGroup>
  ) : null;

  return (
    <div
      id={chartAnchorId(chart)}
      className={["chart-wrapper", wrapperClassName].filter(Boolean).join(" ")}
      ref={chartWrapperRef}
    >
      <ChartHeader className={headerClassName}>
        {hideOuterTitle ? (
          <ScreenReaderOnlyTitle className="chart__title">
            {resolvedTitle || "Chart Title"}
            {(isSubregion || isRPAregion) ? " (Aggregated)" : ""}
          </ScreenReaderOnlyTitle>
        ) : (
          <ChartTitle
            className="chart__title"
            hideButtons={hideButtons}
            isGauge={isGauge}
          >
            {resolvedTitle || "Chart Title"}
            {(isSubregion || isRPAregion) && " (Aggregated)"}
          </ChartTitle>
        )}
        {!culturalParcelsSplitLayout ? chartActionButtons : null}
      </ChartHeader>
      {culturalParcelsMetricToolbars}
      {culturalParcelsSplitLayout ? chartActionButtons : null}
      {valueModeAboveTitle ? valueModeToggle : null}
      {!culturalParcelsToolbar && chart.groupByOptions?.length ? (
        <GroupByToggle
          role="group"
          aria-label={chart.groupByToggleAriaLabel || "Group chart data by"}
        >
          {chart.groupByOptions.map((option) => (
            <GroupByButton
              key={option.key}
              type="button"
              $active={resolvedChart.groupBy === option.key}
              aria-pressed={resolvedChart.groupBy === option.key}
              onClick={() => setGroupBy(option.key)}
            >
              {option.label}
            </GroupByButton>
          ))}
        </GroupByToggle>
      ) : null}
      {!culturalParcelsToolbar && !valueModeAboveTitle ? valueModeToggle : null}
      {chartChildren}
      {chart.caveat ? (
        <div className="caveat">
          Caveat:
          {' '}
          {chart.caveat}
        </div>
      ) : null}
      <div className="metadata">
        <div className="source-timeframe">
          <div className="source">
            Source:
            {' '}
            {chart.source || 'Unknown'}
          </div>
          {chart.hideTimeframe ? null : (
            <div className="timeframe">
              Years:
              {' '}
              {timeframe}
            </div>
          )}
        </div>
        {!chart.hideMethodology && resolvedChart.methodology ? (
          <div className="methodology">
            Methodology:
            {' '}
            {resolvedChart.methodology}
          </div>
        ) : null}
        {chart.datasetLinks ? (
          <div className="link">
            <span>Link to: </span>
            {Object.keys(chart.datasetLinks).map((label) => (
              <a
                key={label}
                href={makeDatasetLink(chart.datasetLinks[label], chart.useTimeframeInDatasetLink, timeframe)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {label}
              </a>
            ))}
          </div>
        ) : null}
      </div>
      {memberMunis.length > 0 && (
        <label className="chart-member-link hide-on-print">
          <span className="chart-member-link__label">See this chart for a community</span>
          <select defaultValue="" onChange={handleOpenMemberChart}>
            <option value="">Select a community…</option>
            {memberMunis.map((muni) => (
              <option key={muni.muni_id || muni.muni_name} value={muni.muni_name}>
                {muni.muni_name}
              </option>
            ))}
          </select>
        </label>
      )}
      {communityMetrics && (
        <CommunityValuesModal
          show={showCommunities}
          onClose={() => setShowCommunities(false)}
          title={resolvedTitle || "Chart"}
          config={communityMetrics}
          regionId={muni}
          regionRows={rpaCache}
          metadataTableKey={primaryTableKeyForMetadata}
        />
      )}
    </div>
  );
};

ChartDetails.propTypes = {
  chart: PropTypes.shape({
    title: PropTypes.oneOfType([PropTypes.string, PropTypes.func]),
    hideOuterTitle: PropTypes.bool,
    source: PropTypes.string,
    timeframe: PropTypes.oneOfType([
      PropTypes.string,
      PropTypes.func
    ]),
    datasetLinks: PropTypes.object,
    tables: PropTypes.object.isRequired,
    groupByOptions: PropTypes.arrayOf(PropTypes.shape({
      key: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      maxBars: PropTypes.number,
      methodology: PropTypes.string,
    })),
    defaultGroupBy: PropTypes.string,
    groupByTitle: PropTypes.func,
    groupByToggleAriaLabel: PropTypes.string,
    valueModeOptions: PropTypes.arrayOf(
      PropTypes.shape({
        key: PropTypes.string.isRequired,
        label: PropTypes.string.isRequired,
        titleSuffix: PropTypes.string,
        toggleTitle: PropTypes.string,
        yAxis: PropTypes.shape({
          label: PropTypes.string,
          format: PropTypes.func,
        }),
      }),
    ),
    defaultValueMode: PropTypes.string,
    valueModePlacement: PropTypes.oneOf(["above-title", "below-title"]),
    valueModeCompact: PropTypes.bool,
    valueModeToolbarLabel: PropTypes.string,
    valueModeToolbarStacked: PropTypes.bool,
    valueModeTitleSuffix: PropTypes.bool,
    valueModeToggleAriaLabel: PropTypes.string,
    filterViewData: PropTypes.func,
    metadataTableKey: PropTypes.string,
    methodology: PropTypes.string,
    hideViewDataButton: PropTypes.bool,
    hideImageDownload: PropTypes.bool,
    hideCopyImage: PropTypes.bool,
    downloadCsvRows: PropTypes.func,
    csvFilename: PropTypes.string,
  }).isRequired,
  muni: PropTypes.string.isRequired,
  onViewData: PropTypes.func.isRequired,
  isSubregion: PropTypes.bool,
  isRPAregion: PropTypes.bool,
  displayName: PropTypes.string,
  hideButtons: PropTypes.bool,
  /** Extra class on the outer .chart-wrapper (e.g. layout overrides per chart). */
  wrapperClassName: PropTypes.string,
  valueMode: PropTypes.string,
  onValueModeChange: PropTypes.func,
};

ChartDetails.defaultProps = {
  isSubregion: false,
  isRPAregion: false,
  wrapperClassName: "",
};

export default ChartDetails;
