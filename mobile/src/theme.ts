export const colors = {
  // Brand
  navy: '#0E2A55',
  primary: '#1F63C2',
  primarySoft: '#5B94D3',
  primaryTint: '#EAF2FC',
  gradient: ['#5B94D3', '#11468F'] as const,

  // Neutrals
  ink: '#0F172A',
  text: '#334155',
  muted: '#64748B',
  subtle: '#94A3B8',
  line: '#E2E8F0',
  lineSoft: '#F1F5F9',
  surface: '#F5F7FB',
  card: '#FFFFFF',

  // Status
  success: '#0E9F6E',
  successInk: '#05603A',
  successTint: '#E7F7EF',
  danger: '#D92D20',
  dangerInk: '#912018',
  dangerTint: '#FEF0EE',
  warning: '#B54708',
  warningInk: '#7A2E0E',
  warningTint: '#FFF6E6',
  info: '#175CD3',
  infoInk: '#1849A9',
  infoTint: '#EEF4FF',

  // On the blue gradient
  onBrand: '#FFFFFF',
  onBrandMuted: 'rgba(255,255,255,0.72)',
  onBrandIncome: '#7CE3B6',
  onBrandExpense: '#FFB4AB',
} as const;

export const fonts = {
  regular: 'Nunito-Regular',
  medium: 'Nunito-Medium',
  semibold: 'Nunito-SemiBold',
  bold: 'Nunito-Bold',
  numSemibold: 'Manrope-SemiBold',
  numBold: 'Manrope-Bold',
  numHeavy: 'Manrope-ExtraBold',
} as const;
