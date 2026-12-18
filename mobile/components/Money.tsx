import React from 'react';
import { Text, TextStyle, StyleProp } from 'react-native';
import { colors, fonts } from '../src/theme';

type Weight = 'semibold' | 'bold' | 'heavy';

const FAMILY: Record<Weight, string> = {
  semibold: fonts.numSemibold,
  bold: fonts.numBold,
  heavy: fonts.numHeavy,
};

export function formatRand(value: number): { whole: string; cents: string } {
  const [whole, cents] = Math.abs(value).toFixed(2).split('.');
  return { whole: whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' '), cents };
}

interface Props {
  value: number | null | undefined;
  size?: number;
  color?: string;
  weight?: Weight;
  /** Shown before the amount, e.g. '+' for money in. */
  sign?: '+' | '-' | '';
  strike?: boolean;
  style?: StyleProp<TextStyle>;
}

/** A Rand amount: shrinks to fit its space instead of wrapping or overflowing. */
export function Money({ value, size = 15, color = colors.ink, weight = 'bold', sign = '', strike, style }: Props) {
  const { whole, cents } = formatRand(value ?? 0);
  // On large figures the R and cents step back so the rands read first.
  const minor = size >= 22 ? { fontSize: Math.round(size * 0.62) } : null;
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.55}
      style={[
        {
          fontFamily: FAMILY[weight],
          fontSize: size,
          color,
          fontVariant: ['tabular-nums'],
          letterSpacing: size >= 22 ? -0.6 : -0.1,
          includeFontPadding: false,
        },
        strike && { textDecorationLine: 'line-through' },
        style,
      ]}
    >
      {sign}
      <Text style={minor}>R</Text>
      {' '}
      {whole}
      <Text style={minor}>.{cents}</Text>
    </Text>
  );
}

export default Money;
