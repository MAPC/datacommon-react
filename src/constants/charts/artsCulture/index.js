import { countByField } from "../../../utils/charts";
import { format } from "../shared";
import {
  creativeEnterpriseIndustries,
  creativeEnterpriseShareColumn,
  creativeEnterpriseIndustryOrder,
  creativeEnterpriseColors,
  creativeEnterpriseIndustryValueModes,
  creativeEnterpriseIndustryMetricTransformer,
  filterCreativeEnterpriseViewData,
  creativeEnterpriseTable,
  creativeEnterpriseTimeframe,
  creativeEnterpriseTimeframeRange,
  creativeEnterpriseCoreEmployeeTimeseriesTable,
} from "./creativeEnterprise";
import {
  mhcInventoryTimeframe,
  mhcInventoryMuniTableKey,
  mhcInventoryMuniTable,
  mhcInventoryMuniSummaryRowForView,
  formatInventoryCount,
  inventoryStatusBreakdown,
  pointInventoryStatusCounts,
  mhcInventoryAreasMuniTable,
  mhcConstructionPeriods,
  mhcConstructionPeriodForYear,
  mhcInventoryPointCountColors,
  mhcInventoryPointCountGroupBy,
  mhcInventoryPointCountsTable,
  mhcInventoryAreaListTableKey,
  mhcInventoryAreaListDisplayColumns,
  mhcInventoryAreaListColumnLabels,
  fetchAllMhcInventoryPointsForMunicipality,
  mhcInventoryAreaListTable,
} from "./mhcInventory";
import {
  culturalEntertainmentParcelsStatsTableKey,
  culturalEntertainmentParcelsStatsTable,
  culturalEntertainmentParcelsByLucTableKey,
  culturalEntertainmentParcelsByLucTable,
  culturalEntertainmentLucBarColors,
  culturalEntertainmentLucLabel,
  culturalEntertainmentLandUseGroupBy,
  culturalEntertainmentLandUseValueModesByGroup,
  culturalEntertainmentParcelsMetricTransformer,
} from "./culturalParcels";

