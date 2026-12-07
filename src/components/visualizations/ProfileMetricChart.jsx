import PropTypes from "prop-types";
import ProfileMetricStatCard from "./ProfileMetricStatCard";

/**
 * Single highlighted value for community profile tabs (non-percent metrics).
 * Pairs with ChartDetails like GaugeChart; data comes from chart.transformer.
 */
export default function ProfileMetricChart({
  title,
  displayValue,
  breakdown,
  breakdownNote,
  hasData,
  isLoading,
}) {
  return (
    <div className="component chart ProfileMetricChart">
      <ProfileMetricStatCard
        title={title}
        displayValue={displayValue}
        breakdown={breakdown}
        breakdownNote={breakdownNote}
        showValue={hasData}
        hasData={hasData}
        isLoading={isLoading}
        emptyText="Data not available."
      />
    </div>
  );
}

ProfileMetricChart.propTypes = {
  title: PropTypes.string,
  displayValue: PropTypes.string,
  breakdown: PropTypes.arrayOf(PropTypes.shape({
    label: PropTypes.string.isRequired,
    value: PropTypes.string.isRequired,
    description: PropTypes.string,
  })),
  breakdownNote: PropTypes.string,
  hasData: PropTypes.bool.isRequired,
  isLoading: PropTypes.bool.isRequired,
};

ProfileMetricChart.defaultProps = {
  title: "",
  displayValue: "",
  breakdown: [],
  breakdownNote: "",
};
