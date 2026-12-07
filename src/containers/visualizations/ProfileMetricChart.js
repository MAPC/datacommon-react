import { connect } from "react-redux";
import ProfileMetricChart from "../../components/visualizations/ProfileMetricChart";
import { selectChartLoading } from "../../reducers/chartSlice";
import { resolveChartTitle } from "../../utils/chartTitle";

function metricHasData(transformedData) {
  if (!transformedData?.length) return false;
  const row = transformedData[0];
  if (!row) return false;
  const v = row.displayValue;
  return v != null && String(v).trim() !== "";
}

const mapStateToProps = (state, props) => {
  const { muni, chart, isSubregion, isRPAregion, displayName } = props;
  const isLoading = selectChartLoading(state);
  const tables = Object.keys(chart.tables);

  const buildProps = (muniTables) => {
    const transformed = chart.transformer(muniTables, chart);
    const row = transformed[0] || {};
    const displayValue = row.displayValue != null ? String(row.displayValue) : "";
    const tableKey = tables[0];
    const sourceRow = muniTables[tableKey]?.[0];
    const statTitle = resolveChartTitle(chart, { muni, displayName, tableRow: sourceRow });
    return {
      displayValue,
      breakdown: Array.isArray(row.breakdown) ? row.breakdown : [],
      breakdownNote: row.breakdownNote || "",
      hasData: metricHasData(transformed),
      isLoading,
      title: statTitle,
    };
  };

  if (isSubregion) {
    if (tables.every((table) => state.subregion.cache[table]?.[muni])) {
      const subregionTables = tables.reduce((acc, table) => Object.assign(acc, { [table]: state.subregion.cache[table][muni] }), {});
      return buildProps(subregionTables);
    }
  } else if (isRPAregion) {
    if (tables.every((table) => state.rparegion.cache[table]?.[muni])) {
      const rpaTables = tables.reduce((acc, table) => Object.assign(acc, { [table]: state.rparegion.cache[table][muni] }), {});
      return buildProps(rpaTables);
    }
  } else if (tables.every((table) => state.chart.cache[table]?.[muni])) {
    const muniTables = tables.reduce((acc, table) => Object.assign(acc, { [table]: state.chart.cache[table][muni] }), {});
    return buildProps(muniTables);
  }

  return {
    displayValue: "",
    breakdown: [],
    breakdownNote: "",
    hasData: false,
    isLoading,
    title: resolveChartTitle(chart, { muni, displayName }),
  };
};

const mapDispatchToProps = () => ({});

export default connect(mapStateToProps, mapDispatchToProps)(ProfileMetricChart);
