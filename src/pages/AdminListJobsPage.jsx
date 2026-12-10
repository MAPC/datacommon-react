import { faFilter } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import axios from "axios";
import React, { useEffect, useMemo, useState } from "react";
import styled, { keyframes } from "styled-components";

import FilterCreationModal from "../components/partials/FilterCreationModal";
import FilterPill from "../components/partials/FilterPill";

const AdminJobsContainer = styled.div`
  padding: 0px 30px;
  max-width: calc(100% - 200px);
`;

const JobsHeaderMessage = styled.div`
  font-size: 28px;
  font-weight: bold;
  color: #111111;
  padding-bottom: 24px;
`;

const FiltersContainer = styled.div`
  width: calc(100% - 100px);
  padding: 4px 12px;
  margin: 12px 0px;
  border-radius: 8px;
  background-color: #e5e5e5;
`;

const FilterPillListContainer = styled.div`
  margin: 4px 0px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

const JobsTableContainer = styled.div`
  max-height: 420px;
  width: calc(100% - 100px);
  overflow: auto;
`;

const JobsTableHeader = styled.tr`
  background: #f1f1f1;
`;

const JobsTableHeaderCell = styled.td`
  color: #111111;
  font-size: 15px;
  padding: 4px 12px;
  border: 1px solid #111111;
`;

const JobsHeaderContainer = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const FilterIcon = styled.div`
  color: #4e4e4e;
  cursor: pointer;

  &:hover {
    color: #333333
  }
`

const JobsTableCell = styled.td`
  color: #111111;
  font-size: 15px;
  padding: 4px 12px;
  border: 1px solid #111111;
`;

const JobsTableRow = styled.tr`
`;

const JobStatusCell = styled.div`
  border-radius: 8px;
  padding: 2px 8px;
  display: inline-block;
`;

const GitHubLink = styled.a`
  color: #0909da;

  &:hover {
    color: #0c0c9b
  }
`;

const spin = keyframes`
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
`;

const Spinner = styled.div`
  width: 60px;
  height: 60px;
  margin-left: 200px;
  margin-top: 20px;
  border: 2px solid #978080;
  border-top: 2px solid transparent;
  border-radius: 50%;
  animation: ${spin} 0.8s linear infinite;
