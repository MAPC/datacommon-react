import PropTypes from "prop-types";
import MoonLoader from "react-spinners/MoonLoader";

export default function ProfileMetricStatCard({
  title,
  displayValue,
  showValue,
  hasData,
  isLoading,
  compact,
  emptyText,
}) {
  const panelClass = [
    "profile-metric__panel",
    "profile-metric__panel--stat-card",
    compact ? "profile-metric__panel--grid-card" : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={panelClass}>
      {title ? (
        <div className="profile-metric__stat-header">
          <span className="profile-metric__label">{title}</span>
        </div>
      ) : null}
      <div className="profile-metric__body">
        {isLoading && !hasData ? (
          <div className="profile-metric__loader">
            <MoonLoader size={compact ? 22 : 28} color="#767676" />
          </div>
        ) : null}
        {showValue ? <p className="profile-metric__value">{displayValue}</p> : null}
        {!isLoading && !showValue ? <p className="profile-metric__empty">{emptyText}</p> : null}
      </div>
    </div>
  );
}

ProfileMetricStatCard.propTypes = {
  title: PropTypes.string,
  displayValue: PropTypes.string,
  showValue: PropTypes.bool,
  hasData: PropTypes.bool,
  isLoading: PropTypes.bool,
  compact: PropTypes.bool,
  emptyText: PropTypes.string,
};

ProfileMetricStatCard.defaultProps = {
  title: "",
  displayValue: "",
  showValue: false,
  hasData: false,
  isLoading: false,
  compact: false,
  emptyText: "—",
};