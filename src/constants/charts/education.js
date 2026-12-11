import colors from "../colors";
import locations from "../locations";
import { format, fetchYears, formatYearRange } from "./shared";

const eduAttainmentByRaceColumns = [
  "municipal",
  "acs_year",
  "nhwlh",
  "nhwlh_me",
  "nhwlh_p",
  "nhwlh_mep",
  "nhwhs",
  "nhwhs_me",
  "nhwhs_p",
  "nhwhs_mep",
  "nhwsc",
  "nhwsc_me",
  "nhwsc_p",
  "nhwsc_mep",
  "nhwbd",
  "nhwbd_me",
  "nhwbd_p",
  "nhwbd_mep",
  "aalh",
  "aalh_me",
  "aalh_p",
  "aalh_mep",
  "aahs",
  "aahs_me",
  "aahs_p",
  "aahs_mep",
  "aasc",
  "aasc_me",
  "aasc_p",
  "aasc_mep",
  "aabd",
  "aabd_me",
  "aabd_p",
  "aabd_mep",
  "nalh",
  "nalh_me",
  "nalh_p",
  "nalh_mep",
  "nahs",
  "nahs_me",
  "nahs_p",
  "nahs_mep",
  "nasc",
  "nasc_me",
  "nasc_p",
  "nasc_mep",
  "nabd",
  "nabd_me",
  "nabd_p",
  "nabd_mep",
  "aslh",
  "aslh_me",
  "aslh_p",
  "aslh_mep",
  "ashs",
  "ashs_me",
  "ashs_p",
  "ashs_mep",
  "assc",
  "assc_me",
  "assc_p",
  "assc_mep",
  "asbd",
  "asbd_me",
  "asbd_p",
  "asbd_mep",
  "pilh",
  "pilh_me",
  "pihs",
  "pihs_me",
  "pihs_p",
  "pihs_mep",
  "pisc",
  "pisc_me",
  "pisc_p",
  "pisc_mep",
  "pibd",
  "pibd_me",
  "pibd_p",
  "pibd_mep",
  "othlh",
  "othlh_me",
  "othlh_p",
  "othlh_mep",
  "othhs",
  "othhs_me",
  "othhs_p",
  "othhs_mep",
  "othsc",
  "othsc_me",
  "othsc_p",
  "othsc_mep",
  "othbd",
  "othbd_me",
  "othbd_p",
  "othbd_mep",
  "mltlh",
  "mltlh_me",
  "mltlh_p",
  "mltlh_mep",
  "mlths",
  "mlths_me",
  "mlths_p",
  "mlths_mep",
  "mltsc",
  "mltsc_me",
  "mltsc_p",
  "mltsc_mep",
  "mltbd",
  "mltbd_me",
  "mltbd_p",
  "mltbd_mep",
  "latlh",
  "latlh_me",
  "latlh_p",
  "latlh_mep",
  "laths",
  "laths_me",
  "laths_p",
  "laths_mep",
  "latsc",
  "latsc_me",
  "latsc_p",
  "latsc_mep",
  "latbd",
  "latbd_me",
  "latbd_p",
  "latbd_mep",
];

