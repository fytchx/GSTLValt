export const UITokens = {
  // Surfaces & lines
  BG: '#0e0f13',
  SURFACE: '#1a1b21',
  DARK_IRON: '#17181d',
  CHARCOAL: '#1d1e25',
  SURFACE_RAISED: '#25262f',
  SURFACE_PRESSED: '#302e33',
  BORDER: '#424654',
  BORDER_STRONG: '#6b7082',
  BRONZE: '#8c6330',
  BRONZE_BRIGHT: '#d99947',
  BRONZE_DIM: 'rgba(140, 99, 48, 0.42)',

  // Text
  TEXT: '#e8ebf2',
  TEXT_MUTED: '#a3abbd',
  TEXT_DIM: '#788091',

  // Accent & semantics
  ACCENT: '#d99947',
  ACCENT_DIM: '#8c6330',
  HEALTH: '#ba4538',
  HEALTH_MISS: '#3d1f1f',
  RAGE: '#cc4a30',
  MANA: '#4d7ddb',
  CAST_PURPLE: '#9855e8',
  SHIELD: '#ccb86b',
  FIRE: '#f27a2e',
  PHYSICAL: '#d9dbe6',
  CRIT: '#ffcc4d',
  DANGER: '#db5447',
  READY: '#75c785',
  GUARD: '#8cb8e6',
  COOLDOWN_VEIL: 'rgba(5, 5, 10, 0.66)',

  // Type scale
  FONT_MICRO: 12,
  FONT_SMALL: 15,
  FONT_BODY: 18,
  FONT_TITLE: 24,
  FONT_DISPLAY: 34,

  // Spacing & radii
  SPACE_1: 4,
  SPACE_2: 8,
  SPACE_3: 12,
  SPACE_4: 16,
  SPACE_6: 24,
  RADIUS_SM: 8,
  RADIUS_LG: 14,
} as const;

export function schoolColor(school: string): string {
  switch (school) {
    case 'Fire':
      return UITokens.FIRE;
    case 'Frost':
      return '#6bb8eb';
    case 'Shadow':
      return '#9e6bd1';
    case 'Holy':
      return '#f0db85';
    case 'Arcane':
      return '#9e85f2';
    default:
      return UITokens.PHYSICAL;
  }
}

export function vfxSchoolColor(school: string): string {
  switch (school.toLowerCase()) {
    case 'fire':
      return '#ff7a33';
    case 'frost':
      return '#73ccff';
    case 'holy':
      return '#fff09e';
    case 'shadow':
      return '#b37dff';
    case 'arcane':
      return '#9e85f2';
    default:
      return '#ffdbb3';
  }
}
