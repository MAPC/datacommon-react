import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import styled from 'styled-components';
import Tab from "./Tab";
import Dropdown from "./field/Dropdown";
import tabs from "../constants/tabs";
import charts from "../constants/charts";
import { selectRPAregionData,fetchRPAregionChartData } from "../reducers/rparegionSlice";
import StackedBarChart from "../containers/visualizations/StackedBarChart";
import StackedAreaChart from "../containers/visualizations/StackedAreaChart";
import ChartDetails from "./visualizations/ChartDetails";
import PieChart from "../containers/visualizations/PieChart";
import DownloadAllChartsButton from './field/DownloadAllChartsButton';
import CommunityProfileSwitcher from "./CommunityProfileSwitcher";
import DataTableModal from './field/DataTableModal';
import GroupedBarChart from "../containers/visualizations/GroupedBarChart";
import GaugeChart from "../containers/visualizations/GaugeChart";

// Styled Components
const MunicipalitiesList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 1rem;
  margin-bottom: 1rem;
  height: 100px;
  overflow-y: auto;
  padding: 10px;
  background-color: #ffffff;
  border: 1px solid #e0e0e0;
  border-radius: 6px;

  &::-webkit-scrollbar {
    width: 8px;
  }

  &::-webkit-scrollbar-track {
    background: #f1f1f1;
    border-radius: 4px;
  }

  &::-webkit-scrollbar-thumb {
    background: #888;
    border-radius: 4px;
  }

  &::-webkit-scrollbar-thumb:hover {
    background: #555;
  }
`;

const MunicipalitiesRow = styled.div`
  display: flex;
  gap: 8px;
  flex: 0 0 auto;
  width: 100%;
  min-height: 35px;
`;

const MunicipalityLinkWrapper = styled.div`
  flex: 0 0 calc((100% - 72px) / 10); /* (100% - (9 * 8px gaps)) / 10 items */
  min-width: 90px;
`;

const StyledLink = styled(Link)`
  color: #0066cc;
  text-decoration: none;
  padding: 6px 24px 6px 8px;
  border-radius: 4px;
  background-color: #f5f5f5;
  font-size: 13px;
  white-space: nowrap;
  border: 1px solid #e0e0e0;
  transition: all 0.2s ease;
  text-align: center;
  width: 100%;
  height: 35px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  text-overflow: ellipsis;
  position: relative;

  &::after {
    content: "↗";
    position: absolute;
    right: 8px;
    top: 50%;
    transform: translateY(-50%);
    font-size: 12px;
    opacity: 0.7;
  }

  &:hover {
    background-color: #e5e5e5;
    text-decoration: underline;
    border-color: #ccc;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    
    &::after {
      opacity: 1;
    }
  }
