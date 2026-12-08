import { connect } from "react-redux";
import MhcInventoryMuniSummaryTables from "../../components/visualizations/MhcInventoryMuniSummaryTables";
import { selectChartLoading } from "../../reducers/chartSlice";

const mapStateToProps = (state, props) => {
  const { muni, chart } = props;
  const isLoading = selectChartLoading(state);
  const tables = Object.keys(chart.tables);
  const tableKey = tables[0];

  if (!tables.every((table) => state.chart.cache[table]?.[muni])) {
    return {
      summaryRow: null,
      metadataTableKey: chart.metadataTableKey || "",
      hasData: false,
      isLoading,
    };
  }

  const muniTables = tables.reduce(
    (acc, table) => Object.assign(acc, { [table]: state.chart.cache[table][muni] }),
    {},
  );
  const rows = typeof chart.transformer === "function"
    ? chart.transformer(muniTables, chart)
    : muniTables[tableKey] || [];
  const summaryRow = rows?.[0] || null;

  return {
    summaryRow,
    metadataTableKey: chart.metadataTableKey || "",
    hasData: Boolean(summaryRow),
    isLoading,
  };
};

export default connect(mapStateToProps)(MhcInventoryMuniSummaryTables);