const education = {
    school_enrollment: {
      type: "stacked-bar",
      title: "School Enrollment",
      xAxis: { label: "Year", format: format.string.default },
      yAxis: { label: "Enrollment", format: format.string.default },
      tables: {
        "tabular.educ_enrollment_by_year_districts": {
          specialFetch: async (municipality, dispatchUpdate) => {
            const gis_query =
              // Use a hardcoded named query on the backend for a complex gis spatial query
              `${locations.BROWSER_API}/named-query?token=${import.meta.env.VITE_MAPC_API_TOKEN}&queryName=enrolment-by-districts-gis&municipality=${municipality}`;

            const gis_response = await fetch(gis_query);
            if (!gis_response.ok) {
              throw new Error(`HTTP error! status: ${gis_response.status}`);
            }

            const gis_payload = (await gis_response.json()) || {};
            if (!gis_payload.rows || gis_payload.rows.length < 1) {
              return dispatchUpdate([]);
            }
            const districtIds = gis_payload.rows.map((district) => district.districtid);
            const districtIdsAsFilters = districtIds.map((did) => `districtid:${did}`);

            const columns = [
              "district",
              "districtid",
              "schoolyear",
              "grade_k",
              "grade_1",
              "grade_2",
              "grade_3",
              "grade_4",
              "grade_5",
              "grade_6",
              "grade_7",
              "grade_8",
              "grade_9",
              "grade_10",
              "grade_11",
              "grade_12",
            ];
            let mainQuery = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=educ_enrollment_by_year_districts`;
            mainQuery = `${mainQuery}&columns=${columns.join(",")}&filters=${districtIdsAsFilters.join(",")}`;
            const response = await fetch(mainQuery);

            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }

            const payload = (await response.json()) || {};
            return dispatchUpdate(payload.rows);
          },
        },
      },
      labels: {
        grade_k: { label: "Kindergarden", order: 0 },
        grade_1: { label: "1st Grade", order: 1 },
        grade_2: { label: "2nd Grade", order: 2 },
        grade_3: { label: "3rd Grade", order: 3 },
        grade_4: { label: "4th Grade", order: 4 },
        grade_5: { label: "5th Grade", order: 5 },
        grade_6: { label: "6th Grade", order: 6 },
        grade_7: { label: "7th Grade", order: 7 },
        grade_8: { label: "8th Grade", order: 8 },
        grade_9: { label: "9th Grade", order: 9 },
        grade_10: { label: "10th Grade", order: 10 },
        grade_11: { label: "11th Grade", order: 11 },
        grade_12: { label: "12th Grade", order: 12 },
      },
      source: "MA Department of Elementary and Secondary Education",
      timeframe: async () => {
        const years = await fetchYears("tabular", "educ_enrollment_by_year_districts", "schoolyear");
        if (!years || years.length === 0) return "";

        const oldestYear = years[years.length - 1];
        const latestYear = years[0];
        return `${oldestYear.split("-")[0]}-${"20" + latestYear.split("-")[1]}`;
      },
      datasetLinks: { "Enrollment by School Year (School Districts)": 320 },
      transformer: (tables, chart) => {
        const rows = tables["tabular.educ_enrollment_by_year_districts"];
        if (rows.length < 1) {
          return [];
        }
        const data = rows.reduce(
          (acc, district) =>
            acc.concat(
              Object.keys(district).reduce(
                (group, key) =>
                  key == "district" || key == "districtid" || key == "schoolyear"
                    ? group
                    : group.concat([
                        {
                          x: `${district.schoolyear} ${district.district}`,
                          y: district[key],
                          z: chart.labels[key].label,
                          order: chart.labels[key].order,
                        },
                      ]),
                [],
              ),
            ),
          [],
        );
        return data;
      },
      subregionDataQuery: (subregionId) => {
        // School enrollment data is complex - it requires spatial joins to get districts
        // For now, returning empty query as this needs special handling for subregions
        const queryString = ``;
        return queryString;
      },
      rparegionDataQuery: (rpaId) => {
        // School enrollment data is complex - it requires spatial joins to get districts
        // For now, returning empty query as this needs special handling for RPA regions
        const queryString = ``;
        return queryString;
      },
    },
    edu_attainment_by_race: {
      type: "grouped-bar",
      title: "Educational Attainment by Race",
      tooltip: { type: "percentAndCount" },
      xAxis: {
        label: "Level of Education",
        format: format.string.default,
        sort: (a, b) => {
          const order = ["Less than high school diploma", "High school diploma", "Some college or associate degree", "Bachelor degree or higher"];
          return order.indexOf(a) - order.indexOf(b);
        },
      },
      yAxis: {
        label: "Attainment (%)",
        format: (d) => {
          if (d == null || isNaN(d)) return "";
          const num = Number(d);
          return `${num.toFixed(1)}%`;
        },
      },
      tables: {
        "tabular.c15002_educational_attainment_by_race_acs_m": {
          yearCol: "acs_year",
          columns: eduAttainmentByRaceColumns,
        },
      },
      labels: {
        lh: "Less than high school diploma",
        hs: "High school diploma",
        sc: "Some college or associate degree",
        bd: "Bachelor degree or higher",
        nhw: "Non-Hispanic White",
        aa: "Black or African American",
        na: "American Indian and Alaska Native",
        as: "Asian",
        pi: "Pacific Islander",
        oth: "Other race",
        mlt: "Multi-race",
        lat: "Hispanic or Latino",
      },
      colors: {
        nhw: colors.CHART.EXTENDED.get("YELLOW"),
        aa: colors.CHART.EXTENDED.get("DARK_RED"),
        na: colors.CHART.EXTENDED.get("BLUE"),
        as: colors.CHART.EXTENDED.get("TEAL_GREEN"),
        pi: colors.CHART.EXTENDED.get("LIGHT_GREEN"),
        oth: colors.CHART.EXTENDED.get("CYAN"),
        mlt: colors.CHART.EXTENDED.get("LIGHT_BLUE"),
        lat: colors.CHART.EXTENDED.get("PINK"),
      },
      source: "American Community Survey",
      timeframe: async () => {
        const years = await fetchYears("tabular", "c15002_educational_attainment_by_race_acs_m", "acs_year", 1);
        return formatYearRange(years);
      },
      datasetLinks: { "Educational Attainment by Race (Municipal)": 202 },
      transformer: (tables, chart) => {
        const eduData = tables["tabular.c15002_educational_attainment_by_race_acs_m"];
        if (!eduData || eduData.length < 1) return [];

        const row = eduData[eduData.length - 1];
        const raceKeys = ["nhw", "aa", "na", "as", "pi", "oth", "mlt", "lat"];
        const eduKeys = ["lh", "hs", "sc", "bd"];

        const toNumber = (v) => {
          if (v == null || v === "") return 0;
          const n = Number(v);
          return Number.isFinite(n) ? n : 0;
        };

        const toMeNumber = (v) => {
          if (v == null || v === "") return undefined;
          const n = Number(v);
          return Number.isFinite(n) ? n : undefined;
        };

        // One bar per (education level, race). Bars are colored by race.
        return raceKeys.reduce((raceAcc, race, raceIdx) => {
          return raceAcc.concat(
            eduKeys.reduce((eduAcc, edu) => {
              return eduAcc.concat([
                {
                  x: chart.labels[edu],
                  y: toNumber(row[`${race}${edu}_p`]), // attainment percent (0-100)
                  z: chart.labels[race],
                  me: toMeNumber(row[`${race}${edu}_mep`]), // percent margin of error
                  count: toNumber(row[`${race}${edu}`]),
                  countMarginOfError: toMeNumber(row[`${race}${edu}_me`]),
                  color: chart.colors?.[race],
                  order: raceIdx,
                },
              ]);
            }, []),
          );
        }, []);
      },
      subregionDataQuery: (subregionId) => {
        const selectList = eduAttainmentByRaceColumns.join(",");
        let urlQueryParams = `&schema=tabular&table=c15002_educational_attainment_by_race_acs_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&orderByColumn=acs_year&orderByDirection=DESC&limit=1`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${subregionId}`;
        return urlQueryParams;
      },
      rparegionDataQuery: (rpaId) => {
        const selectList = eduAttainmentByRaceColumns.join(",");
        let urlQueryParams = `&schema=tabular&table=c15002_educational_attainment_by_race_acs_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&orderByColumn=acs_year&orderByDirection=DESC&limit=1`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId}`;
        return urlQueryParams;
      },
    },
};

export default education;
