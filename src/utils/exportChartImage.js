import { CHART_SVG_FONT_FAMILY } from './charts';

/**
 * PNG export loads the chart as a standalone SVG (no page CSS). Copy computed text styles from the live chart.
 */
const inlineClonedSvgTextStyles = (sourceSvg, clonedSvg) => {
  if (!sourceSvg || !clonedSvg) return;

  const sourceNodes = sourceSvg.querySelectorAll('text, tspan');
  const cloneNodes = clonedSvg.querySelectorAll('text, tspan');
  const count = Math.min(sourceNodes.length, cloneNodes.length);

  for (let i = 0; i < count; i++) {
    const cs = window.getComputedStyle(sourceNodes[i]);
    if (cs.fontFamily) {
      cloneNodes[i].setAttribute('font-family', cs.fontFamily);
    }
    if (cs.fontSize) {
      cloneNodes[i].setAttribute('font-size', cs.fontSize);
    }
    if (cs.fontWeight) {
      cloneNodes[i].setAttribute('font-weight', cs.fontWeight);
    }
    const fill = cs.fill;
    if (fill && fill !== 'none' && fill !== 'rgba(0, 0, 0, 0)') {
      cloneNodes[i].setAttribute('fill', fill);
    }
  }

  clonedSvg.setAttribute('font-family', CHART_SVG_FONT_FAMILY);
};

/**
 * Renders a community profile chart wrapper (chart + legend + metadata) to a PNG blob.
 */
const wrapText = (textContent, maxWidth) => {
  const words = textContent.split(' ');
  const lines = [];
  let currentLine = '';
  
  words.forEach(word => {
    const testLine = currentLine ? currentLine + ' ' + word : word;
    const testWidth = testLine.length * 6;
    
    if (testWidth > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  });
  
  if (currentLine) {
    lines.push(currentLine);
  }
  
  return lines;
};

const estimateMetadataExportHeight = (metadata, contentWidth) => {
  if (!metadata) return 0;
  const maxTextWidth = Math.max(120, contentWidth - 20);
  let height = 20;

  const sourceTimeframe = metadata.querySelector('.source-timeframe');
  if (sourceTimeframe?.querySelector('.source')) height += 16;
  if (sourceTimeframe?.querySelector('.timeframe')) height += 16;

  const methodology = metadata.querySelector('.methodology');
  if (methodology?.textContent?.trim()) {
    height += wrapText(methodology.textContent.trim(), maxTextWidth).length * 12 + 6;
  }

  const link = metadata.querySelector('.link');
  if (link?.textContent?.trim()) {
    height += wrapText(link.textContent.trim(), maxTextWidth).length * 12 + 4;
  }

  return height;
};

const findProfileMetricPanel = (chartWrapper) =>
  chartWrapper.querySelector('.CulturalEntertainmentParcelsMetricChart .profile-metric__panel')
  || chartWrapper.querySelector('.ProfileMetricChart .profile-metric__panel')
  || chartWrapper.querySelector('.profile-metric__panel');

const pickExportFontFamily = (computedFontFamily) => {
  const raw = computedFontFamily || CHART_SVG_FONT_FAMILY;
  if (/skolar/i.test(raw)) return CHART_SVG_FONT_FAMILY;
  return raw;
};

const pickExportFill = (color) => {
  if (!color || color === 'rgba(0, 0, 0, 0)' || color === 'transparent') return '#1e293b';
  return color;
};

const applyComputedTextStyle = (textNode, cs) => {
  textNode.setAttribute('font-family', pickExportFontFamily(cs.fontFamily));
  textNode.setAttribute('font-size', cs.fontSize);
  textNode.setAttribute('font-weight', cs.fontWeight);
  textNode.setAttribute('font-style', cs.fontStyle);
  textNode.setAttribute('fill', pickExportFill(cs.color));
  if (cs.letterSpacing && cs.letterSpacing !== 'normal') {
    textNode.setAttribute('letter-spacing', cs.letterSpacing);
  }
};

const profileMetricBlockTop = (element, panel) => {
  const panelRect = panel.getBoundingClientRect();
  const elRect = element.getBoundingClientRect();
  if (panelRect.height > 0 && elRect.height >= 0) {
    return elRect.top - panelRect.top;
  }
  let offset = 0;
  let node = element;
  while (node && node !== panel) {
    offset += node.offsetTop || 0;
    node = node.offsetParent;
    if (node && !panel.contains(node)) break;
  }
  return offset;
};

const profileMetricTextBaseline = (element, panel) => {
  const cs = window.getComputedStyle(element);
  const fontSize = parseFloat(cs.fontSize) || 15;
  return profileMetricBlockTop(element, panel) + fontSize * 0.88;
};

const profileMetricTextX = (element, panel, fallbackX) => {
  const panelRect = panel.getBoundingClientRect();
  const elRect = element.getBoundingClientRect();
  if (panelRect.width > 0) {
    return elRect.left - panelRect.left;
  }
  return fallbackX;
};

const profileMetricElementLines = (element, innerW) => {
  const text = element?.textContent?.trim();
  if (!text) return [];
  const cs = window.getComputedStyle(element);
  const fontSize = parseFloat(cs.fontSize) || 15;
  const lineHeight = parseFloat(cs.lineHeight) || fontSize * 1.4;
  const isMultiline = element.clientHeight > lineHeight * 1.45;
  if (!isMultiline) return [text];
  return wrapText(text, wrapWidthForFont(innerW, cs.fontSize));
};

const buildCanvasFont = (cs) => {
  const style = cs.fontStyle && cs.fontStyle !== 'normal' ? `${cs.fontStyle} ` : '';
  const weight = cs.fontWeight || '500';
  const size = cs.fontSize || '12px';
  const family = pickExportFontFamily(cs.fontFamily);
  return `${style}${weight} ${size} ${family}`;
};

const wrapTextWithCanvas = (textContent, maxWidth, cs) => {
  if (!textContent || maxWidth <= 0) return [];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return wrapText(textContent, wrapWidthForFont(maxWidth, cs.fontSize));
  }
  ctx.font = buildCanvasFont(cs);
  const words = textContent.split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  words.forEach((word) => {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  });
  if (current) lines.push(current);
  return lines.length ? lines : [textContent];
};

