import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";

import municipalities from "../assets/data/ma-munis.json";
import { fetchSubregionData, selectSubregionData, selectSubregionLoading } from "../reducers/subregionSlice";
import { muniLabelFromSlug } from "../utils/chartTitle";

const ALL_MASSACHUSETTS = "all";
const MAPC_REGION = "mapc";
const MAPC_REGION_NAME = "Metropolitan Area Planning Council [MAPC]";
const MAPC_PROFILE_PATH = "/profile/rpa/352";
const SUBREGION_TABS_WITHOUT = new Set(["municipal-finance", "public-health", "arts-culture"]);
const RPA_TABS_WITHOUT = new Set(["municipal-finance", "arts-culture"]);

// Match the municipality cache key so /profile/:muni resolves.
const communitySlug = (town) => String(town).toLowerCase().replace(" ", "-");

const formatMuniSlug = (muniName) =>
  String(muniName).toLowerCase().trim().replace(/-/g, " ").replace(/\s+/g, "-");

const profileTab = (tab, excluded) => {
  const next = tab || "demographics";
  return excluded.has(next) ? "demographics" : next;
};

const COMMUNITIES = municipalities.features
  .map((feature) => {
    const slug = communitySlug(feature.properties.town);
    return { slug, label: muniLabelFromSlug(slug) };
  })
  .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));

function groupByLetter(communities) {
  const groups = [];
  communities.forEach((community) => {
    const letter = community.label.charAt(0).toUpperCase();
    const current = groups[groups.length - 1];
    if (!current || current.letter !== letter) {
      groups.push({ letter, communities: [community] });
    } else {
      current.communities.push(community);
    }
  });
  return groups;
}