const artsCulture = {
    creative_employees: {
      type: "profile-metric",
      title: "Creative industry employees",
      hideOuterTitle: true,
      tables: {
        "tabular.creative_economy_m": creativeEnterpriseTable,
      },
      source: "InfoGroup/Data Axle",
      timeframe: creativeEnterpriseTimeframe,
      datasetLinks: { "Creative Enterprises": 501 },
      transformer: (tables) => {
        const row = tables["tabular.creative_economy_m"]?.[0];
        const rawValue = row?.ceemp;
        if (rawValue == null || rawValue === "") return [{ displayValue: "" }];
        const value = Number(rawValue);
        if (!Number.isFinite(value)) return [{ displayValue: "" }];
        return [{
          displayValue: new Intl.NumberFormat("en-US", {
            maximumFractionDigits: 0,
          }).format(value),
        }];
      },
    },
    creative_employee_share: {
      type: "profile-metric",
      title: "Share of employees in creative industries",
      hideOuterTitle: true,
      tables: {
        "tabular.creative_economy_m": creativeEnterpriseTable,
      },
      source: "InfoGroup/Data Axle",
      timeframe: creativeEnterpriseTimeframe,
      datasetLinks: { "Creative Enterprises": 501 },
      transformer: (tables) => {
        const row = tables["tabular.creative_economy_m"]?.[0];
        const rawValue = row?.ceempl_sg;
        if (rawValue == null || rawValue === "") return [{ displayValue: "" }];
        const value = Number(rawValue);
        if (!Number.isFinite(value)) return [{ displayValue: "" }];
        return [{ displayValue: `${(value * 100).toFixed(1)}%` }];
      },
    },
    industry_share: {
      type: "stacked-bar",
      title: "Creative Enterprises by Industry",
      showBarEndLabels: true,
      horizontalBandPadding: 0.08,
      horizontalMinBarHeight: 18,
      horizontalCategoryLabelWrap: 40,
      height: 420,
      hideLegend: true,
      columnsPerRow: 4,
      metricTransformer: creativeEnterpriseIndustryMetricTransformer,
      valueModeOptions: creativeEnterpriseIndustryValueModes,
      defaultValueMode: "percent",
      valueModeCompact: true,
      valueModePlacement: "above-title",
      valueModeToolbarLabel: "MEASURE BY",
      valueModeToolbarStacked: true,
      valueModeToggleAriaLabel: "Creative enterprises by industry: percent or count",
      filterViewData: filterCreativeEnterpriseViewData,
      xAxis: {
        label: "Industry",
        format: format.string.default,
        sort: (a, b) =>
          creativeEnterpriseIndustryOrder.indexOf(a) - creativeEnterpriseIndustryOrder.indexOf(b),
      },
      yAxis: creativeEnterpriseIndustryValueModes[0].yAxis,
      colors: creativeEnterpriseColors,
      tables: {
        "tabular.creative_economy_m": creativeEnterpriseTable,
      },
      source: "InfoGroup/Data Axle",
      timeframe: creativeEnterpriseTimeframe,
      datasetLinks: { "Creative Enterprises": 501 },
      transformer: (tables, chart) => {
        const row = tables["tabular.creative_economy_m"]?.[0];
        if (!row) return [];

        const valueMode = chart.valueMode || chart.defaultValueMode || "percent";
        return creativeEnterpriseIndustries.map(([shareColumn, label], order) => {
          const dataColumn =
            valueMode === "count" ? creativeEnterpriseShareColumn(shareColumn) : shareColumn;
          return {
            x: label,
            y: Number(row[dataColumn]) || 0,
            z: label,
            color: chart.colors[shareColumn],
            order,
          };
        });
      },
    },
    industry_share_map_config: {
      title: "Creative Enterprises Map",
      database: "ds",
      schema: "tabular",
      table: "creative_economy_ct",
      queryYearColumn: "data_year",
      geographyType: "census_tracts",
      defaultMapVariable: "ceestb",
      datasetId: 501,
      source: "InfoGroup/Data Axle",
    },
    creative_core_employee_count: {
      type: "line",
      title: "Creative Economy Core Employee Count",
      xAxis: { label: "Year", format: format.number.integer, useDataYears: true },
      yAxis: {
        label: "Core creative industry employees",
        format: format.number.localeString,
        min: 0,
      },
      tables: {
        "tabular.creative_economy_m_ccoemploy_ts": creativeEnterpriseCoreEmployeeTimeseriesTable,
      },
      source: "InfoGroup/Data Axle",
      timeframe: creativeEnterpriseTimeframeRange,
      datasetLinks: { "Creative Enterprises (Municipal)": 501 },
      transformer: (tables) => {
        const rows = tables["tabular.creative_economy_m_ccoemploy_ts"];
        if (!rows?.length) {
          return [{ label: "Creative Economy Core Employee Count", values: [] }];
        }
        const values = rows
          .map((row) => {
            const year = Number(row.data_year);
            const count = Number(row.ccoemploy);
            if (!Number.isFinite(year) || !Number.isFinite(count)) return null;
            return [year, count];
          })
          .filter(Boolean)
          .sort((a, b) => a[0] - b[0]);
        return [{ label: "Core employees", values }];
      },
    },
    cultural_entertainment_land_use: {
      type: "cultural-parcels-metric",
      title: "Cultural and Entertainment Properties",
      metricToolbarVariant: "cultural-parcels",
      groupByOptions: culturalEntertainmentLandUseGroupBy,
      defaultGroupBy: "parcels",
      groupByToggleAriaLabel: "Measure cultural and entertainment properties by parcel count or land area",
      valueModeOptionsByGroup: culturalEntertainmentLandUseValueModesByGroup,
      defaultValueMode: "count",
      valueModeCompact: true,
      valueModeToggleAriaLabel: "Show cultural and entertainment metric as total or share of town",
      hideTimeframe: true,
      hideMethodology: true,
      tables: {
        [culturalEntertainmentParcelsStatsTableKey]: culturalEntertainmentParcelsStatsTable,
      },
      source: "MAPC Massachusetts Land Parcels",
      timeframe: async () => "Latest",
      methodology:
        "Cultural and entertainment parcels are identified using the minimum land use code (MIN_LUCA) values 360 through 369. Land area uses the deed lot size field (LOT_SIZE), converted to acres for display.",
      metricTransformer: culturalEntertainmentParcelsMetricTransformer,
      transformer: culturalEntertainmentParcelsMetricTransformer,
    },
    cultural_entertainment_luc_parcel_counts: {
      type: "stacked-bar",
      title: "Parcel Count by Cultural and Entertainment Land Use Type",
      hideLegend: true,
      hideTimeframe: true,
      horizontalBandPadding: 0.08,
      horizontalMinBarHeight: 18,
      horizontalCategoryLabelWrap: 40,
      height: 340,
      xAxis: {
        label: "Land use type",
        format: format.string.default,
      },
      yAxis: {
        label: "Parcel count",
        format: format.number.integer,
        integerTicks: true,
        min: 0,
      },
      tables: {
        [culturalEntertainmentParcelsByLucTableKey]: culturalEntertainmentParcelsByLucTable,
      },
      source: "MAPC Massachusetts Land Parcels",
      timeframe: async () => "Latest",
      methodology:
        "Parcel counts for each MIN_LUCA land use code from 360 through 369 in the municipality parcel file.",
      filterViewData: (rows) =>
        (rows || []).map((row) => {
          const minLuca = row.MIN_LUCA 
          return {
            municipality: row.municipality,
            min_luca: minLuca,
            land_use_type: culturalEntertainmentLucLabel(minLuca),
            parcel_count: Number.isFinite(Number(row.parcel_count))
              ? Math.max(0, Math.round(Number(row.parcel_count)))
              : 0,
          };
        }),
      transformer: (tables) => {
        const rows = tables[culturalEntertainmentParcelsByLucTableKey] || [];
        return rows.map((row, order) => {
          const lucCode = String(row.MIN_LUCA ?? row.luc_code ?? "");
          const label = culturalEntertainmentLucLabel(lucCode);
          const count = Number(row.parcel_count);
          const parcelCount = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
          return {
            x: label,
            y: parcelCount,
            z: label,
            luc_code: lucCode,
            xOrder: Number(lucCode) - 360,
            order,
            color:
              culturalEntertainmentLucBarColors[
                order % culturalEntertainmentLucBarColors.length
              ],
          };
        });
      },
    },
    mhc_inventory_points: {
      type: "profile-metric",
      title: (municipality) => `Total count of historic inventory points in ${municipality}`,
      hideOuterTitle: true,
      tables: {
        [mhcInventoryMuniTableKey]: mhcInventoryMuniTable,
      },
      source: "MassGIS",
      timeframe: mhcInventoryTimeframe,
      filterViewData: (rows) => (rows || []).map((row) => {
        const counts = pointInventoryStatusCounts(row);
        if (!counts) return row;
        return {
          ...row,
          inventoried: counts.inventoried,
          recognized: counts.recognized,
          protected: counts.protected,
          recognized_protected: counts.recognized_protected,
        };
      }),
      transformer: (tables) => {
        const row = tables[mhcInventoryMuniTableKey]?.[0];
        const rawValue = row?.total;
        if (rawValue == null || rawValue === "") return [{ displayValue: "" }];
        const value = Number(rawValue);
        if (!Number.isFinite(value)) return [{ displayValue: "" }];
        const counts = pointInventoryStatusCounts(row);
        return [{
          displayValue: formatInventoryCount(value),
          breakdown: inventoryStatusBreakdown(counts)
        }];
      },
    },
    mhc_inventory_areas: {
      type: "profile-metric",
      title: (municipality) => `Total Acres of Historic Inventory Areas in ${municipality}`,
      hideOuterTitle: true,
      tables: {
        "mapc.mhc_area_muni_v2": mhcInventoryAreasMuniTable,
      },
      source: "MassGIS",
      timeframe: mhcInventoryTimeframe,
      transformer: (tables) => {
        const row = tables["mapc.mhc_area_muni_v2"]?.[0];
        const rawValue = row?.total_acres;
        let displayValue = "";
        if (rawValue != null && rawValue !== "") {
          const value = Number(rawValue);
          if (Number.isFinite(value)) {
            displayValue = new Intl.NumberFormat("en-US", {
              maximumFractionDigits: 1,
              minimumFractionDigits: 0,
            }).format(value);
          }
        }
        return [{ displayValue }];
      },
    },
    mhc_inventory_point_counts: {
      type: "stacked-bar",
      title: "Count of Historic Inventory Points by Type",
      showBarEndLabels: true,
      horizontalBandPadding: 0.12,
      horizontalMinBarHeight: 32,
      alwaysWrapHorizontalCategoryLabels: true,
      horizontalCategoryLabelWrap: 42,
      rotateHorizontalXTicks: true,
      groupByOptions: mhcInventoryPointCountGroupBy,
      defaultGroupBy: "type",
      groupByTitle: (label) => `Count of Historic Inventory Points by ${label}`,
      hideLegend: true,
      xAxis: {
        label: "TYPE",
        format: format.string.default,
      },
      yAxis: {
        label: "Count",
        format: format.number.localeString,
      },
      tables: {
        "mapc.mhc_inventory_pt": mhcInventoryPointCountsTable,
      },
      source: "MassGIS",
      timeframe: mhcInventoryTimeframe,
      transformer: (tables, chart) => {
        const rows = tables["mapc.mhc_inventory_pt"];
        const options = chart.groupByOptions || mhcInventoryPointCountGroupBy;
        const groupBy = chart.groupBy || chart.defaultGroupBy || "type";
        const option = options.find((entry) => entry.key === groupBy) || options[0];
        const counts = countByField(rows, option.key, { maxBars: option.maxBars });
        return counts.map(([label, count], order) => ({
          x: label,
          y: count,
          z: label,
          xOrder: order,
          order,
          color: mhcInventoryPointCountColors[order % mhcInventoryPointCountColors.length],
        }));
      },
    },
    mhc_inventory_point_type_pie: {
      type: "pie",
      title: "Percentage of Historic Inventory Points by Resource Type",
      tables: {
        "mapc.mhc_inventory_pt": mhcInventoryPointCountsTable,
      },
      source: "MassGIS",
      timeframe: mhcInventoryTimeframe,
      transformer: (tables) => {
        const rows = tables["mapc.mhc_inventory_pt"];
        return countByField(rows, "type").map(([label, count]) => ({
          value: count,
          label,
          count,
          y: count,
        }));
      },
    },
    mhc_inventory_construction_pie: {
      type: "pie",
      title: "Known Historic Resources by Year of Construction",
      preserveSliceOrder: true,
      legendShowsCount: true,
      pieMaxWidth: 280,
      tables: {
        "mapc.mhc_inventory_pt": mhcInventoryPointCountsTable,
      },
      source: "MassGIS",
      timeframe: mhcInventoryTimeframe,
      methodology:
        "Counts Massachusetts Historical Commission inventory points by construction year. Each year is assigned to one period: Contact (1500–1619), Plantation (1620–1674), Colonial (1675–1774), Federal (1775–1829), Early Industrial (1830–1869), Late Industrial (1870–1914), or Early Modern (1915–1965). No Date includes only points with an empty construction year. Points with a year outside these periods are not shown.",
      transformer: (tables) => {
        const rows = tables["mapc.mhc_inventory_pt"] || [];
        const counts = new Map(mhcConstructionPeriods.map((period) => [period.label, 0]));
        rows.forEach((row) => {
          const period = mhcConstructionPeriodForYear(row.constructi ?? row.CONSTRUCTI);
          if (!period) return;
          counts.set(period.label, (counts.get(period.label) || 0) + 1);
        });
        return mhcConstructionPeriods
          .filter((period) => counts.get(period.label) > 0)
          .map((period) => ({
            label: period.label,
            value: counts.get(period.label),
            count: counts.get(period.label),
            y: counts.get(period.label),
            color: period.color,
            hatch: Boolean(period.hatch),
          }));
      },
    },
    mhc_inventory_muni_summary: {
      type: "profile-accordion-table",
      title: (municipality) => `Historic inventory summary for ${municipality}`,
      hideViewDataButton: true,
      metadataTableKey: "mapc.mhc_inventory_muni",
      tables: {
        [mhcInventoryMuniTableKey]: mhcInventoryMuniTable,
      },
      source: "MassGIS",
      timeframe: mhcInventoryTimeframe,
      methodology:
        "Municipality-level totals from a summary table aggregated by MAPC based on Massachusetts Historical Commission inventory data, including counts by resource type and map legend category.",
      filterViewData: (rows) =>
        (rows || []).map(mhcInventoryMuniSummaryRowForView).filter(Boolean),
      transformer: (tables) => tables[mhcInventoryMuniTableKey] || [],
    },
    mhc_inventory_areas_table: {
      type: "profile-data-table",
      title: (municipality) => `Historic inventory areas in ${municipality}`,
      hideOuterTitle: true,
      metadataTableKey: "mapc.mhc_inventory_poly",
      accordionTitle: "Inventory areas table",
      accordionDefaultOpen: false,
      displayColumns: mhcInventoryAreaListDisplayColumns,
      columnLabels: mhcInventoryAreaListColumnLabels,
      pageSize: 100,
      hideViewDataButton: true,
      hideImageDownload: true,
      hideCopyImage: true,
      downloadCsvRows: fetchAllMhcInventoryPointsForMunicipality,
      csvFilename: "historic-inventory-points",
      defaultSortColumn: "historic_n",
      rowNounSingular: "area",
      rowNounPlural: "areas",
      loadingStatus: "Loading inventory areas…",
      emptyStatus: "No historic inventory areas for this municipality.",
      tables: {
        [mhcInventoryAreaListTableKey]: mhcInventoryAreaListTable,
      },
      source: "MassGIS",
      timeframe: mhcInventoryTimeframe,
      methodology:
        "Area-level Massachusetts Historical Commission inventory records for the selected municipality. Number of points is the count of inventory points in that historic site, matched on historic name, legend, and municipality.",
      filterViewData: (rows, chart) =>
        (rows || []).map((row) => {
          const out = {};
          (chart.displayColumns || []).forEach((column) => {
            const key = Object.keys(row).find((k) => k.toLowerCase() === column.toLowerCase());
            const value = key != null ? row[key] : undefined;
            out[column] = value == null || value === "" || value === " " ? null : value;
          });
          return out;
        }),
      transformer: (tables) => tables[mhcInventoryAreaListTableKey] || [],
    },
};

export default artsCulture;
