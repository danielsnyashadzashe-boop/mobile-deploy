import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEvent } from 'expo';
import LanguageToggle from '../components/LanguageToggle';
import { useI18n, type Lang, type TKey } from '../src/i18n';
import { colors, fonts } from '../src/theme';

const VIDEOS: Record<Lang, number> = {
  en: require('../assets/videos/training_en.mp4'),
  zu: require('../assets/videos/training_zu.mp4'),
  fr: require('../assets/videos/training_fr.mp4'),
};

const SUPPORT_PHONE = '+27114541581';

const CHAPTERS: { icon: keyof typeof Ionicons.glyphMap; n: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 }[] = [
  { n: 1, icon: 'phone-portrait-outline' },
  { n: 2, icon: 'id-card-outline' },
  { n: 3, icon: 'eye-outline' },
  { n: 4, icon: 'qr-code-outline' },
  { n: 5, icon: 'people-outline' },
  { n: 6, icon: 'pie-chart-outline' },
  { n: 7, icon: 'wallet-outline' },
  { n: 8, icon: 'phone-portrait-outline' },
  { n: 9, icon: 'checkmark-done-outline' },
];

export default function TrainingScreen() {
  const router = useRouter();
  const { t, lang } = useI18n();
  const { width: screenW, height: screenH } = useWindowDimensions();

  // The videos are portrait (9:16). Keep the whole frame visible without
  // letting it take over the screen on small phones.
  const boxW = screenW - 32;
  const videoH = Math.min(boxW * (16 / 9), screenH * 0.58);
  const videoW = videoH * (9 / 16);

  // A new player is created whenever the language (and so the source) changes.
  const player = useVideoPlayer(VIDEOS[lang], p => {
    p.loop = false;
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(status === 'error'), [status, lang]);

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      <View style={s.header}>
        <Pressable onPress={() => router.back()} style={s.backBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <Ionicons name="arrow-back" size={22} color={colors.ink} />
        </Pressable>
        <View style={{ flex: 1, marginHorizontal: 12 }}>
          <Text style={s.title} numberOfLines={1}>{t('training.title')}</Text>
          <Text style={s.subtitle} numberOfLines={2}>{t('training.subtitle')}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Text style={s.label}>{t('training.watchIn')}</Text>
        <LanguageToggle variant="full" />

        <View style={[s.videoFrame, { height: videoH }]}>
          {failed ? (
            <View style={s.videoFallback}>
              <Ionicons name="alert-circle-outline" size={40} color={colors.onBrandMuted} />
              <Text style={s.fallbackText}>{t('training.videoError')}</Text>
            </View>
          ) : (
            <VideoView
              key={lang}
              player={player}
              style={{ width: videoW, height: videoH }}
              contentFit="contain"
              allowsFullscreen
              nativeControls
            />
          )}
        </View>

        <View style={s.respect}>
          <Ionicons name="heart-outline" size={18} color={colors.successInk} />
          <Text style={s.respectText}>{t('training.respect')}</Text>
        </View>

        <Text style={[s.label, { marginTop: 24 }]}>{t('training.chapters')}</Text>
        <View style={s.card}>
          {CHAPTERS.map((c, i) => (
            <View key={c.n} style={[s.chapter, i > 0 && s.chapterDivider]}>
              <View style={s.chapterNum}>
                <Text style={s.chapterNumText}>{c.n}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.chapterTitle}>{t(`training.c${c.n}.title` as TKey)}</Text>
                <Text style={s.chapterBody}>{t(`training.c${c.n}.body` as TKey)}</Text>
              </View>
              <Ionicons name={c.icon} size={20} color={colors.subtle} style={{ marginLeft: 8, marginTop: 2 }} />
            </View>
          ))}
        </View>

        <Pressable
          onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`).catch(() => {})}
          style={({ pressed }) => [s.callBtn, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
        >
          <Ionicons name="call-outline" size={18} color={colors.onBrand} />
          <Text style={s.callText}>{t('training.callUs')}</Text>
          <Text style={s.callNum}>+27 11 454 1581</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.lineSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: fonts.bold, fontSize: 18, color: colors.ink },
  subtitle: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginTop: 1 },
  content: { padding: 16, paddingBottom: 40 },
  label: {
    fontFamily: fonts.bold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.muted,
    marginBottom: 8,
  },
  videoFrame: {
    marginTop: 16,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoFallback: { alignItems: 'center', paddingHorizontal: 24 },
  fallbackText: {
    fontFamily: fonts.medium,
    color: colors.onBrandMuted,
    textAlign: 'center',
    marginTop: 10,
    fontSize: 14,
    lineHeight: 20,
  },
  respect: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: colors.successTint,
    borderRadius: 12,
  },
  respectText: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.successInk, lineHeight: 20 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
  },
  chapter: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 14 },
  chapterDivider: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  chapterNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  chapterNumText: { fontFamily: fonts.numBold, fontSize: 13, color: colors.primary },
  chapterTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink, marginBottom: 3 },
  chapterBody: { fontFamily: fonts.regular, fontSize: 14, color: colors.text, lineHeight: 20 },
  callBtn: {
    marginTop: 20,
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  callText: { fontFamily: fonts.bold, fontSize: 15, color: colors.onBrand },
  callNum: { fontFamily: fonts.numSemibold, fontSize: 14, color: colors.onBrandMuted },
});
