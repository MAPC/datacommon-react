import locations from "../locations";
import { format, fetchYears, formatYearRange } from "./shared";

const internetUsageByIncomeColumns = [
  "municipal",
  "acs_year",
  "lt20dia",
  "lt20diam",
  "lt20dia_p",
  "lt20dia_mp",
  "lt20nin",
  "lt20ninm",
  "lt20nin_p",
  "lt20nin_mp",
  "i2074di",
  "i2074dim",
  "i2074di_p",
  "i2074di_mp",
  "i2074ni",
  "i2074nim",
  "i2074ni_p",
  "i2074ni_mp",
  "mt74dia",
  "mt74diam",
  "mt74dia_p",
  "mt74dia_mp",
  "mt74nin",
  "mt74ninm",
  "mt74nin_p",
  "mt74nin_mp",
];

const internetSubscriptionTypesColumns = [
  "municipal",
  "acs_year",
  "dialo",
  "dialom",
  "dialo_p",
  "dialo_mp",
  "cdpinto",
  "cdpintom",
  "cdpinto_p",
  "cdpinto_mp",
  "bbfib",
  "bbfibm",
  "bbfib_p",
  "bbfib_mp",
];

const digitalEquity = {
    no_computer_access: {
      type: "gauge",
      title: "Percent Household Has No Computer Devices",
      minValue: 0,
      maxValue: 100,
      valueColor: "#44aa44",
      backgroundColor: "#e0e0e0",
      showUnit: true,
      unit: "%",
      showLabels: true,
      valueFormat: (d) => d.toFixed(1),
      width: 500,
      height: 400,
      tables: {
        "tabular.s2801_computer_internet_acs_m_noint": {
          yearCol: "acs_year",
          latestYearOnly: true,
          columns: [ "municipal", "acs_year", "nocmp_p", "nocmp_mp"],
          specialFetch: async (municipality, dispatchUpdate) => {
            // TODO: Maybe make backend improvement to prevent 3 requests here
            let countyIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=county_id`;
            countyIdsApi = `${countyIdsApi}&filters=muni_name~${municipality}`;
            const countyIdResp = await fetch(countyIdsApi);
            const countyIdData = (await countyIdResp.json()) || {};
            const countyId = countyIdData.rows?.length ? countyIdData.rows[0].county_id : "unknown";

            const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
            const year = years.length ? years[0] : "unknown";

            const columns = ["municipal", "acs_year", "nocmp", "nocmpm", "nocmp_p", "nocmp_mp"];
            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
            mainDataApi = `${mainDataApi}&columns=${columns.join(",")}`;
            mainDataApi = `${mainDataApi}&filters=acs_year:${year}`;
            mainDataApi = `${mainDataApi}&orFilters=muni_id:${countyId},muni_id:353,municipal~${municipality}`;
            const response = await fetch(mainDataApi);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            const rows = payload.rows || [];

            // Sort rows by muni_id ascending
            rows.sort((a, b) => {
              const aId = Number(a.muni_id);
              const bId = Number(b.muni_id);
              if (Number.isNaN(aId) || Number.isNaN(bId)) {
                return 0;
              }
              return aId - bId;
            });

            dispatchUpdate(rows);
          },
        },
      },
      source: "American Community Survey (ACS)",
      datasetLinks: {
        "Computers and Internet Subscriptions (Municipal)": 455,
      },
      timeframe: async () => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        return years[0] || "N/A";
      },
      transformer: (tables) => {
        const data = tables["tabular.s2801_computer_internet_acs_m_noint"];
        if (!data || data.length < 1) {
          return [{ value: 0, marginOfError: null }];
        }
        const row = data[0];
        const noComputer = parseFloat(row.nocmp_p) || 0;
        const marginOfError = row.nocmp_mp !== null && row.nocmp_mp !== undefined ? parseFloat(row.nocmp_mp) : null;
        const value = Math.max(0, Math.min(100, noComputer));
        const count = row.nocmp !== null && row.nocmp !== undefined ? parseFloat(row.nocmp) : null;
        const countMarginOfError = row.nocmpm !== null && row.nocmpm !== undefined ? parseFloat(row.nocmpm) : null;
        return [{ value, marginOfError, count, countMarginOfError }];
      },
      subregionDataQuery: async (subregionId) => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "acs_year", "nocmp", "nocmpm", "nocmp_p", "nocmp_mp"];
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${columns.join(",")}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${subregionId}`;
        return queryString;
      },
      rparegionDataQuery: async (rpaRegion) => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "acs_year", "nocmp", "nocmpm", "nocmp_p", "nocmp_mp"];
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${columns.join(",")}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${rpaRegion}`;
        return queryString;
      },
    },
    internet_access: {
      type: "gauge",
      title: "Percent Household Has No Internet",
      minValue: 0,
      maxValue: 100,
      valueColor: "#44aa44",
      backgroundColor: "#e0e0e0",
      showUnit: true,
      unit: "%",
      showLabels: true,
      valueFormat: (d) => d.toFixed(1),
      width: 500,
      height: 400,
      tables: {
        "tabular.s2801_computer_internet_acs_m_no_internet": {
          yearCol: "acs_year",
          latestYearOnly: true,
          columns: ["municipal", "acs_year", "noint_p", "noint_mp"],
          specialFetch: async (municipality, dispatchUpdate) => {
            // TODO: Maybe make backend improvement to prevent 3 requests here
            let countyIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=county_id`;
            countyIdsApi = `${countyIdsApi}&filters=muni_name~${municipality}`;
            const countyIdResp = await fetch(countyIdsApi);
            const countyIdData = (await countyIdResp.json()) || {};
            const countyId = countyIdData.rows?.length ? countyIdData.rows[0].county_id : "unknown";

            const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
            const year = years.length ? years[0] : "unknown";

            const columns = ["municipal", "acs_year", "noint", "nointm", "noint_p", "noint_mp"];
            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
            mainDataApi = `${mainDataApi}&columns=${columns.join(",")}`;
            mainDataApi = `${mainDataApi}&filters=acs_year:${year}`;
            mainDataApi = `${mainDataApi}&orFilters=muni_id:${countyId},muni_id:353,municipal~${municipality}`;
            const response = await fetch(mainDataApi);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            const rows = payload.rows || [];

            rows.sort((a, b) => {
              const aId = Number(a.muni_id);
              const bId = Number(b.muni_id);
              if (Number.isNaN(aId) || Number.isNaN(bId)) {
                return 0;
              }
              return aId - bId;
            });
            dispatchUpdate(rows);
          },
        },
      },
      source: "American Community Survey (ACS)",
      datasetLinks: {
        "Computers and Internet Subscriptions (Municipal)": 455,
      },
      timeframe: async () => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        return years[0] || "N/A";
      },
      transformer: (tables) => {
        const data = tables["tabular.s2801_computer_internet_acs_m_no_internet"];
        if (!data || data.length < 1) {
          return [{ value: 0, marginOfError: null }];
        }
        const row = data[0];
        const noInternet = row.noint_p !== null && row.noint_p !== undefined ? parseFloat(row.noint_p) : 0;
        const marginOfError = row.noint_mp !== null && row.noint_mp !== undefined ? parseFloat(row.noint_mp) : null;
        const value = isNaN(noInternet) ? 0 : Math.max(0, Math.min(100, noInternet));
        const count = row.noint !== null && row.noint !== undefined ? parseFloat(row.noint) : null;
        const countMarginOfError = row.nointm !== null && row.nointm !== undefined ? parseFloat(row.nointm) : null;
        return [{ value, marginOfError, count, countMarginOfError }];
      },
      subregionDataQuery: async (subregionId) => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "acs_year", "noint", "nointm", "noint_p", "noint_mp"];
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${columns.join(",")}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${subregionId}`;
        return queryString;
      },
      rparegionDataQuery: async (rpaId) => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "acs_year", "noint", "nointm", "noint_p", "noint_mp"];
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${columns.join(",")}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${rpaId}`;
        return queryString;
      },
    },
    smartphone_only: {
      type: "gauge",
      title: "Percent Has One or More Types of Computing Devices: Smartphone Only",
      minValue: 0,
      maxValue: 100,
      valueColor: "#44aa44",
      backgroundColor: "#e0e0e0",
      showUnit: true,
      unit: "%",
      showLabels: true,
      valueFormat: (d) => d.toFixed(1),
      width: 500,
      height: 400,
      tables: {
        "tabular.s2801_computer_internet_acs_m_smartphone": {
          yearCol: "acs_year",
          latestYearOnly: true,
          columns: ["municipal", "acs_year", "moblo_p", "moblo_mp"],
          specialFetch: async (municipality, dispatchUpdate) => {
            // TODO: Maybe make backend improvement to prevent 3 requests here
            let countyIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=county_id`;
            countyIdsApi = `${countyIdsApi}&filters=muni_name~${municipality}`;
            const countyIdResp = await fetch(countyIdsApi);
            const countyIdData = (await countyIdResp.json()) || {};
            const countyId = countyIdData.rows?.length ? countyIdData.rows[0].county_id : "unknown";

            const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
            const year = years.length ? years[0] : "unknown";

            const columns = ["municipal", "acs_year", "moblo", "moblom", "moblo_p", "moblo_mp"];
            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
            mainDataApi = `${mainDataApi}&columns=${columns.join(",")}`;
            mainDataApi = `${mainDataApi}&filters=acs_year:${year}`;
            mainDataApi = `${mainDataApi}&orFilters=muni_id:${countyId},muni_id:353,municipal~${municipality}`;
            const response = await fetch(mainDataApi);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            const rows = payload.rows || [];
            rows.sort((a, b) => {
              const aId = Number(a.muni_id);
              const bId = Number(b.muni_id);
              if (Number.isNaN(aId) || Number.isNaN(bId)) {
                return 0;
              }
              return aId - bId;
            });

            dispatchUpdate(rows);
          },
        },
      },
      source: "American Community Survey (ACS)",
      datasetLinks: {
        "Computers and Internet Subscriptions (Municipal)": 455,
      },
      timeframe: async () => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        return years[0] || "N/A";
      },
      transformer: (tables) => {
        const data = tables["tabular.s2801_computer_internet_acs_m_smartphone"];
        if (!data || data.length < 1) {
          return [{ value: 0, marginOfError: null }];
        }
        const row = data[0];
        const smartphoneOnly = row.moblo_p !== null && row.moblo_p !== undefined ? parseFloat(row.moblo_p) : 0;
        const marginOfError = row.moblo_mp !== null && row.moblo_mp !== undefined ? parseFloat(row.moblo_mp) : null;
        const value = isNaN(smartphoneOnly) ? 0 : Math.max(0, Math.min(100, smartphoneOnly));
        const marginOfErrorSafe = isNaN(marginOfError) ? null : marginOfError;
        const count = row.moblo !== null && row.moblo !== undefined ? parseFloat(row.moblo) : null;
        const countMarginOfError = row.moblom !== null && row.moblom !== undefined ? parseFloat(row.moblom) : null;
        return [{ value, marginOfError: marginOfErrorSafe, count, countMarginOfError }];
      },
      subregionDataQuery: async (subregionId) => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "acs_year", "moblo", "moblom", "moblo_p", "moblo_mp"];
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${columns.join(",")}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${subregionId}`;
        return queryString;
      },
      rparegionDataQuery: async (rpaId) => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "acs_year", "moblo", "moblom", "moblo_p", "moblo_mp"];
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${columns.join(",")}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${rpaId}`;
        return queryString;
      },
    },
    internet_usage_by_income: {
      type: "stacked-bar",
      title: "Lack of Access to Internet by Income Level",
      tooltip: { type: "percentAndCount" },
      xAxis: {
        label: "Household Income Level",
        format: format.string.default,
        sort: (a, b) => {
          const order = ["Below $20000", "$20000 - $74999", "$75000+"];
          return order.indexOf(a) - order.indexOf(b);
        },
      },
      yAxis: {
        label: "Percent of Household",
        format: (d) => {
          if (d == null || isNaN(d)) return "";
          const num = Number(d);
          return `${num.toFixed(1)}%`;
        },
      },
      tables: {
        // Use a dedicated cache key so we always fetch income columns (gauges use same table but different columns and would otherwise overwrite cache)
        "tabular.s2801_computer_internet_acs_m_income": {
          yearCol: "acs_year",
          latestYearOnly: true,
          columns: internetUsageByIncomeColumns,
          specialFetch: async (municipality, dispatchUpdate) => {
            const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
            const year = years.length ? years[0] : "unknown";

            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
            mainDataApi = `${mainDataApi}&columns=${internetUsageByIncomeColumns.join(",")}`;
            mainDataApi = `${mainDataApi}&filters=acs_year:${year},municipal~${municipality}`;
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
        "dial-up only": "Dial-up only",
        "no internet": "No internet",
      },
      datasetLinks: { "Computers and Internet Subscriptions (Municipal)": 455 },
      source: "American Community Survey (ACS)",
      timeframe: async () => {
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        return years[0] ? formatYearRange(years[0]) : "N/A";
      },
      transformer: (tables, chart) => {
        const data = tables["tabular.s2801_computer_internet_acs_m_income"];
        if (!data || data.length < 1) {
          return [];
        }
        const row = data[0];
        const parse = (v) => {
          if (v == null || v === "" || v === undefined) return 0;
          const parsed = parseFloat(v);
          return isNaN(parsed) ? 0 : parsed;
        };
        const parseMe = (v) => {
          if (v == null || v === "" || v === undefined) return undefined;
          const parsed = parseFloat(v);
          return isNaN(parsed) ? undefined : parsed;
        };
        const categories = [
          {
            x: "Below $20000",
            dialUp: "lt20dia_p",
            noInternet: "lt20nin_p",
            dialUpMe: "lt20dia_mp",
            noInternetMe: "lt20nin_mp",
            dialUpCount: "lt20dia",
            noInternetCount: "lt20nin",
            dialUpCountMe: "lt20diam",
            noInternetCountMe: "lt20ninm",
          },
          {
            x: "$20000 - $74999",
            dialUp: "i2074di_p",
            noInternet: "i2074ni_p",
            dialUpMe: "i2074di_mp",
            noInternetMe: "i2074ni_mp",
            dialUpCount: "i2074di",
            noInternetCount: "i2074ni",
            dialUpCountMe: "i2074dim",
            noInternetCountMe: "i2074nim",
          },
          {
            x: "$75000+",
            dialUp: "mt74dia_p",
            noInternet: "mt74nin_p",
            dialUpMe: "mt74dia_mp",
            noInternetMe: "mt74nin_mp",
            dialUpCount: "mt74dia",
            noInternetCount: "mt74nin",
            dialUpCountMe: "mt74diam",
            noInternetCountMe: "mt74ninm",
          },
        ];
        const dialUpLabel = chart.labels && chart.labels["dial-up only"] ? chart.labels["dial-up only"] : "Dial-up only";
        const noInternetLabel = chart.labels && chart.labels["no internet"] ? chart.labels["no internet"] : "No internet";
        const zOrder = { [dialUpLabel]: 0, [noInternetLabel]: 1 };
        const parseCount = (v) => {
          if (v == null || v === "" || v === undefined) return undefined;
          const parsed = parseFloat(v);
          return isNaN(parsed) ? undefined : parsed;
        };
        return categories.flatMap((cat) => [
          {
            x: cat.x,
            y: parse(row[cat.dialUp]),
            z: dialUpLabel,
            order: zOrder[dialUpLabel],
            me: parseMe(row[cat.dialUpMe]),
            count: parseCount(row[cat.dialUpCount]),
            countMarginOfError: parseCount(row[cat.dialUpCountMe]),
          },
          {
            x: cat.x,
            y: parse(row[cat.noInternet]),
            z: noInternetLabel,
            order: zOrder[noInternetLabel],
            me: parseMe(row[cat.noInternetMe]),
            count: parseCount(row[cat.noInternetCount]),
            countMarginOfError: parseCount(row[cat.noInternetCountMe]),
          },
        ]);
      },
      subregionDataQuery: async (subregionId) => {
        const selectList = internetUsageByIncomeColumns.join(",");
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${selectList}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${subregionId}`;
        return queryString;
      },
      rparegionDataQuery: async (rpaId) => {
        const selectList = internetUsageByIncomeColumns.join(",");
        const years = await fetchYears("tabular", "s2801_computer_internet_acs_m", "acs_year", 1);
        const year = years.length ? years[0] : "unknown";

        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${selectList}`;
        queryString = `${queryString}&filters=acs_year:${year},muni_id:${rpaId}`;
        return queryString;
      },
    },
    internet_subscription_types: {
      type: "grouped-bar",
      title: "Internet Subscription Types",
      tooltip: { type: "percentAndCount" }, // Used by GroupedBarChart to format percent + margin-of-error + counts
      xAxis: {
        label: "Subscription Type",
        format: format.string.default,
        sort: (a, b) => {
          const order = ["Broadband (Cable, DSL)", "Cellular Plan", "Dial-up"];
          return order.indexOf(a) - order.indexOf(b);
        },
      },
      yAxis: {
        label: "Percent (%)",
        format: (d) => {
          if (d == null || isNaN(d)) return "";
          const num = Number(d);
          return `${num.toFixed(1)}%`;
        },
      },
      tables: {
        "tabular.s2801_computer_internet_acs_m_subscription": {
          columns: internetSubscriptionTypesColumns,
          specialFetch: async (municipality, dispatchUpdate) => {
            let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
            yearAPIReq = `${yearAPIReq}&columns=acs_year`;
            yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
            const yearResp = await fetch(yearAPIReq);
            const yearPayload = (await yearResp.json()) || {};
            const latestYear = yearPayload?.rows?.length > 0 ? yearPayload.rows[0].acs_year : '2020-24';
            const [start, end] = latestYear.split('-');
            const earliestYear = `${start- 5}-${end -5}`;

            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
            mainDataApi = `${mainDataApi}&columns=${internetSubscriptionTypesColumns.join(",")}`;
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
      datasetLinks: { "Computers and Internet Subscriptions (Municipal)": 455 },
      source: "American Community Survey (ACS)",
      timeframe: async () => {
        let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
        yearAPIReq = `${yearAPIReq}&columns=acs_year`;
        yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
        const response = await fetch(yearAPIReq);
        const payload = (await response.json()) || {};
        const latestYear = payload?.rows?.length > 0 ? payload.rows[0].acs_year : '2020-24';
        const [start, end] = latestYear.split('-');
        const earliestYear = `${start- 5}-${end -5}`;
        return `${earliestYear} and ${latestYear}`;
      },
      transformer: (tables) => {
        const data = tables["tabular.s2801_computer_internet_acs_m_subscription"];
        if (!data || data.length == 0) {
          return [];
        }

        // const firstAndLastData = [data[0], data[data.length - 1]];
        const formatYearRange = (yearStr) => {
          const [start, end] = yearStr.split("-");
          return `${start}-20${end}`;
        };
        const subscriptionTypes = [
          {
            x: "Broadband (Cable, DSL)",
            column: "bbfib_p",
            meColumn: "bbfib_mp",
            countColumn: "bbfib",
            countMeColumn: "bbfibm",
          },
          {
            x: "Cellular Plan",
            column: "cdpinto_p",
            meColumn: "cdpinto_mp",
            countColumn: "cdpinto",
            countMeColumn: "cdpintom",
          },
          {
            x: "Dial-up",
            column: "dialo_p",
            meColumn: "dialo_mp",
            countColumn: "dialo",
            countMeColumn: "dialom",
          },
        ];
        return data.flatMap((row) => {
          const yearRange = formatYearRange(row.acs_year);
          return subscriptionTypes.map((type) => ({
            x: type.x,
            y: row[type.column],
            z: yearRange,
            me: row[type.meColumn],
            count: row[type.countColumn],
            countMarginOfError: row[type.countMeColumn],
            order: yearRange === "2020-2024" ? 0 : 1,
          }));
        });
      },
      subregionDataQuery: async (subregionId) => {
        let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
        yearAPIReq = `${yearAPIReq}&columns=acs_year`;
        yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
        const yearResp = await fetch(yearAPIReq);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload?.rows?.length > 0 ? yearPayload.rows[0].acs_year : '2020-24';
        const [start, end] = latestYear.split('-');
        const earliestYear = `${start- 5}-${end -5}`;
        
        const selectList = internetSubscriptionTypesColumns.join(",");
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${selectList}`;
        queryString = `${queryString}&filters=muni_id:${subregionId},acs_year:${earliestYear},acs_year:${latestYear}`;
        queryString = `${queryString}&orderByColumn=acs_year&orderByDirection=DESC`;
        return queryString;
      },
      rparegionDataQuery: async (rpaId) => {
        let yearAPIReq = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=s2801_computer_internet_acs_m`;
        yearAPIReq = `${yearAPIReq}&columns=acs_year`;
        yearAPIReq = `${yearAPIReq}&limit=1&orderByColumn=acs_year&orderByDirection=DESC`;
        const yearResp = await fetch(yearAPIReq);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload?.rows?.length > 0 ? yearPayload.rows[0].acs_year : '2020-24';
        const [start, end] = latestYear.split('-');
        const earliestYear = `${start- 5}-${end -5}`;
        
        const selectList = internetSubscriptionTypesColumns.join(",");
        let queryString = `&schema=tabular&table=s2801_computer_internet_acs_m&columns=${selectList}`;
        queryString = `${queryString}&filters=muni_id:${rpaId},acs_year:${earliestYear},acs_year:${latestYear}`;
        queryString = `${queryString}&orderByColumn=acs_year&orderByDirection=DESC`;
        return queryString;
      },
    },
};

export default digitalEquity;
