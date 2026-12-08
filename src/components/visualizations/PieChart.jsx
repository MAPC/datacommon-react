import React from "react";
import PropTypes from "prop-types";
import * as d3 from "d3";

import colors from "../../constants/colors";
import { chartSourceIsAcs } from "../../constants/charts";
import { maxTextToMargin, drawLegend } from "../../utils/charts";

const primaryColors = Array.from(colors.CHART.PRIMARY.values());
const extendedColors = Array.from(colors.CHART.EXTENDED.values());

const container = {
  width: 500,
  height: 500,
};

const defaultMargin = {
  top: 28,
  left: 12,
  right: 12,
  bottom: 28,
};

class PieChart extends React.Component {
  constructor(props) {
    super(props);
    this.chartRef = React.createRef();
    this.legendRef = React.createRef();

    this.renderChart = this.renderChart.bind(this);
    this.renderBlankChart = this.renderBlankChart.bind(this);

    this.pie = d3
      .pie()
      .sort((a, b) => d3.ascending(a.value, b.value))
      .value((d) => d.value);
  }

  componentDidMount() {
    const { width, height } = container;

    // Create chart
    this.chart = d3
      .select(this.chartRef.current)
      .attr("preserveAspectRatio", "xMinYMin meet")
      .attr("viewBox", `0 0 ${width} ${height}`)
      .attr("width", width)
      .attr("height", height);

    // Create tooltip
    this.tooltip = d3
      .select("body")
      .append("div")
      .attr("class", "chart-tooltip")
      .style("display", "none")
      .style("position", "absolute")
      .style("pointer-events", "none")
      .style("background", "white")
      .style("padding", "5px")
      .style("border", "1px solid #ccc")
      .style("border-radius", "3px")
      .style("z-index", 1000);

    this.legend = d3.select(this.legendRef.current);
    this.renderChart();
  }

  componentDidUpdate(prevProps) {
    if (JSON.stringify(prevProps.data) !== JSON.stringify(this.props.data)) {
      this.renderChart();
    }
  }

  componentWillUnmount() {
    if (this.tooltip) {
      this.tooltip.remove();
    }
    if (this.chart) {
      this.chart.selectAll("*").remove();
    }
  }

