import PropTypes from "prop-types";

export default function ProfileAccordionSection({
  title,
  defaultOpen,
  children,
  className,
}) {
  return (
    <details
      className={["profile-accordion", className].filter(Boolean).join(" ")}
      open={defaultOpen || undefined}
    >
      <summary className="profile-accordion__summary">
        <span className="profile-accordion__title">{title}</span>
        <span className="profile-accordion__chevron" aria-hidden>
          ▼
        </span>
      </summary>
      <div className="profile-accordion__panel">
        {children}
      </div>
    </details>
  );
}

ProfileAccordionSection.propTypes = {
  title: PropTypes.string.isRequired,
  defaultOpen: PropTypes.bool,
  children: PropTypes.node,
  className: PropTypes.string,
};

ProfileAccordionSection.defaultProps = {
  defaultOpen: false,
  children: null,
  className: "",
};