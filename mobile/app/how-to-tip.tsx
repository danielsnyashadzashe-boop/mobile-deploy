import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import LanguageToggle from '../components/LanguageToggle';
import { useT, type TKey } from '../src/i18n';

const videoSource = require('../assets/videos/tippa_explainer.mp4');

const STEPS = [
  { number: 1, key: 's1', color: '#10B981', bg: '#ECFDF5', icon: 'qr-code-outline' as const },
  { number: 2, key: 's2', color: '#5B94D3', bg: '#EFF6FF', icon: 'phone-portrait-outline' as const },
  { number: 3, key: 's3', color: '#F59E0B', bg: '#FFFBEB', icon: 'pencil-outline' as const },
  { number: 4, key: 's4', color: '#8B5CF6', bg: '#F5F3FF', icon: 'card-outline' as const },
  { number: 5, key: 's5', color: '#10B981', bg: '#ECFDF5', icon: 'checkmark-circle-outline' as const },
];

const GOOD_TO_KNOW = [
  { icon: 'phone-portrait-outline' as const, key: 'g1' },
  { icon: 'shield-checkmark-outline' as const, key: 'g2' },
  { icon: 'apps-outline' as const, key: 'g3' },
  { icon: 'camera-outline' as const, key: 'g4' },
];

export default function HowToTipScreen() {
  const router = useRouter();
  const t = useT();
  const { width: screenW, height: screenH } = useWindowDimensions();
  // The explainer is portrait (9:16): show the whole frame, not a cropped strip.
  const videoH = Math.min(screenW * (16 / 9), screenH * 0.6);
  const videoW = videoH * (9 / 16);
  const [videoError, setVideoError] = useState(false);

  const player = useVideoPlayer(videoSource, p => {
    p.loop = false;
    p.muted = false;
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F9FAFB' }}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={22} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={2}>{t('howToTip.title')}</Text>
        <LanguageToggle />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Video */}
        <View style={styles.videoContainer}>
          {!videoError ? (
            <VideoView
              player={player}
              style={{ width: videoW, height: videoH }}
              contentFit="contain"
              allowsFullscreen
              allowsPictureInPicture
              nativeControls
            />
          ) : (
            <View style={[{ width: screenW, height: videoH }, styles.videoFallback]}>
              <Ionicons name="play-circle-outline" size={56} color="#9CA3AF" />
              <Text style={{ color: '#6B7280', marginTop: 8 }}>{t('howToTip.videoUnavailable')}</Text>
            </View>
          )}
        </View>

        {/* Intro */}
        <View style={styles.intro}>
          <Text style={styles.introText}>{t('howToTip.intro')}</Text>
        </View>

        {/* Steps */}
        <View style={styles.section}>
          {STEPS.map(step => (
            <View key={step.number} style={[styles.stepCard, { backgroundColor: step.bg, borderColor: step.color + '30' }]}>
              <View style={styles.stepLeft}>
                <View style={[styles.stepBadge, { backgroundColor: step.color }]}>
                  <Text style={styles.stepNumber}>{step.number}</Text>
                </View>
                <View style={styles.stepLine} />
              </View>
              <View style={styles.stepContent}>
                <View style={[styles.stepIconWrap, { backgroundColor: step.color + '20' }]}>
                  <Ionicons name={step.icon} size={20} color={step.color} />
                </View>
                <Text style={styles.stepTitle}>{t(`howToTip.${step.key}.title` as TKey)}</Text>
                <Text style={styles.stepBody}>{t(`howToTip.${step.key}.body` as TKey)}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Good to Know */}
        <View style={styles.goodToKnow}>
          <Text style={styles.goodTitle}>{t('howToTip.goodToKnow')}</Text>
          <View style={styles.goodGrid}>
            {GOOD_TO_KNOW.map((item, i) => (
              <View key={i} style={styles.goodItem}>
                <View style={styles.goodIcon}>
                  <Ionicons name={item.icon} size={20} color="#10B981" />
                </View>
                <Text style={styles.goodText}>{t(`howToTip.${item.key}` as TKey)}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Footer */}
        <Text style={styles.footer}>{t('howToTip.footer')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1F2937',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 8,
  },
  videoContainer: {
    backgroundColor: '#0E2A55',
    alignItems: 'center',
  },
  videoFallback: {
    backgroundColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  intro: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  introText: {
    fontSize: 15,
    color: '#4B5563',
    lineHeight: 22,
    textAlign: 'center',
  },
  section: {
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 12,
  },
  stepCard: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 4,
  },
  stepLeft: {
    width: 48,
    alignItems: 'center',
    paddingTop: 16,
  },
  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumber: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  stepLine: {
    flex: 1,
    width: 2,
    backgroundColor: '#E5E7EB',
    marginVertical: 4,
  },
  stepContent: {
    flex: 1,
    padding: 16,
    paddingLeft: 8,
  },
  stepIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  stepTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 6,
  },
  stepBody: {
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 20,
  },
  goodToKnow: {
    margin: 16,
    backgroundColor: '#F0FDF4',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  goodTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#065F46',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  goodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  goodItem: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '47%',
    gap: 8,
  },
  goodIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  goodText: {
    fontSize: 12,
    color: '#065F46',
    fontWeight: '500',
    flex: 1,
  },
  footer: {
    textAlign: 'center',
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 8,
    paddingHorizontal: 20,
  },
});
