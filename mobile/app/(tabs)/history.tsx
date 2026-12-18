import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  Modal,
  ScrollView,
  Pressable,
  StyleSheet,
  Animated,
  Easing,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Calendar, DateData } from 'react-native-calendars';
import Reanimated, { FadeInDown, FadeIn, ZoomIn } from 'react-native-reanimated';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate } from '../../data/mockData';
import { useGuard } from '../../contexts/GuardContext';
import { getTransactions, getTipActivity, Transaction, TipAttempt } from '../../services/mobileApiService';
import { localDay, viaLabel } from '../../src/lib/tips';
import { useLiveRefresh } from '../../src/lib/useLiveRefresh';
import { Money } from '../../components/Money';
import { colors, fonts } from '../../src/theme';
import { useT, useI18n, TKey } from '../../src/i18n';

// Period values are kept in English internally (they drive the date filter) and
// translated only when shown.
const PERIOD_KEYS: Record<string, TKey> = {
  'Today': 'common.today',
  'Yesterday': 'common.yesterday',
  'This Week': 'common.thisWeek',
  'This Month': 'common.thisMonth',
  'Last 7 Days': 'history.period.lastWeek',
  'Last 30 Days': 'history.period.lastMonth',
  'All Time': 'history.period.allTime',
};

function periodText(t: (k: TKey, v?: Record<string, string | number>) => string, period: string) {
  if (period.startsWith('Custom:')) {
    const [from = '', to = ''] = period.slice('Custom:'.length).trim().split(' → ');
    return t('history.period.custom', { from, to });
  }
  const key = PERIOD_KEYS[period];
  return key ? t(key) : period;
}

const TYPE_KEYS: Record<string, TKey> = {
  TIP: 'history.type.tip',
  PAYOUT: 'history.type.payout',
  AIRTIME: 'history.type.airtime',
  ELECTRICITY: 'history.type.electricity',
  DATA: 'history.type.data',
  VOUCHER: 'history.type.voucher',
};

/**
 * Tippa QR tips that did not complete (failed, not finished, left, waiting) are not
 * money movements, so they have no transaction record. They are listed here anyway,
 * as transactions, so a CTA sees every tip attempt in one place with what happened.
 * They never count towards income.
 */
function attemptToRow(a: TipAttempt): Transaction {
  const status = a.status === 'FAILED' ? 'FAILED'
    : a.status === 'PENDING' || a.status === 'IN_PROGRESS' ? 'PENDING'
    : 'NOT_COMPLETED';
  const at = new Date(a.startedAt); // when the customer tried
  return {
    id: `attempt-${a.id}`,
    type: 'TIP',
    amount: a.amount ?? 0,
    noAmount: a.amount == null,
    description: status === 'FAILED' ? 'Tip failed' : status === 'PENDING' ? 'Tip pending · not money yet' : 'Tip not paid',
    status,
    reference: a.reference,
    balance: null,
    date: localDay(at),
    time: at.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
    createdAt: a.startedAt,
    failureReason: a.statusLabel,
    channel: 'TIPPA_QR',
    channelLabel: 'Tippa QR',
    explanation: a.explanation,
    timeline: a.timeline,
    metadata: { fromAttempt: true, attemptId: a.id },
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function isFailed(tx: Transaction) {
  return tx.status === 'FAILED' || tx.status === 'REVERSED' || tx.status === 'NOT_COMPLETED';
}

/** Netcash has not confirmed yet: neither failed nor money. */
function isPending(tx: Transaction) {
  return tx.status === 'PENDING';
}

/** Netcash replied but the old system misread it: not a confirmed failure. */
function isUnconfirmed(tx: Transaction) {
  return tx.status === 'UNCONFIRMED';
}

/** Money that actually moved. Failed, unconfirmed and pending items never count. */
function isCompleted(tx: Transaction) {
  return (tx.status || 'COMPLETED') === 'COMPLETED';
}

// ── Animated spinner ─────────────────────────────────────────────────────────
function Spinner() {
  const t = useT();
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 900,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, []);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <Reanimated.View entering={ZoomIn.duration(400)} style={hStyles.spinnerWrap}>
      <Animated.View style={[hStyles.spinnerRing, { transform: [{ rotate }] }]} />
      <View style={hStyles.spinnerInner}>
        <Ionicons name="receipt-outline" size={24} color="#5B94D3" />
      </View>
      <Reanimated.Text entering={FadeIn.delay(300).duration(600)} style={hStyles.spinnerText}>
        {t('history.loading')}
      </Reanimated.Text>
    </Reanimated.View>
  );
}

