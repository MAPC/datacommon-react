import PropTypes from "prop-types";
import MoonLoader from "react-spinners/MoonLoader";

export default function CulturalEntertainmentParcelsMetricChart({
  cardTitle,
  subtitle,
  primaryValue,
  primarySuffix,
  secondaryLine,
  hasData,
  isLoading,
}) {
  return (
    <div className="component chart CulturalEntertainmentParcelsMetricChart">
      <div className="profile-metric__panel profile-metric__panel--stat-card">
        {cardTitle ? (
          <div className="profile-metric__stat-header">
            <span className="profile-metric__label">{cardTitle}</span>
          </div>
        ) : null}
        {subtitle ? (
          <p className="profile-metric__context profile-metric__context--subtitle">{subtitle}</p>
        ) : null}
        <div className="profile-metric__body">
          {isLoading && !hasData ? (
            <div className="profile-metric__loader">
              <MoonLoader size={28} color="#767676" />
            </div>
          ) : null}
          {hasData ? (
            <>
              <p className="profile-metric__value profile-metric__value--with-suffix">
                <span className="profile-metric__value-main">{primaryValue}</span>
                {primarySuffix ? (
                  <span className="profile-metric__value-suffix">{primarySuffix}</span>
                ) : null}
              </p>
              {secondaryLine ? (
                <p className="profile-metric__context">{secondaryLine}</p>
              ) : null}
            </>
          ) : !isLoading ? (
            <p className="profile-metric__empty">Data not available.</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

CulturalEntertainmentParcelsMetricChart.propTypes = {
  cardTitle: PropTypes.string,
  subtitle: PropTypes.string,
  primaryValue: PropTypes.string,
  primarySuffix: PropTypes.string,
  secondaryLine: PropTypes.string,
  hasData: PropTypes.bool.isRequired,
  isLoading: PropTypes.bool.isRequired,
};

CulturalEntertainmentParcelsMetricChart.defaultProps = {
  cardTitle: "",
  subtitle: "",
  primaryValue: "",
  primarySuffix: "",
  secondaryLine: "",
};