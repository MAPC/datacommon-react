import locations from "../locations";
import { format, fetchYears, formatYearRange } from "./shared";

const commuteToWorkColumns = [
  "municipal",
  "acs_year",
  "ctvsngl",
  "ctvsnglme",
  "carpool",
  "carpoolme",
  "pub",
  "pub_me",
  "taxi",
  "taxi_me",
  "mcycle",
  "mcycle_me",
  "bicycle",
  "bicycleme",
  "walk",
  "walk_me",
  "other",
  "other_me",
];

const transportation = {
    daily_vmt: {
      type: "stacked-area",
      title: "Daily Vehicle Miles Traveled per Household",
      xAxis: { label: "Year", format: format.string.default, ticks: 3 },
      yAxis: { label: "Daily household vehicle miles traveled" },
      tables: {
        "tabular.trans_mavc_public_summary_m": {
          columns: ["municipal", "quarter", "hh_est", "pass_vmt", "comm_vmt"],
        },
      },
      labels: {
        pass_vmt_hh: "Passenger vehicles",
        comm_vmt_hh: "Commercial vehicles",
      },
      source: "MAPC and MA RMV",
      timeframe: async () => {
        const years = await fetchYears("tabular", "trans_mavc_public_summary_m", "quarter");
        const latestYear = years.length ? years[0].substring(0, 4) : "unknown";
        const earliersYear = years.length ? years[years.length - 1].substring(0, 4) : "unknown";
        return `${earliersYear}-${latestYear}`;
      },
      datasetLinks: {
        "Massachusetts Vehicle Municipal Summary Statistics (Municipal)": 330,
      },
      transformer: (tables, chart) => {
        const vmtData = tables["tabular.trans_mavc_public_summary_m"];
        if (vmtData.length < 1) {
          return [];
        }

        const quarterToYear = (quarter) => {
          const [year, fourth] = quarter.split("_q");
          return parseInt(year) + parseInt(fourth) / 4;
        };

        const totalsByYear = {};
        vmtData.forEach((vmtRow) => {
          const rowYear = quarterToYear(vmtRow.quarter);
          if (!totalsByYear[rowYear]) {
            totalsByYear[rowYear] = { pass_vmt: 0, hh_est: 0, comm_vmt: 0 };
          }
          totalsByYear[rowYear].pass_vmt += vmtRow.pass_vmt;
          totalsByYear[rowYear].comm_vmt += vmtRow.comm_vmt;
          totalsByYear[rowYear].hh_est += vmtRow.hh_est;
        });
        const vmtDataTotals = Object.entries(totalsByYear).map(([year, totals]) => {
          return { year: year, ...totals };
        });
        return vmtDataTotals.reduce(
          (acc, row) =>
            acc.concat([
              {
                x: row.year,
                y: row.pass_vmt / row.hh_est,
                z: chart.labels.pass_vmt_hh,
              },
              {
                x: row.year,
                y: row.comm_vmt / row.hh_est,
                z: chart.labels.comm_vmt_hh,
              },
            ]),
          [],
        );
      },
      subregionDataQuery: async (subregionId) => {
        // TODO: Maybe make backend improvement to prevent 2 requests here
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=subrg_id:${subregionId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const columns = ["municipal", "quarter", "hh_est", "pass_vmt", "comm_vmt"];
        let urlQueryParams = `&schema=tabular&table=trans_mavc_public_summary_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=${muniIdsList.join(",")}`;
        return urlQueryParams;
      },
      rparegionDataQuery: async (rpaId) => {
        // TODO: Maybe make backend improvement to prevent 2 requests here
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=region_id:${rpaId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const columns = ["municipal", "quarter", "hh_est", "pass_vmt", "comm_vmt"];
        let urlQueryParams = `&schema=tabular&table=trans_mavc_public_summary_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=${muniIdsList.join(",")}`;
        return urlQueryParams;
      },
    },
    commute_to_work: {
      type: "pie",
      title: "Commute to Work",
      tables: {
        "tabular.b08301_means_transportation_to_work_by_residence_acs_m": {
          yearCol: "acs_year",
          latestYearOnly: true,
          columns: commuteToWorkColumns,
        },
      },
      labels: {
        ctvsngl: "Drive alone to work",
        carpool: "Carpool",
        pub: "Public transportation",
        taxi: "Taxi",
        mcycle: "Motorcycle",
        bicycle: "Bicycle",
        walk: "Walk",
        other: "Other",
      },
      source: "American Community Survey",
      timeframe: async () => {
        const years = await fetchYears("tabular", "b08301_means_transportation_to_work_by_residence_acs_m", "acs_year", 1);
        return formatYearRange(years);
      },
      datasetLinks: { "Transportation to Work from Residence (Municpal)": 38 },
      transformer: (tables, chart) => {
        const commData = tables["tabular.b08301_means_transportation_to_work_by_residence_acs_m"];
        if (commData.length < 1) {
          return [];
        }
        const row = commData[0];

        return Object.keys(chart.labels).map((key) => ({
          value: row[key],
          label: chart.labels[key],
          count: row[key],
          countMarginOfError: row[`${key}me`] !== undefined ? row[`${key}me`] : row[`${key}_me`],
        }));
      },
      subregionDataQuery: (subregionId) => {
        const selectList = commuteToWorkColumns.join(", ");
        let urlQueryParams = `&schema=tabular&table=b08301_means_transportation_to_work_by_residence_acs_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${subregionId}&orderByColumn=acs_year&orderbyDirection=DESC&limit=1`;
        return urlQueryParams;
      },
      rparegionDataQuery: (rpaId) => {
        const selectList = commuteToWorkColumns.join(", ");
        let urlQueryParams = `&schema=tabular&table=b08301_means_transportation_to_work_by_residence_acs_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId}&orderByColumn=acs_year&orderbyDirection=DESC&limit=1`;
        return urlQueryParams;
      },
    },
};

export default transportation;
