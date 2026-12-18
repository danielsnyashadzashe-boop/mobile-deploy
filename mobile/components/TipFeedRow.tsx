/**
 * One tip in the tip feed: what happened (status), the amount, and one plain
 * sentence explaining it, the same for both QR codes. Tips with recorded steps can be
 * opened to see each step the customer took and when.
 */
import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { STATUS_STYLE, STEP_LABEL, FeedItem, rand, viaLabel, when } from '../src/lib/tips';
import { Money } from './Money';
import { colors, fonts } from '../src/theme';
import { useT } from '../src/i18n';

export function TipFeedRow({ item, compact = false }: { item: FeedItem; compact?: boolean }) {
  // Subscribes to the language, so the labels from src/lib/tips re-render when it changes.
  const t = useT();
  const [open, setOpen] = useState(false);
  const s = STATUS_STYLE[item.status];
  const via = viaLabel(item.channel);
  const paid = item.status === 'SUCCESS';
  const steps = item.attempt?.steps || [];
  const canOpen = !compact && steps.length > 0;

  return (
    <TouchableOpacity activeOpacity={canOpen ? 0.7 : 1} onPress={() => canOpen && setOpen(o => !o)}
      style={{ backgroundColor: colors.card, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.lineSoft, flexDirection: 'row', gap: 12 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: s.bg, alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
        <Ionicons name={s.icon as any} size={19} color={s.color} />
      </View>

      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
            <View style={{ backgroundColor: s.bg, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2, flexShrink: 1 }}>
              <Text style={{ fontSize: 11, fontFamily: fonts.bold, color: s.color, letterSpacing: 0.2 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{s.label}</Text>
            </View>
          </View>
          {item.amount == null && !paid ? (
            <Text style={{ fontSize: 12, fontFamily: fonts.semibold, color: colors.subtle, flexShrink: 1, textAlign: 'right' }}>{rand(null)}</Text>
          ) : (
            <View style={{ maxWidth: '50%', alignItems: 'flex-end' }}>
              <Money
                value={paid ? (item.received ?? item.amount) : item.amount}
                size={15}
                sign={paid ? '+' : ''}
                color={paid ? colors.success : colors.subtle}
                strike={!paid && s.group !== 'pending'}
              />
            </View>
          )}
        </View>

        <Text style={{ fontSize: 13, fontFamily: fonts.regular, color: colors.text, marginTop: 6, lineHeight: 19 }} numberOfLines={compact ? 2 : undefined}>
          {item.explanation}
        </Text>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6 }}>
          <Text style={{ fontSize: 12, fontFamily: fonts.regular, color: colors.muted, flexShrink: 1 }}>{when(item.at)}{via ? ` · ${via}` : ''}</Text>
          {canOpen && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 0 }}>
              <Text style={{ fontSize: 12, fontFamily: fonts.semibold, color: colors.primary }}>{open ? t('activity.row.hideSteps') : t('activity.row.seeSteps')}</Text>
              <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={13} color={colors.primary} />
            </View>
          )}
        </View>

        {open && (
          <View style={{ marginTop: 10, borderLeftWidth: 2, borderLeftColor: colors.primaryTint, paddingLeft: 10, gap: 6 }}>
            {item.attempt?.timeline?.length ? item.attempt.timeline.map((st, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
                <Text style={{ fontSize: 12, fontFamily: fonts.numSemibold, color: colors.muted, minWidth: 58, fontVariant: ['tabular-nums'] }}>{st.time}</Text>
                <Text style={{ fontSize: 13, fontFamily: fonts.regular, color: colors.text, flex: 1, lineHeight: 18 }}>{st.text}</Text>
              </View>
            )) : steps.map((st, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
                <Text style={{ fontSize: 12, fontFamily: fonts.numSemibold, color: colors.muted, minWidth: 58, fontVariant: ['tabular-nums'] }}>
                  {new Date(st.at).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </Text>
                <Text style={{ fontSize: 13, fontFamily: fonts.regular, color: colors.text, flex: 1, lineHeight: 18 }}>
                  {STEP_LABEL[st.kind] || st.kind}{st.kind === 'AMOUNT_CHOSEN' && st.amount ? ` · R${Number(st.amount).toFixed(2)}` : ''}
                </Text>
              </View>
            ))}
            {item.attempt?.secondsToPay != null && (
              <Text style={{ fontSize: 12, fontFamily: fonts.regular, color: colors.muted }}>
                {t(item.attempt.secondsToPay === 1 ? 'activity.row.tookSeconds.one' : 'activity.row.tookSeconds.other', { n: item.attempt.secondsToPay })}
              </Text>
            )}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

export default TipFeedRow;
