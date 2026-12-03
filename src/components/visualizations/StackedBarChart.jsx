import { useRef, useEffect, useState, useCallback } from "react";
import PropTypes from "prop-types";
import * as d3 from "d3";

import colors from "../../constants/colors";
import { chartSourceIsAcs } from "../../constants/charts";
import {
  applyChartSvgTextTypography,
  drawLegend,
  maxTextToMargin,
  MIN_BAR_POINTER_TARGET,
  sortKeys,
  splitPhrase,
} from "../../utils/charts";
const primaryColors = Array.from(colors.CHART.PRIMARY.values());
const extendedColors = Array.from(colors.CHART.EXTENDED.values());

const LEFT_LABEL_MAX = 35;

const integerAxisTickValues = (maxValue, maxTicks = 8) => {
  const max = Math.max(1, Math.ceil(Number(maxValue) || 0));
  if (max <= maxTicks) {
    return d3.range(0, max + 1, 1);
  }
  const step = Math.max(1, Math.ceil(max / maxTicks));
  const values = [];
  for (let v = 0; v <= max; v += step) values.push(v);
  if (values[values.length - 1] !== max) values.push(max);
  return values;
};

const container = {
  width: 500,
  height: 500,
};

const defaultMargin = {
  top: 20,
  left: 40,
  right: 20,
  bottom: 50,
};

