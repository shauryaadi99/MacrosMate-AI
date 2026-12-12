export interface ThemeColors {
  background: string;
  card: string;
  cardMuted: string;
  text: string;
  textMuted: string;
  border: string;
  primary: string;
  primaryText: string;
  accentBg: string;
  accentText: string;
  danger: string;
  dangerBg: string;
  amber: string;
  emerald: string;
}

export const DARK_THEME: ThemeColors = {
  background: '#09090b',
  card: '#111114',
  cardMuted: '#1c1c21',
  text: '#f4f4f5',
  textMuted: '#a1a1aa',
  border: '#27272a',
  primary: '#84cc16',
  primaryText: '#09090b',
  accentBg: '#1a2e05',
  accentText: '#bef264',
  danger: '#ef4444',
  dangerBg: '#2a1215',
  amber: '#f59e0b',
  emerald: '#10b981',
};

export const LIGHT_THEME: ThemeColors = {
  background: '#fafafa',
  card: '#ffffff',
  cardMuted: '#f4f4f5',
  text: '#18181b',
  textMuted: '#71717a',
  border: '#e4e4e7',
  primary: '#65a30d',
  primaryText: '#ffffff',
  accentBg: '#ecfccb',
  accentText: '#3f6212',
  danger: '#dc2626',
  dangerBg: '#fef2f2',
  amber: '#d97706',
  emerald: '#059669',
};
