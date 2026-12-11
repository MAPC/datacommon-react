import locations from "../locations";
import { format, fetchYears } from "./shared";

const residentEmploymentColumns = [
  "municipal",
  "acs_year",
  "emp",
  "emp_me",
  "emp_p",
  "emp_mep",
  "unemp",
  "unemp_me",
  "unemp_p",
  "unemp_mep",
  "clf",
  "clf_me",
  "clf_p",
  "clf_mep"
];

const economy = {
    resident_employment: {
      type: "stacked-bar",
      title: "Employment of Residents",
      tooltip: { type: "countAndPercent", showTotals: true },
      xAxis: { label: "5-Year Estimates", format: format.string.default },
      yAxis: { label: "Population", format: format.number.localeString },
      tables: {
        "tabular.b23025_employment_acs_m": {
          columns: residentEmploymentColumns,
          yearCol: 'acs_year',
          specialFetch: async (municipality, dispatchUpdate) => {
            let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=b23025_employment_acs_m`;
            yearAPIReq = `${yearAPIReq}&columns=acs_year`;
            yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
            const yearResp = await fetch(yearAPIReq);
            const yearPayload = (await yearResp.json()) || {};
            const latestYear = yearPayload?.rows?.length > 0 ? yearPayload.rows[0].acs_year : '2020-24';
            const [start, end] = latestYear.split('-');
            const earliestYear = `${start- 5}-${end -5}`;

            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=b23025_employment_acs_m`;
            mainDataApi = `${mainDataApi}&columns=${residentEmploymentColumns.join(",")}`;
            mainDataApi = `${mainDataApi}&filters=municipal~${municipality},acs_year:${earliestYear},acs_year:${latestYear}&orderByColumn=acs_year&orderByDirection=DESC`;
            const response = await fetch(mainDataApi);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            dispatchUpdate(payload.rows || []);
          },
        },
      },
      labels: {
        emp: "Employed",
        unemp: "Unemployed",
      },
      source: "American Community Survey",
      timeframe: async () => {
        let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=b23025_employment_acs_m`;
        yearAPIReq = `${yearAPIReq}&columns=acs_year`;
        yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
        const response = await fetch(yearAPIReq);
        const payload = (await response.json()) || {};
        const latestYear = payload?.rows?.length > 0 ? payload.rows[0].acs_year : '2020-24';
        const [start, end] = latestYear.split('-');
        const earliestYear = `${start- 5}-${end -5}`;
        return `${earliestYear} and ${latestYear} 5-Year Estimates`;
      },
      datasetLinks: { "Labor Force (Municipal)": 129 },
      transformer: (tables, chart) => {
        const empData = tables["tabular.b23025_employment_acs_m"];
        if (empData.length < 1) {
          return [];
        }
        const transformedData = empData.reduce(
          (acc, row) =>
            acc.concat(
              Object.keys(chart.labels).map((key) => ({
                x: row[chart.tables["tabular.b23025_employment_acs_m"].yearCol],
                y: row[key],
                z: chart.labels[key],
                me: row[`${key}_me`],
                pct: row[`${key}_p`],
                pct_me: row[`${key}_mep`],
                totpop: row.clf,
                totpop_me: row.clf_me,
              })),
            ),
          [],
        );
        return transformedData;
      },
      subregionDataQuery: async (subregionId) => {
        let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=b23025_employment_acs_m`;
        yearAPIReq = `${yearAPIReq}&columns=acs_year`;
        yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
        const yearResp = await fetch(yearAPIReq);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload?.rows?.length > 0 ? yearPayload.rows[0].acs_year : '2020-24';
        const [start, end] = latestYear.split('-');
        const earliestYear = `${start- 5}-${end -5}`;

        let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=b23025_employment_acs_m`;
        mainDataApi = `${mainDataApi}&columns=${residentEmploymentColumns.join(",")}`;
        mainDataApi = `${mainDataApi}&filters=muni_id:${subregionId},acs_year:${earliestYear},acs_year:${latestYear}&orderByColumn=acs_year&orderByDirection=DESC`;
        return mainDataApi;
      },
      rparegionDataQuery: async (rpaId) => {
        let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=b23025_employment_acs_m`;
        yearAPIReq = `${yearAPIReq}&columns=acs_year`;
        yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
        const yearResp = await fetch(yearAPIReq);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload?.rows?.length > 0 ? yearPayload.rows[0].acs_year : '2020-24';
        const [start, end] = latestYear.split('-');
        const earliestYear = `${start- 5}-${end -5}`;

        let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=b23025_employment_acs_m`;
        mainDataApi = `${mainDataApi}&columns=${residentEmploymentColumns.join(",")}`;
        mainDataApi = `${mainDataApi}&filters=muni_id:${rpaId},acs_year:${earliestYear},acs_year:${latestYear}&orderByColumn=acs_year&orderByDirection=DESC`;
        return mainDataApi;
      },
    },
    emp_by_sector: {
      type: "stacked-area",
      title: "Employment by Industry",
      xAxis: { label: "Year", format: format.string.default },
      yAxis: {
        label: "Employment by Industry",
        format: format.number.localeString,
      },
      tables: {
        "tabular.econ_es202_naics_2d_m": {
          yearCol: "cal_year",
          columns: ["municipal", "cal_year", "naicstitle", "naicscode", "avgemp"],
        },
      },
      labels: {
        "11+21": "Agriculture, Forestry, Fishing, Hunting, and Mining",
        23: "Construction",
        "31-33": "Manufacturing",
        "42+44-45": "Wholesale and Retail Trade",
        "22+48-49": "Transportation, warehousing, and utilities",
        51: "Information",
        "52+53": "Finance, Insurance, Real Estate, and Rental and Leasing",
        "54+55+56": "Professional, technical, management, administrative, and waste management services",
        "61+62": "Education, health, and social services",
        "71+72": "Arts, entertainment, recreation, accommodation, and food services",
        81: "Other services (other than public administration)",
        92: "Public administration",
      },
      source: "Executive Office of Labor and Workforce Development (EOLWD)",
      timeframe: async () => {
        const years = await fetchYears("tabular", "econ_es202_naics_2d_m", "cal_year", null, "ASC");
        if (!years || years.length === 0) return "";
        return `${years[0]}-${years[years.length - 1]}`;
      },
      datasetLinks: {
        "2 Digit Sector: Employment & Avg Wkly Wages (Municipal)": 387,
      },
      transformer: (tables, chart) => {
        const indData = tables["tabular.econ_es202_naics_2d_m"];
        if (indData.length < 1) {
          return [];
        }
        const mapping = {};
        indData.forEach((row) => {
          if (!mapping[row.cal_year]) {
            mapping[row.cal_year] = {};
          }
          mapping[row.cal_year][row.naicscode] = row.avgemp || 0;
        });

        const combineCategories = (year) => {
          const getOrZero = (obj, key) => obj[key] || 0;
          return {
            "11+21": getOrZero(year, "11") + getOrZero(year, "21"),
            23: getOrZero(year, "23"),
            "31-33": getOrZero(year, "31-33"),
            "42+44-45": getOrZero(year, "42") + getOrZero(year, "44-45"),
            "22+48-49": getOrZero(year, "22") + getOrZero(year, "48-49"),
            51: getOrZero(year, "51"),
            "52+53": getOrZero(year, "52") + getOrZero(year, "53"),
            "54+55+56": getOrZero(year, "54") + getOrZero(year, "55") + getOrZero(year, "56"),
            "61+62": getOrZero(year, "61") + getOrZero(year, "62"),
            "71+72": getOrZero(year, "71") + getOrZero(year, "72"),
            81: getOrZero(year, "81"),
            92: getOrZero(year, "92"),
          };
        };
        const data = Object.keys(mapping).reduce((acc, year) => {
          const yearData = combineCategories(mapping[year]);
          return acc.concat(
            Object.keys(yearData).map((key) => ({
              x: parseInt(year),
              y: yearData[key],
              z: chart.labels[key],
            })),
          );
        }, []);
        return data;
      },
      subregionDataQuery: (subregionId) => {
        const columns = ["municipal", "cal_year", "naicstitle", "naicscode", "avgemp"];
        let urlQueryParams = `&schema=tabular&table=econ_es202_naics_2d_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&orderByColumn=cal_year&orderByDirection=ASC`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${subregionId}`;
        return urlQueryParams;
      },
      rparegionDataQuery: (rpaId) => {
        const columns = ["municipal", "cal_year", "naicstitle", "naicscode", "avgemp"];
        let urlQueryParams = `&schema=tabular&table=econ_es202_naics_2d_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&orderByColumn=cal_year&orderByDirection=ASC`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId}`;
        return urlQueryParams;
      },
    },
};

export default economy;