const StackedBarChart = (props) => {
  const chartRef = useRef(null);
  const legendContainerRef = useRef(null);
  const svgRef = useRef(null);
  const chartGroupRef = useRef(null);
  const tooltipRef = useRef(null);
  const stackRef = useRef(d3.stack());
  const colorRef = useRef(null);
  const [xAxisLabel, setXAxisLabel] = useState(typeof props.xAxis.label === "string" ? props.xAxis.label : "");

  const showPercentTooltip = ({
    event,
    tooltip,
    seriesLabel,
    valueLabel,
    valueDisplay,
    meLabel,
    meDisplay,
    pctLabel,
    pctMeLabel,
    pctRaw,
    pctMeRaw,
    extraHtml = "",
    isAcs,
  }) => {
    const pct = pctRaw == null || pctRaw === "" ? NaN : Number(pctRaw);
    const pctMe = pctMeRaw == null || pctMeRaw === "" ? NaN : Number(pctMeRaw);

    const pctLine = Number.isFinite(pct)
      ? `<div>${pctLabel}: ${pct.toFixed(1)}%</div>`
      : isAcs
        ? `<div>${pctLabel}: Not Available</div>`
        : "";
    const pctMeLine = Number.isFinite(pctMe)
      ? `<div>${pctMeLabel}: ±${pctMe.toFixed(1)}%</div>`
      : isAcs
        ? `<div>${pctMeLabel}: Not Available</div>`
        : "";
    const primaryMeLine = meDisplay != null ? `<div>${meLabel}: ${meDisplay}</div>` : "";

    tooltip
      .style("display", "inline")
      .html(
        `
        <div style="padding: 4px;">
          <div style="font-weight: bold;">${seriesLabel}</div>
          <div>${valueLabel}: ${valueDisplay}</div>
          ${primaryMeLine}
          ${pctLine}
          ${pctMeLine}
          ${extraHtml}
        </div>
      `,
      )
      .style("left", `${event.pageX + 10}px`)
      .style("top", `${event.pageY - 10}px`);
  };

  useEffect(() => {
    const loadXAxisLabel = async () => {
      if (typeof props.xAxis?.label === "function") {
        try {
          const label = await props.xAxis.label();
          setXAxisLabel(label);
        } catch (error) {
          console.error("Error loading xAxis label:", error);
          setXAxisLabel("");
        }
      } else {
        setXAxisLabel(props.xAxis.label || "");
      }
    };

    loadXAxisLabel();
  }, [props.xAxis]);

  useEffect(() => {
    // Create tooltip
    tooltipRef.current = d3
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

    // Create SVG
    svgRef.current = d3
      .select(chartRef.current)
      .append("svg")
      .attr("width", "100%")
      .attr("height", "100%")
      .attr("viewBox", `0 0 ${props.width || container.width} ${props.height || container.height}`);

    // Create chart group
    chartGroupRef.current = svgRef.current.append("g");

    return () => {
      if (tooltipRef.current) tooltipRef.current.remove();
      if (svgRef.current) svgRef.current.remove();
    };
  }, [props.height, props.width]);

  const renderChart = useCallback(() => {
    const chart = chartGroupRef.current;
    const tooltip = tooltipRef.current;
    const stack = stackRef.current;

    // Guard: ensure we have data
    if (!props.data || !Array.isArray(props.data) || props.data.length === 0) {
      renderBlankChart();
      return;
    }

    // All series are empty (e.g. every land-use type has a 0 count):
    // show the no-data message without drawing axes or bars.
    if (props.data.every((d) => !d.y)) {
      const noDataMessage = props.chart?.noDataMessage || "No data was found for this timeframe.";
      const chartWidth = props.width || container.width;
      const chartHeight = props.height || props.chart?.height || container.height;
      const width = chartWidth - defaultMargin.left - defaultMargin.right;
      const height = chartHeight - defaultMargin.top - defaultMargin.bottom;

      chart.selectAll("*").remove();
      if (svgRef.current) svgRef.current.selectAll(".axis-label").remove();
      if (legendContainerRef.current) {
        d3.select(legendContainerRef.current).selectAll("*").remove();
      }

      chart
        .append("text")
        .attr("class", "missing-data")
        .attr("x", width / 2)
        .attr("y", height / 2 - 12)
        .attr("dy", "12")
        .style("text-anchor", "middle")
        .text(noDataMessage);
      applyChartSvgTextTypography(svgRef.current);
      return;
    }

    // Measure data and calculate size and margins
    const horizontalLabelWrap =
      props.chart?.horizontalCategoryLabelWrap ??
      props.chart?.leftLabelMax ??
      LEFT_LABEL_MAX;
    const alwaysWrapHorizontalLabels = Boolean(props.chart?.alwaysWrapHorizontalCategoryLabels);

    const categoryLabelText = (d) =>
      (props.xAxis.format ? props.xAxis.format(d.x) : String(d.x));

    const maxLeftLabel = props.horizontal
      ? props.data.reduce((acc, d) => Math.max(acc, categoryLabelText(d).length), 0)
      : props.data.reduce((acc, d) => Math.max(acc, props.yAxis.format ? props.yAxis.format(d.y).length : String(d.y).length), 0);

    const maxWrappedLabelLine = props.horizontal
      ? props.data.reduce((acc, d) => {
          const lines = splitPhrase(categoryLabelText(d), horizontalLabelWrap);
          const longest = lines.reduce((lineMax, line) => Math.max(lineMax, line.length), 0);
          return Math.max(acc, longest);
        }, 0)
      : 0;

    const categoryCount = new Set(props.data.map((d) => d.x)).size;
    const clippedMaxLeftLabel =
      props.horizontal && !alwaysWrapHorizontalLabels && maxLeftLabel > LEFT_LABEL_MAX
        ? LEFT_LABEL_MAX
        : maxLeftLabel;
    const marginLabelChars = props.horizontal
      ? alwaysWrapHorizontalLabels
        ? maxWrappedLabelLine
        : clippedMaxLeftLabel
      : clippedMaxLeftLabel;
    const bonusLeftMargin = maxTextToMargin(marginLabelChars, 12);
    const rotateVerticalXTicks = !props.horizontal && categoryCount > 4;
    const rotateHorizontalXTicks = props.horizontal && Boolean(props.chart?.rotateHorizontalXTicks);

    let chartWidth = props.width || container.width;
    let chartHeight = props.height || props.chart?.height || container.height;

    const bottomAxisLabelText = props.horizontal ? props.yAxis.label : "";
    const bottomAxisLabelLines =
      props.horizontal && bottomAxisLabelText
        ? splitPhrase(bottomAxisLabelText, 34)
        : [];

    const isIntegerCountAxis = Boolean(props.yAxis?.integerTicks);
    const showBarEndLabels = props.horizontal && props.chart?.showBarEndLabels;
    const formatCountAxisValue = (value) => {
      const n = Number(value);
      if (!Number.isFinite(n)) return "0";
      if (props.yAxis?.format) return props.yAxis.format(n);
      return d3.format(",")(Math.round(n));
    };
    const formatBarEndLabel = (value) => {
      if (isIntegerCountAxis) return formatCountAxisValue(value);
      if (props.yAxis?.format) return props.yAxis.format(value);
      if (typeof value === "number" && value > 0 && value < 1) return d3.format(".1%")(value);
      return d3.format(",")(value);
    };

    let bonusRightMargin = 0;
    if (showBarEndLabels) {
      const totalsByX = props.data.reduce((acc, row) => {
        const y = Number(row.y);
        if (Number.isFinite(y)) acc[row.x] = (acc[row.x] || 0) + y;
        return acc;
      }, {});
      const maxLabelLen = Object.values(totalsByX).reduce(
        (acc, total) => Math.max(acc, String(formatBarEndLabel(total)).length),
        0,
      );
      bonusRightMargin = maxTextToMargin(maxLabelLen, 11) + 8;
    }

    const margin = Object.assign({}, defaultMargin, {
      left: defaultMargin.left + (bonusLeftMargin || 15),
      right: defaultMargin.right + bonusRightMargin,
      bottom: props.horizontal
        ? defaultMargin.bottom +
          12 +
          Math.max(0, bottomAxisLabelLines.length - 1) * 16 +
          (rotateHorizontalXTicks ? 35 : 0)
        : rotateVerticalXTicks
          ? defaultMargin.bottom + (categoryCount > 6 ? 55 : 35)
          : defaultMargin.bottom,
    });
    const width = chartWidth - margin.left - margin.right;
    let height = chartHeight - margin.top - margin.bottom;

    // Process data
    const keys = sortKeys(props.data);
    const colors = props.data.reduce((obj, d) => (d.color ? Object.assign(obj, { [d.z]: d.color }) : obj), {});

    colorRef.current = d3
      .scaleOrdinal()
      .range(Object.keys(colors).length ? keys.map((key) => colors[key]) : keys.length > primaryColors.length ? extendedColors : primaryColors)
      .domain(keys);

    stack.keys(keys);

    // Group data by x value
    const groupedData = props.data.reduce((acc, row) => {
      if (!acc[row.x]) {
        acc[row.x] = {
          totpop: row.totpop,
          totpop_me: row.totpop_me,
        };
      }
      acc[row.x][row.z] = row.y ?? 0;
      // Store margin of error if it exists
      if (row.me !== undefined) {
        acc[row.x][`${row.z}_me`] = row.me;
      }
      // Store percentage and its margin of error if present (for charts that provide them)
      if (row.pct !== undefined) {
        acc[row.x][`${row.z}_pct`] = row.pct;
      }
      if (row.pct_me !== undefined) {
        acc[row.x][`${row.z}_pct_me`] = row.pct_me;
      }
      // Store count and its margin of error per series when provided (e.g. Lack of Access to Internet by Income Level)
      if (row.count !== undefined) {
        acc[row.x][`${row.z}_count`] = row.count;
      }
      if (row.countMarginOfError !== undefined) {
        acc[row.x][`${row.z}_count_me`] = row.countMarginOfError;
      }
      return acc;
    }, {});

    // Convert to array format needed for d3
    const data = Object.entries(groupedData).map(([x, values]) => ({
      x,
      ...values,
    }));

    if (props.horizontal && props.xAxis.sort) {
      data.sort((a, b) => props.xAxis.sort(a.x, b.x));
    }

    const shouldWrapCategoryLabels =
      props.horizontal &&
      (alwaysWrapHorizontalLabels || clippedMaxLeftLabel === LEFT_LABEL_MAX);
    let maxCategoryLabelRows = 1;
    if (shouldWrapCategoryLabels) {
      maxCategoryLabelRows = props.data.reduce((acc, d) => {
        const rows = splitPhrase(categoryLabelText(d), horizontalLabelWrap);
        return Math.max(acc, rows.length || 1);
      }, 1);
    }
    const labelRowHeight = 15;
    const horizontalMinBarHeight = Math.max(
      props.chart?.horizontalMinBarHeight || 0,
      shouldWrapCategoryLabels ? maxCategoryLabelRows * labelRowHeight + 10 : 0,
    );
    if (props.horizontal && horizontalMinBarHeight && data.length) {
      const bandPadding = props.chart?.horizontalBandPadding ?? 0.5;
      const plotMin =
        data.length * horizontalMinBarHeight * (1 + bandPadding) + margin.top + margin.bottom;
      chartHeight = Math.max(chartHeight, plotMin);
      height = chartHeight - margin.top - margin.bottom;
      if (svgRef.current) {
        svgRef.current.attr("viewBox", `0 0 ${chartWidth} ${chartHeight}`);
      }
    }

    const stackedMax =
      d3.max([1, d3.max(stack(data).flat(1), (d) => d[1])]) || 1;

    // Create scales
    const xScale = props.horizontal
      ? d3
          .scaleLinear()
          .domain([0, stackedMax])
          .range([0, width])
      : d3
          .scaleBand()
          .domain(
            data
              .map((d) => d.x)
              .sort((a, b) => {
                // If both values can be parsed as numbers (e.g. years), sort numerically
                const numA = parseInt(a);
                const numB = parseInt(b);
                if (!isNaN(numA) && !isNaN(numB)) {
                  return numA - numB;
                }
                // Otherwise use the provided sort function or default string comparison
                return props.xAxis.sort ? props.xAxis.sort(a, b) : a > b ? 1 : -1;
              }),
          )
          .range([0, width])
          .paddingInner(0.2);

    const horizontalBandPadding = props.chart?.horizontalBandPadding ?? 0.5;

    const yScale = props.horizontal
      ? d3
          .scaleBand()
          .domain(data.map((d) => d.x))
          .range([0, height])
          .padding(horizontalBandPadding)
      : d3
          .scaleLinear()
          .domain([0, stackedMax])
          .range([height, 0]);

    // Calculate optimal bar width and alignment
    const [rangeMin, rangeMax] = [0, width];
    const columnWidth = data.length < 3 ? (rangeMax - rangeMin) / 3 : props.horizontal ? xScale(1) : xScale.bandwidth();

    const realignment = data.length < 3 ? (props.horizontal ? 0 : (xScale.bandwidth() - (rangeMax - rangeMin) / 3) / 2) : 0;

    // Clear existing content
    chart.selectAll("*").remove();
    svgRef.current.selectAll(".axis-label").remove();

    // Create chart group
    const g = chart.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const stackedBarPointer = (event, d) => {
        const rawValue = d.data[d.series];
        const value = rawValue === undefined || rawValue === null ? 0 : rawValue;
        const me = d.data[`${d.series}_me`];
        const totpop = d.data.totpop;
        const totpop_me = d.data.totpop_me;
        const isAcs = chartSourceIsAcs(props.chart);

        const isPercentChart = props.chart?.title === "Lack of Access to Internet by Income Level";
        
        // For Lack of Access to Internet by Income Level, values are already percentages (0-100 range), so format directly
        const formattedValue = typeof value === "number"
          ? isPercentChart
            ? `${value.toFixed(1)}%`
            : isIntegerCountAxis
              ? formatCountAxisValue(value)
              : value > 0 && value < 1
                ? `${(value * 100).toFixed(1)}%`
                : value % 1 === 0
                  ? d3.format(",")(value)
                  : d3.format(",.2f")(value)
          : isIntegerCountAxis
            ? "0"
            : value;
        
        const formattedME = typeof me === "number" ? 
          (isPercentChart 
            ? me.toFixed(1)  // Already a percentage, format with 1 decimal
            : me % 1 === 0 ? d3.format(",")(me) : d3.format(",.2f")(me)) 
          : null;
        const formattedTotpop = typeof totpop === "number" ? d3.format(",")(totpop) : null;
        const formattedTotpopME = typeof totpop_me === "number" ? d3.format(",")(totpop_me) : null;
        
        const valueDisplay = formattedValue;
        const meDisplay =
          formattedME === null
            ? isAcs
              ? "Not Available"
              : null
            : isPercentChart
              ? `±${formattedME}%`
              : `±${formattedME}`;

        const tooltipType = props.chart?.tooltip?.type;
        const showTotalsInTooltip = !!props.chart?.tooltip?.showTotals;
        const resolvedTooltipType =
          tooltipType ||
          (props.chart.title === "Educational Attainment by Race" || props.chart.title === "Race and Ethnicity"
            ? "countAndPercent"
            : props.chart.title === "Employment of Residents"
              ? "countAndPercent"
              : props.chart.title === "Housing Cost Burden" || props.chart.title === "Lack of Access to Internet by Income Level"
                ? "percentAndCount"
                : "default");

        if (resolvedTooltipType === "countAndPercent") {
          const totalPopulationLabel = isAcs ? "Total Population (estimate)" : "Total Population";
          const totalMeHtml =
            formattedTotpopME != null
              ? `<div>Margin of Error: ±${formattedTotpopME}</div>`
              : isAcs
                ? `<div>Margin of Error: Not Available</div>`
                : "";
          const extraHtml =
            (showTotalsInTooltip || props.chart.title === "Employment of Residents") && formattedTotpop
              ? `
                <div style="margin-top: 8px; border-top: 1px solid #ccc; padding-top: 8px;">
                  <div>${totalPopulationLabel}: ${formattedTotpop}</div>
                  ${totalMeHtml}
                </div>
              `
              : "";

          // Match Race and Ethnicity tooltip style: count + MOE and percent + percent MOE
          showPercentTooltip({
            event,
            tooltip,
            seriesLabel: d.series,
            valueLabel: isAcs ? "Estimate" : "Count",
            valueDisplay,
            meLabel: isAcs ? "Margin of Error (Estimate)" : "Margin of Error (Count)",
            meDisplay,
            pctLabel: "Percent (%)",
            pctMeLabel: "Margin of Error (Percent)",
            pctRaw: d.data[`${d.series}_pct`] ?? d.data.pct,
            pctMeRaw: d.data[`${d.series}_pct_me`] ?? d.data.pct_me,
            extraHtml,
            isAcs,
          });
        } else if (resolvedTooltipType === "percentAndCount") {
          // Percent + percent MOE primary value and count + count MOE secondary metrics.
          const pct = typeof value === "number" ? value : parseFloat(value);
          const pctMe = typeof me === "number" ? me : NaN;
          const pctDisplay = !isNaN(pct) ? `${pct.toFixed(1)}%` : isAcs ? "Not Available" : null;
          const pctMeLine = !isNaN(pctMe)
            ? `<div>Margin of Error (Percent): ±${pctMe.toFixed(1)}%</div>`
            : isAcs
              ? `<div>Margin of Error (Percent): Not Available</div>`
              : "";

          const seriesCount = d.data[`${d.series}_count`];
          const seriesCountMe = d.data[`${d.series}_count_me`];
          const formattedCount = typeof seriesCount === "number" ? d3.format(",")(seriesCount) : null;
          const formattedCountME =
            typeof seriesCountMe === "number"
              ? seriesCountMe % 1 === 0
                ? d3.format(",")(seriesCountMe)
                : d3.format(",.1f")(seriesCountMe)
              : null;
          const countLabel = isAcs ? "Estimate" : "Count";
          const countMeLabel = isAcs ? "Margin of Error (Estimate)" : "Margin of Error (Count)";
          const countMeLine =
            formattedCountME !== null
              ? `<div>${countMeLabel}: ±${formattedCountME}</div>`
              : isAcs
                ? `<div>${countMeLabel}: Not Available</div>`
                : "";

          tooltip
            .style("display", "inline")
            .html(
              `
            <div style="padding: 4px;">
              <div style="font-weight: bold;">${d.series}</div>
              ${pctDisplay != null ? `<div>Percent (%): ${pctDisplay}</div>` : ""}
              ${pctMeLine}
              ${
                formattedCount !== null
                  ? `<div style="margin-top: 4px;"><div>${countLabel}: ${formattedCount}</div>
                     ${countMeLine}</div>`
                  : ""
              }
            </div>
          `,
            )
            .style("left", `${event.pageX + 10}px`)
            .style("top", `${event.pageY - 10}px`);
        } else {
          const count = d.data.count;
          const countMe = d.data.countMarginOfError;
          const formattedCount = typeof count === "number" ? d3.format(",")(count) : null;
          const formattedCountME =
            typeof countMe === "number"
              ? countMe % 1 === 0
                ? d3.format(",")(countMe)
                : d3.format(",.1f")(countMe)
              : null;
          const valueIsPercent = typeof valueDisplay === "string" && valueDisplay.includes("%");
          const countOrEstimate = isAcs ? "Estimate" : "Count";
          const valueLabel = valueIsPercent ? "Percent (%)" : countOrEstimate;
          const meLabel = valueIsPercent
            ? "Margin of Error (Percent)"
            : isAcs
              ? "Margin of Error (Estimate)"
              : "Margin of Error (Count)";
          const primaryMeLine = meDisplay != null ? `<div>${meLabel}: ${meDisplay}</div>` : "";
          const countMeLabel = isAcs ? "Margin of Error (Estimate)" : "Margin of Error (Count)";
          const countMeLine =
            formattedCountME !== null
              ? `<div>${countMeLabel}: ±${formattedCountME}</div>`
              : isAcs
                ? `<div>${countMeLabel}: Not Available</div>`
                : "";
          const totalPopulationLabel = isAcs ? "Total Population (estimate)" : "Total Population";
          const totalMeLine =
            formattedTotpopME != null
              ? `<div>Total Margin of Error: ±${formattedTotpopME}</div>`
              : isAcs
                ? `<div>Total Margin of Error: Not Available</div>`
                : "";

          tooltip
            .style("display", "inline")
            .html(
              `
            <div style="padding: 4px;">
              <div style="font-weight: bold;">${d.series}</div>
              <div>${valueLabel}: ${valueDisplay}</div>
              ${primaryMeLine}
              ${
                formattedCount !== null
                  ? `<div style="margin-top: 4px;"><div>${countOrEstimate}: ${formattedCount}</div>
                     ${countMeLine}</div>`
                  : ""
              }
              ${
                formattedTotpop
                  ? `
                <div style="margin-top: 8px; border-top: 1px solid #ccc; padding-top: 8px;">
                  <div>${totalPopulationLabel}: ${formattedTotpop}</div>
                  ${totalMeLine}
                </div>
              `
                  : ""
              }
            </div>
          `,
            )
            .style("left", `${event.pageX + 10}px`)
            .style("top", `${event.pageY - 10}px`);
        }
    };

    const stackedBarMove = (event) => {
      tooltip.style("left", `${event.pageX + 10}px`).style("top", `${event.pageY - 10}px`);
    };

    const stackedBarLeave = () => {
      tooltip.style("display", "none");
    };

    // Add bars (visible + transparent hit target so tiny segments stay easy to hover)
    const layers = g
      .selectAll("g.layer")
      .data(stack(data))
      .join("g")
      .attr("class", "layer")
      .attr("fill", (d) => colorRef.current(d.key));

    layers.each(function (layerRows) {
      const layerG = d3.select(this);
      const cells = layerRows.map((item) => ({ ...item, series: layerRows.key }));

      layerG
        .selectAll("rect.bar-visible")
        .data(cells)
        .join("rect")
        .attr("class", "bar-visible")
        .attr("pointer-events", "none")
        .attr("x", (d) => {
          if (props.horizontal) {
            return xScale(d[0]);
          }
          return xScale(d.data.x) + realignment;
        })
        .attr("y", (d) => (props.horizontal ? yScale(d.data.x) : isNaN(yScale(d[1])) ? yScale(0) : yScale(d[1])))
        .attr("height", (d) =>
          props.horizontal ? yScale.bandwidth() : isNaN(yScale(d[0]) - yScale(d[1])) ? 0 : Math.max(0, yScale(d[0]) - yScale(d[1])),
        )
        .attr("width", (d) => {
          if (props.horizontal) {
            return Math.max(0, xScale(d[1]) - xScale(d[0]));
          }
          return columnWidth;
        });

      layerG
        .selectAll("rect.bar-hit")
        .data(cells)
        .join("rect")
        .attr("class", "bar-hit")
        .attr("fill", "transparent")
        .attr("pointer-events", "all")
        .style("cursor", "default")
        .attr("x", (d) => {
          if (props.horizontal) {
            const xL = xScale(d[0]);
            const xR = xScale(d[1]);
            const visualW = Math.max(0, xR - xL);
            const hitW = Math.max(visualW, MIN_BAR_POINTER_TARGET);
            return xR - hitW;
          }
          return xScale(d.data.x) + realignment;
        })
        .attr("y", (d) => {
          if (props.horizontal) {
            const band = yScale.bandwidth();
            const hitBand = Math.max(band, MIN_BAR_POINTER_TARGET);
            const y0 = yScale(d.data.x);
            return y0 + (band - hitBand) / 2;
          }
          const yTop = isNaN(yScale(d[1])) ? yScale(0) : yScale(d[1]);
          const yBottom = isNaN(yScale(d[0])) ? yScale(0) : yScale(d[0]);
          const visualH = Math.max(0, yBottom - yTop);
          const hitH = Math.max(visualH, MIN_BAR_POINTER_TARGET);
          return yBottom - hitH;
        })
        .attr("height", (d) => {
          if (props.horizontal) {
            return Math.max(yScale.bandwidth(), MIN_BAR_POINTER_TARGET);
          }
          const yTop = isNaN(yScale(d[1])) ? yScale(0) : yScale(d[1]);
          const yBottom = isNaN(yScale(d[0])) ? yScale(0) : yScale(d[0]);
          const visualH = Math.max(0, yBottom - yTop);
          return Math.max(visualH, MIN_BAR_POINTER_TARGET);
        })
        .attr("width", (d) => {
          if (props.horizontal) {
            const xL = xScale(d[0]);
            const xR = xScale(d[1]);
            const visualW = Math.max(0, xR - xL);
            return Math.max(visualW, MIN_BAR_POINTER_TARGET);
          }
          return columnWidth;
        })
        .on("mouseover", stackedBarPointer)
        .on("mousemove", stackedBarMove)
        .on("mouseout", stackedBarLeave);
    });

    if (showBarEndLabels) {
      const barTotal = (row) => keys.reduce((sum, key) => sum + (Number(row[key]) || 0), 0);

      g.selectAll("text.bar-end-label")
        .data(data)
        .join("text")
        .attr("class", "bar-end-label")
        .attr("x", (d) => xScale(barTotal(d)) + 4)
        .attr("y", (d) => yScale(d.x) + yScale.bandwidth() / 2)
        .attr("dy", "0.35em")
        .attr("text-anchor", "start")
        .attr("font-size", "11px")
        .attr("fill", "#333")
        .attr("pointer-events", "none")
        .text((d) => formatBarEndLabel(barTotal(d)));
    }

    // Add axes with proper formatting
    const valueTickFormat =
      props.yAxis?.format ||
      (isIntegerCountAxis ? (d) => formatCountAxisValue(d) : null) ||
      props.xAxis?.format ||
      ((d) => (d > 0 && d <= 1 ? d3.format(".0%")(d) : d));

    const xAxisBottom = props.horizontal
      ? d3.axisBottom(xScale).tickFormat(valueTickFormat)
      : d3.axisBottom(xScale).tickFormat(props.xAxis.format);

    if (props.horizontal && props.yAxis?.integerTicks) {
      xAxisBottom.tickValues(integerAxisTickValues(stackedMax));
    } else if (props.horizontal) {
      xAxisBottom.ticks(Math.max(3, Math.min(8, Math.floor(width / 55))));
    }

    const xAxis = xAxisBottom;

    const yAxis = props.horizontal
      ? d3.axisLeft(yScale)
      : d3.axisLeft(yScale).tickFormat(
          props.yAxis.format || ((d) => (d <= 1 ? d3.format(".0%")(d) : d)),
        );

    if (!props.horizontal && props.yAxis?.integerTicks) {
      yAxis.tickValues(integerAxisTickValues(stackedMax)).tickFormat(valueTickFormat);
    }

    // Add axes
    const xAxisG = g.append("g").attr("class", "axis axis-x").attr("transform", `translate(0,${height})`).call(xAxis.tickSize(0));

    if (rotateVerticalXTicks || rotateHorizontalXTicks) {
      xAxisG.selectAll("text").attr("transform", "translate(7, 0) rotate(45)").style("text-anchor", "start");
    }

    const yAxisG = g.append("g").attr("class", "axis axis-y").call(yAxis.tickSize(0));
    if (shouldWrapCategoryLabels) {
      yAxisG.selectAll("text").each(function () {
        const text = d3.select(this);
        const rows = splitPhrase(text.text(), horizontalLabelWrap);
        if (!rows || rows.length <= 1) return;
        text.text(null);
        rows.forEach((row, i) => {
          text
            .append("tspan")
            .text(row)
            .attr("x", -10)
            .attr("y", (i - rows.length / 2) * 15)
            .attr("dy", "1em");
        });
      });
    }

    // Add axis labels with adjusted positioning
    const svg = d3.select(chartRef.current).select("svg");
    const yAxisLabelText = props.horizontal ? xAxisLabel : props.yAxis.label;
    const yAxisLabelY = props.horizontal ? margin.top + 8 : 0;
    svg
      .append("text")
      .attr("class", "axis-label y-axis-label")
      .attr("x", height / -2)
      .attr("y", yAxisLabelY)
      .attr("transform", "rotate(-90)")
      .attr("dy", "1em")
      .attr("font-size", "12px")
      .attr("font-weight", 700)
      .style("text-anchor", "middle")
      .text(yAxisLabelText);

    const xAxisLabelText = props.horizontal ? props.yAxis.label : xAxisLabel;
    const xAxisLabelY = props.horizontal
      ? margin.top + height + 32 + Math.max(0, bottomAxisLabelLines.length - 1) * 8 + (rotateHorizontalXTicks ? 18 : 0)
      : height + margin.top + (rotateVerticalXTicks ? 58 : 45);
    const xAxisLabelNode = svg
      .append("text")
      .attr("class", "axis-label x-axis-label")
      .attr("x", width / 2 + margin.left)
      .attr("y", Math.min(chartHeight - 6, xAxisLabelY))
      .attr("font-size", "12px")
      .attr("font-weight", 700)
      .style("text-anchor", "middle");

    if (props.horizontal && bottomAxisLabelLines.length > 1) {
      bottomAxisLabelLines.forEach((line, index) => {
        xAxisLabelNode
          .append("tspan")
          .attr("x", width / 2 + margin.left)
          .attr("dy", index === 0 ? 0 : "1.2em")
          .text(line);
      });
    } else {
      xAxisLabelNode.text(xAxisLabelText);
    }

    // Add legend
    if (legendContainerRef.current && !props.chart?.hideLegend) {
      const legend = d3.select(legendContainerRef.current);
      legend.selectAll("*").remove();
      drawLegend(legend, colorRef.current, keys);
    } else if (legendContainerRef.current) {
      d3.select(legendContainerRef.current).selectAll("*").remove();
    }

    applyChartSvgTextTypography(svgRef.current);
  }, [props.chart, props.horizontal, props.data, props.height, props.width, props.wrapLeftLabel, props.xAxis, props.yAxis, xAxisLabel]);

  const renderBlankChart = () => {
    const chart = chartGroupRef.current;
    const chartWidth = props.width || container.width;
    const chartHeight = props.height || container.height;
    const width = chartWidth - defaultMargin.left - defaultMargin.right;
    const height = chartHeight - defaultMargin.top - defaultMargin.bottom;

    chart.selectAll("*").remove();

    chart
      .append("text")
      .attr("class", "missing-data")
      .attr("x", width / 2)
      .attr("y", height / 2 - 12)
      .attr("dy", "12")
      .style("text-anchor", "middle")
      .text("Data not available.");
  };

  useEffect(() => {
    if (!svgRef.current) return;

    const hasDataToRender = props.data && Array.isArray(props.data) && props.data.length > 0;

    if (hasDataToRender) {
      renderChart();
    } else {
      renderBlankChart();
    }
  }, [props.data, props.hasData, props.horizontal, renderChart]);

  return (
    <div className={`component chart StackedBarChart${props.horizontal ? " StackedBarChart--horizontal" : ""}`}>
      <div className="svg-wrapper">
        <div ref={chartRef} className="chart-container" />
      </div>
      {props.chart?.hideLegend ? null : <div ref={legendContainerRef} className="legend" />}
    </div>
  );
};

StackedBarChart.propTypes = {
  xAxis: PropTypes.shape({
    label: PropTypes.oneOfType([PropTypes.string, PropTypes.func]).isRequired,
    format: PropTypes.func,
  }).isRequired,
  yAxis: PropTypes.shape({
    label: PropTypes.string.isRequired,
    format: PropTypes.func,
  }).isRequired,
  data: PropTypes.arrayOf(
    PropTypes.shape({
      x: PropTypes.string.isRequired,
      y: PropTypes.number,
      z: PropTypes.string.isRequired,
      color: PropTypes.string,
      order: PropTypes.number,
    }),
  ).isRequired,
  horizontal: PropTypes.bool,
  hasData: PropTypes.bool,
  wrapLeftLabel: PropTypes.bool,
  width: PropTypes.number,
  height: PropTypes.number,
  isSubregion: PropTypes.bool,
  isRPAregion: PropTypes.bool,
  chart: PropTypes.shape({
    methodology: PropTypes.string,
    groupBy: PropTypes.string,
    hideLegend: PropTypes.bool,
    alwaysWrapHorizontalCategoryLabels: PropTypes.bool,
    horizontalCategoryLabelWrap: PropTypes.number,
  }),
};

export default StackedBarChart;