`;

const chunkArray = (array, size) => {
  const chunked = [];
  for (let i = 0; i < array.length; i += size) {
    chunked.push(array.slice(i, i + size));
  }
  return chunked;
};

const RPAregionProfilesView = () => {
  const dispatch = useDispatch();
  const { rpaId, tab } = useParams();
  // RPA region view does not support municipal finance or arts & culture.
  const availableTabs = tabs.filter(
    (tabItem) => tabItem.value !== "municipal-finance" && tabItem.value !== "arts-culture"
  );
  const sanitizeTab = (value) =>
    value && value !== "municipal-finance" && value !== "arts-culture" ? value : "demographics";
  const [activeTab, setActiveTab] = useState(sanitizeTab(tab));
  const [modalConfig, setModalConfig] = useState({
    show: false,
    data: null,
    title: '',
    tableKey: ''
  });

  const rparegionData = useSelector(selectRPAregionData);
  const municipalities = rparegionData[rpaId]?.municipalities || [];
  const rpa_name = rparegionData[rpaId]?.rpa_name || '';



  // Effect for fetching chart data
  useEffect(() => {
    if (charts[activeTab]) {
      Object.values(charts[activeTab]).forEach((chart) =>
        dispatch(fetchRPAregionChartData({ rpa_id: rpaId, chartInfo: chart }))
      );
    } 
  }, [activeTab, rpaId, dispatch]);

  const handleShowModal = (data, title, tableKey = '') => {
    setModalConfig({
      show: true,
      data: data,
      title: `${title} (Aggregated)`,
      tableKey,
    });
  }

  const handleCloseModal = () => {
    setModalConfig({
      show: false,
      data: null,
      title: '',
      tableKey: ''
    });
  };

  return (
    <article className="component CommunityProfiles">
      <div className="page-header">
        <div className="container">
          <header>
            <CommunityProfileSwitcher
              name={rpa_name || "MAPC"}
              tab={activeTab}
            />
          </header>
          <section className="about">
            <div className="description-wrapper">
              <p className="description">
                This RPA region contains {municipalities.length} municipalities. The charts below show aggregated data for all municipalities in this region.
              </p>
              <MunicipalitiesList>
                {chunkArray(municipalities, 10).map((row, rowIndex) => (
                  <MunicipalitiesRow key={rowIndex}>
                    {row.map(muni => (
                      <MunicipalityLinkWrapper key={muni.muni_id}>
                        <StyledLink 
                          to={`/profile/${muni.muni_name.toLowerCase().replace(/\s+/g, '-')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {muni.muni_name}
                        </StyledLink>
                      </MunicipalityLinkWrapper>
                    ))}
                  </MunicipalitiesRow>
                ))}
              </MunicipalitiesList>
              <div className="button-group">
                <button
                  onClick={() => window.print()}
                  type="button"
                  className="print-button"
                >
                  Print charts
                </button>
                <DownloadAllChartsButton muni={rpaId} datatype={'rpa'} />
              </div>
            </div>
          </section>
        </div>
      </div>

      <div className="data">
        <div className="container tab-selection">
          <ul className="tabs">
            {availableTabs.map((tabItem) => (
              <li 
                key={tabItem.value} 
                className={tabItem.value === activeTab ? "active" : ""}
              >
                <Link 
                  to={`/profile/rpa/${rpaId}/${tabItem.value}`}
                  onClick={() => setActiveTab(tabItem.value)}
                >
                  {tabItem.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="dropdown-wrapper">
            <Dropdown
              value={activeTab}
              options={availableTabs}
              onChange={(e) => setActiveTab(sanitizeTab(e.target.value))}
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
                <ChartDetails 
                  chart={charts.demographics.race_ethnicity} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <StackedBarChart
                    chart={charts.demographics.race_ethnicity}
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
                <ChartDetails 
                  chart={charts.demographics.pop_by_age} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <StackedBarChart
                    chart={charts.demographics.pop_by_age}
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
              </div>
            </Tab>

            <Tab active={activeTab === "digital-equity"}>
              <header className="print-header">
                <h3>Digital Equity</h3>
              </header>
              <div className="tab__row">
                <ChartDetails 
                  chart={charts["digital-equity"].no_computer_access} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <GaugeChart 
                    chart={charts["digital-equity"].no_computer_access} 
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
                <ChartDetails 
                  chart={charts["digital-equity"].internet_access} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <GaugeChart 
                    chart={charts["digital-equity"].internet_access} 
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
                <ChartDetails 
                  chart={charts["digital-equity"].smartphone_only} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <GaugeChart 
                    chart={charts["digital-equity"].smartphone_only} 
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
              </div>
              <div className="tab__row">
                <ChartDetails 
                  chart={charts["digital-equity"].internet_usage_by_income} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <StackedBarChart 
                    chart={charts["digital-equity"].internet_usage_by_income} 
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
                <ChartDetails 
                  chart={charts["digital-equity"].internet_subscription_types} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <GroupedBarChart 
                    chart={charts["digital-equity"].internet_subscription_types} 
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
              </div>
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
                <ChartDetails 
                  chart={charts.economy.resident_employment} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <StackedBarChart
                    chart={charts.economy.resident_employment}
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
                <ChartDetails 
                  chart={charts.economy.emp_by_sector} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <StackedAreaChart
                    chart={charts.economy.emp_by_sector}
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
              </div>
            </Tab>

            <Tab active={activeTab === "education"}>
              <header className="print-header">
                <h3>Education</h3>
              </header>
              <div className="tab__row">
                {/* <ChartDetails 
                  chart={charts.education.school_enrollment} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <StackedBarChart
                    chart={charts.education.school_enrollment}
                    muni={rpaId}
                    horizontal={true}
                    isRPAregion={true}
                  />
                </ChartDetails> */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', marginRight: '150px'}}>
                  <div>School enrollment is not available at the RPA region level.</div>
                  <div>Please select a municipality to see its enrollment.</div>
                </div>
                <ChartDetails 
                  chart={charts.education.edu_attainment_by_race} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <GroupedBarChart
                    chart={charts.education.edu_attainment_by_race}
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
              </div>
            </Tab>

            <Tab active={activeTab === "environment"}>
              <header className="print-header">
                <h3>Environment</h3>
              </header>
              <div className="tab__row tab__row--break">
                {/* <ChartDetails 
                  chart={charts.environment.water_usage_per_cap} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <LineChart
                    chart={charts.environment.water_usage_per_cap}
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails> */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', marginRight: '150px'}}>
                  <div>Per-capita water usage is not available at the RPA region level.</div>
                  <div>Please select a municipality to see its usage.</div>
                </div>
                <ChartDetails 
                  chart={charts.environment.energy_usage_gas} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <StackedAreaChart
                    chart={charts.environment.energy_usage_gas}
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
              </div>
              <div className="tab__row">
                <ChartDetails 
                  chart={charts.environment.energy_usage_electricity} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <StackedAreaChart
                    chart={charts.environment.energy_usage_electricity}
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
              </div>
            </Tab>

            <Tab active={activeTab === "housing"}>
              <header className="print-header">
                <h3>Housing</h3>
              </header>
              <div className="tab__row">
                <ChartDetails 
                  chart={charts.housing.cost_burden} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <GroupedBarChart
                    chart={charts.housing.cost_burden}
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
                <ChartDetails 
                  chart={charts.housing.units_permitted} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <StackedBarChart
                    chart={charts.housing.units_permitted}
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
              </div>
            </Tab>

            <Tab active={activeTab === "public-health"}>
              <header className="print-header">
                <h3>Public Health</h3>
              </header>
              <div className="tab__row">
                <ChartDetails 
                  chart={charts["public-health"].premature_mortality_rate} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <StackedBarChart
                    chart={charts["public-health"].premature_mortality_rate}
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
                <ChartDetails 
                  chart={charts["public-health"].hospitalizations} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <StackedBarChart
                    chart={charts["public-health"].hospitalizations}
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
              </div>
            </Tab>

            <Tab active={activeTab === "transportation"}>
              <header className="print-header">
                <h3>Transportation</h3>
              </header>
              <div className="tab__row">
                <ChartDetails 
                  chart={charts.transportation.daily_vmt} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <StackedAreaChart
                    chart={charts.transportation.daily_vmt}
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
                <ChartDetails 
                  chart={charts.transportation.commute_to_work} 
                  muni={rpaId}
                  onViewData={handleShowModal}
                  isRPAregion={true}
                >
                  <PieChart
                    chart={charts.transportation.commute_to_work}
                    muni={rpaId}
                    isRPAregion={true}
                  />
                </ChartDetails>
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
        muni={rpaId}
        tableKey={modalConfig.tableKey}
        isRPAregion={true}
      />
    </article>
  );
};

export default React.memo(RPAregionProfilesView); 