const profileMetricGridCardLabelLines = (labelEl, innerW) => {
  const text = labelEl?.textContent?.trim();
  if (!text) return [];
  const cs = window.getComputedStyle(labelEl);
  const wrapWidth = Math.max(40, labelEl.clientWidth || innerW);
  return wrapTextWithCanvas(text, wrapWidth, cs);
};

const wrapWidthForFont = (maxWidth, fontSize) => {
  const px = parseFloat(fontSize) || 15;
  const charWidth = Math.max(5.5, px * 0.52);
  return Math.max(40, Math.floor(maxWidth / charWidth));
};

const appendStyledText = (svg, ns, {
  x,
  startY,
  lines,
  styleEl,
  lineHeightPx,
}) => {
  if (!lines.length || !styleEl) return startY;
  const cs = window.getComputedStyle(styleEl);
  const lineHeight = lineHeightPx || parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
  let y = startY;
  lines.forEach((line) => {
    const t = document.createElementNS(ns, 'text');
    t.setAttribute('x', String(x));
    t.setAttribute('y', String(y));
    applyComputedTextStyle(t, cs);
    t.textContent = line;
    svg.appendChild(t);
    y += lineHeight;
  });
  return y;
};

const appendProfileMetricPanelToGroup = (parent, ns, panel) => {
  const panelRect = panel.getBoundingClientRect();
  const cardW = Math.ceil(panelRect.width) || panel.offsetWidth || 120;
  const cardH = Math.ceil(Math.max(panel.offsetHeight, panel.scrollHeight, panelRect.height));
  const isGridCard = panel.classList.contains('profile-metric__panel--grid-card');

  const panelCs = window.getComputedStyle(panel);
  const padL = parseFloat(panelCs.paddingLeft) || 24;
  const innerW = Math.max(80, cardW - padL - (parseFloat(panelCs.paddingRight) || 24));
  const borderRadius = parseFloat(panelCs.borderTopLeftRadius) || 12;

  const bg = document.createElementNS(ns, 'rect');
  bg.setAttribute('width', String(cardW));
  bg.setAttribute('height', String(cardH));
  bg.setAttribute('rx', String(borderRadius));
  bg.setAttribute('fill', pickExportFill(panelCs.backgroundColor));
  bg.setAttribute('stroke', panelCs.borderColor || '#e2e8f0');
  bg.setAttribute('stroke-width', panelCs.borderWidth || '1');
  parent.appendChild(bg);

  const labelEl = panel.querySelector('.profile-metric__label');
  const subtitleEl = panel.querySelector('.profile-metric__context--subtitle');
  const valueMainEl = panel.querySelector('.profile-metric__value-main');
  const valueSuffixEl = panel.querySelector('.profile-metric__value-suffix');
  const simpleValueEl = panel.querySelector('.profile-metric__value:not(.profile-metric__value--with-suffix)');
  const secondaryEl = panel.querySelector(
    '.profile-metric__body > .profile-metric__context:not(.profile-metric__context--subtitle)',
  );
  const emptyEl = panel.querySelector('.profile-metric__empty');

  const valueRowEl = panel.querySelector('.profile-metric__value--with-suffix');
  const valueRowBaseline = valueRowEl
    ? profileMetricTextBaseline(valueMainEl || valueRowEl, panel)
    : null;

  let labelInkBottom = 0;
  if (labelEl?.textContent?.trim()) {
    const labelLines = isGridCard
      ? profileMetricGridCardLabelLines(labelEl, innerW)
      : profileMetricElementLines(labelEl, innerW);
    labelInkBottom = appendStyledText(parent, ns, {
      x: profileMetricTextX(labelEl, panel, padL),
      startY: profileMetricTextBaseline(labelEl, panel),
      lines: labelLines,
      styleEl: labelEl,
    });
  }

  if (subtitleEl?.textContent?.trim()) {
    appendStyledText(parent, ns, {
      x: profileMetricTextX(subtitleEl, panel, padL),
      startY: profileMetricTextBaseline(subtitleEl, panel),
      lines: profileMetricElementLines(subtitleEl, innerW),
      styleEl: subtitleEl,
    });
  }

  if (valueMainEl?.textContent?.trim()) {
    const mainText = document.createElementNS(ns, 'text');
    const mainCs = window.getComputedStyle(valueMainEl);
    mainText.setAttribute('x', String(profileMetricTextX(valueMainEl, panel, padL)));
    mainText.setAttribute('y', String(valueRowBaseline ?? profileMetricTextBaseline(valueMainEl, panel)));
    applyComputedTextStyle(mainText, mainCs);
    mainText.textContent = valueMainEl.textContent.trim();
    parent.appendChild(mainText);
  }

  if (valueSuffixEl?.textContent?.trim()) {
    const suffixText = document.createElementNS(ns, 'text');
    suffixText.setAttribute('x', String(profileMetricTextX(valueSuffixEl, panel, padL)));
    suffixText.setAttribute('y', String(valueRowBaseline ?? profileMetricTextBaseline(valueSuffixEl, panel)));
    applyComputedTextStyle(suffixText, window.getComputedStyle(valueSuffixEl));
    suffixText.textContent = valueSuffixEl.textContent.trim();
    parent.appendChild(suffixText);
  }

  if (simpleValueEl?.textContent?.trim()) {
    const valueText = simpleValueEl.textContent.trim();
    const valueCs = window.getComputedStyle(simpleValueEl);
    const measuredValueY = profileMetricTextBaseline(simpleValueEl, panel);
    const valueFontSize = parseFloat(valueCs.fontSize) || 16;
    const valueY = isGridCard && labelInkBottom > 0
      ? Math.max(measuredValueY, labelInkBottom + Math.max(4, valueFontSize * 0.2))
      : measuredValueY;
    const valueTextEl = document.createElementNS(ns, 'text');
    valueTextEl.setAttribute('x', String(profileMetricTextX(simpleValueEl, panel, padL)));
    valueTextEl.setAttribute('y', String(valueY));
    applyComputedTextStyle(valueTextEl, valueCs);
    valueTextEl.textContent = valueText;
    parent.appendChild(valueTextEl);
  }

  panel.querySelectorAll('.profile-metric__breakdown-item').forEach((item) => {
    const labelTextEl = item.querySelector('.profile-metric__breakdown-label-text');
    const descriptionEl = item.querySelector('.profile-metric__breakdown-description');
    const valueEl = item.querySelector('.profile-metric__breakdown-value');
    if (labelTextEl?.textContent?.trim()) {
      appendStyledText(parent, ns, {
        x: profileMetricTextX(labelTextEl, panel, padL),
        startY: profileMetricTextBaseline(labelTextEl, panel),
        lines: profileMetricElementLines(labelTextEl, labelTextEl.clientWidth || innerW),
        styleEl: labelTextEl,
      });
    }
    if (descriptionEl?.textContent?.trim()) {
      appendStyledText(parent, ns, {
        x: profileMetricTextX(descriptionEl, panel, padL),
        startY: profileMetricTextBaseline(descriptionEl, panel),
        lines: profileMetricElementLines(descriptionEl, descriptionEl.clientWidth || innerW),
        styleEl: descriptionEl,
      });
    }
    if (valueEl?.textContent?.trim()) {
      const breakdownValue = document.createElementNS(ns, 'text');
      breakdownValue.setAttribute('x', String(profileMetricTextX(valueEl, panel, padL)));
      breakdownValue.setAttribute('y', String(profileMetricTextBaseline(valueEl, panel)));
      applyComputedTextStyle(breakdownValue, window.getComputedStyle(valueEl));
      breakdownValue.textContent = valueEl.textContent.trim();
      parent.appendChild(breakdownValue);
    }
  });

  const breakdownNoteEl = panel.querySelector('.profile-metric__breakdown-note');
  if (breakdownNoteEl?.textContent?.trim()) {
    appendStyledText(parent, ns, {
      x: profileMetricTextX(breakdownNoteEl, panel, padL),
      startY: profileMetricTextBaseline(breakdownNoteEl, panel),
      lines: profileMetricElementLines(breakdownNoteEl, breakdownNoteEl.clientWidth || innerW),
      styleEl: breakdownNoteEl,
    });
  }

  if (secondaryEl?.textContent?.trim()) {
    appendStyledText(parent, ns, {
      x: profileMetricTextX(secondaryEl, panel, padL),
      startY: profileMetricTextBaseline(secondaryEl, panel),
      lines: profileMetricElementLines(secondaryEl, innerW),
      styleEl: secondaryEl,
    });
  }

  if (
    emptyEl?.textContent?.trim()
    && !valueMainEl?.textContent?.trim()
    && !simpleValueEl?.textContent?.trim()
  ) {
    appendStyledText(parent, ns, {
      x: profileMetricTextX(emptyEl, panel, padL),
      startY: profileMetricTextBaseline(emptyEl, panel),
      lines: profileMetricElementLines(emptyEl, innerW),
      styleEl: emptyEl,
    });
  }
};

