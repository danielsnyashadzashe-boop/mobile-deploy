import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Image,
  Modal,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Money } from '../../components/Money';
import { colors, fonts } from '../../src/theme';
import { TippaLogo } from '../../components/TippaLogo';
import { useAuth } from '../../contexts/AuthContext';
import { useGuard } from '../../contexts/GuardContext';
import { useNotifications } from '../../contexts/NotificationContext';
import { getTransactions, getTipActivity, TipAttempt } from '../../services/mobileApiService';
import { QrCodesCard } from '../../components/QrCodesCard';
import { TipFeedRow } from '../../components/TipFeedRow';
import { buildTipFeed, localDay, tipLinkFor } from '../../src/lib/tips';
import { useLiveRefresh } from '../../src/lib/useLiveRefresh';
import { useT } from '../../src/i18n';
import LanguageToggle from '../../components/LanguageToggle';

type ComingSoon = '' | 'airtime' | 'electricity';
type AlertModalState = { visible: boolean; type: 'success' | 'error' | 'info'; title: string; message: string };

export default function DashboardScreen() {
  const router = useRouter();
  const t = useT();
  const { guard: authGuard, token, refreshGuard } = useAuth();
  const { guardData: rawGuardData, isLoading: guardLoading } = useGuard();
  const { unreadCount } = useNotifications();
  const guardData = rawGuardData ?? (authGuard ? {
    id: authGuard.guardId,
    guardId: (authGuard as any).guardPublicId ?? authGuard.guardId,
    name: authGuard.phone,
    surname: '',
    fullName: authGuard.phone,
    email: null,
    phone: authGuard.phone,
    balance: 0,
    totalEarnings: 0,
    status: 'ACTIVE',
    qrCode: null,
    qrCodeUrl: null,
    tipLink: null,
    location: null,
  } : null);

  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showComingSoon, setShowComingSoon] = useState(false);
  const [comingSoonFeature, setComingSoonFeature] = useState<ComingSoon>('');
  const [transactions, setTransactions] = useState<any[]>([]);
  const [todayEarnings, setTodayEarnings] = useState(0);
  const [weekEarnings, setWeekEarnings] = useState(0);
  const [totalTips, setTotalTips] = useState(0);
  const [attempts, setAttempts] = useState<TipAttempt[]>([]);
  const [alertModal, setAlertModal] = useState<AlertModalState>({
    visible: false, type: 'info', title: '', message: '',
  });

  const showAlert = (type: AlertModalState['type'], title: string, message: string) =>
    setAlertModal({ visible: true, type, title, message });

  useEffect(() => {
    if (authGuard && token) {
      loadAdditionalData();
    } else if (!authGuard && !token) {
      setError(t('dashboard.errNoProfile'));
      setLoading(false);
    }
  }, [authGuard, token]);

  // Recent tips and today's totals stay current while the dashboard is open.
  useLiveRefresh(() => { if (authGuard && token) loadAdditionalData(); });

  const loadAdditionalData = async () => {
    if (!authGuard) return;
    try {
      setError(null);

      if (token) {
        const [txResponse, activity] = await Promise.all([
          getTransactions('', { limit: 100 }, token),
          getTipActivity(token, 30),
        ]);
        if (activity.success && activity.data) setAttempts(activity.data.attempts);
        if (txResponse.success && txResponse.data?.transactions) {
          const txList = txResponse.data.transactions;
          setTransactions(txList);

          // Only tips that were actually paid count. Failed, unconfirmed and pending
          // ones are listed in Tip activity but never added up as money.
          const paidTips = txList.filter((t: any) => t.type === 'TIP' && t.status === 'COMPLETED');
          const today = localDay();
          setTodayEarnings(paidTips.filter((t: any) => localDay(new Date(t.createdAt)) === today).reduce((sum: number, t: any) => sum + (t.amount || 0), 0));

          const weekAgo = new Date();
          weekAgo.setDate(weekAgo.getDate() - 7);
          setWeekEarnings(paidTips.filter((t: any) => new Date(t.createdAt) >= weekAgo).reduce((sum: number, t: any) => sum + (t.amount || 0), 0));

          setTotalTips(paidTips.length);
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : t('dashboard.errNetwork');
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshGuard();
      await loadAdditionalData();
    } finally {
      setRefreshing(false);
    }
  }, [authGuard, refreshGuard]);

  const handleQuickAction = (action: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (action === 'airtime') { setComingSoonFeature('airtime'); setShowComingSoon(true); }
    if (action === 'electricity') { setComingSoonFeature('electricity'); setShowComingSoon(true); }
  };

  const calculateInsAndOuts = () => {
    // Completed money only: a failed or unconfirmed tip never reached the balance.
    const done = transactions.filter(t => (t.status || 'COMPLETED') === 'COMPLETED');
    const income = done.filter(t => t.type === 'TIP').reduce((sum, t) => sum + (t.amount || 0), 0);
    const expenses = done.filter(t => t.type !== 'TIP').reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);
    return { income, expenses };
  };

  const { income, expenses } = calculateInsAndOuts();
  const maxAmount = Math.max(income, expenses, 1);
  const incomeWidth = maxAmount > 0 ? (income / maxAmount) * 100 : 0;
  const expenseWidth = maxAmount > 0 ? (expenses / maxAmount) * 100 : 0;

  const comingSoonName = comingSoonFeature === 'airtime' ? t('dashboard.soon.airtime') : comingSoonFeature === 'electricity' ? t('dashboard.soon.electricity') : '';
  // The feature name is shown in bold inside the sentence, wherever each language puts it.
  const [soonBefore, soonAfter = ''] = t('dashboard.soon.body').split('{feature}');
  const guardName = guardData?.fullName || authGuard?.phone || t('dashboard.guardFallback');

  const alertIcon = alertModal.type === 'success' ? 'checkmark-circle' : alertModal.type === 'error' ? 'alert-circle' : 'information-circle';
  const alertColor = alertModal.type === 'success' ? '#10B981' : alertModal.type === 'error' ? '#EF4444' : '#5B94D3';

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top', 'left', 'right']}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        {/* Header with Logo */}
        <LinearGradient colors={['#5B94D3', '#11468F']} className="px-6 pt-4 pb-8">
          {/* Language toggle and bell icon row */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <LanguageToggle onDark />
            <TouchableOpacity
              onPress={() => router.push('/notifications')}
              style={bellStyles.btn}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t('dashboard.notifications')}
            >
              <Ionicons name="notifications-outline" size={22} color="#fff" />
              {unreadCount > 0 && (
                <View style={bellStyles.badge}>
                  <Text style={bellStyles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          <View className="items-center mb-6">
            <TippaLogo size={160} />
          </View>
          <View className="items-center mb-6">
            <Text className="text-white/80 text-sm">Tippa Payment Solutions</Text>
            <Text className="text-white text-2xl font-bold text-center">
              {guardName}
            </Text>
          </View>

          {/* Your QR codes: the Tippa QR (new lanyard) and the Netcash QR (original lanyard) */}
          {(loading || guardLoading) ? (
            <View className="bg-white rounded-2xl p-6 shadow-md items-center">
              <View className="py-20 items-center">
                <ActivityIndicator size="large" color="#5B94D3" />
                <Text className="text-sm text-gray-500 mt-4">{t('dashboard.loadingQr')}</Text>
              </View>
            </View>
          ) : error ? (
            <View className="bg-white rounded-2xl p-6 shadow-md items-center">
              <View className="py-16 items-center">
                <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
                <Text className="text-red-600 font-semibold mt-4 text-center">{t('dashboard.loadError')}</Text>
                <Text className="text-sm text-gray-500 mt-2 text-center px-8">{error}</Text>
                <TouchableOpacity
                  onPress={() => { setLoading(true); setError(null); loadAdditionalData(); }}
                  className="mt-4 bg-tippa-secondary px-6 py-2 rounded-lg"
                >
                  <Text className="text-white text-sm font-medium">{t('common.retry')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <QrCodesCard
              name={guardName}
              guardId={guardData?.guardId || ''}
              siteName={guardData?.location?.name || null}
              status={guardData?.status}
              tipLink={tipLinkFor(guardData?.guardId, guardData?.tipLink)}
              netcashQrUrl={guardData?.qrCodeUrl || null}
              onOpenActivity={() => router.push('/tip-activity')}
              onMessage={(type, title, message) => showAlert(type, title, message)}
            />
          )}
        </LinearGradient>

        {/* Tip Stats Card */}
        <View className="px-6 mt-6">
          <View className="bg-blue-50 rounded-2xl p-4 shadow-sm border border-blue-100">
            <View className="flex-row items-center mb-3">
              <Ionicons name="stats-chart" size={20} color="#3B82F6" />
              <Text className="text-blue-900 font-semibold text-base ml-2" style={{ flexShrink: 1 }}>{t('dashboard.stats.title')}</Text>
            </View>
            <View className="flex-row justify-between">
              <View style={dStyles.statCell}>
                <Text numberOfLines={1} adjustsFontSizeToFit style={dStyles.statCount}>{totalTips}</Text>
                <Text style={dStyles.statLabel}>{t('dashboard.stats.total')}</Text>
              </View>
              <View style={dStyles.statDivider} />
              <View style={dStyles.statCell}>
                <Money value={todayEarnings} size={20} weight="heavy" color={colors.success} />
                <Text style={dStyles.statLabel}>{t('common.today')}</Text>
              </View>
              <View style={dStyles.statDivider} />
              <View style={dStyles.statCell}>
                <Money value={weekEarnings} size={20} weight="heavy" color={colors.success} />
                <Text style={dStyles.statLabel}>{t('common.thisWeek')}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Recent tips from both lanyards, each explained */}
        <View className="px-6 mt-6">
          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-lg font-semibold text-gray-900" style={{ flexShrink: 1, marginRight: 12 }}>{t('dashboard.recentTips')}</Text>
            <TouchableOpacity onPress={() => router.push('/tip-activity')}>
              <Text className="text-sm text-tippa-secondary">{t('common.seeAll')}</Text>
            </TouchableOpacity>
          </View>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, elevation: 1 }}>
            {(() => {
              const recent = buildTipFeed(attempts, transactions).slice(0, 5);
              if (!recent.length) {
                return (
                  <View style={{ padding: 20, alignItems: 'center' }}>
                    <Ionicons name="qr-code-outline" size={26} color="#9CA3AF" />
                    <Text style={{ fontSize: 13, fontFamily: 'Nunito-SemiBold', color: '#374151', marginTop: 6 }}>{t('dashboard.noTips')}</Text>
                    <Text style={{ fontSize: 12, fontFamily: 'Nunito-Regular', color: '#9CA3AF', marginTop: 2, textAlign: 'center' }}>{t('dashboard.noTipsSub')}</Text>
                  </View>
                );
              }
              return recent.map(item => <TipFeedRow key={item.key} item={item} compact />);
            })()}
          </View>
        </View>

        {/* Balance Card */}
        <View className="px-6 mt-6">
          <View style={dStyles.balanceCard}>
            <View style={dStyles.balanceLabelRow}>
              <Ionicons name="wallet-outline" size={16} color={colors.muted} />
              <Text style={dStyles.balanceLabel}>{t('dashboard.balance')}</Text>
            </View>
            <Money value={guardData?.balance || 0} size={36} weight="heavy" color={colors.navy} />
          </View>
        </View>

        {/* Quick Actions */}
        <View className="px-6 mt-6">
          <Text className="text-lg font-semibold text-gray-900 mb-4">{t('dashboard.quickActions')}</Text>
          <View className="flex-row flex-wrap justify-between">
            <TouchableOpacity onPress={() => router.push('/payouts')} className="bg-emerald-50 rounded-xl p-4 shadow-sm mb-4 border border-emerald-200" style={{ width: '48%' }}>
              <View className="bg-emerald-100 w-10 h-10 rounded-full items-center justify-center mb-2">
                <Ionicons name="arrow-up-circle-outline" size={20} color="#059669" />
              </View>
              <Text className="text-sm font-medium text-gray-900">{t('dashboard.qa.payout')}</Text>
              <Text className="text-xs text-gray-500">{t('dashboard.qa.payoutSub')}</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => handleQuickAction('airtime')} className="bg-white rounded-xl p-4 shadow-sm mb-4" style={{ width: '48%' }}>
              <View className="bg-blue-100 w-10 h-10 rounded-full items-center justify-center mb-2">
                <Ionicons name="phone-portrait-outline" size={20} color="#3B82F6" />
              </View>
              <Text className="text-sm font-medium text-gray-900">{t('dashboard.qa.airtime')}</Text>
              <Text className="text-xs text-gray-500">{t('dashboard.qa.airtimeSub')}</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => handleQuickAction('electricity')} className="bg-white rounded-xl p-4 shadow-sm mb-4" style={{ width: '48%' }}>
              <View className="bg-yellow-100 w-10 h-10 rounded-full items-center justify-center mb-2">
                <Ionicons name="flash-outline" size={20} color="#F59E0B" />
              </View>
              <Text className="text-sm font-medium text-gray-900">{t('dashboard.qa.electricity')}</Text>
              <Text className="text-xs text-gray-500">{t('dashboard.qa.electricitySub')}</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => router.push('/how-to-tip')} className="rounded-xl p-4 shadow-sm mb-4" style={{ width: '48%', backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' }}>
              <View className="w-10 h-10 rounded-full items-center justify-center mb-2" style={{ backgroundColor: '#DBEAFE' }}>
                <Ionicons name="help-circle-outline" size={20} color="#3B82F6" />
              </View>
              <Text className="text-sm font-medium text-gray-900">{t('dashboard.qa.howToTip')}</Text>
              <Text className="text-xs text-gray-500">{t('dashboard.qa.howToTipSub')}</Text>
            </TouchableOpacity>

            {/* Training video: full width so the grid above stays two by two */}
            <TouchableOpacity onPress={() => router.push('/training')} className="rounded-xl p-4 shadow-sm mb-4" style={{ width: '100%', flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' }}>
              <View className="w-10 h-10 rounded-full items-center justify-center mr-3" style={{ backgroundColor: '#DBEAFE' }}>
                <Ionicons name="play-circle-outline" size={22} color="#3B82F6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text className="text-sm font-medium text-gray-900">{t('training.entry')}</Text>
                <Text className="text-xs text-gray-500">{t('training.entrySub')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9CA3AF" style={{ marginLeft: 8 }} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Money Flow Chart */}
        <View className="px-6 mt-6 mb-8">
          <View className="flex-row justify-between items-center mb-4">
            <Text className="text-lg font-semibold text-gray-900" style={{ flexShrink: 1, marginRight: 12 }}>{t('dashboard.flow.title')}</Text>
            <TouchableOpacity onPress={() => router.push('/history')}>
              <Text className="text-sm text-tippa-secondary">{t('common.seeAll')}</Text>
            </TouchableOpacity>
          </View>
          <View className="bg-white rounded-xl shadow-sm p-6">
            <View className="mb-6">
              <View className="flex-row justify-between items-center mb-2">
                <View className="flex-row items-center" style={dStyles.flowLabel}>
                  <View className="w-3 h-3 rounded-full bg-tippa-success mr-2" />
                  <Text className="text-sm font-medium text-gray-700" style={{ flexShrink: 1 }}>{t('dashboard.flow.income')}</Text>
                </View>
                <View style={dStyles.flowAmount}><Money value={income} size={16} sign="+" color={colors.success} /></View>
              </View>
              <View className="h-8 bg-gray-100 rounded-lg overflow-hidden">
                <View className="h-full bg-tippa-success rounded-lg" style={{ width: `${incomeWidth}%` }} />
              </View>
            </View>
            <View>
              <View className="flex-row justify-between items-center mb-2">
                <View className="flex-row items-center" style={dStyles.flowLabel}>
                  <View className="w-3 h-3 rounded-full bg-tippa-danger mr-2" />
                  <Text className="text-sm font-medium text-gray-700" style={{ flexShrink: 1 }}>{t('dashboard.flow.expenses')}</Text>
                </View>
                <View style={dStyles.flowAmount}><Money value={expenses} size={16} sign="-" color={colors.danger} /></View>
              </View>
              <View className="h-8 bg-gray-100 rounded-lg overflow-hidden">
                <View className="h-full bg-tippa-danger rounded-lg" style={{ width: `${expenseWidth}%` }} />
              </View>
            </View>
            <View className="mt-6 pt-6 border-t border-gray-100">
              <View className="flex-row justify-between items-center">
                <Text className="text-sm font-medium text-gray-600" style={dStyles.flowLabel}>{t('dashboard.flow.net')}</Text>
                <View style={dStyles.flowAmount}>
                  <Money
                    value={income - expenses}
                    size={19}
                    weight="heavy"
                    sign={income - expenses >= 0 ? '+' : '-'}
                    color={income - expenses >= 0 ? colors.success : colors.danger}
                  />
                </View>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Coming Soon Modal */}
      <Modal visible={showComingSoon} transparent animationType="fade" onRequestClose={() => setShowComingSoon(false)} statusBarTranslucent>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 20, padding: 28, width: '100%', alignItems: 'center', elevation: 10 }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
              <Ionicons name="rocket-outline" size={32} color="#5B94D3" />
            </View>
            <Text style={{ fontSize: 20, fontWeight: '700', fontFamily: 'Nunito-Bold', color: '#111827', marginBottom: 8 }}>{t('dashboard.soon.title')}</Text>
            <Text style={{ fontSize: 15, fontFamily: 'Nunito-Regular', color: '#6B7280', textAlign: 'center', lineHeight: 22, marginBottom: 24 }}>
              {soonBefore}<Text style={{ fontWeight: '600', fontFamily: 'Nunito-SemiBold', color: '#374151' }}>{comingSoonName}</Text>{soonAfter}
            </Text>
            <TouchableOpacity onPress={() => setShowComingSoon(false)} style={{ backgroundColor: '#5B94D3', borderRadius: 12, paddingVertical: 14, paddingHorizontal: 40 }} activeOpacity={0.8}>
              <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700', fontFamily: 'Nunito-Bold' }}>{t('dashboard.soon.gotIt')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Alert Modal */}
      <Modal visible={alertModal.visible} transparent animationType="fade" onRequestClose={() => setAlertModal(a => ({ ...a, visible: false }))} statusBarTranslucent>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 20, padding: 28, width: '100%', alignItems: 'center', elevation: 10 }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: alertColor + '20', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
              <Ionicons name={alertIcon as any} size={36} color={alertColor} />
            </View>
            <Text style={{ fontSize: 20, fontWeight: '700', fontFamily: 'Nunito-Bold', color: '#111827', marginBottom: 8 }}>{alertModal.title}</Text>
            <Text style={{ fontSize: 14, fontFamily: 'Nunito-Regular', color: '#6B7280', textAlign: 'center', lineHeight: 22, marginBottom: 24 }}>{alertModal.message}</Text>
            <TouchableOpacity onPress={() => setAlertModal(a => ({ ...a, visible: false }))} style={{ backgroundColor: alertColor, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 40 }} activeOpacity={0.8}>
              <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700', fontFamily: 'Nunito-Bold' }}>{t('common.ok')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const bellStyles = StyleSheet.create({
  btn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
    fontFamily: 'Nunito-Bold',
  },
});

const dStyles = StyleSheet.create({
  statCell:        { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  statCount:       { fontSize: 22, fontFamily: fonts.numHeavy, color: colors.primary, fontVariant: ['tabular-nums'] },
  statLabel:       { fontSize: 12, fontFamily: fonts.semibold, color: colors.muted, marginTop: 4, textAlign: 'center' },
  statDivider:     { width: 1, backgroundColor: '#C9DBF3' },
  balanceCard:     { backgroundColor: colors.card, borderRadius: 20, paddingHorizontal: 20, paddingVertical: 18, borderWidth: 1, borderColor: colors.line, shadowColor: colors.navy, shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  balanceLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  balanceLabel:    { fontSize: 14, fontFamily: fonts.semibold, color: colors.muted },
  flowAmount:      { maxWidth: '55%', alignItems: 'flex-end' },
  flowLabel:       { flexShrink: 1, marginRight: 12 },
});
