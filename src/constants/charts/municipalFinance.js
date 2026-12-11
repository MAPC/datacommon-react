import colors from "../colors";
import locations from "../locations";
import { format, fetchYears } from "./shared";

const municipalFinance = {
    bond_rating_sp: {
      type: "profile-metric",
      title: "Bond rating (S&P)",
      hideOuterTitle: true,
      useTimeframeInDatasetLink: true,
      tables: {
        "tabular.muni_finance_m_bond_rating": {
          yearCol: "fiscal_yr",
          latestYearOnly: false,
          columns: ["municipal", "fiscal_yr", "bnd_sprt"],
          specialFetch: async (municipality, dispatchUpdate) => {
            let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
            latestYearUrl =` ${latestYearUrl}&filters=bnd_sprt!!,municipal~${municipality}`;
            const yearResp = await fetch(latestYearUrl);
            const yearPayload = (await yearResp.json()) || {};
            const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;

            const columns = ["municipal", "fiscal_yr","bnd_sprt"];
            let url = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            url = `${url}&columns=${columns.join(",")}&filters=municipal~${municipality},fiscal_yr:${latestYear}&limit=1`;
            const response = await fetch(url);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            dispatchUpdate(payload.rows || []);
          },
        },
      },
      source: "MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      timeframe: async () => {
        let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
        latestYearUrl =` ${latestYearUrl}&filters=bnd_sprt!!`;
        const yearResp = await fetch(latestYearUrl);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;
        return latestYear;
      },
      transformer: (tables) => {
        const data = tables["tabular.muni_finance_m_bond_rating"];
        if (!data?.length) return [{ displayValue: "" }];
        const raw = data[0].bnd_sprt;
        if (raw == null || String(raw).trim() === "") return [{ displayValue: "" }];
        return [{ displayValue: String(raw).trim() }];
      },
      subregionDataQuery: async (subregionId) => {
        const years = await fetchYears("tabular", "muni_finance_m", "fiscal_yr", 1, "DESC");
        const fiscalYear = years[0] != null ? Number(years[0]) - 1 : "";
        return `&schema=tabular&table=muni_finance_m&columns=fiscal_yr,municipal,bnd_sprt&filters=muni_id:${subregionId},fiscal_yr:${fiscalYear}&limit=1`;
      },
    },
    cpa_annual_spending: {
      type: "profile-metric",
      title: "Annual Community Preservation Act Revenue",
      hideOuterTitle: true,
      tables: {
        "tabular.muni_finance_m_cpa_spending": {
          yearCol: "fiscal_yr",
          latestYearOnly: false,
          columns: ["municipal", "fiscal_yr", "src_entcpa"],
          specialFetch: async (municipality, dispatchUpdate) => {
            let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
            latestYearUrl =` ${latestYearUrl}&filters=src_entcpa!!,municipal~${municipality}`;
            const yearResp = await fetch(latestYearUrl);
            const yearPayload = (await yearResp.json()) || {};
            const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;

            const columns = ["municipal", "fiscal_yr", "src_entcpa"];
            let url = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            url = `${url}&columns=${columns.join(",")}&filters=municipal~${municipality},fiscal_yr:${latestYear}&limit=1`;
            const response = await fetch(url);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            dispatchUpdate(payload.rows || []);
          },
        },
      },
      source: "MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      timeframe: async () => {
        let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
        latestYearUrl =` ${latestYearUrl}&filters=src_entcpa!!`;
        const yearResp = await fetch(latestYearUrl);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;
        return latestYear;
      },
      transformer: (tables) => {
        const data = tables["tabular.muni_finance_m_cpa_spending"];
        if (!data?.length) return [{ displayValue: "" }];
        const n = Number(data[0].src_entcpa);
        if (!Number.isFinite(n)) return [{ displayValue: "" }];
        return [
          {
            displayValue: new Intl.NumberFormat("en-US", {
              style: "currency",
              currency: "USD",
              maximumFractionDigits: 0,
            }).format(n),
          },
        ];
      },
      subregionDataQuery: async (subregionId) => {
        const years = await fetchYears("tabular", "muni_finance_m", "fiscal_yr", 1, "DESC");
        const fiscalYear = years[0] ?? "";
        return `&schema=tabular&table=muni_finance_m&columns=fiscal_yr,municipal,src_entcpa&filters=muni_id:${subregionId},fiscal_yr:${fiscalYear}&limit=1`;
      },
    },
    total_employees_finance: {
      type: "profile-metric",
      title: "Total employees",
      hideOuterTitle: true,
      useTimeframeInDatasetLink: true,
      tables: {
        "tabular.muni_finance_m_total_employees": {
          yearCol: "fiscal_yr",
          latestYearOnly: false,
          columns: ["municipal", "fiscal_yr", "fte_employ"],
          specialFetch: async (municipality, dispatchUpdate) => {
            let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
            latestYearUrl =` ${latestYearUrl}&filters=fte_employ!!,municipal~${municipality}`;
            const yearResp = await fetch(latestYearUrl);
            const yearPayload = (await yearResp.json()) || {};
            const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;

            const columns = ["municipal", "fiscal_yr", "fte_employ"];
            let url = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            url = `${url}&columns=${columns.join(",")}&filters=municipal~${municipality},fiscal_yr:${latestYear}&limit=1`;
            const response = await fetch(url);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            dispatchUpdate(payload.rows || []);
          },
        },
      },
      source: "MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      timeframe: async () => {
        let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
        latestYearUrl =` ${latestYearUrl}&filters=fte_employ!!`;
        const yearResp = await fetch(latestYearUrl);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;
        return latestYear;
      },
      transformer: (tables) => {
        const data = tables["tabular.muni_finance_m_total_employees"];
        if (!data?.length) return [{ displayValue: "" }];
        const n = Number(data[0].fte_employ);
        if (!Number.isFinite(n)) return [{ displayValue: "" }];
        return [{ displayValue: new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n) }];
      },
      subregionDataQuery: async (subregionId) => {
       let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
        latestYearUrl =` ${latestYearUrl}&filters=fte_employ!!&municipal~${municipality}`;
        const yearResp = await fetch(latestYearUrl);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;

        return `&schema=tabular&table=muni_finance_m&columns=fiscal_yr,municipal,fte_employ&filters=muni_id:${subregionId},fiscal_yr:${latestYear}&limit=1`;
      },
    },
    fund_revenue: {
      type: "tree-map",
      title: "Total Receipts by Source",
      // Area ∝ dollars. Large tiles show title + amount; small ones use legend/tooltip.
      treemapTrueProportions: true,
      treemapExternalLabels: true,
      treemapMinLabelWidth: 88,
      treemapMinLabelHeight: 52,
      // Five CVD-friendlier colors: keep blue/cyan/green/dark red; use orange instead of pink/red.
      colors: [
        colors.CHART.PRIMARY.get("BLUE"),
        colors.CHART.PRIMARY.get("CYAN"),
        colors.CHART.PRIMARY.get("GREEN"),
        "#C2410C",
        colors.CHART.PRIMARY.get("DARK_RED"),
      ],
      valueFormatter: (v) => {
        const n = typeof v === "number" ? v : Number(v);
        if (!Number.isFinite(n)) return "—";
        return new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: "USD",
          maximumFractionDigits: 0,
        }).format(n);
      },
      tooltip: { type: "percentAndCount" },
      tables: {
        "tabular.muni_finance_m": (() => {
          const columnList = ["municipal", "fiscal_yr", "src_taxlvy", "src_state", "src_locrpt", "src_other", "src_entcpa", "src_totrc"];
          return {
            yearCol: "fiscal_yr",
            latestYearOnly: true,
            columns: columnList,
            specialFetch: async (municipality, dispatchUpdate) => {
              let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
              latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
              latestYearUrl =` ${latestYearUrl}&filters=src_entcpa!!,src_taxlvy!!,municipal~${municipality}`;
              const yearResp = await fetch(latestYearUrl);
              const yearPayload = (await yearResp.json()) || {};
              const latestYear =  yearPayload.rows[0].fiscal_yr

              let url = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
              url = `${url}&columns=${columnList.join(",")}&filters=municipal~${municipality},fiscal_yr:${latestYear}&limit=1`;
              const response = await fetch(url);
              if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
              }
              const payload = (await response.json()) || {};
              dispatchUpdate(payload.rows || []);
            },
          };
        })(),
      },
      timeframe: async () => {
        let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
        latestYearUrl =` ${latestYearUrl}&filters=src_entcpa!!,src_taxlvy!!`;
        const yearResp = await fetch(latestYearUrl);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;
        return latestYear;
      },
      transformer: (tables) => {
        const data = tables["tabular.muni_finance_m"];
        if (!data || data.length < 1) {
          return [];
        }
        const row = data[0];
        const categories = [
          { key: "src_taxlvy", value: Number(row.src_taxlvy), label: "Tax Levy", group: "Fund Revenue" },
          { key: "src_state", value: Number(row.src_state), label: "State Aid", group: "Fund Revenue" },
          { key: "src_locrpt", value: Number(row.src_locrpt), label: "Local Receipt", group: "Fund Revenue" },
          { key: "src_entcpa", value: Number(row.src_entcpa), label: "Entreprise and CPA", group: "Fund Revenue" },
          { key: "src_other", value: Number(row.src_other), label: "All Other", group: "Fund Revenue" },
        ];
        const totRev = Number(row.src_totrc);
        return [
          {
            summaryOnly: true,
            key: "tot_rev_display",
            label: "Total Receipts",
            value: totRev,
            group: "Fund Revenue",
          },
          ...categories,
        ];
      },
      source: "MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      xAxis: {
        label: "Fund Revenue",
        format: format.string.default,
      },
    },
    levy_share_gauge: {
      type: "multi-gauge",
      title: "Percent Property Class of New Growth Applied to Levy Limit",
      minValue: 0,
      maxValue: 100,
      backgroundColor: "#e0e0e0",
      showUnit: true,
      unit: "%",
      showLabels: true,
      valueFormat: (d) => d.toFixed(1),
      width: 500,
      height: 400,
      tooltip: { type: "percentAndCount" },
      useTimeframeInDatasetLink: true,
      tables: {
        "tabular.muni_finance_m_levy_share": (() => {
          const columnList = ["municipal", "fiscal_yr", "nwg_res_p", "nwg_cip_p"];
          return {
            yearCol: "fiscal_yr",
            latestYearOnly: true,
            columns: columnList,
            specialFetch: async (municipality, dispatchUpdate) => {
              const muniName = String(municipality || "").replace(/'/g, "''");
              const selectList = columnList.join(",");

              let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
              latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
              latestYearUrl =` ${latestYearUrl}&filters=nwg_res_p!!,nwg_cip_p!!&municipal~${municipality}`;
              const yearResp = await fetch(latestYearUrl);
              const yearPayload = (await yearResp.json()) || {};
              const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;

              let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
              mainDataApi = `${mainDataApi}&columns=${selectList}`;
              mainDataApi = `${mainDataApi}&filters=fiscal_yr:${latestYear},municipal~${muniName}`;

              const response = await fetch(mainDataApi);
              if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
              }
              const payload = (await response.json()) || {};
              dispatchUpdate(payload.rows || []);
            },
          };
        })(),
      },
      timeframe: async () => {
        let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        latestYearUrl =` ${latestYearUrl}&columns=fiscal_yr&orderByColumn=fiscal_yr&orderByDirection=DESC&limit=1`;
        latestYearUrl =` ${latestYearUrl}&filters=nwg_res_p!!,nwg_cip_p!!`;
        const yearResp = await fetch(latestYearUrl);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fiscal_yr : 2023;
        return latestYear;
      },
      transformer: (tables) => {
        const data = tables["tabular.muni_finance_m_levy_share"];
        if (!data || data.length < 1) {
          return [{ value: 0, }];
        }
        const row = data[0];
        const resAndOpenSpaceLevyPct =
          row.nwg_res_p !== null && row.nwg_res_p !== undefined
            ? parseFloat(row.nwg_res_p)
            : 0;
        const comercialResIndLevyPct =
          row.nwg_cip_p !== null && row.nwg_cip_p !== undefined
            ? parseFloat(row.nwg_cip_p)
            : 0;

        const roValue = isNaN(resAndOpenSpaceLevyPct) ? 0 : Math.max(0, Math.min(100, resAndOpenSpaceLevyPct));
        const criValue = isNaN(comercialResIndLevyPct) ? 0 : Math.max(0, Math.min(100, comercialResIndLevyPct));
        
        return [
          { value: roValue, label: "Residential & Open Space New Growth" },
          { value: criValue, label: "Commercial, Industrial, & Personal New Growth" },
        ];
      },
      source:"MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      legend: [
        {
          key: "nwg_res_p",
          label: "Residential & Open Space New Growth Percent",
          color: colors.CHART.PRIMARY.get("YELLOW"),
        },
        {
          key: "nwg_cip_p",
          label: "Commercial, Industrial, & Personal New Growth Percent",
          color: colors.CHART.PRIMARY.get("DARK_RED"),
        },
      ],
    },
    taxes_share_gauge: {
      type: "multi-gauge",
      title: "Property Class Percent of Total Tax Levy",
      minValue: 0,
      maxValue: 100,
      backgroundColor: "#e0e0e0",
      showUnit: true,
      unit: "%",
      showLabels: true,
      valueFormat: (d) => d.toFixed(1),
      width: 500,
      height: 400,
      tooltip: { type: "percentAndCount" },
      useTimeframeInDatasetLink: true,
      tables: {
        "tabular.econ_municipal_taxes_revenue_m_tax_share": (() => {
          const columnList = ["municipal", "fy", "res_os_p", "cip_p"];
          return {
            yearCol: "fy",
            latestYearOnly: true,
            columns: columnList,
            specialFetch: async (municipality, dispatchUpdate) => {
              const muniName = String(municipality || "").replace(/'/g, "''");
              const selectList = columnList.join(",");

              let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=econ_municipal_taxes_revenue_m`;
              latestYearUrl =` ${latestYearUrl}&columns=fy&orderByColumn=fy&orderByDirection=DESC&limit=1`;
              latestYearUrl =` ${latestYearUrl}&filters=res_os_p!!,cip_p!!&municipal~${municipality}`;
              const yearResp = await fetch(latestYearUrl);
              const yearPayload = (await yearResp.json()) || {};
              const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fy : 2023;

              let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=econ_municipal_taxes_revenue_m`;
              mainDataApi = `${mainDataApi}&columns=${selectList}`;
              mainDataApi = `${mainDataApi}&filters=fy:${latestYear},municipal~${muniName}`;

              const response = await fetch(mainDataApi);
              if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
              }
              const payload = (await response.json()) || {};
              dispatchUpdate(payload.rows || []);
            },
          };
        })(),
      },
      timeframe: async () => {
        let latestYearUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=econ_municipal_taxes_revenue_m`;
        latestYearUrl =` ${latestYearUrl}&columns=fy&orderByColumn=fy&orderByDirection=DESC&limit=1`;
        latestYearUrl =` ${latestYearUrl}&filters=res_os_p!!,cip_p!!`;
        const yearResp = await fetch(latestYearUrl);
        const yearPayload = (await yearResp.json()) || {};
        const latestYear = yearPayload.rows.length === 1 ? yearPayload.rows[0].fy : 2023;
        return latestYear;
      },
      transformer: (tables) => {
        const data = tables["tabular.econ_municipal_taxes_revenue_m_tax_share"];
        if (!data || data.length < 1) {
          return [{ value: 0, }];
        }
        const row = data[0];
        const resAndOpenSpaceTaxPct =
          row.res_os_p !== null && row.res_os_p !== undefined
            ? parseFloat(row.res_os_p)
            : 0;
        const comercialResIndTaxPct =
          row.cip_p !== null && row.cip_p !== undefined
            ? parseFloat(row.cip_p)
            : 0;

        const roValue = isNaN(resAndOpenSpaceTaxPct) ? 0 : Math.max(0, Math.min(100, resAndOpenSpaceTaxPct));
        const criValue = isNaN(comercialResIndTaxPct) ? 0 : Math.max(0, Math.min(100, comercialResIndTaxPct));
        return [
          { value: roValue, label: "Residential & Open Space Tax Percentage" },
          { value: criValue, label: "Commercial, Industrial, & Personal Tax Percentage" },
        ];
      },
      source:"MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      legend: [
        {
          key: "res_os_p",
          label: "Residential & Open Space Tax Percentage",
          color: colors.CHART.PRIMARY.get("YELLOW"),
        },
        {
          key: "cip_p",
          label: "Commercial, Industrial, & Personal Tax Percentage",
          color: colors.CHART.PRIMARY.get("DARK_RED"),
        },
      ],
    },
    overrides_win_loss_bar: {
      type: "stacked-bar",
      title: "Override Wins and Losses",
      xAxis: { label: "Year", format: format.string.default },
      yAxis: { label: "Win / Loss Ammount (2024 USD)", format: format.number.currency },
      noDataMessage: "No override data found in this timeframe.",
      tables: {
        "tabular.muni_finance_m_override_win_loss": {
          yearCol: "fiscal_yr",
          specialFetch: async (municipality, dispatchUpdate) => {
            const columnList = ["municipal", "fiscal_yr", "ovr_winamt", "ovr_losamt"];
            const muniName = String(municipality || "").replace(/'/g, "''");
            const selectList = columnList.join(",");

            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            mainDataApi = `${mainDataApi}&columns=${selectList}`;
            mainDataApi = `${mainDataApi}&filters=municipal~${muniName}`;

            const response = await fetch(mainDataApi);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            const rows = payload.rows.filter(row => row.fiscal_yr >= 2000); // always start chart in 2000
            dispatchUpdate(rows || []);
          },
        },
      },
      labels: {
        ovr_winamt: "Win Amount",
        ovr_losamt: "Loss Amount",
      },
      timeframe: async () => {
        let yearsUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        yearsUrl =` ${yearsUrl}&columns=DISTINCT(fiscal_yr)&orderByColumn=fiscal_yr&orderByDirection=DESC`;
        yearsUrl =` ${yearsUrl}&filters=ovr_winamt!!,ovr_losamt!!`;
        const yearResp = await fetch(yearsUrl);
        const yearPayload = (await yearResp.json()) || {};
        const years = yearPayload.rows.filter(row => row.fiscal_yr >= 2000).map(row => row.fiscal_yr); // always start chart in 2000
        
        const latest = years.length ? years[0] : 'unknown';
        const earliest = years.length ? years[years.length - 1] : 'unknown';

        return `${earliest} - ${latest}`;
      },
      source: "MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      transformer: (tables, chart) => {
        const overrideData = tables["tabular.muni_finance_m_override_win_loss"];
        if (overrideData.length < 1) {
          return [];
        }

        return overrideData.reduce(
          (acc, row) =>
            acc.concat(
              Object.keys(chart.labels).map((key) => ({
                x: row[chart.tables["tabular.muni_finance_m_override_win_loss"].yearCol].toString(),
                y: row[key],
                z: chart.labels[key],
              })),
            ),
          [],
        );
      },
    },
    excess_levy_capacity_stacked_area: {
      type: "stacked-area",
      title: "Prop 2 1/2 Levy Ceiling and Levy Limit",
      xAxis: { label: "Year", format: format.string.default },
      yAxis: {
        label: "2024 USD",
        format: format.number.currency,
      },
      colors: ['#1F4E46', '#FDD93A', '#287CCB', '#053959', '#d57c76'],
      tables: {
        "tabular.muni_finance_m_excess_capacity_area": {
          yearCol: "fiscal_yr",
          columns: ["municipal", "fiscal_yr", "p2h_taxlvy", "p2h_exlvyc", "p2h_ovrcap", "p2h_lc", "p2h_max_ll"],
          specialFetch: async (municipality, dispatchUpdate) => {
            const columnList = ["municipal", "fiscal_yr", "p2h_taxlvy", "p2h_exlvyc", "p2h_ovrcap", "p2h_lc", "p2h_max_ll"];
            const muniName = String(municipality || "").replace(/'/g, "''");
            const selectList = columnList.join(",");

            let mainDataApi = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
            mainDataApi = `${mainDataApi}&columns=${selectList}`;
            mainDataApi = `${mainDataApi}&filters=municipal~${muniName}`;

            const response = await fetch(mainDataApi);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = (await response.json()) || {};
            const rows = payload.rows.filter(row => row.fiscal_yr >= 2000); // always start chart in 2000
            dispatchUpdate(rows || []);
          },
        },
      },
      source: "MA Dept of Revenue",
      timeframe: async () => {
        let yearsUrl = `${locations.BROWSER_API}?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=muni_finance_m`;
        yearsUrl =` ${yearsUrl}&columns=DISTINCT(fiscal_yr)&orderByColumn=fiscal_yr&orderByDirection=DESC`;
        yearsUrl =` ${yearsUrl}&filters=p2h_taxlvy!!,p2h_lc!!`;
        const yearResp = await fetch(yearsUrl);
        const yearPayload = (await yearResp.json()) || {};
        const years = yearPayload.rows.filter(row => row.fiscal_yr >= 2000).map(row => row.fiscal_yr); // always start chart in 2000
        
        const latest = years.length ? years[0] : 'unknown';
        const earliest = years.length ? years[years.length - 1] : 'unknown';

        return `${earliest} - ${latest}`;
      },
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      transformer: (tables, chart) => {
        const respData = tables["tabular.muni_finance_m_excess_capacity_area"];
        if (respData.length < 1) {
          return [];
        }

        const filtered = respData.filter(row => row.p2h_taxlvy || row.p2h_exlvyc || row.p2h_ovrcap || row.p2h_lc || row.p2h_max_ll)
        const mappedData = [];
        filtered.forEach(row => {
          mappedData.push({ x: row.fiscal_yr, y: row.p2h_taxlvy, z: "Total Tax Levy", order: 1});
          mappedData.push({ x: row.fiscal_yr, y: row.p2h_exlvyc, z: "Excess Levy Limit", order: 2});
          mappedData.push({ x: row.fiscal_yr, y: row.p2h_ovrcap, z: "Override Capacity", order: 3});
          mappedData.push({ x: row.fiscal_yr, y: row.p2h_lc, z: "Levy Ceiling", order: 4, type: 'dashed-line'});
          mappedData.push({ x: row.fiscal_yr, y: row.p2h_max_ll, z: "Max Levy Limit", order: 5, type: 'dashed-line'})
        });
        
        return mappedData;
      },
    },
    overrides_map_config: {
      mapTitleTemplate: "{year} Municipal Override Map",
      yearColumn: "fiscal_yr",
      tableSchema: "tabular",
      tableName: "muni_finance_m",
      mapColumns: ["municipal", "fiscal_yr", "rev_total", "exp_total", "ovr_winamt", "ovr_losamt"],
      source: "MA Dept of Revenue",
      datasetLinks: { "Dept of Revenue Municipal Finance": 502 },
      useTimeframeInDatasetLink: true,
      legend: [
        {
          key: "success",
          label: "Successful override",
          color: colors.CHART.EXTENDED.get("GREEN"),
        },
        {
          key: "loss_only",
          label: "No successful override",
          color: "#D81B60",
        },
        {
          key: "no_overrides_attempted",
          label: "No overrides attempted",
          color: "#E0E0E0",
        },
      ],
    },
};

export default municipalFinance;
