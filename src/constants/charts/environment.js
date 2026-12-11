import locations from "../locations";
import { format, fetchYears } from "./shared";

const environment = {
    water_usage_per_cap: {
      type: "line",
      title: "Water Usage per Capita",
      xAxis: { label: "Year", format: format.number.integer, ticks: 7 },
      yAxis: {
        label: "Resident Gallons per Capita Day",
        format: format.number.nearestTenth,
        min: 0,
      },
      tables: {
        "tabular.env_dep_reviewed_water_demand_m": {
          columns: ["municipal", "rgpcd2009", "rgpcd2010", "rgpcd2011", "rgpcd2012", "rgpcd2013", "rgpcd2014", "rgpcd2015"],
        },
      },
      labels: {},
      source: "MassDEP",
      timeframe: "2009-15",
      datasetLinks: { "Annual Average Residential Water Use (Municipal)": 260 },
      transformer: (tables) => {
        const waterData = tables["tabular.env_dep_reviewed_water_demand_m"];
        if (waterData.length < 1) {
          return [{ label: "Water Useage per Capita", values: [] }];
        }
        const totals = {
          rgpcd2009: 0,
          rgpcd2010: 0,
          rgpcd2011: 0,
          rgpcd2012: 0,
          rgpcd2013: 0,
          rgpcd2014: 0,
          rgpcd2015: 0,
        };
        waterData.forEach((row) => {
          Object.entries(row).forEach(([key, value]) => {
            totals[key] += value;
          });
        });
        const pairs = [
          [2009, "rgpcd2009"],
          [2010, "rgpcd2010"],
          [2011, "rgpcd2011"],
          [2012, "rgpcd2012"],
          [2013, "rgpcd2013"],
          [2014, "rgpcd2014"],
          [2015, "rgpcd2015"],
        ];
        return [
          {
            label: "Water Usage per Capita",
            values: pairs.reduce((acc, [year, key]) => (totals[key] ? acc.concat([[year, totals[key]]]) : acc), []),
          },
        ];
      },
      // TODO: These are per-capita rates and can't be summed or averaged to get a value at the subregion or region level
      // subregionDataQuery: async (subregionId) => {
      //   // TODO: Maybe make backend improvement to prevent 2 requests here?
      //   let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
      //   muniIdsApi = `${muniIdsApi}&filters=subrg_id:${subregionId}`;
      //   const muniIdsResp = await fetch(muniIdsApi);
      //   const muniIdData = (await muniIdsResp.json()) || {};
      //   const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

      //   const columns = ["municipal", "rgpcd2009", "rgpcd2010", "rgpcd2011", "rgpcd2012", "rgpcd2013", "rgpcd2014", "rgpcd2015"];
      //   let urlQueryParams = `&schema=tabular&table=env_dep_reviewed_water_demand_m&columns=${columns.join(",")}`;
      //   urlQueryParams = `${urlQueryParams}&filters=${muniIdsList.join(",")}`;
      //   return urlQueryParams;
      // },
      // rparegionDataQuery: async (rpaId) => {
      //   let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
      //   muniIdsApi = `${muniIdsApi}&filters=subrg_id:${rpaId}`;
      //   const muniIdsResp = await fetch(muniIdsApi);
      //   const muniIdData = (await muniIdsResp.json()) || {};
      //   const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

      //   const columns = ["municipal", "rgpcd2009", "rgpcd2010", "rgpcd2011", "rgpcd2012", "rgpcd2013", "rgpcd2014", "rgpcd2015"];
      //   let urlQueryParams = `&schema=tabular&table=env_dep_reviewed_water_demand_m&columns=${columns.join(",")}`;
      //   urlQueryParams = `${urlQueryParams}&filters=${muniIdsList.join(",")}`;
      //   return urlQueryParams;
      // },
    },
    energy_usage_gas: {
      type: "stacked-area",
      title: "Thermal Energy Usage (Gas, oil, etc.)",
      xAxis: { label: "Year", format: format.number.ignoreFloat, ticks: 3 },
      yAxis: { label: "Energy Costs ($)" },
      tables: {
        "tabular.energy_masssave_elec_gas_ci_consumption_m": {
          yearCol: "cal_year",
          columns: ["municipal", "cal_year", "sector", "mwh_use", "therm_use"],
        },
        "tabular.energy_masssave_elec_gas_res_li_consumption_m": {
          yearCol: "cal_year",
          columns: ["municipal", "cal_year", "sector", "mwh_use", "therm_use"],
        },
      },
      labels: {
        therm_use: "Annual Therm Usage",
      },
      source: "MassSave",
      timeframe: async () => {
        const years = await fetchYears("tabular", "energy_masssave_elec_gas_ci_consumption_m", "cal_year");
        const earliestyear = years.length ? years[years.length - 1] : "unknown";
        const latestYear = years.length ? years[0] : "unknown";
        return `${earliestyear}-${latestYear}`;
      },
      datasetLinks: {
        "MassSave Comm & Industrial Incentives and Savings (Municipal)": 251,
        "MassSave Res & Low Income Incentives and Savings (Municipal)": 252,
      },
      transformer: (tables, chart) => {
        const commData = tables["tabular.energy_masssave_elec_gas_ci_consumption_m"];
        const resData = tables["tabular.energy_masssave_elec_gas_res_li_consumption_m"];
        const rows = commData.concat(resData);
        if (rows.length < 1) {
          return [];
        }
        const totals = {}; // map of "cal_year.sector" to the sector and totals for mwh_use and therm_use
        rows.forEach((row) => {
          const key = `${row.cal_year}.${row.sector}`;
          if (!totals[key] && row.cal_year && row.sector) {
            totals[key] = { mwh_use: 0, therm_use: 0 };
          }
          totals[key].mwh_use += row.mwh_use;
          totals[key].therm_use += row.therm_use;
        });

        const data = Object.entries(totals).map(([key, data]) => {
          const [year, sector] = key.split(".");
          return { x: year, y: data.therm_use, z: `${sector} ${chart.labels.therm_use}` };
        });
        return data;
      },
      subregionDataQuery: async (subregionId) => {
        // TODO: Maybe make backend improvement to prevent 2 requests here?
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=subrg_id:${subregionId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const columns = ["municipal", "cal_year", "sector", "mwh_use", "therm_use"];
        let url1QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_ci_consumption_m&columns=${columns.join(",")}`;
        url1QueryParams = `${url1QueryParams}&filters=${muniIdsList.join(",")}`;

        let url2QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_res_li_consumption_m&columns=${columns.join(",")}`;
        url2QueryParams = `${url2QueryParams}&filters=${muniIdsList.join(",")}`;

        return [url1QueryParams, url2QueryParams];
      },
      rparegionDataQuery: async (rpaId) => {
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=subrg_id:${rpaId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const columns = ["municipal", "cal_year", "sector", "mwh_use", "therm_use"];
        let url1QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_ci_consumption_m&columns=${columns.join(",")}`;
        url1QueryParams = `${url1QueryParams}&filters=${muniIdsList.join(",")}`;

        let url2QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_res_li_consumption_m&columns=${columns.join(",")}`;
        url2QueryParams = `${url2QueryParams}&filters=${muniIdsList.join(",")}`;

        return [url1QueryParams, url2QueryParams];
      },
    },
    energy_usage_electricity: {
      type: "stacked-area",
      title: "Electrical Energy Usage",
      xAxis: { label: "Year", format: format.number.ignoreFloat },
      yAxis: { label: "Energy Costs ($)" },
      tables: {
        "tabular.energy_masssave_elec_gas_ci_consumption_m": {
          yearCol: "cal_year",
          columns: ["municipal", "cal_year", "sector", "mwh_use", "therm_use"],
        },
        "tabular.energy_masssave_elec_gas_res_li_consumption_m": {
          yearCol: "cal_year",
          columns: ["municipal", "cal_year", "sector", "mwh_use", "therm_use"],
        },
      },
      labels: {
        mwh_use: "Annual MWh Usage",
      },
      source: "MassSave",
      timeframe: async () => {
        const years = await fetchYears("tabular", "energy_masssave_elec_gas_ci_consumption_m", "cal_year");
        const earliestyear = years.length ? years[years.length - 1] : "unknown";
        const latestYear = years.length ? years[0] : "unknown";
        return `${earliestyear}-${latestYear}`;
      },
      datasetLinks: {
        "MassSave Comm & Industrial Incentives and Savings (Municipal)": 251,
        "MassSave Res & Low Income Incentives and Savings (Municipal)": 252,
      },
      transformer: (tables, chart) => {
        const commData = tables["tabular.energy_masssave_elec_gas_ci_consumption_m"];
        const resData = tables["tabular.energy_masssave_elec_gas_res_li_consumption_m"];
        const rows = commData.concat(resData);
        if (rows.length < 1) {
          return [];
        }
        const totals = {}; // map of "cal_year.sector" to the sector and totals for mwh_use and therm_use
        rows.forEach((row) => {
          const key = `${row.cal_year}.${row.sector}`;
          if (!totals[key] && row.cal_year && row.sector) {
            totals[key] = { mwh_use: 0, therm_use: 0 };
          }
          totals[key].mwh_use += row.mwh_use;
          totals[key].therm_use += row.therm_use;
        });

        const data = Object.entries(totals).map(([key, data]) => {
          const [year, sector] = key.split(".");
          return { x: year, y: data.mwh_use, z: `${sector} ${chart.labels.mwh_use}` };
        });
        return data;
      },
      subregionDataQuery: async (subregionId) => {
        // TODO: Maybe make backend improvement to prevent 2 requests here?
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=subrg_id:${subregionId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const columns = ["municipal", "cal_year", "sector", "mwh_use", "therm_use"];
        let url1QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_ci_consumption_m&columns=${columns.join(",")}`;
        url1QueryParams = `${url1QueryParams}&filters=${muniIdsList.join(",")}`;

        let url2QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_res_li_consumption_m&columns=${columns.join(",")}`;
        url2QueryParams = `${url2QueryParams}&filters=${muniIdsList.join(",")}`;

        return [url1QueryParams, url2QueryParams];
      },
      rparegionDataQuery: async (rpaId) => {
        // TODO: Maybe make backend improvement to prevent 2 requests here?
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=subrg_id:${rpaId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const columns = ["municipal", "cal_year", "sector", "mwh_use", "therm_use"];
        let url1QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_ci_consumption_m&columns=${columns.join(",")}`;
        url1QueryParams = `${url1QueryParams}&filters=${muniIdsList.join(",")}`;

        let url2QueryParams = `&schema=tabular&table=energy_masssave_elec_gas_res_li_consumption_m&columns=${columns.join(",")}`;
        url2QueryParams = `${url2QueryParams}&filters=${muniIdsList.join(",")}`;

        return [url1QueryParams, url2QueryParams];
      },
    },
};

export default environment;
