import PropTypes from "prop-types";
import MoonLoader from "react-spinners/MoonLoader";

export default function ProfileMetricStatCard({
  title,
  displayValue,
  breakdown,
  breakdownNote,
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
        {showValue && breakdown?.length ? (
          <dl className="profile-metric__breakdown">
            {breakdown.map((item) => (
              <div className="profile-metric__breakdown-item" key={item.label}>
                <dt className="profile-metric__breakdown-label">
                  <span className="profile-metric__breakdown-label-text">{item.label}</span>
                  {item.description ? (
                    <span className="profile-metric__breakdown-description">{item.description}</span>
                  ) : null}
                </dt>
                <dd className="profile-metric__breakdown-value">{item.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {showValue && breakdownNote ? (
          <p className="profile-metric__breakdown-note">{breakdownNote}</p>
        ) : null}
        {!isLoading && !showValue ? <p className="profile-metric__empty">{emptyText}</p> : null}
      </div>
    </div>
  );
}

ProfileMetricStatCard.propTypes = {
  title: PropTypes.string,
  displayValue: PropTypes.string,
  breakdown: PropTypes.arrayOf(PropTypes.shape({
    label: PropTypes.string.isRequired,
    value: PropTypes.string.isRequired,
    description: PropTypes.string,
  })),
  breakdownNote: PropTypes.string,
  showValue: PropTypes.bool,
  hasData: PropTypes.bool,
  isLoading: PropTypes.bool,
  compact: PropTypes.bool,
  emptyText: PropTypes.string,
};

ProfileMetricStatCard.defaultProps = {
  title: "",
  displayValue: "",
  breakdown: [],
  breakdownNote: "",
  showValue: false,
  hasData: false,
  isLoading: false,
  compact: false,
  emptyText: "—",
};