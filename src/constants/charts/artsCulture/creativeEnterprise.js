import colors from "../../colors";
import locations from "../../locations";
import { notNothing, format, fetchYears, formatYearRange } from "../shared";

export const creativeEnterpriseIndustries = [
  ["aarmanf_sg", "Arts and Architectural Manufacturing"],
  ["archdes_sg", "Architecture and Design"],
  ["artsret_sg", "Arts-related Retail"],
  ["culpres_sg", "Culture and Preservation"],
  ["mchmanf_sg", "Machinery and Communications Manufacturing"],
  ["market_sg", "Marketing"],
  ["mtlmanf_sg", "Materials Manufacturing"],
  ["media_sg", "Media"],
  ["motelep_sg", "Motion Picture and Teleproduction"],
  ["musreco_sg", "Music Recording"],
  ["print_sg", "Printing"],
  ["publish_sg", "Publishing"],
  ["perform_sg", "Visual Arts, Music, and Other Performing Arts"],
  ["wholesa_sg", "Wholesale Art Stores"],
];

export const creativeEnterpriseShareColumn = (shareColumn) => shareColumn.replace(/_sg$/, "");

export const creativeEnterpriseIndustryOrder = creativeEnterpriseIndustries.map(([, label]) => label);

const creativeEnterpriseShareColumns = new Set(creativeEnterpriseIndustries.map(([column]) => column));
const creativeEnterpriseCountColumns = new Set(
  creativeEnterpriseIndustries.map(([column]) => creativeEnterpriseShareColumn(column)),
);

export const creativeEnterpriseColors = Object.fromEntries(
  creativeEnterpriseIndustries.map(([column], index) => {
    const palette = Array.from(colors.CHART.EXTENDED.values());
    return [column, palette[index % palette.length]];
  }),
);

export const creativeEnterpriseIndustryValueModes = [
  {
    key: "percent",
    label: "Percent",
    toggleTitle: "Show share of creative enterprises by industry (percent)",
    yAxis: {
      label: "Share (%)",
      format: (d) => (notNothing(d) ? `${(d * 100).toFixed(1)}%` : ""),
    },
  },
  {
    key: "count",
    label: "Count",
    toggleTitle: "Show number of creative enterprises by industry",
    yAxis: {
      label: "Count",
      format: format.number.integer,
      integerTicks: true,
    },
  },
];

export const creativeEnterpriseIndustryMetricTransformer = (tables, chart) => {
  const row = tables["tabular.creative_economy_m"]?.[0];
  if (!row) return [];

  const valueMode = chart.valueMode || chart.defaultValueMode || "percent";
  return creativeEnterpriseIndustries.map(([shareColumn, label]) => {
    const dataColumn =
      valueMode === "count" ? creativeEnterpriseShareColumn(shareColumn) : shareColumn;
    const raw = Number(row[dataColumn]);
    const hasValue = Number.isFinite(raw);
    let displayValue = "";
    if (hasValue) {
      displayValue =
        valueMode === "percent"
          ? `${(raw * 100).toFixed(1)}%`
          : new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(raw);
    }
    return {
      title: label,
      displayValue,
      showValue: hasValue,
    };
  });
};

export const filterCreativeEnterpriseViewData = (rows, chart) => {
  if (!rows?.length) return rows;
  const valueMode = chart.valueMode || chart.defaultValueMode || "percent";
  const keepBase = new Set(["municipal", "data_year", "ceemp", "ceempl_sg"]);
  return rows.map((row) =>
    Object.fromEntries(
      Object.entries(row).filter(([key]) => {
        if (keepBase.has(key)) return true;
        if (valueMode === "percent") return creativeEnterpriseShareColumns.has(key);
        return creativeEnterpriseCountColumns.has(key);
      }),
    ),
  );
};

const creativeEnterpriseColumns = [
  "municipal",
  "data_year",
  "ceemp",
  "ceempl_sg",
  ...creativeEnterpriseIndustries.map(([column]) => column),
  ...creativeEnterpriseIndustries.map(([column]) => creativeEnterpriseShareColumn(column)),
];

export const creativeEnterpriseTable = {
  yearCol: "data_year",
  latestYearOnly: true,
  columns: creativeEnterpriseColumns,
};

export const creativeEnterpriseTimeframe = async () => {
  const years = await fetchYears("tabular", "creative_economy_m", "data_year", 1);
  return formatYearRange(years);
};

export const creativeEnterpriseTimeframeRange = async () => {
  const [earliest] = await fetchYears("tabular", "creative_economy_m", "data_year", 1, "ASC");
  const [latest] = await fetchYears("tabular", "creative_economy_m", "data_year", 1, "DESC");
  if (earliest != null && latest != null && earliest !== latest) {
    return `${earliest}-${latest}`;
  }
  return formatYearRange(latest ?? earliest);
};

export const creativeEnterpriseCoreEmployeeTimeseriesTable = {
  yearCol: "data_year",
  latestYearOnly: false,
  columns: ["municipal", "data_year", "ccoemploy"],
  specialFetch: async (municipality, dispatchUpdate) => {
    const columns = ["municipal", "data_year", "ccoemploy"];
    let url = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=creative_economy_m`;
    url = `${url}&columns=${columns.join(",")}&filters=municipal~${municipality}`;
    url = `${url}&orderByColumn=data_year&orderByDirection=ASC`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const payload = (await response.json()) || {};
    dispatchUpdate(payload.rows || []);
  },
};
