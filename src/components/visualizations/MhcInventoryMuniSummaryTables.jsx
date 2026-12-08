import { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import ProfileAccordionSection from "./ProfileAccordionSection";
import locations from "../../constants/locations";

const MUNICIPALITY_SUMMARY_FIELD_KEYS = [
  "municipal",
  "total",
  "not_demolished",
  "type_building",
  "type_structure",
  "type_object",
  "type_burial_ground",
  "legend_inventoried",
  "legend_nrhp",
  "legend_nrhp_lhd",
  "legend_lhd",
  "legend_pr",
  "legend_ma_hl",
];

const FALLBACK_LABELS = {
  municipal: "Municipality",
  total: "Total historic points",
  not_demolished: "Not demolished",
  type_building: "Building Count",
  type_structure: "Structure Count",
  type_object: "Object Count",
  type_burial_ground: "Burial ground Count",
  legend_inventoried: "Count of Inventoried property",
  legend_nrhp: "Count of NRHP",
  legend_nrhp_lhd: "Count of NRHP and LHD",
  legend_lhd: "Count of Local historic district",
  legend_pr: "Count of Preservation restriction",
  legend_ma_hl: "Count of Massachusetts historic landmark",
};

function summaryMeasureLabel(fieldKey, columnAliasByName) {
  const aliasKey = Object.keys(columnAliasByName).find((k) => k.toLowerCase() === fieldKey);
  const alias = aliasKey != null ? columnAliasByName[aliasKey] : "";
  const raw = (typeof alias === "string" && alias.trim() !== "")
    ? alias.trim()
    : FALLBACK_LABELS[fieldKey] || fieldKey.replace(/_/g, " ");
  return raw.replace(/\blegend\b/gi, "").replace(/\s{2,}/g, " ").trim();
}

function rowValue(row, column) {
  const key = Object.keys(row || {}).find((k) => k.toLowerCase() === column.toLowerCase());
  if (key == null) return null;
  const value = row[key];
  if (value == null || value === "" || value === " ") return null;
  return value;
}

async function fetchGisdataColumnAliases(tableKey) {
  const tableKeyStr = String(tableKey || "");
  const firstDot = tableKeyStr.indexOf(".");
  if (firstDot === -1) return {};

  const schema = tableKeyStr.slice(0, firstDot);
  const table = tableKeyStr.slice(firstDot + 1);
  const token = import.meta.env.VITE_MAPC_API_TOKEN;

  try {
    const res = await fetch(
      `${locations.BROWSER_API}/metadata?token=${token}&database=gisdata&schema=${encodeURIComponent(schema)}&table=${encodeURIComponent(table)}&useNewMetadata=true`,
    );
    if (!res.ok) return {};

    const json = await res.json();
    const metadataContainer = json?.data ?? json;
    let metadataArray = [];
    if (Array.isArray(metadataContainer)) {
      metadataArray = metadataContainer;
    } else {
      const maybeFirst = Object.values(metadataContainer || {})[0];
      metadataArray = Array.isArray(maybeFirst) ? maybeFirst : [];
    }

    const aliases = {};
    metadataArray.forEach((col) => {
      aliases[String(col?.name)] = col?.alias ?? "";
    });
    return aliases;
  } catch (err) {
    console.error("Failed to fetch gisdata column aliases for:", tableKeyStr, err);
    return {};
  }
}

function formatCount(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return value == null ? "—" : String(value);
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n);
}

function buildTableRows(row, fieldKeys, columnAliasByName) {
  return fieldKeys
    .map((fieldKey) => {
      const value = rowValue(row, fieldKey);
      if (value == null) return null;
      const label = summaryMeasureLabel(fieldKey, columnAliasByName);
      const displayValue = fieldKey === "municipal" ? String(value) : formatCount(value);
      return { key: fieldKey, label, value: displayValue };
    })
    .filter(Boolean);
}

function SummaryTable({ rows }) {
  if (!rows.length) {
    return <p className="profile-data-table__status">Summary counts are not available.</p>;
  }
  return (
    <table className="profile-data-table__grid profile-muni-summary-table">
      <thead>
        <tr>
          <th scope="col">Measure</th>
          <th scope="col">Count</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((entry) => (
          <tr key={entry.key}>
            <th scope="row">{entry.label}</th>
            <td>{entry.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

SummaryTable.propTypes = {
  rows: PropTypes.arrayOf(PropTypes.shape({
    key: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
    value: PropTypes.string.isRequired,
  })).isRequired,
};

export default function MhcInventoryMuniSummaryTables({
  summaryRow,
  metadataTableKey,
  isLoading,
  hasData,
}) {
  const [columnAliasByName, setColumnAliasByName] = useState({});

  useEffect(() => {
    let cancelled = false;
    if (!metadataTableKey) {
      setColumnAliasByName({});
      return undefined;
    }
    fetchGisdataColumnAliases(metadataTableKey).then((aliases) => {
      if (!cancelled) setColumnAliasByName(aliases);
    });
    return () => {
      cancelled = true;
    };
  }, [metadataTableKey]);

  const municipalitySummaryRows = useMemo(
    () => (
      summaryRow
        ? buildTableRows(summaryRow, MUNICIPALITY_SUMMARY_FIELD_KEYS, columnAliasByName)
        : []
    ),
    [summaryRow, columnAliasByName],
  );

  if (isLoading && !hasData) {
    return (
      <div className="mhc-inventory-muni-tables" role="status" aria-live="polite">
        <p className="profile-data-table__status">Loading inventory summary…</p>
      </div>
    );
  }

  if (!hasData) {
    return (
      <div className="mhc-inventory-muni-tables" role="status">
        <p className="profile-data-table__status">No historic inventory summary for this municipality.</p>
      </div>
    );
  }

  return (
    <div className="mhc-inventory-muni-tables">
      <ProfileAccordionSection title="Municipality summary" defaultOpen>
        <SummaryTable rows={municipalitySummaryRows} />
      </ProfileAccordionSection>
    </div>
  );
}

MhcInventoryMuniSummaryTables.propTypes = {
  summaryRow: PropTypes.object,
  metadataTableKey: PropTypes.string,
  isLoading: PropTypes.bool.isRequired,
  hasData: PropTypes.bool.isRequired,
};

MhcInventoryMuniSummaryTables.defaultProps = {
  summaryRow: null,
  metadataTableKey: "mapc.mhc_inventory_muni",
};
