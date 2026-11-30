import type { CSSProperties } from 'react';

/** One accent per chart; everything else sits in neutral steps of the ramp. */
export const CHART_COLORS = {
  accent: '#597ea3',
  neutral: '#a3a3a3',
  neutralSoft: '#d4d4d4',
  grid: '#ebebeb',
  axis: '#737373',
  cursorFill: '#f4f4f5',
} as const;

export const AXIS_TICK = {
  fontSize: 11,
  fill: CHART_COLORS.axis,
  fontFamily: 'var(--font-mono), ui-monospace, monospace',
};

export const TOOLTIP_STYLE: CSSProperties = {
  borderRadius: 8,
  border: '1px solid #ebebeb',
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.08)',
  fontSize: 12,
  padding: '8px 12px',
};

export const TOOLTIP_LABEL_STYLE: CSSProperties = { color: '#525252', marginBottom: 4 };
