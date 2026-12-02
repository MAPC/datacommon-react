import PropTypes from "prop-types";
import MoonLoader from "react-spinners/MoonLoader";
import ProfileMetricStatCard from "./ProfileMetricStatCard";

/**
 * Grid of profile-style metric cards (e.g. creative enterprise industries).
 */
export default function ProfileMetricGridChart({ metrics, hasData, isLoading, columnsPerRow }) {
  return (
    <div className="component chart ProfileMetricGridChart">
      {isLoading && !hasData ? (
        <div className="profile-metric-grid__loader" aria-busy="true">
          <MoonLoader size={32} color="#767676" />
        </div>
      ) : (
        <div
          className="profile-metric-grid"
          style={{
            gridTemplateColumns: `repeat(${columnsPerRow}, minmax(0, 1fr))`,
          }}
        >
          {metrics.map((metric) => (
            <ProfileMetricStatCard
              key={metric.title}
              title={metric.title}
              displayValue={metric.displayValue}
              showValue={metric.showValue}
              compact
              isLoading={false}
            />
          ))}
        </div>
      )}
    </div>
  );
}

ProfileMetricGridChart.propTypes = {
  metrics: PropTypes.arrayOf(
    PropTypes.shape({
      title: PropTypes.string.isRequired,
      displayValue: PropTypes.string,
      showValue: PropTypes.bool,
    }),
  ).isRequired,
  hasData: PropTypes.bool.isRequired,
  isLoading: PropTypes.bool.isRequired,
  columnsPerRow: PropTypes.number,
};

ProfileMetricGridChart.defaultProps = {
  columnsPerRow: 4,
};