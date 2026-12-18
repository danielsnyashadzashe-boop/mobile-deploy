import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { TippaLogo } from '../../components/TippaLogo';
import { AlertModal } from '../../components/AlertModal';
import LanguageToggle from '../../components/LanguageToggle';
import { useT } from '../../src/i18n';

type AlertType = 'error' | 'success' | 'info' | 'warning';

export default function SignInScreen() {
  const { login, sessionExpiredMessage } = useAuth();
  const router = useRouter();
  const t = useT();

  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState<{ visible: boolean; type: AlertType; title: string; message: string }>({
    visible: false, type: 'error', title: '', message: '',
  });

  // Show session expiry message as soon as the screen loads
  React.useEffect(() => {
    if (sessionExpiredMessage) {
      // The app's own expiry messages are written in English upstream; show them in the chosen language.
      const message = sessionExpiredMessage.startsWith('Your session has expired')
        ? sessionExpiredMessage.includes('access code')
          ? t('auth.sessionEnded.messageNewCode')
          : t('auth.sessionEnded.message')
        : sessionExpiredMessage;
      setModal({ visible: true, type: 'warning', title: t('auth.sessionEnded.title'), message });
    }
  }, [sessionExpiredMessage, t]);

  const showModal = (type: AlertType, title: string, message: string) =>
    setModal({ visible: true, type, title, message });

  const formatPhone = (raw: string) => raw.replace(/[^\d+]/g, '');

  const handlePhoneNext = () => {
    const p = formatPhone(phone);
    if (p.length < 9) {
      showModal('warning', t('auth.invalidNumber.title'), t('auth.invalidNumber.message'));
      return;
    }
    setStep('code');
  };

  const handleLogin = async () => {
    if (accessCode.length !== 6) {
      showModal('warning', t('auth.invalidCode.title'), t('auth.invalidCode.message'));
      return;
    }

    setLoading(true);
    const result = await login(phone, accessCode);
    setLoading(false);

    if (result.success) {
      router.replace('/(tabs)');
    } else {
      const raw = result.error || '';
      let title = t('auth.failed.title');
      // Unknown errors come from the server and are shown as-is; only the app's own fallback is translated.
      let message = !raw || raw.startsWith('Login failed') ? t('auth.failed.message') : raw;
      let type: AlertType = 'error';

      if (raw.includes('expired')) {
        title = t('auth.expired.title');
        message = t('auth.expired.message');
        type = 'warning';
      } else if (raw.includes('No access code')) {
        title = t('auth.noCode.title');
        message = t('auth.noCode.message');
        type = 'info';
      } else if (raw.includes('Invalid phone') || raw.includes('Invalid phone number or access code')) {
        title = t('auth.incorrect.title');
        message = t('auth.incorrect.message');
        type = 'error';
      } else if (raw.includes('not active') || raw.includes('inactive') || raw.includes('suspended')) {
        title = t('auth.inactive.title');
        message = t('auth.inactive.message');
        type = 'warning';
      } else if (raw.includes('connect') || raw.includes('network') || raw.includes('connection')) {
        title = t('auth.connection.title');
        message = t('auth.connection.message');
        type = 'warning';
      }

      showModal(type, title, message);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        <LinearGradient
          colors={['#5B94D3', '#11468F']}
          style={styles.header}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.topBar}>
            <LanguageToggle onDark />
          </View>
          <View style={styles.logoContainer}>
            <TippaLogo size={220} />
          </View>
          <Text style={styles.title}>{t('auth.welcome')}</Text>
          <Text style={styles.subtitle}>Tippa Payment Solutions</Text>
        </LinearGradient>

        <View style={styles.formContainer}>
          {/* Step indicator */}
          <View style={styles.stepRow}>
            <View style={[styles.stepDot, styles.stepDotActive]} />
            <View style={[styles.stepLine, step === 'code' && styles.stepLineActive]} />
            <View style={[styles.stepDot, step === 'code' && styles.stepDotActive]} />
          </View>

          {step === 'phone' ? (
            <>
              <Text style={styles.stepTitle}>{t('auth.step', { current: 1, total: 2 })}</Text>
              <Text style={styles.stepSubtitle}>{t('auth.phone.subtitle')}</Text>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>{t('auth.phone.label')}</Text>
                <View style={styles.phoneWrapper}>
                  <Text style={styles.phonePrefix}>🇿🇦</Text>
                  <TextInput
                    style={styles.phoneInput}
                    placeholder="082 123 4567"
                    placeholderTextColor="#9CA3AF"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    autoFocus
                  />
                </View>
              </View>

              <View style={styles.infoBox}>
                <Ionicons name="information-circle-outline" size={18} color="#2563EB" />
                <Text style={styles.infoText}>{t('auth.phone.info')}</Text>
              </View>

              <TouchableOpacity
                style={[styles.button, phone.length < 9 && styles.buttonDisabled]}
                onPress={handlePhoneNext}
                activeOpacity={0.8}
              >
                <Text style={styles.buttonText} numberOfLines={1} adjustsFontSizeToFit>{t('common.next')}</Text>
                <Ionicons name="arrow-forward" size={18} color="#fff" />
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.stepTitle}>{t('auth.step', { current: 2, total: 2 })}</Text>
              <Text style={styles.stepSubtitle}>{t('auth.code.subtitle')}</Text>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>{t('auth.code.label')}</Text>
                <TextInput
                  style={styles.codeInput}
                  placeholder="000000"
                  placeholderTextColor="#9CA3AF"
                  value={accessCode}
                  onChangeText={v => setAccessCode(v.replace(/[^0-9]/g, '').slice(0, 6))}
                  keyboardType="number-pad"
                  maxLength={6}
                  autoFocus
                />
              </View>

              <View style={styles.infoBox}>
                <Ionicons name="key-outline" size={18} color="#2563EB" />
                <Text style={styles.infoText}>{t('auth.code.info')}</Text>
              </View>

              <TouchableOpacity
                style={[styles.button, (loading || accessCode.length !== 6) && styles.buttonDisabled]}
                onPress={handleLogin}
                disabled={loading || accessCode.length !== 6}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Text style={styles.buttonText} numberOfLines={1} adjustsFontSizeToFit>{t('auth.signIn')}</Text>
                    <Ionicons name="log-in-outline" size={18} color="#fff" />
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity style={styles.backButton} onPress={() => { setStep('phone'); setAccessCode(''); }}>
                <Ionicons name="arrow-back" size={16} color="#5B94D3" />
                <Text style={styles.backText}>{t('common.back')}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>

      <AlertModal
        visible={modal.visible}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={() => setModal(prev => ({ ...prev, visible: false }))}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:       { flex: 1, backgroundColor: '#F8F9FA' },
  scrollContainer: { flexGrow: 1 },
  header: {
    paddingTop: 16, paddingBottom: 24, paddingHorizontal: 24,
    borderBottomLeftRadius: 30, borderBottomRightRadius: 30, alignItems: 'center',
  },
  topBar:        { alignSelf: 'stretch', alignItems: 'flex-end', marginBottom: 8 },
  logoContainer: { marginBottom: 16 },
  title:    { fontSize: 36, fontWeight: '700', fontFamily: 'Nunito-Bold', color: '#FFFFFF', marginBottom: 8, textAlign: 'center' },
  subtitle: { fontSize: 16, fontFamily: 'Nunito-Regular', color: '#E0E7FF' },

  formContainer: { flex: 1, paddingHorizontal: 24, paddingTop: 32 },

  stepRow:         { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  stepDot:         { width: 12, height: 12, borderRadius: 6, backgroundColor: '#D1D5DB' },
  stepDotActive:   { backgroundColor: '#5B94D3' },
  stepLine:        { flex: 1, height: 2, backgroundColor: '#D1D5DB', marginHorizontal: 6 },
  stepLineActive:  { backgroundColor: '#5B94D3' },

  stepTitle:    { fontSize: 13, fontFamily: 'Nunito-Regular', color: '#6B7280', marginBottom: 4 },
  stepSubtitle: { fontSize: 18, fontWeight: '700', fontFamily: 'Nunito-Bold', color: '#111827', marginBottom: 24 },

  inputContainer: { marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '600', fontFamily: 'Nunito-SemiBold', color: '#1A1A1A', marginBottom: 8 },

  phoneWrapper: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1.5, borderColor: '#E5E7EB',
    paddingHorizontal: 14, shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  },
  phonePrefix: { fontSize: 20, fontFamily: 'Nunito-Regular', marginRight: 10 },
  phoneInput:  { flex: 1, fontSize: 16, fontFamily: 'Nunito-Regular', paddingVertical: 14, color: '#111827' },

  codeInput: {
    backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1.5, borderColor: '#E5E7EB',
    padding: 16, fontSize: 32, fontWeight: '700', fontFamily: 'Nunito-Bold', color: '#111827',
    textAlign: 'center', letterSpacing: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  },

  infoBox: {
    flexDirection: 'row', gap: 10, backgroundColor: '#EFF6FF',
    borderRadius: 12, padding: 14, marginBottom: 24,
  },
  infoText: { flex: 1, fontSize: 13, fontFamily: 'Nunito-Regular', color: '#3B82F6', lineHeight: 20 },

  button: {
    backgroundColor: '#5B94D3', borderRadius: 12, padding: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    shadowColor: '#5B94D3', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  buttonDisabled: { backgroundColor: '#9CA3AF', shadowOpacity: 0 },
  buttonText:     { color: '#FFFFFF', fontSize: 16, fontWeight: '700', fontFamily: 'Nunito-Bold', flexShrink: 1 },

  backButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 20, padding: 12 },
  backText:   { color: '#5B94D3', fontSize: 14, fontWeight: '600', fontFamily: 'Nunito-SemiBold', flexShrink: 1 },
});
