import React, { useContext } from 'react';
import { Text, TextInput, StyleSheet, TextStyle } from 'react-native';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const TextAncestor = require('react-native/Libraries/Text/TextAncestor').default as React.Context<boolean>;

// Phones set to very large text broke layouts. Text still grows for people who need
// it, but stops at this multiple.
export const MAX_FONT_SCALE = 1.2;

const NUNITO_BY_WEIGHT: Record<string, string> = {
  normal: 'Nunito-Regular',
  '100': 'Nunito-Regular',
  '200': 'Nunito-Regular',
  '300': 'Nunito-Regular',
  '400': 'Nunito-Regular',
  '500': 'Nunito-Medium',
  '600': 'Nunito-SemiBold',
  bold: 'Nunito-Bold',
  '700': 'Nunito-Bold',
  '800': 'Nunito-Bold',
  '900': 'Nunito-Bold',
};

// Each of these files already is one weight. Adding fontWeight on top makes Android
// drop the font and fall back to the system one.
const STATIC_FAMILY = /^(Nunito|Manrope)-/;

function fixStyle(style: any, nested: boolean) {
  const flat = (StyleSheet.flatten(style) || {}) as TextStyle;
  const family = flat.fontFamily;
  if (family) {
    if (!STATIC_FAMILY.test(family) || flat.fontWeight == null) return style;
    const { fontWeight, ...rest } = flat;
    return rest;
  }
  // Nested text without its own weight inherits the parent's font.
  if (nested && flat.fontWeight == null) return style;
  const { fontWeight, ...rest } = flat;
  return { ...rest, fontFamily: NUNITO_BY_WEIGHT[String(fontWeight ?? '400')] ?? 'Nunito-Regular' };
}

function patch(component: any, readsAncestor: boolean) {
  const original = component?.render;
  if (typeof original !== 'function' || component.__tippaTypography) return;
  component.__tippaTypography = true;
  component.render = function render(props: any, ref: any) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const nested = readsAncestor ? !!useContext(TextAncestor) : false;
    return original.call(
      this,
      {
        ...props,
        maxFontSizeMultiplier: props.maxFontSizeMultiplier ?? MAX_FONT_SCALE,
        style: fixStyle(props.style, nested),
      },
      ref,
    );
  };
}

patch(Text, true);
patch(TextInput, false);
