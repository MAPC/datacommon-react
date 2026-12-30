import axios from "axios";
import PropTypes from "prop-types";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faEllipsisVertical,
  faFileLines,
  faMap,
  faShareNodes,
  faTable,
  faStar as filledFaStar,
} from "@fortawesome/free-solid-svg-icons";
import { faMessage, faStar } from "@fortawesome/free-regular-svg-icons";

import { formatUpdated } from "../../utils/formatUpdated";
import ExportDataModal from "./ExportDataModal";
import EmbedTableModal from "./EmbedTableModal";
import MetadataModal from "./MetadataModal";
import { buildDatasetViewShareSearchParams, DATASET_VIEW_SHARE_MAX_URL_LENGTH } from "../../utils/datasetViewShareQuery";
import { getCookie } from "../../utils/cookies";
import { buildDataStoryPayload, dataStorySharePath, encodeDataStory } from "../../utils/dataStory";
import styled, { keyframes } from "styled-components";
import FilterPill from "./FilterPill";


const YearSelectDropdown = ({ availableYears = [], selectedYears = [], singleSelect = false, updateSelectedYears }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [showAllSelectedTags, setShowAllSelectedTags] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const displayText = useMemo(() => {
    if (selectedYears.length === 0) {
      return 'No years selected';
    } else if (selectedYears.length === availableYears.length) {
      return `All years (${selectedYears.length})`;
    } else {
      return `${selectedYears.length} of ${availableYears.length} years selected`;
    }
  }, [selectedYears, availableYears]);

  useEffect(() => {
    // Reset show all when the dropdown closes
    if (!isOpen) setShowAllSelectedTags(false);
  }, [isOpen]);

  // Bail out if there's no available years:
  if (availableYears.length === 0) {
    return null;
  }

  return (
    <div className="column-filter-dropdown" ref={dropdownRef}>
      <button
        type="button"
        className="column-dropdown-button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <span>{displayText}</span>
        <span className="dropdown-arrow">{isOpen ? "▲" : "▼"}</span>
      </button>

      {isOpen && (
        <div className="column-dropdown-menu column-dropdown-menu--geography">
          <div className="column-dropdown-header">
            <span>{displayText}</span>
            <div className="column-dropdown-bulk-actions" role="group" aria-label="Geography bulk selection">
              {!singleSelect && <button
                type="button"
                className="select-all-button"
                disabled={selectedYears.length === availableYears.length}
                onClick={(e) => {
                  e.stopPropagation();
                  availableYears.forEach(year => {
                    if (!selectedYears.includes(year)) {
                      updateSelectedYears(year);
                    }
                  });
                }}
              >
                Select All
              </button>}
              {!singleSelect && <button
                type="button"
                className="select-all-button column-dropdown-clear-button"
                disabled={selectedYears.length === 0}
                onClick={(e) => {
                  e.stopPropagation();
                  availableYears.forEach(year => {
                    if (selectedYears.includes(year)) {
                      updateSelectedYears(year);
                    }
                  });
                }}
              >
                Clear All
              </button>}
            </div>
          </div>

          {selectedYears.length > 0 && (
            <div style={{ padding: "8px 12px", borderBottom: "1px solid rgba(0, 0, 0, 0.08)" }}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 6,
                  alignItems: "flex-start",
                  maxHeight: showAllSelectedTags ? 120 : undefined,
                  overflowY: showAllSelectedTags ? "auto" : undefined,
                  paddingRight: showAllSelectedTags ? 6 : undefined,
                }}
              >
                {(() => {
                  const MAX_TAGS = 5;
                  const tagsToShow = showAllSelectedTags ? selectedYears : selectedYears.slice(0, MAX_TAGS);
                  const extraCount = selectedYears.length - tagsToShow.length;

                  return (
                    <>
                      {tagsToShow.map((year) => (
                        <span
                          key={String(year)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "4px 8px",
                            borderRadius: 999,
                            background: "rgba(111, 198, 142, 0.18)",
                            border: "1px solid rgba(111, 198, 142, 0.55)",
                            fontSize: 11,
                            color: "#2f6b44",
                            maxWidth: 160,
                          }}
                        >
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {year}
                          </span>
                          <button
                            type="button"
                            aria-label={`Deselect ${year}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              updateSelectedYears(year);
                            }}
                            onMouseDown={(e) => e.stopPropagation()}
                            style={{
                              width: 16,
                              height: 16,
                              borderRadius: 999,
                              border: "1px solid rgba(47, 107, 68, 0.35)",
                              background: "rgba(47, 107, 68, 0.06)",
                              color: "#2f6b44",
                              cursor: "pointer",
                              lineHeight: "14px",
                              padding: 0,
                              fontSize: 12,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            ×
                          </button>
                        </span>
                      ))}

                      {extraCount > 0 && (
                        <span style={{ fontSize: 11, color: "#666" }}>
                          +{extraCount} more
                          {"  "}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowAllSelectedTags(true);
                            }}
                            style={{
                              marginLeft: 6,
                              border: "none",
                              background: "transparent",
                              padding: 0,
                              color: "#357ABD",
                              cursor: "pointer",
                              fontSize: 11,
                              textDecoration: "underline",
                            }}
                          >
                            Show all
                          </button>
                        </span>
                      )}
                      {showAllSelectedTags && selectedYears.length > 12 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowAllSelectedTags(false);
                          }}
                          style={{
                            marginLeft: 8,
                            border: "none",
                            background: "transparent",
                            padding: 0,
                            color: "#357ABD",
                            cursor: "pointer",
                            fontSize: 11,
                            textDecoration: "underline",
                          }}
                        >
                          Collapse
                        </button>
                      )}
                    </>
                  );
                })()}
              </div>

              {selectedYears.length > 40 && (
                <div style={{ marginTop: 6, fontSize: 11, color: "#777" }}>
                  Many years selected. Use search or the list to deselect.
                </div>
              )}
            </div>
          )}

          <div className="column-checkboxes">
            {availableYears.map((year) => (
              <label key={String(year)} className="column-checkbox-label">
                <input
                  type="checkbox"
                  checked={selectedYears.includes(year)}
                  onChange={(e) => {
                    e.stopPropagation();
                    updateSelectedYears(year);
                  }}
                  className="column-checkbox"
                />
                <span>{year}</span>
              </label>
              ))
            }
          </div>
        </div>
      )}
    </div>
  );
};

const GeographyFilter = ({ availableGeographies = [], selectedGeographies = [], updateSelectedGeographies }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showAllSelectedTags, setShowAllSelectedTags] = useState(false);
  const [mapcMunis, setMapcMunis] = useState([]);
  const [loadingMapcMunis, setLoadingMapcMunis] = useState(true);
  const dropdownRef = useRef(null);

  // Fetch MAPC munis for the "MAPC only" filter:
  useEffect(() => {
    axios.get(`/api?token=${import.meta.env.VITE_MAPC_API_TOKEN}&database=ds&schema=tabular&table=_datakeys_muni_all&filters=rpa_id:352&columns=muni_id,muni_name`)
      .then(res => {
        setLoadingMapcMunis(false);
        setMapcMunis(res.data?.rows?.map(row => row.muni_name) || []);
      }).catch(err => {
        setLoadingMapcMunis(false);
        console.error("Error while fetching MAPC munis: ", err);
      });
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  useEffect(() => {
    // Reset search when the dropdown closes
    if (!isOpen) setSearchQuery("");
    if (!isOpen) setShowAllSelectedTags(false);
  }, [isOpen]);

  if (!availableGeographies.length || !updateSelectedGeographies) {
    return null;
  }

  const totalCount = availableGeographies.length;
  const selectedCount = selectedGeographies.length || 0;
  const filteredGeographies = !searchQuery.trim()
    ? availableGeographies
    : availableGeographies.filter((geo) => String(geo).toLowerCase().includes(searchQuery.trim().toLowerCase()));
  const displayText =
    selectedCount === 0
      ? "No geographies selected"
      : selectedCount === totalCount
      ? `All geographies (${totalCount})`
      : `${selectedCount} of ${totalCount} geographies selected`;

  return (
    <div className="column-filter-dropdown" ref={dropdownRef}>
      <button
        type="button"
        className="column-dropdown-button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <span>{displayText}</span>
        <span className="dropdown-arrow">{isOpen ? "▲" : "▼"}</span>
      </button>
      {isOpen && (
        <div className="column-dropdown-menu column-dropdown-menu--geography">
          <div className="column-dropdown-header">
            <span>{displayText}</span>
            <div className="column-dropdown-bulk-actions" role="group" aria-label="Geography bulk selection">
              <button
                type="button"
                className="select-all-button"
                disabled={mapcMunis.every(mapcMuni => selectedGeographies.includes(mapcMuni)) && !selectedGeographies.some(selectedGeo => !mapcMunis.includes(selectedGeo))}
                onClick={(e) => {
                  e.stopPropagation();
                  availableGeographies.forEach((geo) => {
                    if (mapcMunis.includes(geo) && !selectedGeographies.includes(geo)) {
                      updateSelectedGeographies(geo);
                    } else if (!mapcMunis.includes(geo) && selectedGeographies.includes(geo)){
                      updateSelectedGeographies(geo);
                    }
                  });
                }}
              >
                {!loadingMapcMunis && "Select Only MAPC"}
                {loadingMapcMunis && <Spinner />}
              </button>
              <button
                type="button"
                className="select-all-button"
                disabled={selectedCount === totalCount}
                onClick={(e) => {
                  e.stopPropagation();
                  availableGeographies.forEach((geo) => {
                    if (!selectedGeographies.includes(geo)) {
                      updateSelectedGeographies(geo);
                    }
                  });
                }}
              >
                Select All
              </button>
              <button
                type="button"
                className="select-all-button column-dropdown-clear-button"
                disabled={selectedCount === 0}
                onClick={(e) => {
                  e.stopPropagation();
                  availableGeographies.forEach((geo) => {
                    if (selectedGeographies.includes(geo)) {
                      updateSelectedGeographies(geo);
                    }
                  });
                }}
              >
                Clear All
              </button>
            </div>
          </div>

          {selectedCount > 0 && (
            <div style={{ padding: "8px 12px", borderBottom: "1px solid rgba(0, 0, 0, 0.08)" }}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 6,
                  alignItems: "flex-start",
                  maxHeight: showAllSelectedTags ? 120 : undefined,
                  overflowY: showAllSelectedTags ? "auto" : undefined,
                  paddingRight: showAllSelectedTags ? 6 : undefined,
                }}
              >
                {(() => {
                  const MAX_TAGS = 5;
                  const tagsToShow = showAllSelectedTags ? selectedGeographies : selectedGeographies.slice(0, MAX_TAGS);
                  const extraCount = selectedGeographies.length - tagsToShow.length;

                  return (
                    <>
                      {tagsToShow.map((geo) => (
                        <span
                          key={String(geo)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "4px 8px",
                            borderRadius: 999,
                            background: "rgba(111, 198, 142, 0.18)",
                            border: "1px solid rgba(111, 198, 142, 0.55)",
                            fontSize: 11,
                            color: "#2f6b44",
                            maxWidth: 160,
                          }}
                        >
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {geo}
                          </span>
                          <button
                            type="button"
                            aria-label={`Deselect ${geo}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              updateSelectedGeographies(geo);
                            }}
                            onMouseDown={(e) => e.stopPropagation()}
                            style={{
                              width: 16,
                              height: 16,
                              borderRadius: 999,
                              border: "1px solid rgba(47, 107, 68, 0.35)",
                              background: "rgba(47, 107, 68, 0.06)",
                              color: "#2f6b44",
                              cursor: "pointer",
                              lineHeight: "14px",
                              padding: 0,
                              fontSize: 12,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            ×
                          </button>
                        </span>
                      ))}

                      {extraCount > 0 && (
                        <span style={{ fontSize: 11, color: "#666" }}>
                          +{extraCount} more
                          {"  "}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowAllSelectedTags(true);
                            }}
                            style={{
                              marginLeft: 6,
                              border: "none",
                              background: "transparent",
                              padding: 0,
                              color: "#357ABD",
                              cursor: "pointer",
                              fontSize: 11,
                              textDecoration: "underline",
                            }}
                          >
                            Show all
                          </button>
                        </span>
                      )}
                      {showAllSelectedTags && selectedCount > 12 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowAllSelectedTags(false);
                          }}
                          style={{
                            marginLeft: 8,
                            border: "none",
                            background: "transparent",
                            padding: 0,
                            color: "#357ABD",
                            cursor: "pointer",
                            fontSize: 11,
                            textDecoration: "underline",
                          }}
                        >
                          Collapse
                        </button>
                      )}
                    </>
                  );
                })()}
              </div>

              {selectedCount > 40 && (
                <div style={{ marginTop: 6, fontSize: 11, color: "#777" }}>
                  Many geographies selected. Use search or the list to deselect.
                </div>
              )}
            </div>
          )}

          <div style={{ padding: "8px 12px", borderBottom: "1px solid rgba(0, 0, 0, 0.08)" }}>
            <input
              type="text"
              value={searchQuery}
              placeholder="Search geography..."
              aria-label="Search geographies"
              onChange={(e) => setSearchQuery(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                width: "100%",
                padding: "8px 10px",
                border: "1px solid #ccc",
                borderRadius: 4,
                fontSize: "12px",
              }}
            />
          </div>
          <div className="column-checkboxes">
            {filteredGeographies.length === 0 ? (
              <div style={{ padding: "8px 0", fontSize: "12px", color: "#777" }}>No matches</div>
            ) : (
              filteredGeographies.map((geo) => (
              <label key={String(geo)} className="column-checkbox-label">
                <input
                  type="checkbox"
                  checked={selectedGeographies.includes(geo)}
                  onChange={(e) => {
                    e.stopPropagation();
                    updateSelectedGeographies(geo);
                  }}
                  className="column-checkbox"
                />
                <span>{geo}</span>
              </label>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};


function columnDropdownVisibleLabel(column) {
  return String(column?.alias ?? "").trim();
}

const CENSUS_ACS_MOE_WEBINAR_URL =
  "https://www.census.gov/data/academy/webinars/2026/using-acs-estimates-margins-of-error.html";

const ColumnSelectorDropdown = ({ columnKeys, updateSelectedColumns, selectedColumns }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [columnSearchQuery, setColumnSearchQuery] = useState("");
  const dropdownRef = useRef(null);

  // Mirrors DataViewerPage.getMarginColumnsByBase so checkbox expansion and counts agree.
  const getMarginColumnsByBase = (columnKeysArg = []) => {
    const byName = new Set((columnKeysArg || []).map((c) => String(c?.name || "")));
    const pairs = {};
    const byAlias = {};
    (columnKeysArg || []).forEach((col) => {
      const alias = String(col?.alias || "").trim().toLowerCase();
      if (alias) byAlias[alias] = String(col?.name || "");
    });

    const normalizeAliasMetric = (text) =>
      String(text || "")
        .toLowerCase()
        .replace(/\s*;\s*(margin of error)\s*$/i, "")
        .trim();

   
    const getBaseCandidates = (name) => {
      const candidates = [];
      const n = String(name || "");

      if (n.endsWith("_mep")) {
        candidates.push(n.slice(0, -4) + "_p");
      } else if (/mep$/i.test(n)) {
        candidates.push(n.slice(0, -3) + "_p");
      }
      if (n.endsWith("_mp")) {
        candidates.push(n.slice(0, -3) + "_p");
        candidates.push(n.slice(0, -3));
      }
      if (n.endsWith("_me")) {
        candidates.push(n.slice(0, -3));
      } else if (/[0-9][a-z0-9_]*me$/i.test(n)) {
        candidates.push(n.slice(0, -2));
      }
      if (n.endsWith("_moe")) {
        candidates.push(n.slice(0, -4));
      }
      if (
        n.endsWith("_m") &&
        !n.endsWith("_me") &&
        !n.endsWith("_mp") &&
        !n.endsWith("_moe") &&
        !n.endsWith("_mep")
      ) {
        candidates.push(n.slice(0, -2));
      }

      return [...new Set(candidates.filter(Boolean))];
    };

    const isMarginColumnForPairing = (col) => {
      const name = String(col?.name || "");
      const alias = String(col?.alias || "").toLowerCase();
      const details = String(col?.details || "").toLowerCase();
      const hintFromMetadata = alias.includes("margin of error") || details.includes("margin of error");
      const suffixHint =
        /(?:_mp|_me|_moe|_mep|_m)$/i.test(name) ||
        /[0-9][a-z0-9_]*me$/i.test(name) ||
        /[a-z0-9_]mep$/i.test(name);
      if (!hintFromMetadata && !suffixHint) return { isMargin: false, base: null };

      if (alias.includes("margin of error")) {
        const baseAlias = normalizeAliasMetric(alias).replace(/\s+/g, " ").trim();
        if (byAlias[baseAlias]) {
          return { isMargin: true, base: byAlias[baseAlias] };
        }
        const normalized = normalizeAliasMetric(alias);
        const matchedBase = (columnKeysArg || []).find((candidate) => {
          const a = String(candidate?.alias || "").toLowerCase();
          const isBaseAlias = !/\bmargin of error\b/i.test(a) && !!a;
          return isBaseAlias && normalizeAliasMetric(a) === normalized;
        });
        if (matchedBase?.name) {
          return { isMargin: true, base: matchedBase.name };
        }
      }

      const base = getBaseCandidates(name).find((candidate) => byName.has(candidate));
      return { isMargin: true, base: base || null };
    };

    (columnKeysArg || []).forEach((col) => {
      const name = String(col?.name || "");
      const result = isMarginColumnForPairing(col);
      if (!result?.isMargin || !result.base || !name) return;
      if (!pairs[result.base]) pairs[result.base] = [];
      pairs[result.base].push(name);
    });

    return pairs;
  };

  // sort selected columns to the top, but only when isOpen changes
  // only re-order columns in the dropdown when it opens/closes to prevent jumping on select/deselect
  const sortedColumnsBySelected = useMemo(() => {
    const selected = columnKeys.filter(col => selectedColumns.includes(col.name));
    const notSelected = columnKeys.filter(col => !selectedColumns.includes(col.name));

    return [...selected, ...notSelected];
  }, [isOpen])

  useEffect(() => {
    const handleClickOutside = (event) => {
      const raw = event.target;
      const target =
        raw instanceof Element ? raw : raw && raw.parentElement instanceof Element ? raw.parentElement : null;
      if (!target) return;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setColumnSearchQuery("");
    }
  }, [isOpen]);

  if (!columnKeys || columnKeys.length === 0) {
    return null;
  }

  const marginColumnsByBase = getMarginColumnsByBase(columnKeys);
  const isMarginColumn = (col) => {
    const name = String(col?.name || "");
    const alias = String(col?.alias || "").toLowerCase();
    const details = String(col?.details || "").toLowerCase();
    return (
      alias.includes("margin of error") ||
      details.includes("margin of error") ||
      /(?:_mp|_me|_moe|_mep|_m)$/i.test(name) ||
      /[0-9][a-z0-9_]*me$/i.test(name) ||
      /[a-z0-9_]mep$/i.test(name)
    );
  };
  const visibleColumnKeys = sortedColumnsBySelected.filter((col) => !isMarginColumn(col));

  // Same order as metadata / columnKeys (non-MOE rows only)
  const sortedColumnKeys = [...visibleColumnKeys];
  const filteredColumnKeys = sortedColumnKeys.filter((column) => {
    const query = columnSearchQuery.trim().toLowerCase();
    if (!query) return true;
    const aliasLabel = columnDropdownVisibleLabel(column).toLowerCase();
    return aliasLabel.includes(query);
  });

  const fullColumnCount = columnKeys.length;
  const visibleSelectableCount = sortedColumnKeys.length;
  const visibleSelectedCount = sortedColumnKeys.filter((col) => selectedColumns.includes(col.name)).length;
  const tableColumnDisplayCount = sortedColumnKeys
    .filter((col) => selectedColumns.includes(col.name))
    .reduce((sum, col) => {
      const margins = marginColumnsByBase[col.name] || [];
      return sum + 1 + margins.length;
    }, 0);
  const allVisibleSelected =
    visibleSelectableCount > 0 && visibleSelectedCount === visibleSelectableCount;
  const fmt = (n) => Number(n).toLocaleString();
  const displayText = allVisibleSelected
    ? `All Columns (${fmt(fullColumnCount)})`
    : `${fmt(tableColumnDisplayCount)} of ${fmt(fullColumnCount)} Columns Selected`;

  return (
    <div className="column-filter-dropdown" ref={dropdownRef}>
      <button
        type="button"
        className="column-dropdown-button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <span>{displayText}</span>
        <span className="dropdown-arrow">{isOpen ? '▲' : '▼'}</span>
      </button>
      {isOpen && (
        <div className="column-dropdown-menu">
          <div className="column-dropdown-header">
            <span>Select Columns:</span>
            <div className="column-dropdown-bulk-actions" role="group" aria-label="Column bulk selection">
              <button
                type="button"
                className="select-all-button"
                disabled={visibleSelectedCount >= visibleSelectableCount || visibleSelectableCount === 0}
                onClick={(e) => {
                  e.stopPropagation();
                  sortedColumnKeys.forEach((col) => {
                    if (!selectedColumns.includes(col.name)) {
                      updateSelectedColumns(col.name);
                    }
                  });
                }}
              >
                Select All
              </button>
              <button
                type="button"
                className="select-all-button column-dropdown-clear-button"
                disabled={visibleSelectedCount === 0}
                onClick={(e) => {
                  e.stopPropagation();
                  sortedColumnKeys.forEach((col) => {
                    if (selectedColumns.includes(col.name)) {
                      updateSelectedColumns(col.name);
                    }
                  });
                }}
              >
                Clear All
              </button>
            </div>
          </div>
          <div
            className="column-dropdown-moe-help"
            role="note"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <p>
              Selecting an estimate column will also add the corresponding margin of error column to your table. For
              more information on what a margin of error is and why it is important you can watch{" "}
              <a href={CENSUS_ACS_MOE_WEBINAR_URL} target="_blank" rel="noopener noreferrer">
                this webinar from the US Census Bureau
              </a>
              .
            </p>
          </div>
          <div style={{ padding: "8px 0 10px 0" }}>
            <input
              type="text"
              placeholder="Search columns..."
              value={columnSearchQuery}
              onChange={(e) => setColumnSearchQuery(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                width: "100%",
                padding: "8px 10px",
                border: "1px solid #ccc",
                borderRadius: 4,
                fontSize: "12px",
              }}
            />
          </div>
          <div className="column-checkboxes">
            {filteredColumnKeys.length === 0 ? (
              <div style={{ padding: "8px 0", fontSize: "12px", color: "#777" }}>No matches</div>
            ) : (
              filteredColumnKeys.map((column) => (
                <label key={column.name} className="column-checkbox-label">
                  <input
                    type="checkbox"
                    checked={selectedColumns.includes(column.name)}
                    onChange={(e) => {
                      e.stopPropagation();
                      updateSelectedColumns(column.name);
                    }}
                    className="column-checkbox"
                  />
                  <span>{columnDropdownVisibleLabel(column)}</span>
                </label>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

ColumnSelectorDropdown.propTypes = {
  columnKeys: PropTypes.arrayOf(PropTypes.object),
  updateSelectedColumns: PropTypes.func,
  selectedColumns: PropTypes.arrayOf(PropTypes.string),
};

const setUniverse = (universe) => {
  if (universe) {
    return (
      <li>
        Universe:
        <em>{` ${universe}`}</em>
      </li>
    );
  }
  return null;
};

const setUpdatedAt = (updatedAt) => (
  <li>
    Last Updated:
    <em>{` ${formatUpdated(updatedAt)}`}</em>
  </li>
);

const spin = keyframes`
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
`;

const Spinner = styled.div`
  width: 12px;
  height: 12px;
  margin-left: 10.5px;
  border: 2px solid #978080;
  border-top: 2px solid transparent;
  border-radius: 50%;
  animation: ${spin} 0.8s linear infinite;
`;

function DatasetHeader({
  title = "",
  table = "",
  source = "",
  universe = "",
  description = "",
  datasetId,
  availableYears = [],
  columnKeys = [],
  metadata = [],
  schema = "",
  database = "ds",
  updateSelectedYears,
  updateSelectedColumns,
  queryYearColumn = "",
  selectedColumns = [],
  selectedYears = [],
  updatedAt = "",
  availableGeographies = [],
  selectedGeographies = [],
  columnFilters = [],
  removeColumnFilter,
  updateSelectedGeographies,
  geographyColumn,
  geographyLevels = [],
  onGeographyLevelChange,
  rowsPerPage,
  updateRowsPerPage,
  numberOfRows,
  viewMode = "table",
  onViewModeChange,
  mapPreviewSupported = false,
  mapVariable = null,
  geographicFrame = null,
  mapDimensionSelections = null,
  geographyType = null,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const isEmbedView = new URLSearchParams(location.search).get("embed") === "1";
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [embedModalOpen, setEmbedModalOpen] = useState(false);
  const [metadataModalOpen, setMetadataModalOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [favoriteDatasets, setFavoriteDatasets] = useState(null);
  const [loadingFavorites, setLoadingFavorites] = useState(null);
  const actionsDropdownRef = useRef(null);

  // create the share / embed URLs whenever one of the parameters changes
  const { sharePageUrl, embedPageUrl, shareUrlTooLong } = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const viewSuffix = viewMode === "map" ? "/map" : "";
    const basePath = `${origin}/browser/datasets/${datasetId}${viewSuffix}`;
    const shareArgs = {
      viewMode,
      mapVariable: viewMode === "map" ? mapVariable : null,
      geographicFrame: viewMode === "map" ? geographicFrame : null,
      mapDimensionSelections: viewMode === "map" ? mapDimensionSelections : null,
      columnKeys,
      selectedColumns,
      availableGeographies,
      selectedGeographies,
      availableYears,
      selectedYears,
      queryYearColumn,
    };
    const shareParams = buildDatasetViewShareSearchParams({ embed: false, ...shareArgs });
    const embedParams = buildDatasetViewShareSearchParams({ embed: true, ...shareArgs });
    const qsShare = shareParams.toString();
    const qsEmbed = embedParams.toString();
    const sharePageUrl = qsShare ? `${basePath}?${qsShare}` : basePath;
    const embedPageUrl = qsEmbed ? `${basePath}?${qsEmbed}` : `${basePath}?embed=1`;
    const shareUrlTooLong =
      sharePageUrl.length > DATASET_VIEW_SHARE_MAX_URL_LENGTH ||
      embedPageUrl.length > DATASET_VIEW_SHARE_MAX_URL_LENGTH;
    return { sharePageUrl, embedPageUrl, shareUrlTooLong };
  }, [
    datasetId,
    viewMode,
    mapVariable,
    geographicFrame,
    mapDimensionSelections,
    columnKeys,
    selectedColumns,
    selectedGeographies,
    availableGeographies,
    selectedYears,
    availableYears,
    queryYearColumn,
  ]);

  // Fetch dataset favorites if the user is logged in 
  useEffect(() => {
    // If the user has a login cookie set, attempt to fetch their favorite datasets
    const cookie = getCookie('datacommon_mapc_token');
    if (cookie) {
      setLoadingFavorites(true);
      axios.get("/api/datasets/favorites")
        .then(res => {
          setFavoriteDatasets(res?.data || null);
          setLoadingFavorites(false);
        }).catch(err => {
          console.error("Error while fetching dataset favorites: ", err);
          setFavoriteDatasets(null);
          setLoadingFavorites(false);
        });
    }
  }, []);

  // Is the current dataset favorited:
  const isFavorited = useMemo(() => {
    if (!favoriteDatasets) {
      return false;
    }

    return favoriteDatasets.map(fav => fav.table_name).includes(table);
  }, [favoriteDatasets, table]);

  const embedModalAdjustFilters = useMemo(
    () => (
      <>
        <div style={{ marginTop: "12px", display: "flex", gap: "12px", flexWrap: "wrap" }}>
          <ColumnSelectorDropdown
            columnKeys={columnKeys}
            updateSelectedColumns={updateSelectedColumns}
            selectedColumns={selectedColumns}
          />
          <YearSelectDropdown
            availableYears={availableYears}
            selectedYears={selectedYears}
            updateSelectedYears={updateSelectedYears}
          />
          <GeographyFilter
            availableGeographies={availableGeographies}
            selectedGeographies={selectedGeographies}
            updateSelectedGeographies={updateSelectedGeographies}
          />
        </div>
      </>
    ),
    [
      availableYears,
      updateSelectedYears,
      selectedYears,
      columnKeys,
      updateSelectedColumns,
      selectedColumns,
      availableGeographies,
      selectedGeographies,
      updateSelectedGeographies,
    ],
  );

  useEffect(() => {
    if (!actionsOpen) {
      return undefined;
    }

    const handleClickOutside = (event) => {
      if (actionsDropdownRef.current && !actionsDropdownRef.current.contains(event.target)) {
        setActionsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [actionsOpen]);

  const handleCreateDataStory = async () => {
    setActionsOpen(false);
    const payload = buildDataStoryPayload({
      dataset: datasetId,
      mapVar: mapVariable,
      year: selectedYears?.[0],
      geoFrame: geographicFrame,
      dims: mapDimensionSelections,
    });
    const explorePath = `/explore?dataset=${encodeURIComponent(datasetId)}&edit=1`;
    if (!payload) {
      navigate(explorePath);
      return;
    }
    try {
      const token = await encodeDataStory(payload);
      navigate(`${dataStorySharePath(token, payload.dataset)}&edit=1`);
    } catch (error) {
      console.error(error);
      navigate(explorePath);
    }
  };

  const handleToggleDatasetFavorite = async () => {
    // bail out if currently loading
    if (loadingFavorites) return;

    try {
      setLoadingFavorites(true);
      await axios.post("/api/datasets/toggle-favorite", { tableName: table });

      // if toggle request succeeds, re-fetch updated datasets:
      axios.get("/api/datasets/favorites")
        .then(res => {
          setFavoriteDatasets(res?.data || null);
          setLoadingFavorites(false);
        }).catch(err => {
          console.error("Error while fetching dataset favorites: ", err);
          setFavoriteDatasets(null);
          setLoadingFavorites(false);
        });
    } catch (err) {
      console.error('Error while toggling dataset favorite status');
      setLoadingFavorites(false);
    }
  }

  return (
    isEmbedView && viewMode === "map" ? (
      <div className="embed-map-header-actions" role="group" aria-label="Embed map header">
        <h2 className="embed-map-header-title">{title}</h2>
        <button
          type="button"
          className="embed-view-source-icon-btn"
          onClick={() => {
            const url = new URL(`/browser/datasets/${datasetId}/map`, window.location.origin);
            window.open(url.href, "_blank", "noopener,noreferrer");
          }}
          title="View source data"
          aria-label="View source data in DataCommon in a new tab"
        >
          <FontAwesomeIcon icon={faEllipsisVertical} />
        </button>
      </div>
    ) : (
    <div className={isEmbedView ? "page-header page-header-embed" : "page-header"}>
      <div className="container tight">
        {isEmbedView && (
          <div className="page-header-embed-top-row" role="group" aria-label="Embed actions">
            <button
              type="button"
              className="embed-view-source-icon-btn"
              onClick={() => {
                const path =
                  viewMode === "map"
                    ? `/browser/datasets/${datasetId}/map`
                    : `/browser/datasets/${datasetId}`;
                const url = new URL(path, window.location.origin);
                window.open(url.href, "_blank", "noopener,noreferrer");
              }}
              title="View source data"
              aria-label="View source data in DataCommon in a new tab"
            >
              <FontAwesomeIcon icon={faEllipsisVertical} />
            </button>
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2>{title}</h2>
          <div className="details-content-column download-links">
            {mapPreviewSupported && onViewModeChange && (
              <div className="dataset-view-toggle" role="group" aria-label="Dataset view">
                <button
                  type="button"
                  className={`dataset-view-toggle__btn${viewMode === "table" ? " dataset-view-toggle__btn--active" : ""}`}
                  onClick={() => onViewModeChange("table")}
                  aria-pressed={viewMode === "table"}
                >
                  <FontAwesomeIcon icon={faTable} size="sm" aria-hidden="true" />
                  Table
                </button>
                <button
                  type="button"
                  className={`dataset-view-toggle__btn${viewMode === "map" ? " dataset-view-toggle__btn--active" : ""}`}
                  onClick={() => onViewModeChange("map")}
                  aria-pressed={viewMode === "map"}
                >
                  <FontAwesomeIcon icon={faMap} size="sm" aria-hidden="true" />
                  Map
                </button>
              </div>
            )}
            <div className="dataset-actions-dropdown" ref={actionsDropdownRef}>
              <button
                type="button"
                className="button file-button dataset-actions-trigger"
                onClick={() => setActionsOpen((open) => !open)}
                aria-expanded={actionsOpen}
                aria-haspopup="menu"
              >
                Actions <span className="dropdown-arrow">{actionsOpen ? "▲" : "▼"}</span>
              </button>
              {actionsOpen && (
                <div className="dataset-actions-menu" role="menu" aria-label="Dataset actions">
                  <button
                    type="button"
                    className="dataset-actions-item"
                    onClick={() => {
                      setMetadataModalOpen(true);
                      setActionsOpen(false);
                    }}
                  >
                    <span className="dataset-actions-item-icon" aria-hidden="true">
                      <FontAwesomeIcon icon={faTable} size="sm" />
                    </span>
                    View Metadata
                  </button>
                  {viewMode === "map" && mapPreviewSupported && (
                    <button
                      type="button"
                      className="dataset-actions-item"
                      onClick={handleCreateDataStory}
                    >
                      <span className="dataset-actions-item-icon" aria-hidden="true">
                        <FontAwesomeIcon icon={faFileLines} size="sm" />
                      </span>
                      Create a data story
                    </button>
                  )}
                  <button
                    type="button"
                    className="dataset-actions-item"
                    onClick={() => {
                      setEmbedModalOpen(true);
                      setActionsOpen(false);
                    }}
                  >
                    <span className="dataset-actions-item-icon" aria-hidden="true">
                      <FontAwesomeIcon icon={faShareNodes} size="sm" />
                    </span>
                    Share and embed
                  </button>
                  <button
                    type="button"
                    className="dataset-actions-item"
                    onClick={() => {
                      window.open(
                        "https://airtable.com/appqSr3MqAkN1GCfb/pagdcSeY2bc4rblam/form",
                        "_blank",
                        "noopener,noreferrer",
                      );
                      setActionsOpen(false);
                    }}
                  >
                    <span className="dataset-actions-item-icon" aria-hidden="true">
                      <FontAwesomeIcon icon={faMessage} size="sm" />
                    </span>
                    Submit data feedback
                  </button>
                  <button
                    type="button"
                    className="dataset-actions-item"
                    onClick={() => handleToggleDatasetFavorite()}
                  >
                    <span className="dataset-actions-item-icon" aria-hidden="true">
                      <FontAwesomeIcon icon={filledFaStar} size="sm" />
                    </span>
                    {isFavorited ? "Un-favorite Dataset" : "Favorite Dataset"}
                  </button>
                </div>
              )}
            </div>
            <button type="button" className="button file-button" onClick={() => setDownloadModalOpen(true)}>
              Export
            </button>
            {(favoriteDatasets || loadingFavorites) && (
              <div
                className="favorite-icon-container"
                title={isFavorited ? "Click to remove favorite" : "Click to favorite"}
                onClick={() => handleToggleDatasetFavorite()}
              >
                {loadingFavorites && <Spinner />}
                {!loadingFavorites && isFavorited && <FontAwesomeIcon icon={filledFaStar} size="xl" />}
                {!loadingFavorites && !isFavorited && <FontAwesomeIcon icon={faStar} size="xl" />}
              </div>
            )}
          </div>
        </div>
        {!isEmbedView && geographyLevels.length > 0 && (
          <div className="year-filter">
            <span id="dataset-geography-level-label">Geography:</span>
            <ul aria-labelledby="dataset-geography-level-label">
              {geographyLevels.map((level) => {
                const isActive = String(level.id) === String(datasetId);
                const blockedOnMap = viewMode === "map" && level.mapSupported === false;
                const canSwitch =
                  geographyLevels.length > 1 &&
                  typeof onGeographyLevelChange === "function" &&
                  !blockedOnMap;
                const className = [
                  isActive ? "selected" : "",
                  canSwitch ? "" : "is-static",
                  blockedOnMap ? "is-disabled" : "",
                ].filter(Boolean).join(" ");
                return (
                  <li
                    key={String(level.id)}
                    className={className}
                    onClick={canSwitch ? () => onGeographyLevelChange(level.id) : undefined}
                    aria-pressed={isActive}
                    aria-disabled={blockedOnMap || undefined}
                    tabIndex={blockedOnMap ? 0 : undefined}
                    data-tooltip={
                      blockedOnMap
                        ? `Map view is not available for ${level.label}. Switch to Table to select this geography.`
                        : undefined
                    }
                  >
                    {level.label}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <div className={isEmbedView ? "dataset-details-content dataset-details-content--embed" : "dataset-details-content"}>
          <div className="details-content-column">
            <ul className="table-meta">
              <li>
                Table:
                <em>{` ${table}`}</em>
              </li>
              <li>
                Source:
                <em>{` ${source}`}</em>
              </li>
              {setUniverse(universe)}
              <li>
                Description:
                <em>{` ${description}`}</em>
              </li>
              {setUpdatedAt(updatedAt)}
            </ul>
            {/* Only show the year selection when viewing map, geo / column filtering not available */}
            {viewMode === "map" && (
              <YearSelectDropdown
                availableYears={availableYears}
                selectedYears={selectedYears}
                updateSelectedYears={updateSelectedYears}
                singleSelect={viewMode === 'map'}
              />
            )}
            {viewMode !== "map" && (
              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                <ColumnSelectorDropdown
                  columnKeys={columnKeys}
                  updateSelectedColumns={updateSelectedColumns}
                  selectedColumns={selectedColumns}
                />
                <GeographyFilter
                  availableGeographies={availableGeographies}
                  selectedGeographies={selectedGeographies}
                  updateSelectedGeographies={updateSelectedGeographies}
                />
                <YearSelectDropdown
                  availableYears={availableYears}
                  selectedYears={selectedYears}
                  updateSelectedYears={updateSelectedYears}
                  singleSelect={viewMode === 'map'}
                />
              </div>
            )}
          </div>
          {!isEmbedView && (
            <div className="details-content-column download-section">
              
              {viewMode === "table" && (
                <div className="rows-per-page-selector">
                  <label htmlFor="rows-per-page" className="rows-per-page-label">
                    Rows per page:
                  </label>
                  <select
                    id="rows-per-page"
                    className="rows-per-page-dropdown"
                    value={rowsPerPage}
                    onChange={(e) => updateRowsPerPage(Number(e.target.value))}
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                    <option value={500}>500</option>
                  </select>
                </div>
              )}
            </div>
          )}
        </div>
        {columnFilters.length > 0 && <div className="filter-display-container">
          <div>Filters:</div>
          <div className="filter-pill-list-container">
            {columnFilters.map(filter => (
              <FilterPill 
                key={`${filter.column.name}.${filter.filterType}.${filter.textValue || ''}`}
                filter={filter}
                removeColumnFilter={removeColumnFilter}
              />
            ))}
          </div>
        </div>}
        {viewMode !== "map" && numberOfRows === 15000 && <div className="truncated-table-warning">
          This data has been truncated for viewing in the browser. Only the first 15,000 rows are available. Please download the full dataset to see all available data.
        </div>}
      </div>
      <ExportDataModal
        isOpen={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        datasetId={datasetId}
        title={title}
        table={table}
        database={database}
        schema={schema}
        metadata={metadata}
        columnKeys={columnKeys}
        selectedColumns={selectedColumns}
        selectedYears={selectedYears}
        queryYearColumn={queryYearColumn}
        selectedGeographies={selectedGeographies}
        availableGeographies={availableGeographies}
        geographyColumn={geographyColumn}
        availableYears={availableYears}
        geographyType={geographyType}
      />
      <EmbedTableModal
        isOpen={embedModalOpen}
        onClose={() => setEmbedModalOpen(false)}
        datasetId={datasetId}
        title={title}
        shareUrl={sharePageUrl}
        embedUrl={embedPageUrl}
        urlTooLong={shareUrlTooLong}
        adjustUrlFiltersSlot={embedModalAdjustFilters}
        viewMode={viewMode}
      />
      <MetadataModal
        show={metadataModalOpen}
        handleClose={() => setMetadataModalOpen(false)}
        dataset={{
          db_name: database,
          schemaname: schema,
          table_name: table,
          menu3: title,
        }}
      />
    </div>
    )
  );
}

DatasetHeader.propTypes = {
  availableYears: PropTypes.arrayOf(PropTypes.oneOfType([PropTypes.string, PropTypes.number])),
  columnKeys: PropTypes.arrayOf(PropTypes.object),
  database: PropTypes.string,
  datasetId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  description: PropTypes.string,
  metadata: PropTypes.oneOfType([PropTypes.arrayOf(PropTypes.object), PropTypes.objectOf(PropTypes.object)]),
  queryYearColumn: PropTypes.string,
  schema: PropTypes.string,
  selectedColumns: PropTypes.arrayOf(PropTypes.string),
  selectedYears: PropTypes.arrayOf(PropTypes.oneOfType([PropTypes.string, PropTypes.number])),
  source: PropTypes.string,
  table: PropTypes.string,
  title: PropTypes.string,
  columnFilters: PropTypes.arrayOf(PropTypes.object),
  removeColumnFilter: PropTypes.func,
  updateSelectedColumns: PropTypes.func,
  updateSelectedYears: PropTypes.func.isRequired,
  availableGeographies: PropTypes.arrayOf(PropTypes.oneOfType([PropTypes.string, PropTypes.number])),
  selectedGeographies: PropTypes.arrayOf(PropTypes.oneOfType([PropTypes.string, PropTypes.number])),
  updateSelectedGeographies: PropTypes.func,
  geographyColumn: PropTypes.string,
  geographyLevels: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      label: PropTypes.string.isRequired,
      geography: PropTypes.string,
      mapSupported: PropTypes.bool,
    }),
  ),
  onGeographyLevelChange: PropTypes.func,
  universe: PropTypes.string,
  updatedAt: PropTypes.string,
  rowsPerPage: PropTypes.number,
  updateRowsPerPage: PropTypes.func,
  numberOfRows: PropTypes.number,
  viewMode: PropTypes.oneOf(["table", "map"]),
  onViewModeChange: PropTypes.func,
  mapPreviewSupported: PropTypes.bool,
  mapVariable: PropTypes.string,
  /** "massachusetts", "mapc", or "subregion-<id>" */
  geographicFrame: PropTypes.string,
  mapDimensionSelections: PropTypes.objectOf(PropTypes.string),
  geographyType: PropTypes.oneOf([
    "municipal",
    "census_tracts",
    "block_groups",
    "school_districts",
    "schools",
  ]),
};

export default DatasetHeader;
