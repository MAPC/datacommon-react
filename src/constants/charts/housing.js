import { format, fetchYears, formatYearRange } from "./shared";

const costBurdenColumns = [
  "municipal",
  "acs_year",
  "o_notcb",
  "o_notcbme",
  "o_notcb_p",
  "o_notcbmep",
  "r_notcb",
  "r_notcbme",
  "r_notcb_p",
  "r_notcbmep",
  "ocb3050",
  "ocb3050me",
  "ocb3050_p",
  "ocb3050mep",
  "rcb3050",
  "rcb3050me",
  "rcb3050_p",
  "rcb3050mep",
  "cb_3050",
  "cb_3050_me",
  "cb_3050_p",
  "cb_3050mep",
  "o_cb50",
  "o_cb50me",
  "o_cb50_p",
  "o_cb50_mep",
  "r_cb50",
  "r_cb50me",
  "r_cb50_p",
  "r_cb50_mep",
];

const housing = {
    cost_burden: {
      type: "grouped-bar",
      title: "Housing Cost Burden",
      tooltip: { type: "percentAndCount" },
      xAxis: { label: "Cost Burden Categories" },
      yAxis: {
        label: "Owner-Renter Ratio",
        format: format.number.integerPercent,
      },
      tables: {
        "tabular.b25091_b25070_costburden_acs_m": {
          yearCol: "acs_year",
          years: async () => {
            const years = await fetchYears("tabular", "b25091_b25070_costburden_acs_m", "acs_year", 1);
            return years;
          },
          columns: costBurdenColumns,
        },
      },
      labels: {
        not_cb: "Not Cost Burdened",
        p3050: "Paying 30-50% of Income",
        "p50+": "Paying 50%+ of Income",
        owner: "Owner Occupied",
        renter: "Renter Occupied",
      },
      source: "American Community Survey",
      timeframe: async () => {
        const years = await fetchYears("tabular", "b25091_b25070_costburden_acs_m", "acs_year", 1);
        return formatYearRange(years);
      },
      datasetLinks: { "Cost Burdened Households (Municipal)": 185 },
      transformer: (tables, chart) => {
        const costData = tables["tabular.b25091_b25070_costburden_acs_m"];
        if (costData.length < 1) {
          return [];
        }
        const row = costData[0];
        return [
          {
            // % of Owner not cost burdened
            x: chart.labels.not_cb,
            y: row.o_notcb_p,
            // Percentage MOE
            me: row.o_notcbmep,
            count: row.o_notcb,
            // Count MOE
            countMarginOfError: row.o_notcbme,
            z: chart.labels.owner,
          },
          {
            // % of Renter not cost burdened
            x: chart.labels.not_cb,
            y: row.r_notcb_p,
            me: row.r_notcbmep,
            count: row.r_notcb,
            countMarginOfError: row.r_notcbme,
            z: chart.labels.renter,
          },
          {
            // %  of Owner paying 30-50% of income
            x: chart.labels.p3050,
            y: row.ocb3050_p,
            me: row.ocb3050mep,
            count: row.ocb3050,
            countMarginOfError: row.ocb3050me,
            z: chart.labels.owner,
          },
          {
            // % of Renter paying 30-50% of income
            x: chart.labels.p3050,
            y: row.rcb3050_p,
            me: row.rcb3050mep,
            count: row.rcb3050,
            countMarginOfError: row.rcb3050me,
            z: chart.labels.renter,
          },
          {
            // % of Owner paying 50%+ of income
            x: chart.labels["p50+"],
            y: row.o_cb50_p,
            me: row.o_cb50_mep,
            count: row.o_cb50,
            countMarginOfError: row.o_cb50me,
            z: chart.labels.owner,
          },
          {
            // % of Renter paying 50%+ of income
            x: chart.labels["p50+"],
            y: row.r_cb50_p,
            me: row.r_cb50_mep,
            count: row.r_cb50,
            countMarginOfError: row.r_cb50me,
            z: chart.labels.renter,
          },
        ];
      },
      subregionDataQuery: async (subregionId) => {
        const yearResp = await fetchYears("tabular", "b25091_b25070_costburden_acs_m", "acs_year", 1);
        const maxYear = yearResp.length ? yearResp[0] : "unknown";

        const selectList = costBurdenColumns.join(",");
        let urlQueryParams = `&schema=tabular&table=b25091_b25070_costburden_acs_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${subregionId},acs_year:${maxYear}`;
        return urlQueryParams;
      },
      rparegionDataQuery: async (rpaId) => {
        const yearResp = await fetchYears("tabular", "b25091_b25070_costburden_acs_m", "acs_year", 1);
        const maxYear = yearResp.length ? yearResp[0] : "unknown";

        const selectList = costBurdenColumns.join(",");
        let urlQueryParams = `&schema=tabular&table=b25091_b25070_costburden_acs_m&columns=${selectList}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId},acs_year:${maxYear}`;
        return urlQueryParams;
      },
    },
    units_permitted: {
      type: "stacked-area",
      title: "Housing Units Permitted",
      xAxis: {
        label: "Year",
        format: format.string.default,
        sort: (a, b) => parseInt(a) - parseInt(b),
      },
      yAxis: { label: "Units Permitted" },
      tables: {
        "tabular.hous_building_permits_m": {
          yearCol: "cal_year",
          columns: ["municipal", "cal_year", "months_rep", "sf_units", "mf_units"],
        },
      },
      labels: {
        sf_units: "Single Family Units",
        mf_units: "Multi Family Units",
      },
      source: "Census Building Permit Survey",
      caveat: "*Ignoring years for which the municipality did not report all 12 months.",
      timeframe: async () => {
        const years = await fetchYears("tabular", "hous_building_permits_m", "cal_year");
        const yearsPost2000 = years.filter((y) => y > 2000);
        const latestYear = yearsPost2000.length ? yearsPost2000[0] : "unknown";
        const earliestYear = yearsPost2000.length ? yearsPost2000[yearsPost2000.length - 1] : "unknown";
        return `${earliestYear}-${latestYear}`;
      },
      datasetLinks: { "Building Permits by Type and Year (Municipal)": 384 },
      transformer: (tables, chart) => {
        const permitData = tables["tabular.hous_building_permits_m"].filter((row) => row.months_rep === 12);
        const tableDef = chart.tables["tabular.hous_building_permits_m"];
        if (permitData.length < 1) {
          return [];
        }

        const allData = [];
        let expectedYear = 2001; // start in 2001, go until most recent data
        const currentYear = new Date().getFullYear();
        const recentPermitData = permitData.filter((pd) => pd[tableDef.yearCol] > 2000);
        recentPermitData.forEach((permitData) => {
          // add 0's for missing years
          while (permitData[tableDef.yearCol] !== expectedYear) {
            if (expectedYear > currentYear) {
              break; // for safety to prevent inifnite loop.
            }
            allData.push({
              [tableDef.yearCol]: `${expectedYear}*`,
              mf_units: 0,
              sf_units: 0,
            });
            expectedYear++;
          }
          // year is not missing:
          allData.push(permitData);
          expectedYear++;
        });
        return allData.reduce(
          (acc, year) =>
            acc.concat([
              {
                x: String(year[tableDef.yearCol]),
                y: year.mf_units,
                z: chart.labels.mf_units,
              },
              {
                x: String(year[tableDef.yearCol]),
                y: year.sf_units,
                z: chart.labels.sf_units,
              },
            ]),
          [],
        );
      },
      subregionDataQuery: (subregionId) => {
        const columns = ["municipal", "cal_year", "12 as months_rep", "sf_units", "mf_units"];
        let urlQueryParams = `&schema=tabular&table=hous_building_permits_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${subregionId}`;
        return urlQueryParams;
      },
      rparegionDataQuery: (rpaId) => {
        const columns = ["municipal", "cal_year", "12 as months_rep", "sf_units", "mf_units"];
        let urlQueryParams = `&schema=tabular&table=hous_building_permits_m&columns=${columns.join(",")}`;
        urlQueryParams = `${urlQueryParams}&filters=muni_id:${rpaId}`;
        return urlQueryParams;
      },
    },
};

export default housing;