const CommunityProfileSwitcher = ({ name, muniSlug, tab, subregionId }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const subregionData = useSelector(selectSubregionData);
  const subregionsLoading = useSelector(selectSubregionLoading);
  const rootRef = useRef(null);
  const searchRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedSubregion, setSelectedSubregion] = useState(
    subregionId ? String(subregionId) : MAPC_REGION,
  );

  useEffect(() => {
    if (subregionId) setSelectedSubregion(String(subregionId));
  }, [subregionId]);

  useEffect(() => {
    if (!Object.keys(subregionData).length) {
      dispatch(fetchSubregionData());
    }
  }, [dispatch, subregionData]);
 
  const subregionOptions = useMemo(() => (
    Object.entries(subregionData)
      .map(([id, region]) => ({
        id,
        label: region.subregionName,
        acronym: region.subregionAcronym
          || region.subregionName?.match(/\[([^\]]+)\]/)?.[1]
          || region.subregionName,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }))
  ), [subregionData]);

  const isMapcRegion = selectedSubregion === MAPC_REGION;
  const activeSubregion = !isMapcRegion && selectedSubregion !== ALL_MASSACHUSETTS
    ? subregionData[selectedSubregion]
    : null;

  const mapcCommunities = useMemo(() => {
    const seen = new Set();
    const munis = [];
    Object.values(subregionData).forEach((region) => {
      (region.municipalities || []).forEach((muni) => {
        const slug = formatMuniSlug(muni.muni_name);
        if (!slug || seen.has(slug)) return;
        seen.add(slug);
        munis.push({ slug, label: muni.muni_name || muniLabelFromSlug(slug) });
      });
    });
    return munis.sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
  }, [subregionData]);

  const scopedCommunities = useMemo(() => {
    if (isMapcRegion) return mapcCommunities;
    if (!activeSubregion) return COMMUNITIES;
    return (activeSubregion.municipalities || [])
      .map((muni) => {
        const slug = formatMuniSlug(muni.muni_name);
        return { slug, label: muni.muni_name || muniLabelFromSlug(slug) };
      })
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
  }, [activeSubregion, isMapcRegion, mapcCommunities]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return scopedCommunities;
    return scopedCommunities.filter((community) => community.label.toLowerCase().includes(needle));
  }, [query, scopedCommunities]);

  const groups = useMemo(() => groupByLetter(filtered), [filtered]);
  const countLabel = `${filtered.length} ${filtered.length === 1 ? "community" : "communities"}`;
  const currentSlug = String(muniSlug || "").toLowerCase();

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    searchRef.current?.focus();

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const openProfile = (path, { hash = "" } = {}) => {
    setOpen(false);
    const next = `${path}${hash}`;
    if (`${location.pathname}${location.hash || ""}` === next) return;
    navigate(next);
    if (!hash) window.scrollTo(0, 0);
  };

  const selectCommunity = (slug) => {
    const nextTab = tab || "demographics";
    openProfile(`/profile/${slug}/${nextTab}`, { hash: location.hash || "" });
  };

  const selectSubregionProfile = () => {
    if (!activeSubregion) return;
    openProfile(`/profile/subregion/${selectedSubregion}/${profileTab(tab, SUBREGION_TABS_WITHOUT)}`);
  };

  const mapcPath = `${MAPC_PROFILE_PATH}/${profileTab(tab, RPA_TABS_WITHOUT)}`;
  const subregionPath = activeSubregion
    ? `/profile/subregion/${selectedSubregion}/${profileTab(tab, SUBREGION_TABS_WITHOUT)}`
    : "";

  const selectMapcProfile = () => {
    openProfile(mapcPath);
  };

  const activeAcronym = subregionOptions.find((option) => option.id === selectedSubregion)?.acronym;
  const onMapcProfile = location.pathname.startsWith(MAPC_PROFILE_PATH);
  const onSubregionProfile = Boolean(
    subregionPath && location.pathname.startsWith(`/profile/subregion/${selectedSubregion}`),
  );

  return (
    <div className={`community-switcher${open ? " is-open" : ""}`} ref={rootRef}>
      <h2>
        <button
          type="button"
          className="community-switcher__trigger"
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-controls="community-switcher-panel"
          onClick={() => setOpen((value) => !value)}
        >
          <span>{name}</span>
          <svg className="community-switcher__chevron" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </h2>
      {open && (
        <div
          className="community-switcher__panel"
          id="community-switcher-panel"
          role="dialog"
          aria-label="Choose a community"
        >
          <div className="community-switcher__search">
            <svg className="community-switcher__search-icon" viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="8.5" cy="8.5" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <path d="M12.5 12.5 17 17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <input
              ref={searchRef}
              type="search"
              value={query}
              placeholder={
                isMapcRegion
                  ? "Search MAPC communities"
                  : activeSubregion
                    ? "Search municipalities in this subregion"
                    : "Search a municipality"
              }
              aria-label={
                isMapcRegion
                  ? "Search MAPC communities"
                  : activeSubregion
                    ? "Search municipalities in this subregion"
                    : "Search a municipality"
              }
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="community-switcher__scope">
            <label>
              <span>Select a Subregion or RPA or All communities in Massachusetts</span>
              <select
                value={isMapcRegion || activeSubregion ? selectedSubregion : ALL_MASSACHUSETTS}
                aria-label="Select a Subregion or RPA or All communities in Massachusetts"
                disabled={subregionsLoading && subregionOptions.length === 0}
                onChange={(event) => {
                  setSelectedSubregion(event.target.value);
                  setQuery("");
                }}
              >
                <option value={ALL_MASSACHUSETTS}>
                  {subregionsLoading && subregionOptions.length === 0
                    ? "Loading subregions…"
                    : "All communities in Massachusetts"}
                </option>
                <option value={MAPC_REGION}>{MAPC_REGION_NAME}</option>
                {subregionOptions.map((option) => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </select>
            </label>
            {isMapcRegion && (
              <button
                type="button"
                className={`community-switcher__region${onMapcProfile ? " is-current" : ""}`}
                aria-current={onMapcProfile ? "page" : undefined}
                onClick={selectMapcProfile}
              >
                Go to MAPC regional profile
              </button>
            )}
            {activeSubregion && (
              <button
                type="button"
                className={`community-switcher__region${onSubregionProfile ? " is-current" : ""}`}
                aria-current={onSubregionProfile ? "page" : undefined}
                onClick={selectSubregionProfile}
              >
                {activeAcronym ? `Go to ${activeAcronym} profile` : "Go to subregion profile"}
              </button>
            )}
          </div>
          <div className="community-switcher__list" role="listbox" aria-label="Communities">
            {groups.length === 0 && (
              <p className="community-switcher__empty">
                {isMapcRegion && subregionsLoading
                  ? "Loading MAPC communities…"
                  : "No communities match that search."}
              </p>
            )}
            {groups.map((group) => (
              <div key={group.letter}>
                <div className="community-switcher__letter">{group.letter}</div>
                {group.communities.map((community) => {
                  const selected = community.slug === currentSlug;
                  return (
                    <button
                      key={community.slug}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={`community-switcher__option${selected ? " is-current" : ""}`}
                      onClick={() => selectCommunity(community.slug)}
                    >
                      {community.label}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="community-switcher__count">{countLabel}</div>
        </div>
      )}
    </div>
  );
};

export default CommunityProfileSwitcher;