  renderChart() {
    const chartOptions = this.props.chart || {};
    const preserveSliceOrder = Boolean(chartOptions.preserveSliceOrder);
    const showSliceCounts = Boolean(chartOptions.showSliceCounts);
    const slices = preserveSliceOrder
      ? this.props.data
      : [...this.props.data].sort((a, b) => a.value - b.value);
    const keys = [...new Set(slices.map((slice) => slice.label))];
    const keyValue = slices.reduce((map, d) => Object.assign(map, { [d.label]: d.value }), {});
    const sum = slices.reduce((acc, slice) => slice.value + acc, 0);
    const formatter = chartOptions.legendShowsCount
      ? (key) => {
          const count = keyValue[key] || 0;
          const percent = sum ? ((count * 100) / sum).toFixed(1) : "0.0";
          return `${key} ${d3.format(",")(count)} (${percent}%)`;
        }
      : chartOptions.legendShowsPercent === false
        ? (key) => key
        : (key) => `${key} ${((keyValue[key] * 100) / sum).toFixed(1)}%`;
    const sliceColors = slices.map((slice) => slice.color).filter(Boolean);

    const bonusSideMargin = showSliceCounts || chartOptions.legendShowsCount
      ? 28
      : maxTextToMargin(
        keys.reduce((acc, k) => Math.max(acc, k.length), 0),
        12,
      );
    const margin = {
      ...defaultMargin,
      left: defaultMargin.left + bonusSideMargin,
      right: defaultMargin.right + bonusSideMargin,
    };
    const chartWidth = container.width;
    const chartHeight = container.height;
    const innerWidth = chartWidth - margin.left - margin.right;
    const innerHeight = chartHeight - margin.top - margin.bottom;

    this.chart
      .attr("viewBox", `0 0 ${chartWidth} ${chartHeight}`)
      .attr("width", chartWidth)
      .attr("height", chartHeight);

    const radius = (Math.min(innerWidth, innerHeight) / 2) * (showSliceCounts ? 0.78 : 0.92);

    const arc = d3
      .arc()
      .outerRadius(radius)
      .innerRadius(0);

    this.color = d3
      .scaleOrdinal()
      .domain(keys)
      .range(
        sliceColors.length === keys.length
          ? sliceColors
          : (this.props.colors || (keys.length > primaryColors.length ? extendedColors : primaryColors)),
      );

    this.chart.selectAll("*").remove();

    const hatchId = "pie-no-date-hatch";
    const defs = this.chart.append("defs");
    const hatch = defs
      .append("pattern")
      .attr("id", hatchId)
      .attr("patternUnits", "userSpaceOnUse")
      .attr("width", 6)
      .attr("height", 6)
      .attr("patternTransform", "rotate(40)");
    hatch.append("rect").attr("width", 6).attr("height", 6).attr("fill", "#ffffff");
    hatch
      .append("line")
      .attr("x1", 0)
      .attr("y1", 0)
      .attr("x2", 0)
      .attr("y2", 6)
      .attr("stroke", "#7BA3C9")
      .attr("stroke-width", 2);

    const cx = margin.left + innerWidth / 2;
    const cy = margin.top + innerHeight / 2;
    const gChart = this.chart.append("g").attr("transform", `translate(${cx},${cy})`);

    this.pie.sort(preserveSliceOrder ? null : (a, b) => d3.ascending(a.value, b.value));
    const pieData = this.pie(slices);

    // Create pie slices
    const arcs = gChart.selectAll(".arc").data(pieData).join("g").attr("class", "arc");

    // Add paths
    arcs
      .append("path")
      .attr("d", arc)
      .attr("fill", (d) => (d.data.hatch ? `url(#${hatchId})` : this.color(d.data.label)))
      .attr("stroke", "white")
      .attr("stroke-width", "1")
      .on("mouseover", (event, d) => {
        const isAcs = chartSourceIsAcs(this.props.chart);
        const countLabel = isAcs ? "Estimate" : "Count";
        const meLabel = isAcs ? "Margin of Error (Estimate)" : "Margin of Error (Count)";

        const percentage = ((d.data.value * 100) / sum).toFixed(1);
        const count = d.data.count ?? d.data.value;
        const countME = d.data.countMarginOfError ?? d.data.me;
        const formattedCount = typeof count === "number" ? d3.format(",")(count) : null;
        const formattedME = typeof countME === "number" ? d3.format(",")(countME) : null;

        let tooltipContent = `
          <div style="padding: 4px;">
            <div style="font-weight: bold;">${d.data.label}</div>
            <div>Percentage: ${percentage}%</div>
        `;

        if (formattedCount !== null) {
          tooltipContent += `<div>${countLabel}: ${formattedCount}</div>`;
        }

        if (formattedME !== null) {
          tooltipContent += `<div>${meLabel}: ±${formattedME}</div>`;
        } else if (isAcs && formattedCount !== null) {
          tooltipContent += `<div>${meLabel}: Not Available</div>`;
        }

        tooltipContent += `</div>`;
        
        this.tooltip
          .html(tooltipContent)
          .style("display", "inline")
          .style("left", `${event.pageX + 10}px`)
          .style("top", `${event.pageY - 10}px`);
      })
      .on("mousemove", (event) => {
        this.tooltip.style("left", `${event.pageX + 10}px`).style("top", `${event.pageY - 10}px`);
      })
      .on("mouseout", () => {
        this.tooltip.style("display", "none");
      });

    if (showSliceCounts) {
      arcs
        .append("text")
        .attr("class", "pie-slice-count")
        .attr("pointer-events", "none")
        .attr("text-anchor", "middle")
        .attr("dy", "0.35em")
        .attr("fill", "#1f2933")
        .style("font-size", "13px")
        .style("font-weight", "600")
        .attr("transform", (d) => {
          const span = d.endAngle - d.startAngle;
          const mid = (d.startAngle + d.endAngle) / 2;
          const labelRadius = span < 0.42 ? radius * 1.14 : radius * 0.62;
          const x = Math.sin(mid) * labelRadius;
          const y = -Math.cos(mid) * labelRadius;
          return `translate(${x},${y})`;
        })
        .text((d) => d3.format(",")(d.data.value));
    }

    // Update legend
    this.legend.selectAll("*").remove();
    drawLegend(this.legend, this.color, keys, formatter);
    this.legend.selectAll("li").each(function applyHatchSwatch(label) {
      const slice = slices.find((entry) => entry.label === label);
      if (!slice?.hatch) return;
      const swatch = d3.select(this).select("svg");
      const legendHatchId = `${hatchId}-legend`;
      const legendDefs = swatch.append("defs");
      const legendHatch = legendDefs
        .append("pattern")
        .attr("id", legendHatchId)
        .attr("patternUnits", "userSpaceOnUse")
        .attr("width", 4)
        .attr("height", 4)
        .attr("patternTransform", "rotate(40)");
      legendHatch.append("rect").attr("width", 4).attr("height", 4).attr("fill", "#ffffff");
      legendHatch
        .append("line")
        .attr("x1", 0)
        .attr("y1", 0)
        .attr("x2", 0)
        .attr("y2", 4)
        .attr("stroke", "#7BA3C9")
        .attr("stroke-width", 1.5);
      swatch.select("circle").attr("fill", `url(#${legendHatchId})`);
    });
  }

  renderBlankChart() {
    const bonusSideMargin = maxTextToMargin(
      this.props.data.reduce((acc, d) => Math.max(acc, d.label.length), 0),
      12,
    );
    const margin = {
      ...defaultMargin,
      left: defaultMargin.left + bonusSideMargin,
      right: defaultMargin.right + bonusSideMargin,
    };
    const width = container.width - margin.left - margin.right;
    const height = container.height - margin.top - margin.bottom;

    this.chart.selectAll("*").remove();
    this.chart
      .append("text")
      .attr("class", "missing-data")
      .attr("x", width / 2)
      .attr("y", height / 2 - 12)
      .attr("dy", "12")
      .style("text-anchor", "middle")
      .text("Data not available.");
  }

  render() {
    const pieMaxWidth = this.props.chart?.pieMaxWidth;
    return (
      <div className="component chart PieChart">
        <div className="svg-wrapper">
          <svg ref={this.chartRef} style={pieMaxWidth ? { maxWidth: pieMaxWidth } : undefined} />
          <div ref={this.legendRef} className="legend" />
        </div>
      </div>
    );
  }
}

PieChart.propTypes = {
  chart: PropTypes.object,
  title: PropTypes.string,
  data: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string.isRequired,
      me: PropTypes.number,
    }),
  ).isRequired,
  colors: PropTypes.arrayOf(PropTypes.string),
  hasData: PropTypes.bool,
  width: PropTypes.number,
  height: PropTypes.number,
  isSubregion: PropTypes.bool,
};

export default PieChart;
