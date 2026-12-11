import locations from "../locations";

export const notNothing = (d) => typeof d !== "undefined" && d != null;

export const format = {
  string: {
    blank: () => "",
    default: (d) => (notNothing(d) ? String(d) : ""),
  },
  number: {
    thousands: (d) => (notNothing(d) ? `${(d / 1000).toFixed(0)}k` : ""),
    percentage: (d) => (notNothing(d) ? `${d * 100}%` : ""),
    integer: (d) => (notNothing(d) ? d.toFixed(0) : ""),
    nearestTenth: (d) => (notNothing(d) ? d.toFixed(1) : ""),
    ignoreFloat: (d) => (notNothing(d) && d % 1 == 0 ? d.toFixed(0) : ""),
    integerPercentage: (d) => (notNothing(d) ? `${(d * 100).toFixed(0)}%` : ""),
    // For charts where the data is already in percent (0-100), not a ratio (0-1)
    integerPercent: (d) => (notNothing(d) ? `${d.toFixed(0)}%` : ""),
    localeString: (d) => (notNothing(d) ? d.toLocaleString() : ""),
    currency : (d) => (notNothing(d) ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD'}).format(d) : "")
  },
};

export const fetchYears = async (schema, table, yearCol, limit, orderDir = "DESC", extraQueryParams = "") => {
  const tabular_api = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=${schema}&table=${table}`;
  let query = `${tabular_api}&columns=DISTINCT(${yearCol}) as latest_year&orderByColumn=${yearCol}&orderByDirection=${orderDir}`;
  if (limit) {
    query = `${query}&limit=${limit}`;
  }
  if (extraQueryParams) {
    const suffix = extraQueryParams.startsWith("&") ? extraQueryParams : `&${extraQueryParams}`;
    query = `${query}${suffix}`;
  }

  try {
    const response = await fetch(query);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = (await response.json()) || {};
    return data.rows?.map((row) => row.latest_year) || [];
  } catch (error) {
    console.error("Error fetching latest year:", error);
    return [];
  }
};

export const formatYearRange = (latestYear) => {
  if (latestYear == null || latestYear === "") return null;
  const raw = Array.isArray(latestYear) ? latestYear[0] : latestYear;
  const yearStr = String(raw);
  // Handle ACS year range format (e.g., "2019-23")
  const [startStr, endStr] = yearStr.split("-");
  if (startStr && endStr) {
    const startYear = parseInt(startStr);
    const endYear = parseInt("20" + endStr);
    return `${startYear}-${endYear}`;
  }
  return yearStr;
};

export const getFormattedYearRange = async (schema, table, yearCol, limit, orderDir) => {
  const latestYear = await fetchYears(schema, table, yearCol, limit, orderDir);
  return formatYearRange(latestYear);
};

/**
 * True when chart metadata indicates American Community Survey (ACS) data.
 * Used for tooltips: "Estimate" / survey MOE wording instead of "Count" for tallies.
 */
export const chartSourceIsAcs = (chart) => {
  const s = chart?.source;
  if (typeof s !== "string" || !s.trim()) return false;
  return /american community survey/i.test(s) || /\bACS\b/i.test(s);
};
