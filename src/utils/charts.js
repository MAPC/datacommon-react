/** Minimum bar thickness in SVG user units for pointer targets (invisible overlay). */
export const MIN_BAR_POINTER_TARGET = 14;

/** Matches `chart.scss` `$font_family-primary` — must be on SVG text for PNG export (no stylesheet). */
export const CHART_SVG_FONT_FAMILY = '"skolar-sans-latin", Helvetica, sans-serif';

export function applyChartSvgTextTypography(svgSelection) {
  if (!svgSelection) return;
  svgSelection.attr("font-family", CHART_SVG_FONT_FAMILY);
  svgSelection.selectAll("text").attr("font-family", CHART_SVG_FONT_FAMILY);
  svgSelection.selectAll("tspan").attr("font-family", CHART_SVG_FONT_FAMILY);
  svgSelection.selectAll("text.axis-label").attr("font-weight", 700);
}

export function maxToMargin(maxValue) {
  if (!maxValue) { return 0; }
  const zeros = Math.floor(Math.log10(maxValue)) + 1;
  const fromZeros = zeros * 6;
  const fromCommas = Math.floor(Math.max(0, zeros - 1) / 3) * 5;
  return fromZeros + fromCommas;
}

export function maxTextToMargin(maxLength, fontSize) {
  if (!maxLength) { return 0; }
  return maxLength * fontSize * 0.56;
}

export function splitPhrase(phrase, charPerLine) {
  if (!phrase) { return []; }

  const words = phrase.split(' ');
  const rows = [];
  let count = 0;
  let rowBuffer = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (count + word.length < charPerLine) {
      count += word.length;
      rowBuffer.push(word);
    } else {
      count = 0;
      rows.push(rowBuffer.join(' '));
      rowBuffer = [word];
    }
  }
  if (rowBuffer.length) {
    rows.push(rowBuffer.join(' '));
  }
  return rows;
}

const addLegendColumn = (legend, color, keysInColumn, formatter, dashedKeys) => {
  const circleKeys = dashedKeys ? keysInColumn.filter(k => !dashedKeys.includes(k)) : keysInColumn;
  const dashKeys = dashedKeys ? keysInColumn.filter(k => dashedKeys.includes(k)) : [];

  const li = legend.append('ul')
    .selectAll('li')
    .data(circleKeys)
    .enter()
    .append('li');
  li.append('svg')
    .attr('height', '1em')
    .attr('width', '1em')
    .attr('class', 'color-patch')
    .append('circle')
    .attr('cx', '0.5em')
    .attr('cy', '0.5em')
    .attr('r', '0.5em')
    .attr('height', '1em')
    .attr('width', '1em')
    .attr('fill', d => color(d));
    // .style('background', d => color(d));
  li.append('span')
    .attr('class', 'label')
    .text(d => formatter ? formatter(d) : d);

  if (dashKeys.length > 0) {
    dashKeys.forEach(key => {
      const dashedLi = legend.selectAll('ul')
        .data(key)
        .append('li');
      dashedLi.append('svg')
        .attr('height', '1em')
        .attr('width', '1em')
        .attr('class', 'color-patch')
        .append('line')
        .attr("x1", 0)
        .attr("x2", 40)
        .attr("y1", 5)
        .attr("y2", 5)
        .style("stroke-dasharray","5,2")
        .style("stroke-width", 3)
        .style("stroke", d => color(key));
      dashedLi.append('span')
        .attr('class', 'label')
        .text(key);
    });
  }
};

export function drawLegend(legend, color, keys, formatter, dashedKeys) {
  if (keys.length > 6) {
    legend.attr('class', 'legend two-column');
    addLegendColumn(legend, color, keys.slice(0, Math.round(keys.length / 2)), formatter, dashedKeys);
    addLegendColumn(legend, color, keys.slice(Math.round(keys.length / 2)), formatter, dashedKeys);
  } else {
    addLegendColumn(legend, color, keys, formatter, dashedKeys);
  }
}

export function sortKeys(values) {
  const sortedDups = values
    .map(d => ({ z: d.z, order: d.order }))
    .sort((a, b) => {
      const aVal = a.order == undefined ? a.label : a.order;
      const bVal = b.order == undefined ? b.label : b.order;
      return (aVal > bVal) ? 1 : ((aVal < bVal) ? -1 : 0);
    })
    .map(d => d.z);
  return [...(new Set(sortedDups))];
}

export function fieldValue(row, column) {
  if (!row || column == null) return undefined;
  if (Object.prototype.hasOwnProperty.call(row, column)) return row[column];
  const want = String(column).toLowerCase();
  const hit = Object.keys(row).find((key) => key.toLowerCase() === want);
  return hit != null ? row[hit] : undefined;
}

export function splitDelimitedValues(value, delimiter = ";") {
  if (value == null || value === "") return [];
  return String(value)
    .split(delimiter)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Count rows by a field. Multi-value cells (semicolon lists) increment each value. */
export function countByField(rows, field, { delimiter = ";", unknownLabel = "Unknown", maxBars } = {}) {
  const counts = new Map();
  (rows || []).forEach((row) => {
    const parts = splitDelimitedValues(fieldValue(row, field), delimiter);
    const values = parts.length ? parts : [unknownLabel];
    values.forEach((value) => {
      counts.set(value, (counts.get(value) || 0) + 1);
    });
  });

  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (!maxBars || sorted.length <= maxBars) return sorted;

  const head = sorted.slice(0, maxBars);
  const otherCount = sorted.slice(maxBars).reduce((sum, [, n]) => sum + n, 0);
  if (otherCount > 0) head.push(["Other", otherCount]);
  return head;
}

/** Preserve transformer `xOrder` when GroupedBarChart sorts x-axis categories. */
export function xAxisWithCountOrder(xAxis, data) {
  const xRank = {};
  (data || []).forEach((d) => {
    if (d.xOrder != null && xRank[d.x] == null) xRank[d.x] = d.xOrder;
  });
  if (!Object.keys(xRank).length) return xAxis || { label: "" };
  return {
    ...(xAxis || { label: "" }),
    sort: (a, b) => (xRank[a] ?? 0) - (xRank[b] ?? 0),
  };
}