const buildProfileMetricGridChartSvg = (chartWrapper) => {
  const ns = 'http://www.w3.org/2000/svg';
  const gridEl = chartWrapper.querySelector('.profile-metric-grid');
  const panels = gridEl ? [...gridEl.querySelectorAll('.profile-metric__panel')] : [];

  if (!gridEl || !panels.length) {
    return buildProfileMetricChartSvg(chartWrapper);
  }

  gridEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });

  const gridRect = gridEl.getBoundingClientRect();
  const cardW = Math.ceil(gridRect.width) || gridEl.offsetWidth || chartWrapper.clientWidth;
  const cardH = Math.ceil(Math.max(gridEl.offsetHeight, gridEl.scrollHeight, gridRect.height));

  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', String(cardW));
  svg.setAttribute('height', String(cardH));
  svg.setAttribute('viewBox', `0 0 ${cardW} ${cardH}`);
  svg.setAttribute('font-family', CHART_SVG_FONT_FAMILY);

  panels.forEach((panel) => {
    const panelRect = panel.getBoundingClientRect();
    const offsetX = Math.max(0, panelRect.left - gridRect.left);
    const offsetY = Math.max(0, panelRect.top - gridRect.top);
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('transform', `translate(${offsetX}, ${offsetY})`);
    appendProfileMetricPanelToGroup(g, ns, panel);
    svg.appendChild(g);
  });

  return {
    svg,
    width: cardW,
    height: cardH,
    exportMethod: 'measured-ui-grid',
    panelCount: panels.length,
  };
};

const buildProfileMetricChartSvg = (chartWrapper) => {
  const ns = 'http://www.w3.org/2000/svg';
  const panel = findProfileMetricPanel(chartWrapper);
  const panelRect = panel?.getBoundingClientRect();
  const cardW = panel
    ? Math.ceil(panelRect?.width) || panel.offsetWidth
    : Math.max(300, chartWrapper.clientWidth || 320);
  const cardH = panel
    ? Math.ceil(Math.max(panel.offsetHeight, panel.scrollHeight, panelRect?.height || 0))
    : 184;

  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', String(cardW));
  svg.setAttribute('height', String(cardH));
  svg.setAttribute('viewBox', `0 0 ${cardW} ${cardH}`);
  svg.setAttribute('font-family', CHART_SVG_FONT_FAMILY);

  if (!panel) {
    return { svg, width: cardW, height: cardH, exportMethod: 'missing-panel' };
  }

  panel.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const g = document.createElementNS(ns, 'g');
  appendProfileMetricPanelToGroup(g, ns, panel);
  svg.appendChild(g);

  return { svg, width: cardW, height: cardH, exportMethod: 'measured-ui' };
};

