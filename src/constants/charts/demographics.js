import colors from "../colors";
import { format, fetchYears, getFormattedYearRange } from "./shared";

const demoRaceByAgeGenderColumns = [
  "municipal",
  "years",
  "race_eth",
  "pop",
  "pop_u18",
  "pop18_24",
  "pop25_34",
  "pop35_39",
  "pop40_44",
  "pop45_49",
  "pop50_54",
  "pop55_59",
  "pop60_64",
  "pop65_69",
  "pop70_74",
  "pop75_79",
  "pop80_84",
  "pop85o",
];

const demographics = {
    race_ethnicity: {
      type: "stacked-bar",
      title: "Race and Ethnicity",
      tooltip: { type: "countAndPercent" }, // Match Race and Ethnicity tooltip style: count + MOE and percent + percent MOE
      xAxis: { label: "5-Year Estimates" },
      yAxis: { label: "Population", format: format.number.localeString },
      tables: {
        "tabular.b03002_race_ethnicity_acs_m": {
          yearCol: "acs_year",
          latestYearOnly: true,
          columns: [
            "municipal",
            "acs_year",
            "nhwhi",
            "nhwhi_me",
            "nhwhi_p",
            "nhwhi_mep",
            "nh_mep",
            "nhaa",
            "nhaa_me",
            "nhaa_p",
            "nhaa_mep",
            "nhna",
            "nhna_me",
            "nhna_p",
            "nhna_mep",
            "nhas",
            "nhas_me",
            "nhas_p",
            "nhas_mep",
            "nhpi",
            "nhpi_me",
            "nhpi_p",
            "nhpi_mep",
            "nhoth",
            "nhoth_me",
            "nhoth_p",
            "nhoth_mep",
            "nhmlt",
            "nhmlt_me",
            "nhmlt_p",
            "nhmlt_mep",
            "lat",
            "lat_me",
            "lat_p",
            "lat_mep",
            "totpop",
            "totpop_me",
          ],
        },
      },
      labels: {
        nhwhi: "Non-Hispanic White",
        nhaa: "Non-Hispanic Black or African American",
        nhas: "Non-Hispanic Asian",
        nhpi: "Non-Hispanic Native Hawaiian and Other Pacific Islander",
        nhoth: "Non-Hispanic Some Other Race",
        nhmlt: "Non-Hispanic Two or More Races",
        nhna: "Non-Hispanic American Indian and Alaska Native",
        lat: "Hispanic or Latino",
      },
      colors: {
        nhwhi: colors.CHART.EXTENDED.get("YELLOW"),
        nhaa: colors.CHART.EXTENDED.get("DARK_RED"),
        nhas: colors.CHART.EXTENDED.get("TEAL_GREEN"),
        nhpi: colors.CHART.EXTENDED.get("LIGHT_GREEN"),
        nhoth: colors.CHART.EXTENDED.get("GREEN"),
        nhmlt: colors.CHART.EXTENDED.get("CYAN"),
        nhna: colors.CHART.EXTENDED.get("BLUE"),
        lat: colors.CHART.EXTENDED.get("PINK"),
      },
      source: "American Community Survey",
      timeframe: async () => {
        return await getFormattedYearRange("tabular", "b03002_race_ethnicity_acs_m", "acs_year", 1);
      },
      datasetLinks: { "Race and Ethnicity Estimates (Municipal)": 6 },
      transformer: (tables, chart) => {
        const raceEthnicityData = tables["tabular.b03002_race_ethnicity_acs_m"];
        const tableDef = chart.tables["tabular.b03002_race_ethnicity_acs_m"];
        if (raceEthnicityData.length < 1) {
          return [];
        }
        const row = raceEthnicityData[0];
        const toNumber = (v) => {
          if (v == null || v === "") return undefined;
          const n = Number(v);
          return Number.isFinite(n) ? n : undefined;
        };

        const groupings = {
          nhwhi: { value: toNumber(row.nhwhi), me: toNumber(row.nhwhi_me), pct: toNumber(row.nhwhi_p), pct_me: toNumber(row.nhwhi_mep) },
          nhaa: { value: toNumber(row.nhaa), me: toNumber(row.nhaa_me), pct: toNumber(row.nhaa_p), pct_me: toNumber(row.nhaa_mep) },
          nhas: { value: toNumber(row.nhas), me: toNumber(row.nhas_me), pct: toNumber(row.nhas_p), pct_me: toNumber(row.nhas_mep) },
          nhpi: { value: toNumber(row.nhpi), me: toNumber(row.nhpi_me), pct: toNumber(row.nhpi_p), pct_me: toNumber(row.nhpi_mep) },
          nhoth: { value: toNumber(row.nhoth), me: toNumber(row.nhoth_me), pct: toNumber(row.nhoth_p), pct_me: toNumber(row.nhoth_mep) },
          nhmlt: { value: toNumber(row.nhmlt), me: toNumber(row.nhmlt_me), pct: toNumber(row.nhmlt_p), pct_me: toNumber(row.nhmlt_mep) },
          nhna: { value: toNumber(row.nhna), me: toNumber(row.nhna_me), pct: toNumber(row.nhna_p), pct_me: toNumber(row.nhna_mep) },
          lat: { value: toNumber(row.lat), me: toNumber(row.lat_me), pct: toNumber(row.lat_p), pct_me: toNumber(row.lat_mep) },
        };
        return Object.keys(groupings).reduce(
          (set, key) =>
            tableDef.yearCol == key
              ? set
              : set.concat([
                  {
                    x: row[tableDef.yearCol],
                    y: groupings[key].value,
                    z: chart.labels[key],
                    color: chart.colors[key],
                    me: groupings[key].me,
                    totpop: row.totpop,
                    totpop_me: row.totpop_me,
                    pct: groupings[key].pct,
                    pct_me: groupings[key].pct_me,
                  },
                ]),
          [],
        );
      },
      subregionDataQuery: async (subregionId) => {
        const maxYear = await fetchYears("tabular", "b03002_race_ethnicity_acs_m", "acs_year", 1);
        const columns = [
          "municipal",
          "acs_year",
          "nhwhi",
          "nhwhi_me",
          "nhwhi_p",
          "nhwhi_mep",
          "nhaa",
          "nhaa_me",
          "nhaa_p",
          "nhaa_mep",
          "nhna",
          "nhna_me",
          "nhna_p",
          "nhna_mep",
          "nhas",
          "nhas_me",
          "nhas_p",
          "nhas_mep",
          "nhpi",
          "nhpi_me",
          "nhpi_p",
          "nhpi_mep",
          "nhoth",
          "nhoth_me",
          "nhoth_p",
          "nhoth_mep",
          "nhmlt",
          "nhmlt_me",
          "nhmlt_p",
          "nhmlt_mep",
          "lat",
          "lat_me",
          "lat_p",
          "lat_mep",
          "totpop",
          "totpop_me",
        ];
        let urlQueryParams = `schema=tabular&table=b03002_race_ethnicity_acs_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${subregionId},acs_year:${maxYear[0]}`;
        return urlQueryParams;
      },
      rparegionDataQuery: async (rpaId) => {
        const maxYear = await fetchYears("tabular", "b03002_race_ethnicity_acs_m", "acs_year", 1);
        const columns = [
          "municipal",
          "acs_year",
          "nhwhi",
          "nhwhi_me",
          "nhwhi_p",
          "nhwhi_mep",
          "nhaa",
          "nhaa_me",
          "nhaa_p",
          "nhaa_mep",
          "nhna",
          "nhna_me",
          "nhna_p",
          "nhna_mep",
          "nhas",
          "nhas_me",
          "nhas_p",
          "nhas_mep",
          "nhpi",
          "nhpi_me",
          "nhpi_p",
          "nhpi_mep",
          "nhoth",
          "nhoth_me",
          "nhoth_p",
          "nhoth_mep",
          "nhmlt",
          "nhmlt_me",
          "nhmlt_p",
          "nhmlt_mep",
          "lat",
          "lat_me",
          "lat_p",
          "lat_mep",
          "totpop",
          "totpop_me",
        ];
        let urlQueryParams = `schema=tabular&table=b03002_race_ethnicity_acs_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId},acs_year:${maxYear[0]}`;
        return urlQueryParams;
      },
    },
    pop_by_age: {
      type: "stacked-bar",
      title: "Population by Age",
      xAxis: { label: "Year" },
      yAxis: { label: "Population", format: format.number.localeString },
      tables: {
        "tabular.demo_race_by_age_gender_m": {
          yearCol: "years",
          latestYearOnly: true,
          columns: demoRaceByAgeGenderColumns,
        },
      },
      labels: {
        pop_u18: "Under 18",
        pop18_24: "18-24",
        pop25_34: "25-34",
        pop35_49: "35-49",
        pop50_64: "50-64",
        pop65_74: "65-74",
        pop75o: "75 and over",
      },
      source: "2020 Census",
      timeframe: async () => {
        return await getFormattedYearRange("tabular", "demo_race_by_age_gender_m", "years", 1);
      },
      datasetLinks: { "Race and Ethnicity by Gender and Age Groups (Municipal)": 315 },
      transformer: (tables, chart) => {
        const popData = tables["tabular.demo_race_by_age_gender_m"];
        if (popData.length < 1) {
          return [];
        }
        // For aggregated data (subregion/RPA), race_eth is already filtered in query
        // For municipal data, filter for "All Race/Ethnicity"
        const row = popData.filter((r) => r.race_eth === "All Race/Ethnicity")[0] || popData[0];

        const data = {
          pop_u18: row.pop_u18,
          pop18_24: row.pop18_24,
          pop25_34: row.pop25_34,
          pop35_49: row.pop35_39 + row.pop40_44 + row.pop45_49,
          pop50_64: row.pop50_54 + row.pop55_59 + row.pop60_64,
          pop65_74: row.pop65_69 + row.pop70_74,
          pop75o: row.pop75_79 + row.pop80_84 + row.pop85o,
        };
        return Object.keys(data).map((k) => ({
          x: row[chart.tables["tabular.demo_race_by_age_gender_m"].yearCol],
          y: data[k],
          z: chart.labels[k],
          totpop: row.pop,
        }));
      },
      subregionDataQuery: async (subregionId) => {
        const selectList = demoRaceByAgeGenderColumns.join(",");
        let urlQueryParams = `&schema=tabular&table=demo_race_by_age_gender_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&orderByColumn=years&orderByDirection=DESC`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${subregionId},race_eth:All Race/Ethnicity`;
        return urlQueryParams;
      },
      rparegionDataQuery: (rpaId) => {
        const selectList = demoRaceByAgeGenderColumns.join(",");
        let urlQueryParams = `&schema=tabular&table=demo_race_by_age_gender_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&orderByColumn=years&orderByDirection=DESC`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId},race_eth:All Race/Ethnicity`;
        return urlQueryParams;
      },
    },
};

export default demographics;
