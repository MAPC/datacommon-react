import axios from "axios";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import styled, { keyframes } from "styled-components";

import Tab from "./Tab";
import Dropdown from "./field/Dropdown";
import MunicipalityPolygon from "./MunicipalityPolygon";
import tabs from "../constants/tabs";
import charts from "../constants/charts";
import descriptions from "../constants/descriptions";
import capitalize from "../utils/capitalize";
import { fetchChartData } from "../reducers/chartSlice";
import InternetSpeedTest from "./visualizations/InternetSpeedTest";
import StackedBarChart from "../containers/visualizations/StackedBarChart";
import GroupedBarChart from "../containers/visualizations/GroupedBarChart";
import StackedAreaChart from "../containers/visualizations/StackedAreaChart";
import ChartDetails from "./visualizations/ChartDetails";
import PieChart from "../containers/visualizations/PieChart";
import LineChart from "../containers/visualizations/LineChart";
import GaugeChart from "../containers/visualizations/GaugeChart";
import MultiGaugeChart from "../containers/visualizations/MultiGaugeChart";
import ProfileMetricChart from "../containers/visualizations/ProfileMetricChart";
import ProfileDataTable from "../containers/visualizations/ProfileDataTable";
import MhcInventoryMuniSummaryTables from "../containers/visualizations/MhcInventoryMuniSummaryTables";
import ProfileAccordionSection from "./visualizations/ProfileAccordionSection";
import CulturalEntertainmentParcelsMetricChart from "../containers/visualizations/CulturalEntertainmentParcelsMetricChart";
import ProfileMetricGridChart from "../containers/visualizations/ProfileMetricGridChart";
import TreeMap from "../containers/visualizations/TreeMap";
import MunicipalFinanceOverridesMap from "./visualizations/MunicipalFinanceOverridesMap";
import MhcInventoryMap from "./visualizations/MhcInventoryMap";
import CulturalEntertainmentParcelsMap from "./visualizations/CulturalEntertainmentParcelsMap";
import DatasetMapPreview from "./partials/DatasetMapPreview";
import { municipalityFrameValue, resolveTableGeographyColumn } from "../utils/datasetMapPreview";
import DownloadAllChartsButton from "./field/DownloadAllChartsButton";
import DataTableModal from "./field/DataTableModal";
import CommunityProfileSwitcher from "./CommunityProfileSwitcher";
import { store } from "../store";

const spin = keyframes`
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
`;

const Spinner = styled.div`
  width: 40px;
  height: 40px;
  margin-left: 50px;
  margin-top: 20px;
  margin-bottom: 20px;
  border: 2px solid #978080;
  border-top: 2px solid transparent;
  border-radius: 50%;
  animation: ${spin} 0.8s linear infinite;
`;

const TRAILMAP_COMMUNITY_PROFILE_EMBED =
  "https://staging.trailmap.mapc.org/embed/communityTrailsProfile";

function trailmapCommunityProfileSrc(muniSlug) {
  if (!muniSlug) return null;

  // manchester-by-the-sea does include dashes instead of spaces:
  // trailmap expects the URL to have encoded spaces instead of dashes
  const formattedName = muniSlug !== 'manchester-by-the-sea' ? muniSlug.replaceAll("-", " ") : muniSlug;
  return `${TRAILMAP_COMMUNITY_PROFILE_EMBED}?muni=${encodeURIComponent(String(formattedName).toLowerCase())}`;
}

