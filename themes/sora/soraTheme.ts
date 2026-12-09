import {defineTheme} from '@astryxdesign/core/theme';
import {themePalette} from '@astryxdesign/core/palette';

/**
 * SORA Fertility — Custom Astryx Theme ("Warm Botanical Editorial")
 *
 * Ready to copy to `landing/src/themes/sora/soraTheme.ts` and compile via:
 *   astryx theme build src/themes/sora/soraTheme.ts
 *   astryx theme add sora
 */
export const soraTheme = defineTheme({
  name: 'sora',
  palette: themePalette({
    accent: '#b85d6f',
    neutral: '#5c5658',
    success: '#5e7c6b',
    warning: '#c9a87c',
    danger: '#913443',
    vibrancy: 25,
    recipe: 'astryx-oklch-v2',
  }),
  tokens: {
    // Surfaces & Canvas (Warm Ivory + Pure White)
    '--color-background-body': ['#faf7f2', '#1c191b'],
    '--color-background-surface': ['#ffffff', '#242124'],
    '--color-background-card': ['#ffffff', '#242124'],
    '--color-background-muted': ['#f4efe8', '#2d282b'],

    // Text Hierarchy (Deep Warm Charcoal)
    '--color-text-primary': ['#242124', '#faf7f2'],
    '--color-text-secondary': ['#5c5658', '#cfc3b6'],
    '--color-text-accent': ['#b85d6f', '#e8c9cf'],

    // Brand Accent (Muted Rose)
    '--color-accent': ['#b85d6f', '#b85d6f'],
    '--color-on-accent': ['#ffffff', '#ffffff'],

    // Clinical & Botanical Status
    '--color-success': ['#5e7c6b', '#769584'],
    '--color-on-success': ['#ffffff', '#ffffff'],
    '--color-warning': ['#c9a87c', '#c9a87c'],
    '--color-on-warning': ['#242124', '#242124'],
    '--color-error': ['#913443', '#b85d6f'],
    '--color-on-error': ['#ffffff', '#ffffff'],

    // Borders (Warm Stone Hairlines)
    '--color-border': ['#e6ddd3', '#3b3538'],
    '--color-border-emphasized': ['#cfc3b6', '#5c5658'],
    '--color-border-control': ['#cfc3b6', '#5c5658'],

    // Typography Stacks
    '--font-family-heading': "'Outfit', system-ui, -apple-system, sans-serif",
    '--font-family-body': "'Inter', system-ui, -apple-system, sans-serif",

    // Shape & Elevation Discipline
    '--radius-inner': '4px',
    '--radius-element': '8px',
    '--radius-container': '12px',
    '--radius-page': '16px',
    '--shadow-low': '0 1px 2px rgba(36, 33, 36, 0.04), 0 2px 8px rgba(36, 33, 36, 0.03)',
    '--shadow-med': '0 2px 6px rgba(36, 33, 36, 0.05), 0 8px 20px rgba(36, 33, 36, 0.04)',
    '--shadow-high': '0 4px 12px rgba(36, 33, 36, 0.06), 0 16px 36px rgba(36, 33, 36, 0.06)',
  },
  motion: {
    tempo: 1,
    character: 'crisp',
  },
});

export default soraTheme;
