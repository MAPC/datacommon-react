import { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";

function rowValue(row, column) {
  if (!row || !column) return null;
  const key = Object.keys(row).find((k) => k.toLowerCase() === String(column).toLowerCase());
  if (key == null) return null;
  const value = row[key];
  if (value == null || value === "" || value === " ") return null;
  return value;
}

function parseSortableValue(value, column) {
  if (value == null) return null;
  const col = String(column).toLowerCase();
  if (col === "d_date") {
    const time = Date.parse(String(value));
    return Number.isFinite(time) ? time : String(value).toLowerCase();
  }
  const n = Number(value);
  if (col !== "historic_n" && col !== "address" && col !== "legend" && Number.isFinite(n)) {
    return n;
  }
  return String(value).toLowerCase();
}

function compareRows(a, b, column, direction) {
  const aVal = parseSortableValue(rowValue(a, column), column);
  const bVal = parseSortableValue(rowValue(b, column), column);
  const aEmpty = aVal == null || aVal === "";
  const bEmpty = bVal == null || bVal === "";
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  let cmp = 0;
  if (typeof aVal === "number" && typeof bVal === "number") {
    cmp = aVal - bVal;
  } else {
    cmp = String(aVal).localeCompare(String(bVal), undefined, { sensitivity: "base", numeric: true });
  }
  return direction === "desc" ? -cmp : cmp;
}

function formatCellValue(value, column) {
  if (value == null) return "—";
  const col = String(column).toLowerCase();
  if (col === "d_date") {
    const time = Date.parse(String(value));
    if (Number.isFinite(time)) {
      return new Date(time).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    }
  }
  return String(value);
}

function columnClassName(column) {
  return `profile-data-table__col profile-data-table__col--${String(column).toLowerCase()}`;
}

export default function ProfileDataTable({
  rows,
  displayColumns,
  columnLabels,
  metadataTableKey,
  defaultSortColumn,
  pageSize,
  rowNounSingular,
  rowNounPlural,
  loadingStatus,
  emptyStatus,
  isLoading,
  hasData,
}) {
  const [sortColumn, setSortColumn] = useState(defaultSortColumn || displayColumns?.[0] || "");
  const [sortDirection, setSortDirection] = useState("asc");
  const [pageIndex, setPageIndex] = useState(0);

  useEffect(() => {
    setSortColumn(defaultSortColumn || displayColumns?.[0] || "");
    setSortDirection("asc");
    setPageIndex(0);
  }, [rows, defaultSortColumn, displayColumns]);

  const columns = useMemo(
    () => (displayColumns?.length ? displayColumns : Object.keys(rows?.[0] || {})),
    [displayColumns, rows],
  );

  const getHeaderLabel = (column) => {
    const label = columnLabels?.[column];
    if (typeof label === "string" && label.trim() !== "") return label.trim();
    const key = Object.keys(columnLabels || {}).find((k) => k.toLowerCase() === column.toLowerCase());
    if (key && columnLabels[key]) return columnLabels[key];
    return column.replace(/_/g, " ");
  };

  const sortedRows = useMemo(() => {
    const list = Array.isArray(rows) ? [...rows] : [];
    const col = sortColumn || columns[0];
    if (!col || !list.length) return list;
    list.sort((a, b) => compareRows(a, b, col, sortDirection));
    return list;
  }, [rows, sortColumn, sortDirection, columns]);

  const totalRows = sortedRows.length;
  const rowsPerPage = Math.max(1, pageSize || 100);
  const totalPages = Math.max(1, Math.ceil(totalRows / rowsPerPage));
  const safePageIndex = Math.min(pageIndex, totalPages - 1);
  const pageStart = safePageIndex * rowsPerPage;
  const pageRows = sortedRows.slice(pageStart, pageStart + rowsPerPage);

  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection((dir) => (dir === "asc" ? "desc" : "asc"));
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
    setPageIndex(0);
  };

  if (isLoading && !hasData) {
    return (
      <div className="component chart profile-data-table" role="status" aria-live="polite">
        <p className="profile-data-table__status">{loadingStatus}</p>
      </div>
    );
  }

  if (!hasData) {
    return (
      <div className="component chart profile-data-table" role="status">
        <p className="profile-data-table__status">{emptyStatus}</p>
      </div>
    );
  }

  const rangeStart = totalRows === 0 ? 0 : pageStart + 1;
  const rangeEnd = Math.min(pageStart + rowsPerPage, totalRows);

  return (
    <div className="component chart profile-data-table">
      <div className="profile-data-table__toolbar metadata">
        <p className="profile-data-table__count">
          {totalRows.toLocaleString()}
          {" "}
          {totalRows === 1 ? rowNounSingular : rowNounPlural}
          {totalRows > rowsPerPage ? (
            <span className="profile-data-table__range">
              {" "}
              · Showing
              {" "}
              {rangeStart.toLocaleString()}
              –
              {rangeEnd.toLocaleString()}
            </span>
          ) : null}
        </p>
        {totalPages > 1 ? (
          <div className="profile-data-table__pagination">
            <button
              type="button"
              className="profile-data-table__page-btn"
              disabled={safePageIndex <= 0}
              onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
            >
              Previous
            </button>
            <span className="profile-data-table__page-label">
              Page
              {" "}
              {safePageIndex + 1}
              {" "}
              of
              {" "}
              {totalPages}
            </span>
            <button
              type="button"
              className="profile-data-table__page-btn"
              disabled={safePageIndex >= totalPages - 1}
              onClick={() => setPageIndex((p) => Math.min(totalPages - 1, p + 1))}
            >
              Next
            </button>
          </div>
        ) : null}
      </div>
      <div className="profile-data-table__scroll">
        <table className="profile-data-table__grid profile-data-table__grid--inventory-areas">
          <thead>
            <tr>
              {columns.map((column) => {
                const isSorted = sortColumn === column;
                const ariaSort = isSorted ? (sortDirection === "asc" ? "ascending" : "descending") : "none";
                return (
                  <th key={column} scope="col" className={columnClassName(column)}>
                    <button
                      type="button"
                      className="profile-data-table__sort-btn"
                      onClick={() => handleSort(column)}
                      aria-sort={ariaSort}
                    >
                      <span className="profile-data-table__header-label">{getHeaderLabel(column)}</span>
                      <span className="profile-data-table__sort-icon" aria-hidden>
                        {isSorted ? (sortDirection === "asc" ? "▲" : "▼") : "↕"}
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row, index) => (
              <tr key={row.objectid ?? row.OBJECTID ?? `${pageStart + index}`}>
                {columns.map((column) => {
                  const value = rowValue(row, column);
                  return (
                    <td key={column} className={columnClassName(column)}>
                      {formatCellValue(value, column)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

ProfileDataTable.propTypes = {
  rows: PropTypes.arrayOf(PropTypes.object),
  displayColumns: PropTypes.arrayOf(PropTypes.string),
  columnLabels: PropTypes.objectOf(PropTypes.string),
  metadataTableKey: PropTypes.string,
  defaultSortColumn: PropTypes.string,
  pageSize: PropTypes.number,
  rowNounSingular: PropTypes.string,
  rowNounPlural: PropTypes.string,
  loadingStatus: PropTypes.string,
  emptyStatus: PropTypes.string,
  isLoading: PropTypes.bool.isRequired,
  hasData: PropTypes.bool.isRequired,
};

ProfileDataTable.defaultProps = {
  rows: [],
  displayColumns: [],
  columnLabels: {},
  metadataTableKey: "",
  defaultSortColumn: "",
  pageSize: 100,
  rowNounSingular: "record",
  rowNounPlural: "records",
  loadingStatus: "Loading…",
  emptyStatus: "No data for this municipality.",
};