const CommunityProfilesView = ({ name, municipalFeature, muniSlug }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const highlightedHashRef = useRef("");
  const { muni, tab } = useParams();
  const [muniId, setMuniId] = useState(null);
  const [loadingDescription, setLoadingDescription] = useState(true);
  const [muniDescription, setMuniDescription] = useState(null);
  const [loadingLinks, setLoadingLinks] = useState(true);
  const [muniLinks, setMuniLinks] = useState([]);
  const [activeTab, setActiveTab] = useState(tab || "demographics");
  const creativeIndustryChart = charts["arts-culture"].industry_share;
  const [creativeIndustryValueMode, setCreativeIndustryValueMode] = useState(
    creativeIndustryChart.defaultValueMode || creativeIndustryChart.valueModeOptions?.[0]?.key || "percent",
  );
  const creativeCtMapConfig = charts["arts-culture"].industry_share_map_config;
  const [creativeCtMapState, setCreativeCtMapState] = useState(null);
  const [creativeCtMapLoading, setCreativeCtMapLoading] = useState(false);
  const [creativeCtMapVariable, setCreativeCtMapVariable] = useState(
    creativeCtMapConfig.defaultMapVariable,
  );
  const [creativeCtGeoFrame, setCreativeCtGeoFrame] = useState(null);
  const [modalConfig, setModalConfig] = useState({
    show: false,
    data: null,
    title: "",
    tableKey: "",
  });
  const trailProfileSrc = trailmapCommunityProfileSrc(muniSlug);

  useEffect(() => {
    // first fetch the muni id for this muni name
    // TODO: this whole page should really be based on muni-id but its a large fix with little business value
    setLoadingDescription(true);
    axios.get(
      `/api?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&columns=muni_id&filters=muni_name~${name}`
    ).then(resp => {
      const rowData = resp.data?.rows;
      const respMuniId = rowData?.length === 1 ? rowData[0].muni_id : null;
      setMuniId(respMuniId);
    }).catch(() => {
      console.error("Error fetching muni id for description");
      setLoadingDescription(false);
    });
  }, [name]);

  useEffect(() => {
    if (!muniId) return;

    setLoadingDescription(true);
    axios.get(`/api/muni-info/description?muni_id=${muniId}`)
      .then(resp => {
        const rowData = resp.data;
        const respDescription = rowData?.length === 1 ? rowData[0].description : null;
        setMuniDescription(respDescription);
      }).catch(() => {
        setMuniDescription('');
        console.error("Error fetching muni description");
      }).finally(() => {
        setLoadingDescription(false);
      });

    setLoadingLinks(true);
    axios.get(`/api/muni-info/links?muni_id=${muniId}`)
      .then(resp => {
        const rowData = resp.data;
        setMuniLinks(rowData);
      }).catch(() => {
        setMuniLinks([]);
        console.error("Error fetching muni links");
      }).finally(() => {
        setLoadingLinks(false);
      });
  }, [muniId]);

  const handleShowModal = (data, title, tableKey = "") => {
    setModalConfig({
      show: true,
      data,
      title,
      tableKey,
    });
  };

  const handleCloseModal = () => {
    setModalConfig({
      show: false,
      data: null,
      title: "",
      tableKey: "",
    });
  };

  const getChartsForTab = (tabKey) => {
    const tabConfig = charts[tabKey];
    if (!tabConfig) return [];
    // Most tabs are a map of charts; some may be a single chart object.
    if (tabConfig.tables) return [tabConfig];
    return Object.values(tabConfig).filter((chartConfig) => chartConfig?.tables);
  };

  const getAllChartConfigs = () =>
    Object.values(charts).flatMap((tabConfig) => {
      if (!tabConfig || typeof tabConfig !== "object") return [];
      if (tabConfig.tables) return [tabConfig];
      return Object.values(tabConfig).filter((chartConfig) => chartConfig?.tables);
    });

  useEffect(() => {
    setActiveTab(tab || "demographics");
  }, [tab]);

  useEffect(() => {
    getChartsForTab(activeTab).forEach((chart) => dispatch(fetchChartData({ chartInfo: chart, municipality: muni })));
  }, [activeTab, muni, dispatch]);

  useEffect(() => {
    if (activeTab !== "arts-culture" || muniId == null || !name) {
      return undefined;
    }

    const cfg = creativeCtMapConfig;
    const apiMuniName =
      muni?.toLowerCase() === "manchester-by-the-sea"
        ? "Manchester-by-the-Sea"
        : String(name).replace("-", " ");

    let cancelled = false;
    setCreativeCtMapLoading(true);
    setCreativeCtGeoFrame(municipalityFrameValue(muniId));

    const token = import.meta.env.VITE_MAPC_API_TOKEN;
    const tableUrl = `/api?token=${token}&database=${cfg.database}&schema=${cfg.schema}&table=${cfg.table}&filters=municipal~${encodeURIComponent(apiMuniName)}&orderByColumn=${cfg.queryYearColumn}&orderByDirection=DESC&limit=5000`;
    const metaUrl = `/api/metadata?token=${token}&database=${cfg.database}&schema=${cfg.schema}&table=${cfg.table}&useNewMetadata=true`;

    Promise.all([axios.get(tableUrl), axios.get(metaUrl)])
      .then(([tableResp, metaResp]) => {
        if (cancelled) return;
        const rows = tableResp.data?.rows || [];
        const metadata = Object.values(metaResp.data || {})[0] || [];
        const columnKeys = metadata
          .filter((col) => rows[0] && Object.keys(rows[0]).includes(col.name))
          .filter((col) => col.name !== "seq_id" && col.name !== "shape");

        const years = [
          ...new Set(
            rows
              .map((row) => row[cfg.queryYearColumn])
              .filter((year) => year != null && year !== ""),
          ),
        ].sort((a, b) => Number(b) - Number(a) || String(b).localeCompare(String(a)));

        const geographyColumn = resolveTableGeographyColumn(rows[0]);
        const geoValues = geographyColumn
          ? [...new Set(rows.map((row) => row[geographyColumn]).filter(Boolean))]
          : [apiMuniName];

        setCreativeCtMapState({
          rows,
          columnKeys,
          queryYearColumn: cfg.queryYearColumn,
          selectedYears: years.length ? [years[0]] : [],
          geographyColumn,
          selectedGeographies: geoValues.length ? geoValues : [apiMuniName],
          availableGeographies: geoValues,
        });
      })
      .catch((error) => {
        console.error("Error loading creative economy tract map", error);
        if (!cancelled) setCreativeCtMapState(null);
      })
      .finally(() => {
        if (!cancelled) setCreativeCtMapLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, muniId, name, muni, creativeCtMapConfig]);

  // Deep links like /profile/:muni/:tab#chart-race-and-ethnicity scroll to that chart.
  // Re-runs once the async description loads because it shifts the charts down.
  useEffect(() => {
    const targetId = decodeURIComponent(location.hash.slice(1));
    if (!targetId) return undefined;
    let attempts = 0;
    let timer;
    const scrollToChart = () => {
      const target = document.getElementById(targetId);
      if (!target || target.offsetParent === null) {
        if (attempts++ < 20) timer = setTimeout(scrollToChart, 150);
        return;
      }
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      if (highlightedHashRef.current !== location.hash) {
        highlightedHashRef.current = location.hash;
        target.classList.add("chart-wrapper--targeted");
        setTimeout(() => target.classList.remove("chart-wrapper--targeted"), 2600);
      }
    };
    timer = setTimeout(scrollToChart, 150);
    return () => clearTimeout(timer);
  }, [location.hash, activeTab, loadingDescription]);

  const handlePrintCharts = async () => {
    // Check if all chart data is already loaded
    const state = store.getState();
    const allTables = [];
    
    // Get all table names from charts
    getAllChartConfigs().forEach((chartInfo) => {
      Object.keys(chartInfo.tables).forEach((tableName) => {
        allTables.push(tableName);
      });
    });

    // Check if all data is already available
    const allDataLoaded = allTables.every((tableName) => {
      const data = state.chart.cache[tableName]?.[muni];
      return data && data.length > 0;
    });

    // Only fetch data if not all data is loaded
    if (!allDataLoaded) {
      const fetchPromises = [];
      
      getAllChartConfigs().forEach((chartInfo) => {
        fetchPromises.push(
          dispatch(fetchChartData({ chartInfo, municipality: muni }))
        );
      });

      // Wait for all data to be loaded
      await Promise.all(fetchPromises);
    }
    
    // Add print-specific CSS to show all tabs for printing
    const printStyle = document.createElement('style');
    printStyle.textContent = `
      @media print {
        .tab {
          display: block !important;
        }
        .tab:not(.active) {
          display: block !important;
        }
        .tabs {
          display: none !important;
        }
        .dropdown-wrapper {
          display: none !important;
        }
        .button-group {
          display: none !important;
        }
        .chart-wrapper .button-group {
          display: none !important;
        }
        .chart-wrapper button {
          display: none !important;
        }
        .digital-equity-speed-stats .chart-details-buttons {
          display: none !important;
        }
        .digital-equity-speed-stats button {
          display: none !important;
        }
        .digital-equity-speed-stats-row--nodata {
          display: none !important;
        }
        /* Hide additional resource link blocks on print */
        .tab__row.digital-equity-resources,
        .tab__row.digital-equity-resources *,
        .tab__row.municipal-finances-resources,
        .tab__row.municipal-finances-resources *,
        .tab__row.arts-culture-resources,
        .tab__row.arts-culture-resources *,
        .tab__row.trail-profile-embed,
        .tab__row.trail-profile-embed * {
          display: none !important;
        }
        /* Hide any chart panels that only show "Data not available." */
        .chart-wrapper:has(.missing-data) {
          display: none !important;
        }
        .tab__row {
          display: flex !important;
          flex-wrap: wrap !important;
        }
        .tab__row .chart-wrapper {
          width: 50% !important;
          box-sizing: border-box !important;
          padding: 0 10px !important;
        }
        .chart-wrapper:not(.chart-wrapper--stat-tile) svg {
          width: 100% !important;
          height: auto !important;
        }
        .chart-wrapper--stat-tile {
          width: 33.333% !important;
          max-width: 33.333% !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }
        .chart-wrapper--stat-tile svg {
          display: none !important;
        }
        .chart-wrapper--stat-tile .profile-metric__panel {
          min-height: 0 !important;
          padding: 0.5rem 0.75rem !important;
          box-shadow: none !important;
        }
        /* Treemap needs full row in print or it gets clipped. */
        .tab__row .chart-wrapper:has(.chart.TreeMap) {
          width: 100% !important;
          max-width: 100% !important;
          padding: 0 !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }
        .chart.TreeMap .svg-wrapper,
        .chart.TreeMap svg {
          overflow: visible !important;
        }
        .chart.TreeMap,
        .chart.TreeMap * {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .chart.TreeMap > div:last-child {
          display: flex !important;
          flex-wrap: wrap !important;
          gap: 0.5rem 0.75rem !important;
          color: #111 !important;
        }
        .chart.TreeMap > div:last-child span[aria-hidden] {
          border: 1px solid rgba(0, 0, 0, 0.25) !important;
        }
        .tab__row--after-gauges {
          margin-top: 2.5em !important;
        }
        /* Municipal finance profile metrics: compact stat cards for print */
        .ProfileMetricChart .profile-metric__label {
          font-size: 0.75rem !important;
          font-weight: 500 !important;
        }
        .ProfileMetricChart .profile-metric__value {
          font-size: 1rem !important;
          line-height: 1.25 !important;
          font-weight: 700 !important;
        }
        .ProfileMetricChart .profile-metric__empty {
          font-size: 0.75rem !important;
          font-weight: 500 !important;
        }
        .chart-wrapper--stat-tile .profile-metric__stat-header {
          margin-bottom: 1rem !important;
        }
        .chart-wrapper--stat-tile .metadata {
          margin-top: 1rem !important;
        }
        .chart.TreeMap .treemap-legend {
          margin-top: 1rem !important;
        }
        /* Hide municipal finance override map on print */
        .tab__row--full-width-map {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(printStyle);

    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.head.removeChild(printStyle);
      }, 1000);
    }, 500);
  };

  return (
    <article className="component CommunityProfiles">
      <div className="page-header">
        <div className="container">
          <header>
            <CommunityProfileSwitcher
              name={capitalize(name)}
              muniSlug={muniSlug}
              tab={activeTab}
            />
          </header>
          <section className="about">
            <div className="outline">
              <MunicipalityPolygon feature={municipalFeature} />
            </div>
            <div className="description-wrapper">
              <p className="description">{descriptions[muniSlug.toLowerCase()] || "No description available."}</p>
              {loadingDescription && <Spinner />}
              {!loadingDescription && muniDescription && (
                <div>
                  <b>Description from municipality:</b>
                  <p className="description">{muniDescription || ""}</p>
                </div>
              )}
              <div className="button-group">
                <button onClick={handlePrintCharts} type="button" className="print-button">
                  Print charts
                </button>
                <DownloadAllChartsButton muni={muni} datatype={'municipality'} displayName={name} />
              </div>
            </div>
            <div className="muni-links-container">
              {!loadingLinks && muniLinks.length > 0 && <b>Links provided by municipality:</b>}
              {!loadingLinks && muniLinks.length > 0 && muniLinks.map(link => (
                <div className='muni-link' key={`${link.name}_${link.link}`} onClick={() => window.location.href = link.link} title={link.name}>
                  {link.name}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
      <div className="data">
        <div className="container tab-selection">
          <ul className="tabs">
            {tabs.map((tabItem) => (
              <li key={tabItem.value} className={tabItem.value === activeTab ? "active" : ""}>
                <Link to={`/profile/${muniSlug}/${tabItem.value}`} onClick={() => setActiveTab(tabItem.value)}>
                  {tabItem.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="dropdown-wrapper">
            <Dropdown
              value={activeTab}
              options={tabs}
              onChange={(e) => {
                const newTab = e.target.value;
                setActiveTab(newTab);
                navigate(`/profile/${muniSlug}/${newTab}`, { replace: true });
              }}
            />
          </div>
        </div>
        <div className="box">
          <div className="container">
            <Tab active={activeTab === "demographics"}>
              <header className="print-header">
                <h3>Demographics</h3>
              </header>
              <div className="tab__row">
                <ChartDetails chart={charts.demographics.race_ethnicity} muni={muni} onViewData={handleShowModal}>
                  <StackedBarChart chart={charts.demographics.race_ethnicity} muni={muni} />
                </ChartDetails>
                <ChartDetails chart={charts.demographics.pop_by_age} muni={muni} onViewData={handleShowModal}>
                  <StackedBarChart chart={charts.demographics.pop_by_age} muni={muni} />
                </ChartDetails>
              </div>
            </Tab>
            <Tab active={activeTab === "digital-equity"}>
              <header className="print-header">
                <h3>Digital Equity</h3>
              </header>
              <div className="tab__row">
                <ChartDetails chart={charts["digital-equity"].no_computer_access} muni={muni} onViewData={handleShowModal}>
                  <GaugeChart chart={charts["digital-equity"].no_computer_access} muni={muni} />
                </ChartDetails>
                <ChartDetails chart={charts["digital-equity"].internet_access} muni={muni} onViewData={handleShowModal}>
                  <GaugeChart chart={charts["digital-equity"].internet_access} muni={muni} />
                </ChartDetails>
                <ChartDetails chart={charts["digital-equity"].smartphone_only} muni={muni} onViewData={handleShowModal}>
                  <GaugeChart chart={charts["digital-equity"].smartphone_only} muni={muni} />
                </ChartDetails>
              </div>
              <div className="tab__row tab__row--after-gauges">
                <ChartDetails chart={charts["digital-equity"].internet_usage_by_income} muni={muni} onViewData={handleShowModal}>
                  <StackedBarChart chart={charts["digital-equity"].internet_usage_by_income} muni={muni} />
                </ChartDetails>
                <ChartDetails chart={charts["digital-equity"].internet_subscription_types} muni={muni} onViewData={handleShowModal}>
                  <GroupedBarChart chart={charts["digital-equity"].internet_subscription_types} muni={muni} />
                </ChartDetails>
              </div>
              <InternetSpeedTest municipalityName={name} onViewData={handleShowModal} />
              <div className="tab__row digital-equity-map">
                <div className="chart-wrapper" style={{ maxWidth: "100%", flex: "0 0 100%" }}>
                  <div className="chart-body">
                    <iframe
                      title="Digital Equity Map"
                      src="https://experience.arcgis.com/experience/a7122a3c5c2d4b62a4ac63f3eee3f79e/"
                      width="100%"
                      height="600"
                      style={{ border: "none" }}
                      loading="lazy"
                    />
                  </div>
                </div>
              </div>
              <div className="tab__row digital-equity-resources">
                <div className="chart-wrapper" style={{ maxWidth: "100%", flex: "0 0 100%" }}>
                  <div className="digital-equity-resources__content">
                    <h4 className="digital-equity-resources__title">Additional Digital Equity Resources</h4>
                    <ul className="digital-equity-resources__list">
                      <li>
                        <a
                          href="https://broadband.masstech.org/internetforall"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          MBI Internet for All MA Digital Equity Plan
                        </a>
                      </li>
                      <li>
                        <a
                          href="https://broadbandmap.fcc.gov/data-download/nationwide-data?version=jun2025&pubDataVer=jun2025"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          FCC Broadband Serviceable Locations (BSL) Data
                        </a>
                      </li>
                      <li>
                        <a
                          href="https://broadband.masstech.org/municipal"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Municipal Digital Equity Plans
                        </a>
                      </li>
                      <li>
                        <a
                          href="https://www.digitalinclusion.org/research-data/"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          National Digital Inclusion Alliance Data and Research
                        </a>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </Tab>
            <Tab active={activeTab === "economy"}>
              <header className="print-header">
                <h3>Economy</h3>
              </header>
              <div className="tab__row">
                <ChartDetails chart={charts.economy.resident_employment} muni={muni} onViewData={handleShowModal}>
                  <StackedBarChart chart={charts.economy.resident_employment} muni={muni} />
                </ChartDetails>
                <ChartDetails chart={charts.economy.emp_by_sector} muni={muni} onViewData={handleShowModal}>
                  <StackedAreaChart chart={charts.economy.emp_by_sector} muni={muni} />
                </ChartDetails>
              </div>
            </Tab>
            <Tab active={activeTab === "education"}>
              <header className="print-header">
                <h3>Education</h3>
              </header>
              <div className="tab__row">
                <ChartDetails chart={charts.education.school_enrollment} muni={muni} onViewData={handleShowModal}>
                  <StackedBarChart chart={charts.education.school_enrollment} muni={muni} horizontal />
                </ChartDetails>
                <ChartDetails chart={charts.education.edu_attainment_by_race} muni={muni} onViewData={handleShowModal}>
                  <GroupedBarChart chart={charts.education.edu_attainment_by_race} muni={muni} />
                </ChartDetails>
              </div>
            </Tab>
            <Tab active={activeTab === "environment"}>
              <header className="print-header">
                <h3>Environment</h3>
              </header>
              <div className="tab__row tab__row--break">
                <ChartDetails chart={charts.environment.water_usage_per_cap} muni={muni} onViewData={handleShowModal}>
                  <LineChart chart={charts.environment.water_usage_per_cap} muni={muni} />
                </ChartDetails>
                <ChartDetails chart={charts.environment.energy_usage_gas} muni={muni} onViewData={handleShowModal}>
                  <StackedAreaChart chart={charts.environment.energy_usage_gas} muni={muni} />
                </ChartDetails>
              </div>
              <div className="tab__row">
                <ChartDetails chart={charts.environment.energy_usage_electricity} muni={muni} onViewData={handleShowModal}>
                  <StackedAreaChart chart={charts.environment.energy_usage_electricity} muni={muni} />
                </ChartDetails>
              </div>
            </Tab>
            <Tab active={activeTab === "housing"}>
              <header className="print-header">
                <h3>Housing</h3>
              </header>
              <div className="tab__row">
                <ChartDetails chart={charts.housing.cost_burden} muni={muni} onViewData={handleShowModal}>
                  <GroupedBarChart chart={charts.housing.cost_burden} muni={muni} />
                </ChartDetails>
                <ChartDetails chart={charts.housing.units_permitted} muni={muni} onViewData={handleShowModal}>
                  <StackedBarChart chart={charts.housing.units_permitted} muni={muni} />
                </ChartDetails>
              </div>
            </Tab>
            <Tab active={activeTab === "municipal-finance"}>
              <header className="print-header">
                <h3>Municipal Finance</h3>
              </header>
              <div className="tab__row">
                <ChartDetails
                  chart={charts["municipal-finance"].fund_revenue}
                  muni={muni}
                  onViewData={handleShowModal}
                  wrapperClassName="chart-wrapper--fund-revenue-breakdown"
                >
                  <TreeMap chart={charts["municipal-finance"].fund_revenue} muni={muni} />
                </ChartDetails>
              </div>
              <div className="tab__row">
                <ChartDetails
                  chart={charts["municipal-finance"].levy_share_gauge}
                  muni={muni}
                  onViewData={handleShowModal}
                >
                  <MultiGaugeChart chart={charts["municipal-finance"].levy_share_gauge} muni={muni} />
                </ChartDetails>
                <ChartDetails
                  chart={charts["municipal-finance"].taxes_share_gauge}
                  muni={muni}
                  onViewData={handleShowModal}
                >
                  <MultiGaugeChart chart={charts["municipal-finance"].taxes_share_gauge} muni={muni} />
                </ChartDetails>
              </div>
              <div className="tab__row">
                <ChartDetails chart={charts["municipal-finance"].overrides_win_loss_bar} muni={muni} onViewData={handleShowModal}>
                  <StackedBarChart chart={charts["municipal-finance"].overrides_win_loss_bar} muni={muni} />
                </ChartDetails>
                <ChartDetails chart={charts["municipal-finance"].excess_levy_capacity_stacked_area} muni={muni} onViewData={handleShowModal}>
                  <StackedAreaChart chart={charts["municipal-finance"].excess_levy_capacity_stacked_area} muni={muni} />
                </ChartDetails>
              </div>
              <div className="tab__row">
                <ChartDetails
                  chart={charts["municipal-finance"].bond_rating_sp}
                  muni={muni}
                  onViewData={handleShowModal}
                  wrapperClassName="chart-wrapper--stat-tile"
                >
                  <ProfileMetricChart chart={charts["municipal-finance"].bond_rating_sp} muni={muni} />
                </ChartDetails>
                <ChartDetails
                  chart={charts["municipal-finance"].cpa_annual_spending}
                  muni={muni}
                  onViewData={handleShowModal}
                  wrapperClassName="chart-wrapper--stat-tile"
                >
                  <ProfileMetricChart chart={charts["municipal-finance"].cpa_annual_spending} muni={muni} />
                </ChartDetails>
                <ChartDetails
                  chart={charts["municipal-finance"].total_employees_finance}
                  muni={muni}
                  onViewData={handleShowModal}
                  wrapperClassName="chart-wrapper--stat-tile"
                >
                  <ProfileMetricChart chart={charts["municipal-finance"].total_employees_finance} muni={muni} />
                </ChartDetails>
              </div>
              <div className="tab__row tab__row--full-width-map">
                <MunicipalFinanceOverridesMap
                  config={charts["municipal-finance"].overrides_map_config}
                  municipalFeature={municipalFeature}
                />
              </div>
              <div className="tab__row municipal-finances-resources">
                <div className="chart-wrapper" style={{ maxWidth: "100%", flex: "0 0 100%" }}>
                  <div className="municipal-finances-resources__content">
                    <h4 className="municipal-finances-resources__title">Additional Municipal Finance Resources</h4>
                    <ul className="municipal-finances-resources__list">
                      <li>
                        <a
                          href="https://dlstab.dor.state.ma.us/views/TrendsinBudgetedGeneralFundRevenue/BudgetedGFRevenue?:embed=y&:isGuestRedirectFromVizportal=y"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          DLS Data Dashboard
                        </a>
                      </li>
                      <li>
                        <a
                          href="https://resources.finalsite.net/images/v1745582857/masconometorg/ruf2wck2udvxx63gp0nf/dlsmunicipalfinanceglossary.pdf"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          DLS Municipal Finance Glossary
                        </a>
                      </li>
                      <li>
                        <a
                          href="https://www.mma.org/resources/a-perfect-storm-cities-and-towns-face-historic-fiscal-pressures/"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          A Perfect Storm: Cities and Towns Face Historic Fiscal Pressures (MMA)
                        </a>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </Tab>
            <Tab active={activeTab === "public-health"}>
              <header className="print-header">
                <h3>Public Health</h3>
              </header>
              <div className="tab__row">
                <ChartDetails chart={charts["public-health"].premature_mortality_rate} muni={muni} onViewData={handleShowModal}>
                  <StackedBarChart chart={charts["public-health"].premature_mortality_rate} muni={muni} />
                </ChartDetails>
                <ChartDetails chart={charts["public-health"].hospitalizations} muni={muni} onViewData={handleShowModal}>
                  <StackedBarChart chart={charts["public-health"].hospitalizations} muni={muni} />
                </ChartDetails>
              </div>
            </Tab>
            <Tab active={activeTab === "transportation"}>
              <header className="print-header">
                <h3>Transportation</h3>
              </header>
              <div className="tab__row">
                <ChartDetails chart={charts.transportation.daily_vmt} muni={muni} onViewData={handleShowModal}>
                  <StackedAreaChart chart={charts.transportation.daily_vmt} muni={muni} />
                </ChartDetails>
                <ChartDetails chart={charts.transportation.commute_to_work} muni={muni} onViewData={handleShowModal}>
                  <PieChart chart={charts.transportation.commute_to_work} muni={muni} />
                </ChartDetails>
              </div>
              {trailProfileSrc && (
                <div className="tab__row trail-profile-embed">
                  <div className="chart-wrapper" style={{ maxWidth: "100%", flex: "0 0 100%" }}>
                    <div className="chart-body">
                      <iframe
                        key={muniSlug}
                        src={trailProfileSrc}
                        title={`${name} trail profile`}
                        width="100%"
                        height="640"
                        style={{ border: 0, maxWidth: "100%" }}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    </div>
                  </div>
                </div>
              )}
            </Tab>
            <Tab active={activeTab === "arts-culture"}>
              <header className="print-header">
                <h3>Arts &amp; Culture</h3>
              </header>
              <h3>Creative Enterprise</h3>
              <div className="tab__row">
                <ChartDetails
                  chart={charts["arts-culture"].creative_employees}
                  muni={muni}
                  onViewData={handleShowModal}
                  wrapperClassName="chart-wrapper--stat-tile"
                >
                  <ProfileMetricChart chart={charts["arts-culture"].creative_employees} muni={muni} />
                </ChartDetails>
                <ChartDetails
                  chart={charts["arts-culture"].creative_employee_share}
                  muni={muni}
                  onViewData={handleShowModal}
                  wrapperClassName="chart-wrapper--stat-tile"
                >
                  <ProfileMetricChart chart={charts["arts-culture"].creative_employee_share} muni={muni} />
                </ChartDetails>
              </div>
              <div className="tab__row">
                <ChartDetails
                  chart={creativeIndustryChart}
                  muni={muni}
                  onViewData={handleShowModal}
                  wrapperClassName="chart-wrapper--full-width"
                  valueMode={creativeIndustryValueMode}
                  onValueModeChange={setCreativeIndustryValueMode}
                >
                  <ProfileMetricGridChart chart={creativeIndustryChart} muni={muni} />
                </ChartDetails>
              </div>
              <div className="tab__row">
                <ChartDetails
                  chart={creativeIndustryChart}
                  muni={muni}
                  onViewData={handleShowModal}
                  valueMode={creativeIndustryValueMode}
                  onValueModeChange={setCreativeIndustryValueMode}
                  wrapperClassName="chart-wrapper--creative-industry-bars"
                >
                  <StackedBarChart
                    chart={creativeIndustryChart}
                    muni={muni}
                    horizontal
                    wrapLeftLabel
                    height={creativeIndustryChart.height}
                  />
                </ChartDetails>
                <ChartDetails
                  chart={charts["arts-culture"].creative_core_employee_count}
                  muni={muni}
                  onViewData={handleShowModal}
                >
                  <LineChart
                    chart={charts["arts-culture"].creative_core_employee_count}
                    muni={muni}
                  />
                </ChartDetails>
              </div>
              <div className="tab__row tab__row--full-width-map">
                <div className="datasets profile-creative-economy-ct-map">
                  <h4 className="chart__title profile-creative-economy-ct-map__title">
                    {creativeCtMapConfig.title}
                  </h4>
                  {creativeCtMapLoading ? <Spinner /> : null}
                  {creativeCtMapState && !creativeCtMapLoading ? (
                    <DatasetMapPreview
                      rows={creativeCtMapState.rows}
                      columnKeys={creativeCtMapState.columnKeys}
                      queryYearColumn={creativeCtMapState.queryYearColumn}
                      selectedYears={creativeCtMapState.selectedYears}
                      geographyColumn={creativeCtMapState.geographyColumn}
                      selectedGeographies={creativeCtMapState.selectedGeographies}
                      availableGeographies={creativeCtMapState.availableGeographies}
                      geographyType={creativeCtMapConfig.geographyType}
                      mapVariable={creativeCtMapVariable}
                      onMapVariableChange={setCreativeCtMapVariable}
                      geographicFrame={creativeCtGeoFrame}
                      onGeographicFrameChange={setCreativeCtGeoFrame}
                      title={creativeCtMapConfig.title}
                      source={creativeCtMapConfig.source}
                      datasetId={creativeCtMapConfig.datasetId}
                      database={creativeCtMapConfig.database}
                      schema={creativeCtMapConfig.schema}
                      table={creativeCtMapConfig.table}
                    />
                  ) : null}
                </div>
              </div>
              {muniId != null ? (
                <>
                  <div className="tab__row tab__row--cultural-parcels-summary">
                    <ChartDetails
                      chart={charts["arts-culture"].cultural_entertainment_land_use}
                      muni={muni}
                      displayName={name}
                      onViewData={handleShowModal}
                      wrapperClassName="chart-wrapper--cultural-parcels-metric"
                    >
                      <CulturalEntertainmentParcelsMetricChart
                        chart={charts["arts-culture"].cultural_entertainment_land_use}
                        muni={muni}
                        displayName={name}
                      />
                    </ChartDetails>
                    <ChartDetails
                      chart={charts["arts-culture"].cultural_entertainment_luc_parcel_counts}
                      muni={muni}
                      displayName={name}
                      onViewData={handleShowModal}
                      wrapperClassName="chart-wrapper--cultural-parcels-luc-chart"
                    >
                      <StackedBarChart
                        chart={charts["arts-culture"].cultural_entertainment_luc_parcel_counts}
                        muni={muni}
                        horizontal
                        wrapLeftLabel
                        height={charts["arts-culture"].cultural_entertainment_luc_parcel_counts.height}
                      />
                    </ChartDetails>
                  </div>
                  <div className="tab__row tab__row--full-width-map">
                  <CulturalEntertainmentParcelsMap
                    key={`${muniSlug}-cultural-parcels`}
                    muniId={muniId}
                    municipalityName={name}
                    defaultMunicipalFeature={municipalFeature}
                  />
                </div>
                </>
              ) : null}
              <h3>Massachusetts Historic Commission Inventory</h3>
              <div className="tab__row">
                <ChartDetails
                  chart={charts["arts-culture"].mhc_inventory_points}
                  muni={muni}
                  displayName={name}
                  onViewData={handleShowModal}
                  wrapperClassName="chart-wrapper--stat-tile"
                >
                  <ProfileMetricChart
                    chart={charts["arts-culture"].mhc_inventory_points}
                    muni={muni}
                    displayName={name}
                  />
                </ChartDetails>
                <ChartDetails
                  chart={charts["arts-culture"].mhc_inventory_areas}
                  muni={muni}
                  displayName={name}
                  onViewData={handleShowModal}
                  wrapperClassName="chart-wrapper--stat-tile"
                >
                  <ProfileMetricChart
                    chart={charts["arts-culture"].mhc_inventory_areas}
                    muni={muni}
                    displayName={name}
                  />
                </ChartDetails>
              </div>
              <div className="tab__row">
                <ChartDetails
                  chart={charts["arts-culture"].mhc_inventory_point_counts}
                  muni={muni}
                  displayName={name}
                  onViewData={handleShowModal}
                >
                  <StackedBarChart
                    chart={charts["arts-culture"].mhc_inventory_point_counts}
                    muni={muni}
                    horizontal
                  />
                </ChartDetails>
                <ChartDetails
                  chart={charts["arts-culture"].mhc_inventory_point_type_pie}
                  muni={muni}
                  displayName={name}
                  onViewData={handleShowModal}
                >
                  <PieChart chart={charts["arts-culture"].mhc_inventory_point_type_pie} muni={muni} />
                </ChartDetails>
              </div>
              <div className="tab__row">
                <ChartDetails
                  chart={charts["arts-culture"].mhc_inventory_construction_pie}
                  muni={muni}
                  displayName={name}
                  onViewData={handleShowModal}
                >
                  <PieChart chart={charts["arts-culture"].mhc_inventory_construction_pie} muni={muni} />
                </ChartDetails>
              </div>
              {activeTab === "arts-culture" ? (
                <div className="tab__row tab__row--full-width-map">
                  <ChartDetails
                    chart={charts["arts-culture"].mhc_inventory_muni_summary}
                    muni={muni}
                    displayName={name}
                    onViewData={handleShowModal}
                    wrapperClassName="chart-wrapper--full-width"
                  >
                    <MhcInventoryMuniSummaryTables
                      chart={charts["arts-culture"].mhc_inventory_muni_summary}
                      muni={muni}
                    />
                  </ChartDetails>
                </div>
              ) : null}
              {activeTab === "arts-culture" ? (
                <div className="tab__row tab__row--full-width-map tab__row--inventory-areas-table">
                  <ChartDetails
                    chart={charts["arts-culture"].mhc_inventory_areas_table}
                    muni={muni}
                    displayName={name}
                    onViewData={handleShowModal}
                    wrapperClassName="chart-wrapper--full-width chart-wrapper--inventory-areas-table"
                  >
                    <ProfileAccordionSection
                      title={
                        charts["arts-culture"].mhc_inventory_areas_table.accordionTitle
                        || "Inventory areas table"
                      }
                      defaultOpen={charts["arts-culture"].mhc_inventory_areas_table.accordionDefaultOpen ?? false}
                    >
                      <ProfileDataTable
                        chart={charts["arts-culture"].mhc_inventory_areas_table}
                        muni={muni}
                      />
                    </ProfileAccordionSection>
                  </ChartDetails>
                </div>
              ) : null}
              {activeTab === "arts-culture" ? (
                <div className="tab__row tab__row--full-width-map tab__row--inventory-map">
                  <MhcInventoryMap
                    key={muniSlug}
                    defaultMunicipalityName={name}
                    defaultMunicipalFeature={municipalFeature}
                  />
                </div>
              ) : null}
              <div className="tab__row arts-culture-resources">
                <div className="chart-wrapper" style={{ maxWidth: "100%", flex: "0 0 100%" }}>
                  <div className="arts-culture-resources__content">
                    <h4 className="arts-culture-resources__title">Additional Resources</h4>
                    <ul className="arts-culture-resources__list">
                      <li>
                        <a
                          href="https://www.mapc.org/our-work/expertise/arts-and-culture/"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          MAPC Arts and Culture Home Page
                        </a>
                      </li>
                      <li>
                        <a
                          href="https://artsandplanning.mapc.org/"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Arts & Planning Toolkit
                        </a>
                      </li>
                      <li>
                        <a
                          href="https://www.mass.gov/info-details/massgis-data-mhc-historic-inventory"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          MassGIS Data: MHC Historic Inventory
                        </a>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </Tab>
          </div>
        </div>
      </div>

      <DataTableModal
        show={modalConfig.show}
        handleClose={handleCloseModal}
        data={modalConfig.data}
        title={modalConfig.title}
        muni={muni}
        tableKey={modalConfig.tableKey}
      />
    </article>
  );
};

export default CommunityProfilesView;