const SUMMARY_TABLE_ROW_MIN = 28;
const SUMMARY_TABLE_PAD_X = 12;

const buildMuniSummaryTableSvg = (chartWrapper, table) => {
  const ns = 'http://www.w3.org/2000/svg';
  const sampleCell = table.querySelector('tbody th, tbody td, thead th') || table;
  const cs = window.getComputedStyle(sampleCell);
  const fontSize = parseFloat(cs.fontSize) || 13;
  const lineHeight = Math.max(fontSize * 1.35, Number.isFinite(parseFloat(cs.lineHeight)) ? parseFloat(cs.lineHeight) : fontSize * 1.35);
  const headerCells = Array.from(table.querySelectorAll('thead th')).map((cell) => cell.textContent.trim());
  const bodyRows = Array.from(table.querySelectorAll('tbody tr')).map((row) => (
    Array.from(row.children).map((cell) => cell.textContent.trim())
  ));

  const contentWidth = Math.max(520, Math.min(chartWrapper.clientWidth || 680, 760));
  const countColWidth = 128;
  const measureColWidth = contentWidth - countColWidth;
  const measureTextWidth = Math.max(160, measureColWidth - SUMMARY_TABLE_PAD_X * 2);
  const countTextWidth = Math.max(48, countColWidth - SUMMARY_TABLE_PAD_X * 2);

  const measureLines = bodyRows.map((row) => wrapTextWithCanvas(row[0] || '', measureTextWidth, cs));
  const headerMeasureLines = wrapTextWithCanvas(headerCells[0] || 'Measure', measureTextWidth, cs);
  const headerCountLines = wrapTextWithCanvas(headerCells[1] || 'Count', countTextWidth, cs);
  const rowHeights = measureLines.map((lines) => (
    Math.max(SUMMARY_TABLE_ROW_MIN, lines.length * lineHeight + 14)
  ));
  const headerHeight = Math.max(
    SUMMARY_TABLE_ROW_MIN,
    Math.max(headerMeasureLines.length, headerCountLines.length) * lineHeight + 12,
  );
  const tableHeight = headerHeight + rowHeights.reduce((sum, height) => sum + height, 0);

  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', String(contentWidth));
  svg.setAttribute('height', String(tableHeight));
  svg.setAttribute('viewBox', `0 0 ${contentWidth} ${tableHeight}`);
  svg.setAttribute('font-family', CHART_SVG_FONT_FAMILY);

  const background = document.createElementNS(ns, 'rect');
  background.setAttribute('width', String(contentWidth));
  background.setAttribute('height', String(tableHeight));
  background.setAttribute('fill', '#ffffff');
  background.setAttribute('stroke', '#dee2e6');
  svg.appendChild(background);

  const headerBackground = document.createElementNS(ns, 'rect');
  headerBackground.setAttribute('width', String(contentWidth));
  headerBackground.setAttribute('height', String(headerHeight));
  headerBackground.setAttribute('fill', '#f8f9fa');
  svg.appendChild(headerBackground);

  const drawLines = (lines, x, rowTop, rowHeight, anchor, weight) => {
    const blockHeight = Math.max(lineHeight, lines.length * lineHeight);
    let y = rowTop + (rowHeight - blockHeight) / 2 + fontSize * 0.82;
    lines.forEach((line) => {
      const text = document.createElementNS(ns, 'text');
      text.setAttribute('x', String(x));
      text.setAttribute('y', String(Math.round(y)));
      text.setAttribute('font-family', pickExportFontFamily(cs.fontFamily));
      text.setAttribute('font-size', cs.fontSize || `${fontSize}px`);
      text.setAttribute('font-weight', weight);
      text.setAttribute('fill', '#1e293b');
      if (anchor) text.setAttribute('text-anchor', anchor);
      text.textContent = line;
      svg.appendChild(text);
      y += lineHeight;
    });
  };

  drawLines(headerMeasureLines, SUMMARY_TABLE_PAD_X, 0, headerHeight, null, '600');
  drawLines(headerCountLines, contentWidth - SUMMARY_TABLE_PAD_X, 0, headerHeight, 'end', '600');

  let yCursor = headerHeight;
  bodyRows.forEach((row, index) => {
    const rowHeight = rowHeights[index];
    if (index % 2 === 0) {
      const stripe = document.createElementNS(ns, 'rect');
      stripe.setAttribute('y', String(yCursor));
      stripe.setAttribute('width', String(contentWidth));
      stripe.setAttribute('height', String(rowHeight));
      stripe.setAttribute('fill', '#fafafa');
      svg.appendChild(stripe);
    }
    const rule = document.createElementNS(ns, 'line');
    rule.setAttribute('x1', '0');
    rule.setAttribute('x2', String(contentWidth));
    rule.setAttribute('y1', String(yCursor));
    rule.setAttribute('y2', String(yCursor));
    rule.setAttribute('stroke', '#dee2e6');
    svg.appendChild(rule);
    drawLines(measureLines[index], SUMMARY_TABLE_PAD_X, yCursor, rowHeight, null, '500');
    drawLines(
      wrapTextWithCanvas(row[1] || '', countTextWidth, cs),
      contentWidth - SUMMARY_TABLE_PAD_X,
      yCursor,
      rowHeight,
      'end',
      '400',
    );
    yCursor += rowHeight;
  });

  return {
    svg,
    width: contentWidth,
    height: tableHeight,
    exportMethod: 'muni-summary-table',
  };
};