`;


const jobTypeToStyledMap = {
  validation: "Validation",
  repair: "Repair",
  ingestion: "Ingestion",
  extract: "Extract",
  transform: "Transform",
  load: "Load",
};

const jobStatusToCellMap = {
  FINISHED: <JobStatusCell style={{ background: "#1F4E46", color: "white"}}>Finished</JobStatusCell>,
  IN_PROGRESS: <JobStatusCell style={{ background: "#d5c834", color: "#111111"}}>In-Progress</JobStatusCell>,
  ERROR: <JobStatusCell style={{ background: "#6d1414", color: "white"}}>Errored</JobStatusCell>,
};

const jobNameToGithubLinkMap = {
  repair_muni_names: 'https://github.com/MAPC/data-validation/blob/main/repair/repair_muni_names.py',
  validate_aggregations: 'https://github.com/MAPC/data-validation/blob/main/validation/validate_aggregations.py',
  validate_muni_names: 'https://github.com/MAPC/data-validation/blob/main/validation/validate_muni_names.py',
  remove_logrecno_column_from_acs: 'https://github.com/MAPC/data-validation/blob/main/repair/remove_logrecno_column_from_acs.py',
  transform_rental_listings_summary: 'https://github.com/MAPC/data-ingestion-pipelines/blob/main/src/rental_listings/transfrom_rental_listings.py',
  load_rental_listings_summary: 'https://github.com/MAPC/data-ingestion-pipelines/blob/main/src/rental_listings/load_rental_listings.py', 
};


const AdminListJobsPage = () => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedRows, setExpandedRows] = useState([]);
  // for filters
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [filterModalColumn, setFilterModalColumn] = useState(null);
  const [filters, setFilters] = useState([]);
  const [filterJoinType, setFilterJoinType] = useState('AND');

  useEffect(() => {
    axios.get("/api/jobs")
      .then(res => {
        setJobs(res.data);
        setLoading(false);
      }).catch(() => {
        setJobs([]);
        setLoading(false);
      });
  }, []);

  const filteredJobs = useMemo(() => {
    let filteredRows = jobs;
    if (filters.length > 0) {
      filteredRows = filteredRows.filter(row => {
        const filterResults = [];
        filters.forEach(filter => {
          const columnValue = row[filter.column.name];
          if (filter.filterType === 'contains') {
            if (columnValue === null || columnValue === undefined) {
              filterResults.push(false);
            } else {
              const asString = columnValue.toString();
              filterResults.push(asString.includes(filter.textValue.toString()));
            }
          } else if (filter.filterType === 'is') {
            if (columnValue === null || columnValue === undefined) {
              filterResults.push(false);
            } else {
              const asString = columnValue.toString();
              filterResults.push(asString === filter.textValue.toString());
            }
          } else if (filter.filterType === 'greaterThan') {
            if (columnValue === null || columnValue === undefined) {
              filterResults.push(false);
            } else {
              filterResults.push(columnValue > filter.textValue);
            }
          } else if (filter.filterType === 'lessThan') {
            if (columnValue === null || columnValue === undefined) {
              filterResults.push(false);
            } else {
              filterResults.push(columnValue < filter.textValue);
            }
          } else if (filter.filterType === 'equals') {
            if (columnValue === null || columnValue === undefined) {
              filterResults.push(false);
            } else {
              filterResults.push(Math.abs(columnValue - filter.textValue) < 0.005);
            }
          } else if (filter.filterType === 'isEmpty') {
            filterResults.push(columnValue === null || columnValue === undefined || columnValue === '');
          } else if (filter.filterType === 'isNotEmpty') {
            filterResults.push(columnValue == 0 || !!columnValue);
          }
        });

        if (filterJoinType === 'AND') {
          return filterResults.every(bool => bool === true);
        } else {
          return filterResults.some(bool => bool === true);
        }
      });
    }
    return filteredRows;
  }, [filters, jobs, filterJoinType])

  const toggleRowExpanded = (rowId) => {
    let newRows = [...expandedRows];

    if (expandedRows.includes(rowId)) {
      newRows = newRows.filter(id => id !== rowId);
    } else {
      newRows.push(rowId);
    }

    setExpandedRows(newRows);
  };

  const formatTimestamp = (dateString) => {
    if (!dateString) {
      return 'Unknown time';
    }

    const asDate = new Date(dateString);
    return asDate.toLocaleString();
  };
  
  const formatTopLevelMetadata = (jobRow) => {
    // TODO: add more types here
    if (jobRow.job_name === 'validate_muni_names') {
      const errorCountIsNum = jobRow.metadata?.error_count !== undefined && jobRow.metadata?.error_count !== null;
      return `Errors found: ${errorCountIsNum ? jobRow.metadata?.error_count : 'unknown'}`;
    } else if (jobRow.job_name === 'repair_muni_names') {
      return `Errors detected: ${jobRow.metadata?.errors_detected}, Errors fixed: ${jobRow.metadata?.errors_fixed}`;
    } else if (jobRow.job_name === 'remove_logrecno_column_from_acs') {
      return `Tables updated: ${jobRow.metadata?.columns_deleted}`
    } else if (jobRow.job_name === 'transform_rental_listings_summary') {
      return `Rows created: ${jobRow.metadata?.output_rows}`
    } else if (jobRow.job_name === 'load_rental_listings_summary') {
      return `Rows loaded: ${jobRow.metadata?.loaded_rows}`
    }
  };

  const formatInputArguments = (jobName, args) => {
    if (jobName === 'transform_rental_listings_summary' || jobName === 'load_rental_listings_summary') {
      return <>
        <div>Geography: {args.geography}</div>
        <div>Year: {args.year}</div>
        <div>Month: {args.month}</div>
      </>
    }
  }

  const formatExpandedRow = (jobRow) => {
    // TODO: add more types here
    if (jobRow.job_name === 'validate_muni_names') {
      const hasErrors = jobRow.metadata?.error_count > 0;
      return (
        <>
          <div>{`Tables checked: ${jobRow.metadata?.tables_checked}`}</div>
          {hasErrors && <div>Errors:</div>}
          {hasErrors && jobRow.metadata?.errors.map((error, idx) => (
            <div style={{marginLeft: '8px'}} key={`${jobRow.id}_${idx}`}>
              <b>{error.table}</b>
              {` - Expected "${error.expected}" for muni_id (${error.muni_id}) but found "${error.actual}"`}
            </div>
          ))}
        </>
      );
    } else if (jobRow.job_name === 'repair_muni_names') {
      return <div>{`Tables checked: ${jobRow.metadata?.tables_checked}`}</div>;
    } else if (jobRow.job_name === 'remove_logrecno_column_from_acs') {
      return (
        <>
          <div>{`Tables checked: ${jobRow.metadata?.tables_scanned}`}</div>
          <div>{`Tables updated: ${jobRow.metadata?.columns_deleted}`}</div>
        </>
      );
    } else if (jobRow.job_name === 'transform_rental_listings_summary') {
      return <div>{`Local output file: ${jobRow.metadata?.output_file_local}`}</div>
    }
  };

  const onFilterIconClicked = (column) => {
    setFilterModalOpen(true);
    setFilterModalColumn(column);
  };


  const removeFilterFromList = (filter) => {
    const newFilters = filters.filter(f => {
      return f.columnKey !== filter.columnKey ||
        f.filterType !== filter.filterType ||
        f.textValue !== filter.textValue;
    });

    setFilters(newFilters);
  };

  return (
    <>
      <AdminJobsContainer>
        <JobsHeaderMessage>
          List of recently run data pipelines 
        </JobsHeaderMessage>
        {filters.length > 0 && <FiltersContainer>
          <div>Filters:</div>
          <FilterPillListContainer>
            {filters.map(filter => (
              <FilterPill
                key={`${filter.column.name}.${filter.filterType}.${filter.textValue || ''}`}
                filter={filter}
                removeColumnFilter={removeFilterFromList}
              />
            ))}
          </FilterPillListContainer>
        </FiltersContainer>}
        <JobsTableContainer>
          <table>
            <thead>
              <JobsTableHeader>
                <JobsTableHeaderCell style={{ minWidth: '100px' }}>
                  <JobsHeaderContainer>
                    Job Type
                    <FilterIcon>
                      <FontAwesomeIcon 
                        icon={faFilter} 
                        onClick={() => onFilterIconClicked({ name: 'job_type', alias: 'Job Type' })}
                      />
                    </FilterIcon>
                  </JobsHeaderContainer>
                </JobsTableHeaderCell>
                <JobsTableHeaderCell style={{ minWidth: '200px' }}>
                  <JobsHeaderContainer>
                    Job Name
                    <FilterIcon>
                      <FontAwesomeIcon
                        icon={faFilter}
                        onClick={() => onFilterIconClicked({ name: 'job_name', alias: 'Job Name' })}
                      />
                    </FilterIcon>
                  </JobsHeaderContainer>
                </JobsTableHeaderCell>
                <JobsTableHeaderCell style={{ minWidth: '120px' }}>
                  <JobsHeaderContainer>
                    Status
                    <FilterIcon>
                      <FontAwesomeIcon
                        icon={faFilter}
                        onClick={() => onFilterIconClicked({ name: 'status', alias: 'Status' })}
                      />
                    </FilterIcon>
                  </JobsHeaderContainer>
                </JobsTableHeaderCell>
                <JobsTableHeaderCell style={{ minWidth: '180px' }}>
                  Inputs
                </JobsTableHeaderCell>
                <JobsTableHeaderCell style={{ minWidth: '185px' }}>
                  Started at
                </JobsTableHeaderCell>
                <JobsTableHeaderCell style={{ minWidth: '185px' }}>
                  Finished at
                </JobsTableHeaderCell>
                <JobsTableHeaderCell style={{ minWidth: '300px' }}>
                  Comment
                </JobsTableHeaderCell>
                <JobsTableHeaderCell style={{ minWidth: '300px' }}>
                  Extra Info
                </JobsTableHeaderCell>
              </JobsTableHeader>
            </thead>
            <tbody>
              {filteredJobs.map(job => (
                <React.Fragment key={job.id}>
                  <JobsTableRow>
                    <JobsTableCell>
                      {jobTypeToStyledMap[job.job_type] || 'Unknown'}
                    </JobsTableCell>
                    <JobsTableCell>
                      {jobNameToGithubLinkMap[job.job_name] && (
                        <GitHubLink href={jobNameToGithubLinkMap[job.job_name]} target="_blank">
                          {job.job_name}
                        </GitHubLink>
                      )}
                      {!jobNameToGithubLinkMap[job.job_name] && (
                        <>{job.job_name}</>
                      )}
                    </JobsTableCell>
                    <JobsTableCell>
                      {jobStatusToCellMap[job.status] || 'Unknown'}
                    </JobsTableCell>
                    <JobsTableCell>
                      {formatInputArguments(job.job_name, job.arguments)}
                    </JobsTableCell>
                    <JobsTableCell>
                      {formatTimestamp(job.started_at)}
                    </JobsTableCell>
                    <JobsTableCell>
                      {formatTimestamp(job.finished_at)}
                    </JobsTableCell>
                    <JobsTableCell>
                      {job.comment}
                    </JobsTableCell>
                    <JobsTableCell>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                        {formatTopLevelMetadata(job)}
                        <div 
                          onClick={() => toggleRowExpanded(job.id)}
                          style={{ fontSize: '20px', top: '-8px', cursor: 'pointer' }}
                        >
                          ⌄
                        </div>
                      </div>
                    </JobsTableCell>
                  </JobsTableRow>
                  {expandedRows.includes(job.id) && (
                    <JobsTableRow key={`${job.id}_expanded`}>
                      <JobsTableCell colSpan={8}>
                        {formatExpandedRow(job)}
                      </JobsTableCell>
                    </JobsTableRow>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
          {loading && <Spinner />}
        </JobsTableContainer>
      </AdminJobsContainer>
      {filterModalOpen && <FilterCreationModal 
        isOpen={filterModalOpen}
        handleClose={() => setFilterModalOpen(false)}
        filterModalColumn={filterModalColumn}
        allRows={jobs}
        existingFilters={filters}
        updateFilters={setFilters}
        existingFilterJoinType={filterJoinType}
        updateFilterJoinType={setFilterJoinType}
      />}
    </>
  );
};

export default AdminListJobsPage;