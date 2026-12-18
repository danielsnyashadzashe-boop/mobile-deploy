import React from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, fonts } from '../src/theme';
import { LANGS, LANG_LABELS, useI18n } from '../src/i18n';

type Props = {
  /** compact: EN · ZU · FR pill for headers. full: language names, full width. */
  variant?: 'compact' | 'full';
  /** For a dark/brand background. */
  onDark?: boolean;
  style?: ViewStyle;
};

export default function LanguageToggle({ variant = 'compact', onDark = false, style }: Props) {
  const { lang, setLang, t } = useI18n();
  const full = variant === 'full';

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t('lang.title')}
      style={[s.track, full && s.trackFull, onDark && s.trackDark, style]}
    >
      {LANGS.map(l => {
        const active = l === lang;
        return (
          <Pressable
            key={l}
            onPress={() => setLang(l)}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={LANG_LABELS[l].native}
            hitSlop={4}
            style={({ pressed }) => [
              s.seg,
              full && s.segFull,
              active && (onDark ? s.segActiveDark : s.segActive),
              pressed && !active && { opacity: 0.6 },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                s.label,
                full && s.labelFull,
                onDark ? s.labelDark : null,
                active && (onDark ? s.labelActiveDark : s.labelActive),
              ]}
            >
              {full ? LANG_LABELS[l].native : LANG_LABELS[l].short}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    backgroundColor: colors.lineSoft,
    borderRadius: 999,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.line,
  },
  trackFull: { alignSelf: 'stretch', borderRadius: 14, padding: 4 },
  trackDark: { backgroundColor: 'rgba(255,255,255,0.14)', borderColor: 'rgba(255,255,255,0.22)' },
  seg: {
    minWidth: 40,
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segFull: { flex: 1, minHeight: 44, borderRadius: 10, paddingHorizontal: 6 },
  segActive: {
    backgroundColor: colors.card,
    shadowColor: colors.navy,
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  segActiveDark: { backgroundColor: colors.card },
  label: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.6, color: colors.muted },
  labelFull: { fontSize: 14, letterSpacing: 0 },
  labelDark: { color: colors.onBrandMuted },
  labelActive: { color: colors.primary },
  labelActiveDark: { color: colors.navy },
});