export async function exportChartImageBlob(chartWrapper, { chartTitle = 'Chart Title', hideTitle = false } = {}) {
  if (!chartWrapper) {
    throw new Error('Chart wrapper not found');
  }

  try {
    // Get the entire chart wrapper (includes chart, legend, and metadata)
    const legend = chartWrapper.querySelector('.legend');
    const metadata = chartWrapper.querySelector('.metadata');
    const profileMetricChart = chartWrapper.querySelector('.ProfileMetricChart');
    const culturalParcelsMetricChart = chartWrapper.querySelector('.CulturalEntertainmentParcelsMetricChart');
    const profileMetricGridChart = chartWrapper.querySelector('.ProfileMetricGridChart');
    const profileMetricExportRoot = profileMetricChart || culturalParcelsMetricChart;
    const gaugeChart = chartWrapper.querySelector('.GaugeChart');
    const muniSummaryTable = chartWrapper.querySelector('.mhc-inventory-muni-tables .profile-muni-summary-table');

    let clonedSvg;
    let svgWidth;
    let svgHeight;
    let chartType;

    if (muniSummaryTable) {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      const built = buildMuniSummaryTableSvg(chartWrapper, muniSummaryTable);
      clonedSvg = built.svg;
      svgWidth = built.width;
      svgHeight = built.height;
      chartType = 'muni-summary-table';
    } else if (profileMetricGridChart || profileMetricExportRoot) {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      const built = profileMetricGridChart
        ? buildProfileMetricGridChartSvg(chartWrapper)
        : buildProfileMetricChartSvg(chartWrapper);
      clonedSvg = built.svg;
      svgWidth = built.width;
      svgHeight = built.height;
      chartType = profileMetricGridChart ? 'profile-metric-grid' : 'profile-metric';
    } else {
      // Get the SVG element: prefer the main chart SVG, not small icon SVGs
      let svg = chartWrapper.querySelector('.chart svg');
      if (!svg) {
        svg = chartWrapper.querySelector('svg');
      }
      if (!svg) {
        throw new Error('SVG not found');
      }

      // Clone the SVG to avoid modifying the original
      clonedSvg = svg.cloneNode(true);
      inlineClonedSvgTextStyles(svg, clonedSvg);

      // For gauges, switch to the static (print) segment so the exported image shows the final value, not mid-animation,
      // and ensure the value text is dark green for better contrast in the downloaded image.
      if (gaugeChart) {
        const animatedSeg = clonedSvg.querySelector('.donut-segment--animated');
        const printSeg = clonedSvg.querySelector('.donut-segment--print');
        if (animatedSeg && printSeg) {
          animatedSeg.parentNode.removeChild(animatedSeg);
          printSeg.style.display = 'block';
        }

        const gaugeValueText = clonedSvg.querySelector('.gauge-text');
        if (gaugeValueText) {
          gaugeValueText.setAttribute('fill', '#1F4E46'); // dark brand green
        }
      }

      const computedStyle = window.getComputedStyle(svg);
      svgWidth = parseInt(computedStyle.width, 10) || 500;

      const viewBoxAttr = svg.getAttribute('viewBox');
      let viewBoxSize = null;
      if (viewBoxAttr) {
        const parts = viewBoxAttr.trim().split(/[\s,]+/).map(Number);
        if (parts.length === 4 && parts.every((n) => Number.isFinite(n))) {
          viewBoxSize = { width: parts[2], height: parts[3] };
        }
      }

      const isSpeedTestMetricsInBranch =
        hideTitle &&
        chartWrapper.classList &&
        chartWrapper.classList.contains('digital-equity-speed-stats');
      svgHeight = isSpeedTestMetricsInBranch ? 260 : 550;

      chartType = chartWrapper.querySelector('.StackedAreaChart')
        ? 'stacked-area'
        : chartWrapper.querySelector('.StackedBarChart')
          ? 'stacked-bar'
          : chartWrapper.querySelector('.PieChart')
            ? 'pie'
            : chartWrapper.querySelector('.TreeMap')
              ? 'treemap'
              : gaugeChart
                ? 'gauge'
                : 'other';

      if (legend && !isSpeedTestMetricsInBranch) {
        const legendItems = legend.querySelectorAll('li');
        const numLegendItems = legendItems.length;

        if (chartType === 'pie') {
          svgHeight = 450;
        } else if (chartType === 'stacked-area' || numLegendItems > 8) {
          svgHeight = 570;
        } else if (numLegendItems > 4) {
          svgHeight = 560;
        }
      }

      if (chartType === 'gauge') {
        svgHeight = Math.round(svgWidth * (40 / 80));
      }
      if (chartType === 'treemap') {
        svgHeight = Math.round(svgWidth * (440 / 760));
      }

      const horizontalStackedBar = chartType === 'stacked-bar' &&
        chartWrapper.querySelector('.StackedBarChart--horizontal');

      if (viewBoxSize) {
        svgWidth = viewBoxSize.width;
        svgHeight = viewBoxSize.height;
      } else if (horizontalStackedBar) {
        const rect = svg.getBoundingClientRect();
        if (rect.height > 0) svgHeight = Math.ceil(rect.height);
        if (rect.width > 0) svgWidth = Math.ceil(rect.width);
      }

      clonedSvg.setAttribute('width', String(svgWidth));
      clonedSvg.setAttribute('height', String(svgHeight));
      if (!gaugeChart && chartType !== 'treemap') {
        if (viewBoxAttr && viewBoxSize) {
          clonedSvg.setAttribute('viewBox', viewBoxAttr);
        } else {
          clonedSvg.setAttribute('viewBox', `0 0 ${svgWidth} ${svgHeight}`);
        }
      }
    }

    const isSpeedTestMetrics =
      hideTitle &&
      chartWrapper.classList &&
      chartWrapper.classList.contains('digital-equity-speed-stats');

    // Fund Revenue treemap: stack summary above chart in the exported image (avoids horizontal overflow).
    const treemapSummaryEl =
      chartType === 'treemap' ? chartWrapper.querySelector('.treemap-summary') : null;
    const TREEMAP_SUMMARY_GAP = 16;
    let layoutChartWidth = svgWidth;
    let treemapChartContent = clonedSvg;
    let exportChartBodyHeight = svgHeight;

    if (
      chartType === 'treemap' &&
      treemapSummaryEl &&
      treemapSummaryEl.children.length >= 2
    ) {
      layoutChartWidth = svgWidth;

      const labelDom = treemapSummaryEl.children[0];
      const valueDom = treemapSummaryEl.children[1];
      const labelCs = window.getComputedStyle(labelDom);
      const valueCs = window.getComputedStyle(valueDom);

      const pickFontFamily = (cs) => {
        const raw = cs.fontFamily || 'Arial, sans-serif';
        const first = raw.split(',')[0] || raw;
        return first.replace(/["']/g, '').trim() || 'Arial';
      };

      const wrapW = Math.max(160, svgWidth - 16);
      const valueStr = valueDom.textContent || '';
      const valueFontSize = valueCs.fontSize || '28px';
      const valueFontNum = parseFloat(valueFontSize) || 28;
      const labelPx = Math.max(10, parseFloat(labelCs.fontSize) || 11);
      const valueLines = wrapText(valueStr, wrapW);
      const valueLineStep = Math.ceil(valueFontNum * 1.22);

      const ns = 'http://www.w3.org/2000/svg';
      const pair = document.createElementNS(ns, 'g');
      const sumG = document.createElementNS(ns, 'g');

      // `y` is the text baseline. Reserve space above the value baseline for tall digits ($),
      // and below the label baseline for the label line box, so they never overlap.
      const padTop = 4;
      const labelBaseline = padTop + Math.ceil(labelPx * 1.05);
      const tLabel = document.createElementNS(ns, 'text');
      tLabel.setAttribute('x', '0');
      tLabel.setAttribute('y', String(labelBaseline));
      tLabel.setAttribute('font-family', pickFontFamily(labelCs));
      tLabel.setAttribute('font-size', labelCs.fontSize || '11px');
      tLabel.setAttribute('font-weight', labelCs.fontWeight || '700');
      tLabel.setAttribute('fill', labelCs.color || '#555555');
      if (labelCs.letterSpacing && labelCs.letterSpacing !== 'normal') {
        tLabel.setAttribute('letter-spacing', labelCs.letterSpacing);
      }
      tLabel.textContent = labelDom.textContent || '';
      sumG.appendChild(tLabel);

      const labelInkBottom = labelBaseline + Math.ceil(labelPx * 0.35);
      const labelValueGap = 14;
      const valueCapAboveBaseline = Math.ceil(valueFontNum * 0.82);
      let valueBaseline = labelInkBottom + labelValueGap + valueCapAboveBaseline;
      valueLines.forEach((line) => {
        const tVal = document.createElementNS(ns, 'text');
        tVal.setAttribute('x', '0');
        tVal.setAttribute('y', String(valueBaseline));
        tVal.setAttribute('font-family', pickFontFamily(valueCs));
        tVal.setAttribute('font-size', valueFontSize);
        tVal.setAttribute('font-weight', valueCs.fontWeight || '800');
        tVal.setAttribute('fill', valueCs.color || '#1F4E46');
        tVal.textContent = line;
        sumG.appendChild(tVal);
        valueBaseline += valueLineStep;
      });

      const summaryBlockHeight = valueBaseline + 12;
      pair.appendChild(sumG);

      const svgBelow = document.createElementNS(ns, 'g');
      svgBelow.setAttribute(
        'transform',
        `translate(0, ${summaryBlockHeight + TREEMAP_SUMMARY_GAP})`,
      );
      svgBelow.appendChild(clonedSvg);
      pair.appendChild(svgBelow);

      treemapChartContent = pair;
      exportChartBodyHeight = summaryBlockHeight + TREEMAP_SUMMARY_GAP + svgHeight;
    }
    
    // Calculate legend height dynamically with better estimation
    let legendHeight = 0;
    if (legend) {
      const legendItems = legend.querySelectorAll('li');
      const itemsPerRow = 2; // Fixed at 2 items per row
      const rows = Math.ceil(legendItems.length / itemsPerRow);
      
      // Calculate average text length to estimate if text wrapping is needed
      let maxTextLength = 0;
      legendItems.forEach(item => {
        const label = item.querySelector('.label');
        if (label && label.textContent.length > maxTextLength) {
          maxTextLength = label.textContent.length;
        }
      });
      
      // Adjust row height based on text length (longer text may wrap)
      let rowHeight = 20; // Base row height
      if (maxTextLength > 40) {
        rowHeight = 30; // More space for long text that might wrap
      } else if (maxTextLength > 25) {
        rowHeight = 25; // Moderate space for medium text
      }
      
      legendHeight = rows * rowHeight + 30; // Increased padding
    }
    
    let metadataHeight = estimateMetadataExportHeight(metadata, layoutChartWidth);
    
    // Wrap long chart title; optionally hide title entirely.
    // Use a single, consistent wrapping rule so any long title breaks cleanly onto multiple lines.
    const rawTitle = hideTitle ? '' : (chartTitle || 'Chart Title');
    const maxTitleWidth = Math.max(50, layoutChartWidth - 40);
    const titleLines = rawTitle ? wrapText(rawTitle, maxTitleWidth) : [];
    const titleHeight = rawTitle ? titleLines.length * 18 : 0;

    // Top offset for chart (gauge needs more space; multi-line title needs more space)
    const chartTop = rawTitle
      ? Math.max(gaugeChart ? 55 : 40, 30 + titleHeight + 10)
      : (gaugeChart ? 40 : 30);
    const topPadding = chartTop - 40;
    const chartFooterGap = chartType === 'profile-metric'
      || chartType === 'profile-metric-grid'
      || chartType === 'muni-summary-table'
      ? 16
      : hideTitle
        ? 0
        : 10;

    // Create a new SVG that will contain everything
    const combinedSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    combinedSvg.setAttribute('width', layoutChartWidth + 80); 
    combinedSvg.setAttribute(
      'height',
      exportChartBodyHeight + legendHeight + metadataHeight + chartFooterGap + 30 + topPadding,
    );
    combinedSvg.setAttribute(
      'viewBox',
      `0 0 ${layoutChartWidth + 80} ${exportChartBodyHeight + legendHeight + metadataHeight + chartFooterGap + 50 + topPadding}`,
    );
    combinedSvg.style.backgroundColor = 'white';
    
    // Add chart title (multiple lines when long), unless hidden
    if (rawTitle) {
      const titleGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      titleLines.forEach((line, i) => {
        const titleLine = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        titleLine.setAttribute('x', 50);
        titleLine.setAttribute('y', 30 + i * 18);
        titleLine.setAttribute('font-family', 'Arial, sans-serif');
        // Slightly smaller title font so long titles (including gauge charts)
        // render consistently without being clipped in downloaded images.
        titleLine.setAttribute('font-size', '14px');
        titleLine.setAttribute('font-weight', 'bold');
        titleLine.setAttribute('fill', 'black');
        titleLine.setAttribute('text-anchor', 'start');
        titleLine.textContent = line;
        titleGroup.appendChild(titleLine);
      });
      combinedSvg.appendChild(titleGroup);
    }
    
    // Add the chart SVG (chartTop leaves room for title so it doesn't overlap gauge)
    const chartGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    chartGroup.setAttribute('transform', `translate(50, ${chartTop})`);
    
    chartGroup.appendChild(treemapChartContent);
    combinedSvg.appendChild(chartGroup);
    
    // Add legend with proper styling if it exists
    if (legend) {
      const legendGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      legendGroup.setAttribute('transform', `translate(50, ${chartTop + exportChartBodyHeight + 5})`);
      
      // Get legend items
      const legendItems = legend.querySelectorAll('li');
      const itemsPerRow = 2; // Fixed at 2 items per row
      const maxWidth = layoutChartWidth; // Use full chart width for legend
      const itemWidth = maxWidth / itemsPerRow;
      
      // Track row heights for proper spacing
      const rowHeights = [];
      
      legendItems.forEach((item, index) => {
        const colorPatch = item.querySelector('.color-patch');
        const label = item.querySelector('.label');
        
        if (colorPatch && label) {
          // Calculate position for 2-column layout
          const row = Math.floor(index / itemsPerRow);
          const col = index % itemsPerRow;
          const x = col * itemWidth;
          
          // Calculate Y position based on previous row heights
          let y = 0;
          for (let i = 0; i < row; i++) {
            y += rowHeights[i] || 18;
          }
          
          // Add color circle
          const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          circle.setAttribute('cx', x + 8);
          circle.setAttribute('cy', y + 8);
          circle.setAttribute('r', '6');
          
          // Get the actual color from the circle
          const circleElement = colorPatch.querySelector('circle');
          if (circleElement) {
            const fillColor = circleElement.getAttribute('fill');
            circle.setAttribute('fill', fillColor);
          }
          
          legendGroup.appendChild(circle);
          
          // Wrap the text
          const maxTextWidth = itemWidth - 30; // Leave space for color circle and padding
          const wrappedLines = wrapText(label.textContent, maxTextWidth);
          
          // Add each line of text
          wrappedLines.forEach((line, lineIndex) => {
            const textElement = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            textElement.setAttribute('x', x + 20);
            textElement.setAttribute('y', y + 12 + (lineIndex * 14));
            textElement.setAttribute('font-family', 'Arial, sans-serif');
            textElement.setAttribute('font-size', '0.75rem');
            textElement.setAttribute('fill', 'black');
            textElement.textContent = line;
            legendGroup.appendChild(textElement);
          });
          
          // Calculate and store row height
          const itemHeight = Math.max(18, wrappedLines.length * 14 + 6);
          if (!rowHeights[row] || itemHeight > rowHeights[row]) {
            rowHeights[row] = itemHeight;
          }
        }
      });
      
      // Update legend height based on actual row heights
      const totalLegendHeight = rowHeights.reduce((sum, height) => sum + height, 0) + 10;
      legendHeight = totalLegendHeight;
      
      combinedSvg.appendChild(legendGroup);
    } else if (chartType === 'treemap') {
      const treemapLegend = chartWrapper.querySelector('.treemap-legend');
      if (treemapLegend && treemapLegend.children.length > 0) {
        const legendGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        legendGroup.setAttribute('transform', `translate(50, ${chartTop + exportChartBodyHeight + 5})`);

        const legendEntries = Array.from(treemapLegend.children);
        const itemsPerRow = 2;
        const maxWidth = layoutChartWidth;
        const itemWidth = maxWidth / itemsPerRow;
        const rowHeights = [];

        legendEntries.forEach((item, index) => {
          const patch = item.querySelector('span[aria-hidden]');
          const labelSpan = item.querySelector('span:not([aria-hidden])');
          const labelText = (labelSpan && labelSpan.textContent) ? labelSpan.textContent.trim() : '';
          const fillColor = patch
            ? window.getComputedStyle(patch).backgroundColor || '#888888'
            : '#888888';

          const row = Math.floor(index / itemsPerRow);
          const col = index % itemsPerRow;
          const x = col * itemWidth;

          let y = 0;
          for (let i = 0; i < row; i += 1) {
            y += rowHeights[i] || 18;
          }

          const swatch = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
          swatch.setAttribute('x', String(x + 2));
          swatch.setAttribute('y', String(y + 2));
          swatch.setAttribute('width', '12');
          swatch.setAttribute('height', '12');
          swatch.setAttribute('rx', '2');
          swatch.setAttribute('fill', fillColor);
          legendGroup.appendChild(swatch);

          const maxTextWidth = itemWidth - 22;
          const wrappedLines = wrapText(labelText, maxTextWidth);
          wrappedLines.forEach((line, lineIndex) => {
            const textElement = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            textElement.setAttribute('x', String(x + 18));
            textElement.setAttribute('y', String(y + 12 + lineIndex * 14));
            textElement.setAttribute('font-family', 'Arial, sans-serif');
            textElement.setAttribute('font-size', '12px');
            textElement.setAttribute('fill', '#4a4a4a');
            textElement.textContent = line;
            legendGroup.appendChild(textElement);
          });

          const itemHeight = Math.max(18, wrappedLines.length * 14 + 6);
          if (!rowHeights[row] || itemHeight > rowHeights[row]) {
            rowHeights[row] = itemHeight;
          }
        });

        const totalLegendHeight = rowHeights.reduce((sum, height) => sum + height, 0) + 10;
        legendHeight = totalLegendHeight;

        combinedSvg.appendChild(legendGroup);
      }
    }
    
    // Add metadata with proper styling if it exists
    if (metadata) {
      const metadataGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      // Slightly tighter spacing between chart and metadata when no title is drawn (e.g., Internet Speed Test),
      // so the exported image more closely matches on-screen layout.
      const metadataYOffset =
        chartTop + exportChartBodyHeight + legendHeight + chartFooterGap;
      metadataGroup.setAttribute('transform', `translate(50, ${metadataYOffset})`);
      
      // Get metadata sections
      const sourceTimeframe = metadata.querySelector('.source-timeframe');
      const link = metadata.querySelector('.link');
      
      let yOffset = 0;

      // For Internet Speed Test metrics, add the title above Source/Years/Link, aligned vertically.
      if (hideTitle && isSpeedTestMetrics) {
        const titleText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        titleText.setAttribute('x', '0');
        titleText.setAttribute('y', yOffset + 12);
        titleText.setAttribute('font-family', 'Arial, sans-serif');
        titleText.setAttribute('font-size', '12px');
        titleText.setAttribute('font-weight', 'bold');
        titleText.setAttribute('fill', 'black');
        titleText.textContent = 'Internet Speed Test (Municipal)';
        metadataGroup.appendChild(titleText);
        yOffset += 18;
      }
      
      if (sourceTimeframe) {
        const source = sourceTimeframe.querySelector('.source');
        const timeframe = sourceTimeframe.querySelector('.timeframe');
        
        if (source) {
          const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          text.setAttribute('x', '0');
          text.setAttribute('y', yOffset + 12);
          text.setAttribute('font-family', 'Arial, sans-serif');
          text.setAttribute('font-size', '10px');
          text.setAttribute('fill', 'black');
          text.textContent = source.textContent;
          metadataGroup.appendChild(text);
          yOffset += 14;
        }
        
        if (timeframe) {
          const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          text.setAttribute('x', '0');
          text.setAttribute('y', yOffset + 12);
          text.setAttribute('font-family', 'Arial, sans-serif');
          text.setAttribute('font-size', '10px');
          text.setAttribute('fill', 'black');
          text.textContent = timeframe.textContent;
          metadataGroup.appendChild(text);
          yOffset += 14;
        }
      }

      const methodologyEl = metadata.querySelector('.methodology');
      if (methodologyEl?.textContent?.trim()) {
        const maxTextWidth = layoutChartWidth - 20;
        const wrappedLines = wrapText(methodologyEl.textContent.trim(), maxTextWidth);
        wrappedLines.forEach((line, lineIndex) => {
          const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          text.setAttribute('x', '0');
          text.setAttribute('y', yOffset + 12 + (lineIndex * 12));
          text.setAttribute('font-family', 'Arial, sans-serif');
          text.setAttribute('font-size', '10px');
          text.setAttribute('font-style', 'italic');
          text.setAttribute('fill', 'black');
          text.textContent = line;
          metadataGroup.appendChild(text);
        });
        yOffset += wrappedLines.length * 12 + 4;
      }
      
      if (link) {
        // Wrap the link text to fit within the available width
        const maxTextWidth = layoutChartWidth - 20; // Leave some margin
        const wrappedLines = wrapText(link.textContent, maxTextWidth);
        
        // Add each line of wrapped text
        wrappedLines.forEach((line, lineIndex) => {
          const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          text.setAttribute('x', '0');
          text.setAttribute('y', yOffset + 12 + (lineIndex * 12));
          text.setAttribute('font-family', 'Arial, sans-serif');
          text.setAttribute('font-size', '10px');
          text.setAttribute('fill', 'black');
          text.textContent = line;
          metadataGroup.appendChild(text);
        });
      }
      
      metadataHeight = estimateMetadataExportHeight(metadata, layoutChartWidth);
      combinedSvg.appendChild(metadataGroup);
    }

    // Treemap legend height is applied after root <svg> was first sized; refresh box so exports are not clipped.
    combinedSvg.setAttribute('width', layoutChartWidth + 80);
    combinedSvg.setAttribute(
      'height',
      exportChartBodyHeight + legendHeight + metadataHeight + chartFooterGap + 30 + topPadding,
    );
    combinedSvg.setAttribute(
      'viewBox',
      `0 0 ${layoutChartWidth + 80} ${exportChartBodyHeight + legendHeight + metadataHeight + chartFooterGap + 50 + topPadding}`,
    );

    const svgData = new XMLSerializer().serializeToString(combinedSvg);

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const scale = 2;
    const finalWidth = (layoutChartWidth + 80) * scale;
    const finalHeight =
      (exportChartBodyHeight + legendHeight + metadataHeight + chartFooterGap + 50 + topPadding) *
      scale;

    canvas.width = finalWidth;
    canvas.height = finalHeight;
    ctx.scale(scale, scale);

    const img = new Image();
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    return new Promise((resolve, reject) => {
      img.onload = () => {
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvas.width / scale, canvas.height / scale);
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(url);
          if (blob) resolve(blob);
          else reject(new Error('Failed to create image blob'));
        }, 'image/png', 1.0);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to load SVG image'));
      };
      img.src = url;
    });

  } catch (error) {
    console.error("Error:", error);
    throw error;
  }
}
