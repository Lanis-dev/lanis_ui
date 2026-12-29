import type { ThemeColor } from '../../types';

export const themeColors: { key: string; label: string; hex: ThemeColor; checkClass?: string }[] = [
  { key: 'emerald', label: 'Smaragd', hex: '#10b981' },
  { key: 'sapphire', label: 'Saphir', hex: '#3b82f6' },
  { key: 'amethyst', label: 'Amethyst', hex: '#a855f7' },
  { key: 'ruby', label: 'Rubin', hex: '#f43f5e' },
  { key: 'amber', label: 'Bernstein', hex: '#f59e0b' },
  { key: 'cyan', label: 'Cyan', hex: '#06b6d4' },
  { key: 'coral', label: 'Koralle', hex: '#f88379' },
  { key: 'blush', label: 'Rosé', hex: '#fee3ea', checkClass: 'text-surface-800' },
  { key: 'moss', label: 'Oliv', hex: '#4b573f' },
];
