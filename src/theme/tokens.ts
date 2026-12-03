export const UITokens = {
  // Surfaces & lines (60% neutral dark-iron void, 30% structural charcoal/bronze, 10% focal accents)
  BG: '#0b0c10',
  SURFACE: '#16171d',
  DARK_IRON: '#17181d',
  CHARCOAL: '#1d1e25',
  SURFACE_RAISED: '#24262f',
  SURFACE_PRESSED: '#2e2b31',
  BORDER: '#424654',
  BORDER_STRONG: '#6b7082',
  BRONZE: '#8c6330',
  BRONZE_BRIGHT: '#d99947',
  BRONZE_DIM: 'rgba(140, 99, 48, 0.44)',

  // Text
  TEXT: '#eef0f6',
  TEXT_MUTED: '#a8b0c2',
  TEXT_DIM: '#7d8597',

  // Semantic accents
  ACCENT: '#d99947',
  ACCENT_DIM: '#8c6330',
  HEALTH: '#cf3f34',
  HEALTH_MISS: '#3b1d1d',
  RAGE: '#d45238',
  MANA: '#3c78de',
  CAST_PURPLE: '#9855e8',
  SHIELD: '#ccb86b',
  ABSORB: '#73ccff',
  HEAL: '#5cd675',
  FIRE: '#f27a2e',
  FROST: '#6bb8eb',
  SHADOW: '#a676e0',
  HOLY: '#f0db85',
  ARCANE: '#9e85f2',
  PHYSICAL: '#d9dbe6',
  CRIT: '#ffd147',
  DANGER: '#e04f44',
  ELITE: '#f0b84a',
  BOSS: '#eb5757',
  READY: '#6fd182',
  GUARD: '#8cb8e6',
  COOLDOWN_VEIL: 'rgba(6, 7, 11, 0.68)',

  // Mobile CSS-px Type Scale (360x780 baseline minimums: 12px small, 14px body)
  FONT_MICRO: 12,
  FONT_SMALL: 12,
  FONT_BODY: 14,
  FONT_MD: 15,
  FONT_LG: 16,
  FONT_TITLE: 18,
  FONT_DISPLAY: 21,

  // Spacing & touch target minimums
  TOUCH_MIN: 44,
  SPACE_1: 4,
  SPACE_2: 8,
  SPACE_3: 12,
  SPACE_4: 16,
  SPACE_5: 20,
  SPACE_6: 24,
  RADIUS_SM: 8,
  RADIUS_MD: 10,
  RADIUS_LG: 14,
} as const;

export function schoolColor(school: string): string {
  switch (school) {
    case 'Fire':
      return UITokens.FIRE;
    case 'Frost':
      return UITokens.FROST;
    case 'Shadow':
      return UITokens.SHADOW;
    case 'Holy':
      return UITokens.HOLY;
    case 'Arcane':
      return UITokens.ARCANE;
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
