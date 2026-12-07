import { connect } from "react-redux";
import ProfileDataTable from "../../components/visualizations/ProfileDataTable";
import { selectChartLoading } from "../../reducers/chartSlice";

const mapStateToProps = (state, props) => {
  const { muni, chart } = props;
  const isLoading = selectChartLoading(state);
  const tables = Object.keys(chart.tables);
  const tableKey = tables[0];

  if (!tables.every((table) => state.chart.cache[table]?.[muni])) {
    return {
      rows: [],
      displayColumns: chart.displayColumns || [],
      columnLabels: chart.columnLabels || {},
      metadataTableKey: chart.metadataTableKey || "",
      defaultSortColumn: chart.defaultSortColumn || "",
      pageSize: chart.pageSize || 100,
      rowNounSingular: chart.rowNounSingular || "record",
      rowNounPlural: chart.rowNounPlural || "records",
      loadingStatus: chart.loadingStatus || "Loading…",
      emptyStatus: chart.emptyStatus || "No data for this municipality.",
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

  return {
    rows,
    displayColumns: chart.displayColumns || [],
    columnLabels: chart.columnLabels || {},
    metadataTableKey: chart.metadataTableKey || "",
    defaultSortColumn: chart.defaultSortColumn || "",
    pageSize: chart.pageSize || 100,
    rowNounSingular: chart.rowNounSingular || "record",
    rowNounPlural: chart.rowNounPlural || "records",
    loadingStatus: chart.loadingStatus || "Loading…",
    emptyStatus: chart.emptyStatus || "No data for this municipality.",
    hasData: Array.isArray(rows) && rows.length > 0,
    isLoading,
  };
};

export default connect(mapStateToProps)(ProfileDataTable);