import colors from "../colors";
import locations from "../locations";
import { format, fetchYears } from "./shared";

const publicHealth = {
    premature_mortality_rate: {
      type: "stacked-bar",
      title: "Premature Mortality Rate by Race",
      xAxis: { label: "Race" },
      yAxis: {
        label: "Age Adjusted Rate per 100,000",
        format: (d) => {
          if (d == null || d === "") return d;
          const num = Number(d);
          if (isNaN(num)) return d;
          // Only show 2 decimals if there is a decimal part
          return num % 1 === 0 ? num.toString() : num.toFixed(2);
        },
      },
      tables: {
        "tabular.health_premature_mortality_race_m": {
          yearCol: "years",
          years: async () => {
            const years = await fetchYears("tabular", "health_premature_mortality_race_m", "years", 1);
            return years;
          },
          columns: [
            "municipal",
            "years",
            "whi_art",
            "whi_artlci",
            "whi_artuci",
            "aa_art",
            "aa_artlci",
            "aa_artuci",
            "api_art",
            "api_artlci",
            "api_artuci",
            "na_art",
            "na_artlci",
            "na_artuci",
            "oth_art",
            "oth_artlci",
            "oth_artuci",
            "lat_art",
            "lat_artlci",
            "lat_artuci",
          ],
        },
      },
      abbreviations: {
        whi_art: "W",
        aa_art: "B & AA",
        api_art: "A & PA",
        na_art: "NA",
        oth_art: "Other",
        lat_art: "H & L",
      },
      labels: {
        whi_art: "White (W)",
        aa_art: "Black and African American (B & AA)",
        api_art: "Asian and Pacific Islander (A & PA)",
        na_art: "Native American (NA)",
        oth_art: "Other (Other)",
        lat_art: "Hispanic and Latino (H & L)",
      },
      colors: {
        whi_art: colors.CHART.EXTENDED.get("YELLOW"),
        aa_art: colors.CHART.EXTENDED.get("DARK_RED"),
        api_art: colors.CHART.EXTENDED.get("TEAL_GREEN"),
        na_art: colors.CHART.EXTENDED.get("CYAN"),
        oth_art: colors.CHART.EXTENDED.get("BLUE"),
        lat_art: colors.CHART.EXTENDED.get("PINK"),
      },
      source: "MA Dept. of Public Health",
      timeframe: async () => {
        const years = await fetchYears("tabular", "health_premature_mortality_race_m", "years", 1);
        const year = years.length ? years[0] : "unknown";
        return year + " 5-year averages";
      },
      datasetLinks: { "Premature Mortality (Municipal)": 386 },
      transformer: (tables, chart) => {
        const premoData = tables["tabular.health_premature_mortality_race_m"];
        if (premoData.length < 1) {
          return [];
        }

        const totals = {
          // TODO: These shouldn't be averaged b/c they are rates and we should weight them by population
          // to calculate averages.
          whi_art: { total: 0, count: 0 },
          aa_art: { total: 0, count: 0 },
          api_art: { total: 0, count: 0 },
          na_art: { total: 0, count: 0 },
          oth_art: { total: 0, count: 0 },
          lat_art: { total: 0, count: 0 },
        };
        const raceKeys = ["whi_art", "aa_art", "api_art", "na_art", "oth_art", "lat_art"];
        premoData.forEach((row) => {
          Object.entries(row).forEach(([key, value]) => {
            if (value && raceKeys.includes(key)) {
              // TODO should we count rows where value is 0 instead of null??
              totals[key].total += value;
              totals[key].count += 1;
            }
          });
        });

        return raceKeys.reduce(
          (acc, key) =>
            acc.concat([
              {
                x: chart.abbreviations[key],
                y: totals[key].total / (totals[key].count || 1) || 0, // prevent div by 0
                z: chart.labels[key],
                color: chart.colors[key],
              },
            ]),
          [],
        );
      },
      subregionDataQuery: async (subregionId) => {
        // TODO: we are currently fetching the rates for each muni in the subregion then averaging them together
        //       that is incorrect since it weights the rate from each muni equally when it should be weighted by population. 
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=subrg_id:${subregionId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const years = await fetchYears("tabular", "health_premature_mortality_race_m", "years", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "years", "whi_art", "aa_art", "api_art", "na_art", "oth_art", "lat_art"];
        let urlQueryParams = `&schema=tabular&table=health_premature_mortality_race_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=${muniIdsList.join(",")},years:${year}`;
        return urlQueryParams;
      },
      rparegionDataQuery: async (rpaId) => {
        // This query is good b/c we have a row for MAPC in the datasets itself. 
        const years = await fetchYears("tabular", "health_premature_mortality_race_m", "years", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "years", "whi_art", "aa_art", "api_art", "na_art", "oth_art", "lat_art"];
        let urlQueryParams = `&schema=tabular&table=health_premature_mortality_race_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId},years:${year}`;
        return urlQueryParams;
      },
    },
    hospitalizations: {
      type: "stacked-bar",
      title: "Hypertension Hospitalizations by Race",
      xAxis: { label: "Race", format: format.string.default },
      yAxis: {
        label: "Age Adjusted Rate per 100,000",
        format: (d) => {
          if (d == null || d === "") return "";
          const num = parseFloat(d);
          if (isNaN(num)) return d;
          // Only show 2 decimals if there is a decimal part
          if (num % 1 === 0) {
            return num.toFixed(0);
          }
          return num.toFixed(2);
        },
      },
      tables: {
        // TODO: Heart failure data not loaded at this time.
        // 'tabular.health_hospitalizations_heart_failure_m': {
        //   yearCol: 'cal_years',
        //   columns: [
        //     'cal_years',
        //     'whi_num',
        //     'aa_num',
        //     'api_num',
        //     'na_num',
        //     'oth_num',
        //     'lat_num',
        //   ],
        // },
        "tabular.health_hospitalizations_hypertension_m": {
          yearCol: "cal_years",
          years: async () => {
            const years = await fetchYears("tabular", "health_hospitalizations_hypertension_m", "cal_years", 1);
            return years;
          },
          columns: ["municipal", "cal_years", "whi_arte", "aa_arte", "api_arte", "na_arte", "oth_arte", "lat_arte"],
        },
      },
      abbreviations: {
        whi_arte: "W",
        aa_arte: "B & AA",
        api_arte: "A & PA",
        na_arte: "NA",
        oth_arte: "Other",
        lat_arte: "H & L",
      },
      labels: {
        whi_arte: "White (W)",
        aa_arte: "Black and African American (B & AA)",
        api_arte: "Asian and Pacific Islander (A & PA)",
        na_arte: "Native American (NA)",
        oth_arte: "Other (Other)",
        lat_arte: "Hispanic and Latino (H & L)",
      },
      colors: {
        whi_arte: colors.CHART.EXTENDED.get("YELLOW"),
        aa_arte: colors.CHART.EXTENDED.get("DARK_RED"),
        api_arte: colors.CHART.EXTENDED.get("TEAL_GREEN"),
        na_arte: colors.CHART.EXTENDED.get("CYAN"),
        oth_arte: colors.CHART.EXTENDED.get("BLUE"),
        lat_arte: colors.CHART.EXTENDED.get("PINK"),
      },
      source: "MA Dept. of Public Health",
      timeframe: async () => {
        const years = await fetchYears("tabular", "health_hospitalizations_hypertension_m", "cal_years", 1);
        const year = years.length ? years[0] : "unknown";
        return year + " 5-year averages";
      },
      datasetLinks: {
        "Hypertension Related Hospitalizations (Municipal)": 385,
      },
      transformer: (tables, chart) => {
        const hyperData = tables["tabular.health_hospitalizations_hypertension_m"];
        if (hyperData.length < 1) {
          return [];
        }

        const totals = {
          // to calculate averages.
          whi_arte: { total: 0, count: 0 },
          aa_arte: { total: 0, count: 0 },
          api_arte: { total: 0, count: 0 },
          na_arte: { total: 0, count: 0 },
          oth_arte: { total: 0, count: 0 },
          lat_arte: { total: 0, count: 0 },
        };
        const raceKeys = ["whi_arte", "aa_arte", "api_arte", "na_arte", "oth_arte", "lat_arte"];
        hyperData.forEach((row) => {
          Object.entries(row).forEach(([key, value]) => {
            if (value && raceKeys.includes(key)) {
              // TODO should we count rows where value is 0 instead of null??
              totals[key].total += value;
              totals[key].count += 1;
            }
          });
        });

        return raceKeys.reduce(
          (acc, key) =>
            acc.concat([
              {
                x: chart.abbreviations[key],
                y: totals[key].total / (totals[key].count || 1) || 0,
                z: chart.labels[key],
                color: chart.colors[key],
              },
            ]),
          [],
        );
      },
      subregionDataQuery: async (subregionId) => {
        // TODO: This is incorrect since we are fetching the rates for each muni and doing a raw average 
        //       we should be doing a weighted average based on the muni's population. 
        let muniIdsApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id`;
        muniIdsApi = `${muniIdsApi}&filters=subrg_id:${subregionId}`;
        const muniIdsResp = await fetch(muniIdsApi);
        const muniIdData = (await muniIdsResp.json()) || {};
        const muniIdsList = muniIdData.rows.map((row) => `muni_id:${row.muni_id}`);

        const years = await fetchYears("tabular", "health_hospitalizations_hypertension_m", "cal_years", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "cal_years", "whi_arte", "aa_arte", "api_arte", "na_arte", "oth_arte", "lat_arte"];
        let urlQueryParams = `&schema=tabular&table=health_hospitalizations_hypertension_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=${muniIdsList.join(",")},cal_years:${year}`;
        return urlQueryParams;
      },
      rparegionDataQuery: async (rpaId) => {
        const years = await fetchYears("tabular", "health_hospitalizations_hypertension_m", "cal_years", 1);
        const year = years.length ? years[0] : "unknown";

        const columns = ["municipal", "cal_years", "whi_arte", "aa_arte", "api_arte", "na_arte", "oth_arte", "lat_arte"];
        let urlQueryParams = `&schema=tabular&table=health_hospitalizations_hypertension_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId},cal_years:${year}`;
        return urlQueryParams;
      },
    },
};

export default publicHealth;
