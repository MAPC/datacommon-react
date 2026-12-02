import { connect } from "react-redux";
import ProfileMetricGridChart from "../../components/visualizations/ProfileMetricGridChart";
import { selectChartLoading } from "../../reducers/chartSlice";

function gridHasData(transformedData) {
  if (!transformedData?.length) return false;
  return transformedData.some((row) => row.showValue);
}

const mapStateToProps = (state, props) => {
  const { muni, chart, isSubregion, isRPAregion } = props;
  const isLoading = selectChartLoading(state);
  const tables = Object.keys(chart.tables);
  const columnsPerRow = chart.columnsPerRow ?? 4;

  const buildProps = (muniTables) => {
    const transform = chart.metricTransformer || chart.transformer;
    const transformed = transform(muniTables, chart);
    const metrics = transformed.map((row) => ({
      title: row.title,
      displayValue: row.displayValue != null ? String(row.displayValue) : "",
      showValue: Boolean(row.showValue),
    }));
    return {
      metrics,
      hasData: gridHasData(transformed),
      isLoading,
      columnsPerRow,
    };
  };

  if (isSubregion) {
    if (tables.every((table) => state.subregion.cache[table]?.[muni])) {
      const subregionTables = tables.reduce(
        (acc, table) => Object.assign(acc, { [table]: state.subregion.cache[table][muni] }),
        {},
      );
      return buildProps(subregionTables);
    }
  } else if (isRPAregion) {
    if (tables.every((table) => state.rparegion.cache[table]?.[muni])) {
      const rpaTables = tables.reduce(
        (acc, table) => Object.assign(acc, { [table]: state.rparegion.cache[table][muni] }),
        {},
      );
      return buildProps(rpaTables);
    }
  } else if (tables.every((table) => state.chart.cache[table]?.[muni])) {
    const muniTables = tables.reduce(
      (acc, table) => Object.assign(acc, { [table]: state.chart.cache[table][muni] }),
      {},
    );
    return buildProps(muniTables);
  }

  return {
    metrics: [],
    hasData: false,
    isLoading,
    columnsPerRow,
  };
};

const mapDispatchToProps = () => ({});

export default connect(mapStateToProps, mapDispatchToProps)(ProfileMetricGridChart);