// ── Failed payment info banner ────────────────────────────────────────────────
function FailedBanner({ count }: { count: number }) {
  const t = useT();
  return (
    <Reanimated.View entering={FadeInDown.duration(350)} style={hStyles.bannerWrap}>
      <LinearGradient colors={['#FEF3C7', '#FDE68A']} style={hStyles.bannerGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
        <View style={hStyles.bannerIcon}>
          <Ionicons name="warning" size={20} color="#B45309" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={hStyles.bannerTitle}>
            {t(count === 1 ? 'history.banner.title.one' : 'history.banner.title.other', { count })}
          </Text>
          <Text style={hStyles.bannerBody}>{t('history.banner.body')}</Text>
        </View>
      </LinearGradient>
    </Reanimated.View>
  );
}

// ── Transaction row ───────────────────────────────────────────────────────────
function TxRow({ item, index }: { item: Transaction; index: number }) {
  const t = useT();
  const failed = isFailed(item);
  const unconfirmed = isUnconfirmed(item);

  const iconMap: Record<string, { name: string; color: string; tint: string }> = {
    TIP:         { name: 'cash',           color: colors.success, tint: colors.successTint },
    PAYOUT:      { name: 'wallet',         color: colors.navy,    tint: colors.primaryTint },
    AIRTIME:     { name: 'phone-portrait', color: colors.primary, tint: colors.primaryTint },
    ELECTRICITY: { name: 'flash',          color: colors.warning, tint: colors.warningTint },
  };
  const baseIcon = iconMap[item.type?.toUpperCase()] ?? { name: 'swap-horizontal', color: colors.primary, tint: colors.primaryTint };
  const icon = failed
    ? { name: 'close-circle', color: colors.danger, tint: colors.dangerTint }
    : unconfirmed
      ? { name: 'help-circle', color: colors.warning, tint: colors.warningTint }
      : isPending(item)
        ? { name: 'time', color: colors.info, tint: colors.infoTint }
        : baseIcon;

  const isIncome = item.amount > 0;
  const reason = item.explanation || item.failureReason || t('history.reasonFallback');
  const pending = isPending(item);
  const pill = t(item.status === 'REVERSED' ? 'history.status.reversed' : item.status === 'NOT_COMPLETED' ? 'history.status.notCompleted' : 'history.status.failed');

  // Rows built here from tip attempts get their wording in the app's language;
  // descriptions sent by the server are shown as they are.
  const typeKey = TYPE_KEYS[item.type?.toUpperCase()];
  const description = (item.metadata as any)?.fromAttempt
    ? t(item.status === 'FAILED' ? 'history.attempt.failed' : item.status === 'PENDING' ? 'history.attempt.pending' : 'history.attempt.notPaid')
    : (item as any).description || (typeKey ? t(typeKey) : item.type);

  const metaParts = [
    formatDate(item.date),
    item.time,
    item.paymentMethod,
    item.type?.toUpperCase() === 'TIP' ? viaLabel(item.channel) : null,
  ].filter(Boolean).join(' · ');

  return (
    <Reanimated.View
      entering={FadeInDown.delay(index * 40).springify().damping(18)}
      style={[hStyles.txRow, failed && hStyles.txRowFailed, unconfirmed && hStyles.txRowUnconfirmed]}
    >
      <View style={[hStyles.txIcon, { backgroundColor: icon.tint }]}>
        <Ionicons name={icon.name as any} size={18} color={icon.color} />
      </View>

      <View style={{ flex: 1 }}>
        {/* top row: description + badge + amount */}
        <View style={hStyles.txTopRow}>
          <View style={hStyles.txDescRow}>
            <Text
              style={[hStyles.txDesc, failed && hStyles.txDescFailed]}
              numberOfLines={1}
            >
              {description}
            </Text>
            {failed && (
              <View style={hStyles.failedBadge}>
                <Text style={hStyles.failedBadgeText} numberOfLines={1}>{pill}</Text>
              </View>
            )}
            {item.status === 'COMPLETED' && item.type?.toUpperCase() === 'TIP' && (
              <View style={hStyles.confirmedBadge}>
                <Ionicons name="checkmark-circle" size={9} color="#047857" />
                <Text style={hStyles.confirmedBadgeText} numberOfLines={1}>{t('history.status.confirmed')}</Text>
              </View>
            )}
            {pending && (
              <View style={hStyles.pendingBadge}>
                <Text style={hStyles.pendingBadgeText} numberOfLines={1}>{t('history.status.pending')}</Text>
              </View>
            )}
            {unconfirmed && (
              <View style={hStyles.unconfirmedBadge}>
                <Text style={hStyles.unconfirmedBadgeText} numberOfLines={1}>{t('history.status.pending')}</Text>
              </View>
            )}
            {!failed && (item as any).isAutomatic && (
              <View style={hStyles.autoBadge}>
                <Ionicons name="flash" size={9} color="#059669" />
                <Text style={hStyles.autoBadgeText} numberOfLines={1}>{t('history.status.auto')}</Text>
              </View>
            )}
          </View>
          {(item as any).noAmount ? (
            <Text style={hStyles.noAmount}>{t('history.noAmount')}</Text>
          ) : (
            <View style={hStyles.txAmountBox}>
              <Money
                value={item.amount}
                size={15}
                sign={isIncome ? '+' : '-'}
                strike={failed || unconfirmed}
                color={failed || unconfirmed || pending ? colors.subtle : isIncome ? colors.success : colors.ink}
              />
            </View>
          )}
        </View>

        {/* meta: date · time · payment method */}
        <View style={hStyles.txBottomRow}>
          <Text style={[hStyles.txMeta, { flex: 1 }]}>{metaParts}</Text>
          {!failed && item.balance != null && (
            <View style={hStyles.balRow}>
              <Text style={hStyles.txMeta} numberOfLines={1}>{t('history.bal')} </Text>
              <Money value={item.balance} size={12} weight="semibold" color={colors.muted} />
            </View>
          )}
        </View>

        {/* waiting: say plainly what it is */}
        {pending && !!item.explanation && (
          <View style={hStyles.pendingBox}>
            <Ionicons name="time-outline" size={13} color="#1D4ED8" style={{ marginTop: 1 }} />
            <Text style={hStyles.pendingText}>{item.explanation}</Text>
          </View>
        )}

        {/* unconfirmed: say plainly what it is */}
        {unconfirmed && (
          <View style={hStyles.unconfirmedBox}>
            <Ionicons name="information-circle-outline" size={13} color="#B45309" style={{ marginTop: 1 }} />
            <Text style={hStyles.unconfirmedText}>{item.explanation}</Text>
          </View>
        )}

        {/* completed tips: how much reached the balance */}
        {!failed && !unconfirmed && !pending && item.type?.toUpperCase() === 'TIP' && !!item.explanation && (
          <Text style={hStyles.txExplain}>{item.explanation}</Text>
        )}

        {/* failure reason callout */}
        {failed && (
          <View style={hStyles.reasonBox}>
            <Ionicons name="information-circle-outline" size={13} color="#B91C1C" style={{ marginTop: 1 }} />
            <Text style={hStyles.reasonText}>{reason}</Text>
          </View>
        )}

        {!!item.timeline?.length && (
          <View style={hStyles.timelineBox}>
            {item.timeline.map((st, i) => (
              <View key={i} style={hStyles.timelineRow}>
                <Text style={hStyles.timelineTime}>{st.time}</Text>
                <Text style={hStyles.timelineText}>{st.text}</Text>
              </View>
            ))}
          </View>
        )}

        {(item as any).reference && (
          <Text style={hStyles.txRef}>{t('history.ref', { ref: (item as any).reference })}</Text>
        )}
      </View>
    </Reanimated.View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────
export default function HistoryScreen() {
  const { token, logoutWithMessage } = useAuth();
  const { } = useGuard();
  const { t, lang } = useI18n();

  const [refreshing, setRefreshing]         = useState(false);
  const [loading, setLoading]               = useState(true);
  const [error, setError]                   = useState<string | null>(null);
  const [transactions, setTransactions]     = useState<Transaction[]>([]);
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [selectedPeriod, setSelectedPeriod] = useState('All Time');
  const [showPeriodSheet, setShowPeriodSheet] = useState(false);
  const listRef = useRef<FlatList<Transaction>>(null);
  const [currentPage, setCurrentPage]       = useState(1);
  const itemsPerPage = 10;
  const [showCalendar, setShowCalendar]     = useState(false);
  const [calendarStep, setCalendarStep]     = useState<'start' | 'end'>('start');
  const [markedDates, setMarkedDates]       = useState<Record<string, any>>({});
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate]     = useState('');

  const periodOptions = ['Today', 'Yesterday', 'This Week', 'This Month', 'Last 7 Days', 'Last 30 Days', 'All Time'];

  useEffect(() => {
    if (token) loadData();
    else { setError(t('history.err.notSignedIn')); setLoading(false); }
  }, [token]);

  // Quiet reloads keep the list on screen instead of showing the spinner.
  useLiveRefresh(() => { if (token) loadData(true); });

  const loadData = async (quiet = false) => {
    if (!token) return;
    try {
      if (!quiet) setError(null);
      if (!quiet) setLoading(true);
      const response = await getTransactions('', { limit: 100, withAttempts: true }, token);
      if (!response.success) {
        const err = response.error || '';
        if (err.includes('Unauthorised') || err.includes('expired') || err.includes('invalid')) {
          await logoutWithMessage(t('history.err.sessionExpired'));
          return;
        }
        setError(err || t('history.err.loadFailed'));
        return;
      }
      const txs: Transaction[] = response.data?.transactions || [];
      // The server sends every unpaid, failed and waiting tip with the payments, so
      // History is always the whole picture.
      if ((response.data as any)?.includesTipAttempts) { setTransactions(txs); return; }

      // Older server: fetch the tip attempts separately (retrying), and never show a
      // list without them as if it were complete.
      let activity = await getTipActivity(token, 90);
      for (let i = 0; i < 2 && !activity.success; i++) {
        await new Promise(r => setTimeout(r, 1500));
        activity = await getTipActivity(token, 90);
      }
      if (!activity.success) {
        if (!quiet) setError(t('history.err.incomplete'));
        return;
      }
      const attempts = activity.data?.attempts || [];
      const unfinished = attempts.filter(a => a.status !== 'SUCCESS');
      // The attempt row is the accurate one: drop old transaction rows for the same
      // attempt (the "unconfirmed" records the old system wrote).
      const attemptRefs = new Set(unfinished.map(a => a.reference).filter(Boolean) as string[]);
      const kept = txs.filter(t => !(t.status !== 'COMPLETED' && (attemptRefs.has(t.reference || '') || attemptRefs.has(String((t.metadata as any)?.tippaReference || '')))));
      const merged = [...kept, ...unfinished.map(attemptToRow)]
        .sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime());
      setTransactions(merged);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('history.err.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [token]);

  // ── Calendar helpers ────────────────────────────────────────────────────────
  const onDayPress = (day: DateData) => {
    const d = day.dateString;
    if (calendarStep === 'start') {
      setCustomStartDate(d);
      setCustomEndDate('');
      setMarkedDates({ [d]: { startingDay: true, color: '#5B94D3', textColor: '#fff' } });
      setCalendarStep('end');
    } else {
      if (d < customStartDate) {
        setCustomStartDate(d);
        setMarkedDates({ [d]: { startingDay: true, color: '#5B94D3', textColor: '#fff' } });
        setCalendarStep('end');
        return;
      }
      setCustomEndDate(d);
      const marks: Record<string, any> = {};
      const cursor = new Date(customStartDate);
      const end = new Date(d);
      while (cursor <= end) {
        const key = cursor.toISOString().split('T')[0];
        const isStart = key === customStartDate;
        const isEnd = key === d;
        marks[key] = {
          ...(isStart ? { startingDay: true } : {}),
          ...(isEnd ? { endingDay: true } : {}),
          color: isStart || isEnd ? '#5B94D3' : '#BFDBFE',
          textColor: isStart || isEnd ? '#fff' : '#1D4ED8',
        };
        cursor.setDate(cursor.getDate() + 1);
      }
      setMarkedDates(marks);
      setCalendarStep('start');
    }
  };

  const applyCalendarRange = () => {
    if (!customStartDate || !customEndDate) return;
    setSelectedPeriod(`Custom: ${customStartDate} → ${customEndDate}`);
    setCurrentPage(1);
    setShowCalendar(false);
  };

  const clearCalendar = () => {
    setCustomStartDate(''); setCustomEndDate('');
    setMarkedDates({}); setCalendarStep('start');
  };

  // ── Filtering ───────────────────────────────────────────────────────────────
  const isDateInPeriod = (dateString: string, period: string): boolean => {
    const txDate = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
    if (period.startsWith('Custom:') && customStartDate && customEndDate) {
      const end = new Date(customEndDate); end.setHours(23, 59, 59, 999);
      return txDate >= new Date(customStartDate) && txDate <= end;
    }
    switch (period) {
      case 'Today':      return txDate.toDateString() === today.toDateString();
      case 'Yesterday':  return txDate.toDateString() === yesterday.toDateString();
      case 'This Week':  { const s = new Date(today); s.setDate(today.getDate() - today.getDay()); return txDate >= s && txDate <= today; }
      case 'This Month': { const s = new Date(today.getFullYear(), today.getMonth(), 1); return txDate >= s && txDate <= today; }
      case 'Last 7 Days':  { const s = new Date(today); s.setDate(today.getDate() - 7); return txDate >= s && txDate <= today; }
      case 'Last 30 Days': { const s = new Date(today); s.setDate(today.getDate() - 30); return txDate >= s && txDate <= today; }
      default: return true;
    }
  };

  const filteredTransactions = transactions.filter(tx => {
    if (!isDateInPeriod(tx.date, selectedPeriod)) return false;
    switch (selectedFilter) {
      case 'successful': return isCompleted(tx);
      case 'failed':     return isFailed(tx);
      case 'pending':    return isPending(tx) || isUnconfirmed(tx);
      case 'tips':       return tx.type.toUpperCase() === 'TIP';
      case 'payouts':    return tx.type.toUpperCase() === 'PAYOUT';
      default:           return true;
    }
  });

  // Summary: only money that actually moved (not failed, unconfirmed or pending)
  const completedTxs = filteredTransactions.filter(isCompleted);
  const income   = completedTxs.filter(t => t.type.toUpperCase() === 'TIP').reduce((s, t) => s + t.amount, 0);
  const expenses = completedTxs.filter(t => ['PAYOUT','AIRTIME','ELECTRICITY','VOUCHER'].includes(t.type.toUpperCase())).reduce((s, t) => s + Math.abs(t.amount), 0);
  const netAmount = income - expenses;

  // Failed count across full unfiltered list (for banner + badge)
  const totalFailedCount = transactions.filter(isFailed).length;
  const totalPendingCount = transactions.filter(t => isPending(t) || isUnconfirmed(t)).length;

  const totalPages = Math.ceil(filteredTransactions.length / itemsPerPage);
  const paginatedTransactions = filteredTransactions.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Quick month chips
  const quickMonths = Array.from({ length: 3 }, (_, i) => {
    const now = new Date();
    const month = now.getMonth() - i;
    const adjustedYear = now.getFullYear() + Math.floor(month / 12);
    const adjustedMonth = ((month % 12) + 12) % 12;
    const label = new Date(adjustedYear, adjustedMonth, 1).toLocaleString(lang === 'fr' ? 'fr-FR' : lang === 'zu' ? 'zu-ZA' : 'en-ZA', { month: 'long', year: 'numeric' });
    const start = `${adjustedYear}-${String(adjustedMonth + 1).padStart(2, '0')}-01`;
    const lastDay = new Date(adjustedYear, adjustedMonth + 1, 0).getDate();
    const end = `${adjustedYear}-${String(adjustedMonth + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return { label, start, end };
  });

  // ── Filter chips config ─────────────────────────────────────────────────────
  const filterChips = [
    { key: 'all',        label: t('common.all') },
    { key: 'successful', label: t('history.filter.successful') },
    { key: 'failed',     label: t('history.filter.failed'), badge: totalFailedCount > 0 ? totalFailedCount : undefined, danger: true },
    { key: 'pending',    label: t('history.filter.pending'), badge: totalPendingCount > 0 ? totalPendingCount : undefined },
    { key: 'tips',       label: t('history.filter.tips') },
    { key: 'payouts',    label: t('history.filter.payouts') },
  ];

  // ── Empty state label ────────────────────────────────────────────────────────
  const periodLabel = periodText(t, selectedPeriod);
  const emptyKeys: Record<string, TKey> = {
    failed: 'history.empty.failed',
    pending: 'history.empty.pending',
    successful: 'history.empty.successful',
    tips: 'history.empty.tips',
    payouts: 'history.empty.payouts',
  };
  const emptyLabel = t(emptyKeys[selectedFilter] ?? 'history.empty.all', { period: periodLabel });

  const goToPage = (page: number) => {
    setCurrentPage(page);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  // Everything above the rows scrolls with them, so no part of the screen is ever
  // pinned and the list keeps its room even with large phone text.
  const listHeader = (
    <View>
      <LinearGradient colors={colors.gradient} style={hStyles.header}>
        <Text style={hStyles.headerTitle}>{t('tabs.history')}</Text>
        <Text style={hStyles.headerSub}>{t('history.subtitle')}</Text>
        <View style={hStyles.summaryRow}>
          {[
            { key: 'income',   label: t('history.income'),   amount: income,              color: colors.onBrandIncome,  icon: 'arrow-down-circle-outline', sign: '' },
            { key: 'expenses', label: t('history.expenses'), amount: expenses,            color: colors.onBrandExpense, icon: 'arrow-up-circle-outline',   sign: '' },
            { key: 'net',      label: t('history.net'),      amount: Math.abs(netAmount), color: colors.onBrand,        icon: netAmount >= 0 ? 'trending-up-outline' : 'trending-down-outline', sign: netAmount < 0 ? '-' : '' },
          ].map((s, i) => (
            <React.Fragment key={s.key}>
              {i > 0 && <View style={hStyles.summaryDivider} />}
              <View style={hStyles.summaryCard}>
                <View style={hStyles.summaryIconRow}>
                  <Ionicons name={s.icon as any} size={13} color={s.color} />
                  <Text style={hStyles.summaryLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{s.label}</Text>
                </View>
                <Money value={s.amount} size={17} weight="heavy" sign={s.sign as any} color={s.color} />
              </View>
            </React.Fragment>
          ))}
        </View>
      </LinearGradient>

      <View style={hStyles.filterBar}>
        <TouchableOpacity style={hStyles.periodBtn} onPress={() => setShowPeriodSheet(true)} activeOpacity={0.7}>
          <Ionicons name="calendar-outline" size={15} color={colors.primary} />
          <Text style={hStyles.periodBtnText} numberOfLines={1}>{periodLabel}</Text>
          <Ionicons name="chevron-down" size={14} color={colors.subtle} />
        </TouchableOpacity>
        <TouchableOpacity style={hStyles.customBtn} onPress={() => { clearCalendar(); setShowCalendar(true); }} activeOpacity={0.7}>
          <Ionicons name="calendar" size={15} color={colors.primary} />
          <Text style={hStyles.customBtnText} numberOfLines={1}>{t('history.calendar')}</Text>
        </TouchableOpacity>
      </View>

      <View style={hStyles.pillBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={hStyles.pillRow}>
          {filterChips.map(f => {
            const active = selectedFilter === f.key;
            const isDanger = f.danger;
            return (
              <TouchableOpacity
                key={f.key}
                onPress={() => { setSelectedFilter(f.key); goToPage(1); }}
                style={[
                  hStyles.pill,
                  active && (isDanger ? hStyles.pillActiveDanger : hStyles.pillActive),
                  !active && isDanger && hStyles.pillDanger,
                ]}
                activeOpacity={0.7}
              >
                <Text style={[hStyles.pillText, active && hStyles.pillTextActive, !active && isDanger && hStyles.pillTextDanger]} numberOfLines={1}>
                  {f.label}
                </Text>
                {f.badge != null && (
                  <View style={[hStyles.pillBadge, !isDanger && { backgroundColor: colors.primary }, active && { backgroundColor: 'rgba(255,255,255,0.3)' }]}>
                    <Text style={hStyles.pillBadgeText}>{f.badge}</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <Text style={hStyles.countText}>
          {t(filteredTransactions.length === 1 ? 'history.count.one' : 'history.count.other', { count: filteredTransactions.length })}
        </Text>
      </View>

      {totalFailedCount > 0 && selectedFilter !== 'failed' && <FailedBanner count={totalFailedCount} />}
    </View>
  );

  const listFooter = totalPages > 1 ? (
    <View style={hStyles.pagination}>
      <TouchableOpacity style={[hStyles.pageBtn, currentPage === 1 && hStyles.pageBtnDisabled]} onPress={() => goToPage(Math.max(1, currentPage - 1))} disabled={currentPage === 1} accessibilityRole="button" accessibilityLabel={t('history.prevPage')}>
        <Ionicons name="chevron-back" size={16} color={currentPage === 1 ? colors.subtle : colors.primary} />
      </TouchableOpacity>
      <Text style={hStyles.pageText}>{t('history.page', { page: currentPage, total: totalPages })}</Text>
      <TouchableOpacity style={[hStyles.pageBtn, currentPage === totalPages && hStyles.pageBtnDisabled]} onPress={() => goToPage(Math.min(totalPages, currentPage + 1))} disabled={currentPage === totalPages} accessibilityRole="button" accessibilityLabel={t('history.nextPage')}>
        <Ionicons name="chevron-forward" size={16} color={currentPage === totalPages ? colors.subtle : colors.primary} />
      </TouchableOpacity>
    </View>
  ) : null;

  return (
    <SafeAreaView style={hStyles.container} edges={['top', 'left', 'right']}>
      <FlatList
        ref={listRef}
        data={paginatedTransactions}
        renderItem={({ item, index }) => <TxRow item={item} index={index} />}
        keyExtractor={item => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24, flexGrow: 1 }}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        ListEmptyComponent={
          loading ? <Spinner /> : error ? (
            <Reanimated.View entering={FadeIn} style={hStyles.centeredState}>
              <View style={hStyles.stateIconBg}><Ionicons name="alert-circle-outline" size={32} color={colors.danger} /></View>
              <Text style={[hStyles.stateTitle, { color: colors.danger }]}>{t('history.err.title')}</Text>
              <View style={hStyles.errorCard}>
                <Text style={hStyles.errorCardText}>{error}</Text>
              </View>
              <TouchableOpacity style={hStyles.retryBtn} onPress={() => loadData()}>
                <Text style={hStyles.retryText}>{t('common.retry')}</Text>
              </TouchableOpacity>
            </Reanimated.View>
          ) : (
            <Reanimated.View entering={ZoomIn.springify()} style={hStyles.centeredState}>
              <View style={[hStyles.stateIconBg, selectedFilter === 'failed' && { backgroundColor: colors.successTint }]}>
                <Ionicons
                  name={selectedFilter === 'failed' ? 'checkmark-circle-outline' : 'receipt-outline'}
                  size={32}
                  color={selectedFilter === 'failed' ? colors.success : colors.subtle}
                />
              </View>
              <Text style={hStyles.stateTitle}>
                {t(selectedFilter === 'failed' ? 'history.empty.failedTitle' : 'history.empty.title')}
              </Text>
              <Text style={hStyles.stateText}>{emptyLabel}</Text>
            </Reanimated.View>
          )
        }
      />

      {/* ── Period sheet ── */}
      <Modal visible={showPeriodSheet} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setShowPeriodSheet(false)}>
        <Pressable style={hStyles.sheetBackdrop} onPress={() => setShowPeriodSheet(false)}>
          <Pressable style={hStyles.sheet} onPress={() => {}}>
            <View style={hStyles.sheetHandle} />
            <Text style={[hStyles.sheetTitle, { marginBottom: 12 }]}>{t('history.period.sheetTitle')}</Text>
            <ScrollView>
              {periodOptions.map(p => (
                <TouchableOpacity
                  key={p}
                  onPress={() => { setSelectedPeriod(p); setShowPeriodSheet(false); goToPage(1); }}
                  style={[hStyles.dropdownItem, p === selectedPeriod && hStyles.dropdownItemActive]}
                >
                  <Text style={[hStyles.dropdownText, p === selectedPeriod && hStyles.dropdownTextActive]}>{periodText(t, p)}</Text>
                  {p === selectedPeriod && <Ionicons name="checkmark" size={16} color={colors.primary} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

        {/* ── Calendar Modal ── */}
        <Modal visible={showCalendar} animationType="slide" transparent statusBarTranslucent onRequestClose={() => setShowCalendar(false)}>
          <View style={hStyles.sheetBackdrop}>
            <Reanimated.View entering={FadeInDown.springify().damping(20)} style={hStyles.sheet}>
              <View style={hStyles.sheetHandle} />
              <View style={hStyles.sheetHeader}>
                <Text style={hStyles.sheetTitle}>{t('history.cal.title')}</Text>
                <TouchableOpacity onPress={() => setShowCalendar(false)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }} accessibilityRole="button" accessibilityLabel={t('common.close')}>
                  <Ionicons name="close-circle" size={26} color="#9CA3AF" />
                </TouchableOpacity>
              </View>

              <Reanimated.View entering={FadeIn.delay(100).duration(300)} style={hStyles.stepRow}>
                <View style={[hStyles.stepDot, calendarStep === 'start' && hStyles.stepDotActive]}>
                  <Text style={[hStyles.stepDotText, calendarStep === 'start' && { color: '#fff' }]}>1</Text>
                </View>
                <View style={hStyles.stepLine} />
                <View style={[hStyles.stepDot, calendarStep === 'end' && hStyles.stepDotActive]}>
                  <Text style={[hStyles.stepDotText, calendarStep === 'end' && { color: '#fff' }]}>2</Text>
                </View>
                <Text style={hStyles.stepHint}>
                  {t(calendarStep === 'start' ? 'history.cal.tapStart' : 'history.cal.tapEnd')}
                </Text>
              </Reanimated.View>

              {(customStartDate || customEndDate) && (
                <Reanimated.View entering={ZoomIn.springify().damping(16)} style={hStyles.rangeDisplay}>
                  <View style={hStyles.rangeItem}>
                    <Text style={hStyles.rangeLabel}>{t('history.cal.from')}</Text>
                    <Text style={hStyles.rangeDate}>{customStartDate || t('history.cal.pickDate')}</Text>
                  </View>
                  <Ionicons name="arrow-forward" size={16} color="#9CA3AF" />
                  <View style={hStyles.rangeItem}>
                    <Text style={hStyles.rangeLabel}>{t('history.cal.to')}</Text>
                    <Text style={hStyles.rangeDate}>{customEndDate || t('history.cal.pickDate')}</Text>
                  </View>
                </Reanimated.View>
              )}

              <Calendar
                onDayPress={onDayPress}
                markingType="period"
                markedDates={markedDates}
                theme={{
                  backgroundColor: '#fff',
                  calendarBackground: '#fff',
                  textSectionTitleColor: '#5B94D3',
                  selectedDayBackgroundColor: '#5B94D3',
                  selectedDayTextColor: '#fff',
                  todayTextColor: '#5B94D3',
                  dayTextColor: '#111827',
                  textDisabledColor: '#D1D5DB',
                  arrowColor: '#5B94D3',
                  monthTextColor: '#111827',
                  textDayFontFamily: 'Nunito-Regular',
                  textMonthFontFamily: 'Nunito-Bold',
                  textDayHeaderFontFamily: 'Nunito-SemiBold',
                  textDayFontSize: 14,
                  textMonthFontSize: 16,
                  textDayHeaderFontSize: 12,
                }}
              />

              <Text style={[hStyles.inputLabel, { marginTop: 12 }]}>{t('history.cal.quick')}</Text>
              <View style={hStyles.quickRow}>
                {quickMonths.map(m => (
                  <TouchableOpacity
                    key={m.start}
                    style={hStyles.quickChip}
                    onPress={() => {
                      setCustomStartDate(m.start);
                      setCustomEndDate(m.end);
                      const marks: Record<string, any> = {};
                      const cursor = new Date(m.start);
                      const end = new Date(m.end);
                      while (cursor <= end) {
                        const key = cursor.toISOString().split('T')[0];
                        marks[key] = {
                          ...(key === m.start ? { startingDay: true } : {}),
                          ...(key === m.end ? { endingDay: true } : {}),
                          color: key === m.start || key === m.end ? '#5B94D3' : '#BFDBFE',
                          textColor: key === m.start || key === m.end ? '#fff' : '#1D4ED8',
                        };
                        cursor.setDate(cursor.getDate() + 1);
                      }
                      setMarkedDates(marks);
                      setCalendarStep('start');
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={hStyles.quickChipText}>{m.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={hStyles.sheetActions}>
                <TouchableOpacity style={hStyles.cancelBtn} onPress={clearCalendar}>
                  <Text style={hStyles.cancelText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{t('history.cal.clear')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[hStyles.applyBtn, (!customStartDate || !customEndDate) && { opacity: 0.5 }]}
                  onPress={applyCalendarRange}
                  disabled={!customStartDate || !customEndDate}
                >
                  <Text style={hStyles.applyText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{t('history.cal.apply')}</Text>
                </TouchableOpacity>
              </View>
            </Reanimated.View>
          </View>
        </Modal>

    </SafeAreaView>
  );
}

const hStyles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: colors.surface },

  // Header
  header:       { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24 },
  headerTitle:  { fontSize: 26, fontFamily: fonts.bold, color: colors.onBrand, marginBottom: 2 },
  headerSub:    { fontSize: 13, fontFamily: fonts.regular, color: colors.onBrandMuted, marginBottom: 18 },
  summaryRow:   { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.13)', borderRadius: 16, paddingVertical: 14, paddingHorizontal: 10 },
  summaryCard:  { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  summaryIconRow:{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', gap: 4, marginBottom: 6 },
  summaryLabel: { fontSize: 12, color: colors.onBrandMuted, fontFamily: fonts.semibold, flexShrink: 1 },
  summaryDivider:{ width: 1, backgroundColor: 'rgba(255,255,255,0.22)', marginVertical: 2 },

  // Failed banner
  bannerWrap:       { marginHorizontal: 12, marginTop: 12, marginBottom: 6, borderRadius: 14, overflow: 'hidden' },
  bannerGradient:   { flexDirection: 'row', alignItems: 'flex-start', padding: 12, gap: 10 },
  bannerIcon:       { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(181,71,8,0.14)', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 },
  bannerTitle:      { fontSize: 14, fontFamily: fonts.bold, color: colors.warningInk, marginBottom: 4 },
  bannerBody:       { fontSize: 13, fontFamily: fonts.regular, color: colors.warningInk, lineHeight: 19 },

  // Filter bar
  filterBar:    { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 },
  periodBtn:    { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primaryTint, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, flex: 1, minHeight: 44 },
  periodBtnText:{ fontSize: 14, color: colors.primary, fontFamily: fonts.semibold, flex: 1 },
  customBtn:    { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primaryTint, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, minHeight: 44, maxWidth: '45%' },
  customBtnText:{ fontSize: 14, color: colors.primary, fontFamily: fonts.semibold, flexShrink: 1 },
  dropdownItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 14, borderRadius: 12, minHeight: 48 },
  dropdownItemActive: { backgroundColor: colors.primaryTint },
  dropdownText: { fontSize: 15, fontFamily: fonts.regular, color: colors.text, flexShrink: 1 },
  dropdownTextActive: { color: colors.primary, fontFamily: fonts.bold },

  // Pills
  pillBar:           { backgroundColor: colors.card, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  pillRow:           { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 8 },
  pill:              { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: colors.lineSoft, minHeight: 36 },
  pillActive:        { backgroundColor: colors.primary },
  pillActiveDanger:  { backgroundColor: colors.danger },
  pillDanger:        { backgroundColor: colors.dangerTint, borderWidth: 1, borderColor: '#FBD0CB' },
  pillText:          { fontSize: 13, fontFamily: fonts.semibold, color: colors.text },
  pillTextActive:    { color: colors.onBrand },
  pillTextDanger:    { color: colors.danger },
  pillBadge:         { backgroundColor: colors.danger, borderRadius: 9, minWidth: 18, height: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  pillBadgeText:     { fontSize: 11, fontFamily: fonts.numBold, color: colors.onBrand, fontVariant: ['tabular-nums'] },
  countText:         { fontSize: 12, fontFamily: fonts.regular, color: colors.muted, paddingHorizontal: 16, paddingTop: 10 },

  // Transaction rows
  txRow:         { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.lineSoft, paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  txRowFailed:   { backgroundColor: '#FFF8F7' },
  txRowUnconfirmed: { backgroundColor: '#FFFCF5' },
  txExplain:     { fontSize: 13, fontFamily: fonts.regular, color: colors.text, marginTop: 4, lineHeight: 18 },
  txIcon:        { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  txTopRow:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 },
  // Badges wrap under a long description instead of squeezing it to nothing.
  txDescRow:     { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', flex: 1, columnGap: 6, rowGap: 4 },
  txDesc:        { fontSize: 15, fontFamily: fonts.semibold, color: colors.ink, flexShrink: 1 },
  txDescFailed:  { color: colors.dangerInk },
  txAmountBox:   { maxWidth: '45%', alignItems: 'flex-end' },
  txBottomRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  balRow:        { flexDirection: 'row', alignItems: 'center', maxWidth: '45%' },
  txMeta:        { fontSize: 12, fontFamily: fonts.regular, color: colors.muted },
  txRef:         { fontSize: 11, fontFamily: fonts.regular, color: colors.subtle, marginTop: 3 },

  // Badges
  autoBadge:     { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.successTint, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2, gap: 3 },
  autoBadgeText: { fontSize: 10, fontFamily: fonts.bold, color: colors.successInk },
  failedBadge:   { backgroundColor: colors.dangerTint, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  unconfirmedBadge:{ backgroundColor: colors.warningTint, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  noAmount:      { fontSize: 12, fontFamily: fonts.semibold, color: colors.subtle, maxWidth: '45%', textAlign: 'right' },
  confirmedBadge:{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: colors.successTint, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  confirmedBadgeText:{ fontSize: 10, fontFamily: fonts.bold, color: colors.successInk, textTransform: 'uppercase', letterSpacing: 0.3 },
  timelineBox:   { marginTop: 8, borderLeftWidth: 2, borderLeftColor: colors.line, paddingLeft: 10, gap: 4 },
  timelineRow:   { flexDirection: 'row', gap: 8 },
  timelineTime:  { fontSize: 12, fontFamily: fonts.numSemibold, color: colors.muted, minWidth: 40, fontVariant: ['tabular-nums'] },
  timelineText:  { flex: 1, fontSize: 13, fontFamily: fonts.regular, color: colors.text, lineHeight: 18 },
  pendingBadge:  { backgroundColor: colors.infoTint, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  pendingBadgeText:{ fontSize: 10, fontFamily: fonts.bold, color: colors.infoInk, textTransform: 'uppercase', letterSpacing: 0.3 },
  pendingBox:    { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 6, backgroundColor: colors.infoTint, borderRadius: 10, padding: 9 },
  pendingText:   { fontSize: 12, fontFamily: fonts.regular, color: colors.infoInk, flex: 1, lineHeight: 17 },
  unconfirmedBadgeText:{ fontSize: 10, fontFamily: fonts.bold, color: colors.warning, textTransform: 'uppercase', letterSpacing: 0.3 },
  channelBadge:  { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  channelBadgeText:{ fontSize: 10, fontFamily: fonts.bold },
  unconfirmedBox:{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 6, backgroundColor: colors.warningTint, borderRadius: 10, padding: 9, borderWidth: 1, borderColor: '#FCE3B4' },
  unconfirmedText:{ fontSize: 12, fontFamily: fonts.regular, color: colors.warningInk, flex: 1, lineHeight: 17 },
  failedBadgeText:{ fontSize: 10, fontFamily: fonts.bold, color: colors.danger, textTransform: 'uppercase', letterSpacing: 0.3 },

  // Failure reason callout
  reasonBox:    { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 6, backgroundColor: colors.dangerTint, borderRadius: 10, padding: 9 },
  reasonText:   { fontSize: 12, fontFamily: fonts.regular, color: colors.dangerInk, flex: 1, lineHeight: 17 },

  // Spinner
  spinnerWrap:  { alignItems: 'center', justifyContent: 'center', paddingVertical: 64 },
  spinnerRing:  { width: 56, height: 56, borderRadius: 28, borderWidth: 3, borderColor: colors.primarySoft, borderTopColor: 'transparent', position: 'absolute' },
  spinnerInner: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  spinnerText:  { marginTop: 24, fontSize: 14, fontFamily: fonts.regular, color: colors.muted },

  // Empty / error states
  centeredState:{ alignItems: 'center', justifyContent: 'center', paddingVertical: 56, paddingHorizontal: 32, flexGrow: 1 },
  stateIconBg:  { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.lineSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  stateTitle:   { fontSize: 16, fontFamily: fonts.bold, color: colors.ink, marginBottom: 6, textAlign: 'center' },
  stateText:    { fontSize: 14, fontFamily: fonts.regular, color: colors.muted, textAlign: 'center', lineHeight: 20 },
  errorCard:    { borderWidth: 1, borderColor: '#FBD0CB', backgroundColor: colors.dangerTint, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10, marginBottom: 12, width: '100%' },
  errorCardText:{ fontSize: 13, fontFamily: fonts.regular, color: colors.dangerInk, textAlign: 'center' },
  retryBtn:     { marginTop: 4, backgroundColor: colors.primary, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 },
  retryText:    { color: colors.onBrand, fontFamily: fonts.bold, fontSize: 14 },

  // Pagination
  pagination:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line },
  pageBtn:      { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  pageBtnDisabled:{ backgroundColor: colors.lineSoft },
  pageText:     { fontSize: 14, color: colors.text, fontFamily: fonts.semibold, flexShrink: 1, textAlign: 'center', marginHorizontal: 8 },

  // Bottom sheets
  sheetBackdrop:{ flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet:        { backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, maxHeight: '90%' },
  sheetHandle:  { width: 40, height: 4, backgroundColor: colors.line, borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  sheetHeader:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  sheetTitle:   { fontSize: 18, fontFamily: fonts.bold, color: colors.ink, flexShrink: 1 },
  inputLabel:   { fontSize: 13, fontFamily: fonts.semibold, color: colors.text, marginBottom: 8 },
  stepRow:      { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  stepDot:      { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.lineSoft, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.line },
  stepDotActive:{ backgroundColor: colors.primary, borderColor: colors.primary },
  stepDotText:  { fontSize: 12, fontFamily: fonts.numBold, color: colors.subtle },
  stepLine:     { flex: 1, height: 2, backgroundColor: colors.line, maxWidth: 20 },
  stepHint:     { fontSize: 13, fontFamily: fonts.regular, color: colors.muted, flex: 1 },
  rangeDisplay: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', backgroundColor: colors.primaryTint, borderRadius: 12, padding: 12, marginBottom: 12 },
  rangeItem:    { alignItems: 'center', flexShrink: 1 },
  rangeLabel:   { fontSize: 12, fontFamily: fonts.regular, color: colors.muted, marginBottom: 2 },
  rangeDate:    { fontSize: 14, fontFamily: fonts.numBold, color: colors.primary, fontVariant: ['tabular-nums'] },
  quickRow:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  quickChip:    { backgroundColor: colors.primaryTint, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9 },
  quickChipText:{ fontSize: 13, color: colors.primary, fontFamily: fonts.semibold },
  sheetActions: { flexDirection: 'row', gap: 12 },
  cancelBtn:    { flex: 1, backgroundColor: colors.lineSoft, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  cancelText:   { color: colors.text, fontFamily: fonts.semibold, fontSize: 15 },
  applyBtn:     { flex: 1, backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  applyText:    { color: colors.onBrand, fontFamily: fonts.bold, fontSize: 15 },
});
