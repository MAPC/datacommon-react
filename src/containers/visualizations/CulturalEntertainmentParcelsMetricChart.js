import { connect } from "react-redux";
import CulturalEntertainmentParcelsMetricChart from "../../components/visualizations/CulturalEntertainmentParcelsMetricChart";
import { selectChartLoading } from "../../reducers/chartSlice";

const mapStateToProps = (state, props) => {
  const { muni, chart, displayName } = props;
  const isLoading = selectChartLoading(state);
  const tables = Object.keys(chart.tables);
  const tableKey = tables[0];

  const buildProps = (muniTables) => {
    const transform = chart.metricTransformer || chart.transformer;
    const transformed = transform(muniTables, chart, displayName);
    const row = transformed?.[0] || {};
    return {
      cardTitle: row.cardTitle || "",
      subtitle: row.subtitle || "",
      primaryValue: row.primaryValue || "",
      primarySuffix: row.primarySuffix || "",
      secondaryLine: row.secondaryLine || "",
      hasData: Boolean(row.hasData),
      isLoading,
    };
  };

  if (tables.every((table) => state.chart.cache[table]?.[muni])) {
    const muniTables = tables.reduce(
      (acc, table) => Object.assign(acc, { [table]: state.chart.cache[table][muni] }),
      {},
    );
    return buildProps(muniTables);
  }

  return {
    cardTitle: "",
    subtitle: "",
    primaryValue: "",
    primarySuffix: "",
    secondaryLine: "",
    hasData: false,
    isLoading,
  };
};

export default connect(mapStateToProps)(CulturalEntertainmentParcelsMetricChart);