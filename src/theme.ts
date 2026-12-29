import { createContext, use } from 'react';

const day = {
  dark: false,
  ink: '#0E2A35',
  sub: '#35505B',
  glass: 'rgba(255,255,255,0.58)',
  line: 'rgba(255,255,255,0.9)',
  soft: 'rgba(14,42,53,0.09)',
  action: '#0E2A35',
  onAction: '#FFFFFF',
  accent: '#CF3F1B',
};
export type Theme = typeof day;
const evening: Theme = {
  dark: true,
  ink: '#FFFFFF',
  sub: '#DCE4EE',
  glass: 'rgba(21,43,69,0.72)',
  line: 'rgba(255,255,255,0.38)',
  soft: 'rgba(255,255,255,0.16)',
  action: '#FFFFFF',
  onAction: '#0F2740',
  accent: '#FFB38A',
};
export const themeFor = (skyLevel: number) => (skyLevel > 0.5 ? evening : day);
export const ThemeContext = createContext<Theme>(day);
export const useTheme = () => use(ThemeContext);

/** 낮, 노을, 밤 */
export const SKIES = [
  ['#86BFDB', '#CBE1E6', '#F5DFC8'],
  ['#0F2740', '#3A4768', '#A9594A'],
  ['#081423', '#142A47', '#34456B'],
] as const;
