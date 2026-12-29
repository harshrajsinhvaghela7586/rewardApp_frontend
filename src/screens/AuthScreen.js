import React, { useEffect, useRef, useState } from 'react';

import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  CheckCircle2,
  LockKeyhole,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react-native';

import Screen from '../components/Screen';
import Header from '../components/Header';
import Input from '../components/Input';
import Button from '../components/Button';

import {
  authApi,
  getLastLogin,
  rememberLogin,
  saveSession,
} from '../services/api';
import PasswordMeter, { passwordProblem } from '../components/PasswordRules';
import { phoneMessage, digitsOnly, focusFirst } from '../utils/forms';

import {
  colors,
  radius,
} from '../theme/theme';

export default function AuthScreen({ navigation }) {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');

  const [sent, setSent] = useState(false);

  // 'password' = mobile + password (returning users)
  // 'otp'      = first time / no password yet
  // 'reset'    = forgot password: OTP, then a new password
  const [mode, setMode] = useState('otp');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // returning users who already have a password land on the password tab
  useEffect(() => {
    getLastLogin().then((last) => {
      if (last?.phone) {
        setPhone(last.phone);
        if (last.hasPassword) setMode('password');
      }
    });
  }, []);

  const [errors, setErrors] = useState({});
  const refs = { phone: useRef(null), password: useRef(null), otp: useRef(null), newPassword: useRef(null) };
  const clear = (k) => setErrors((e) => (e[k] ? { ...e, [k]: '' } : e));
  const fail = (key, message) => {
    setErrors({ [key]: message });
    focusFirst(refs, key);
  };

  const switchMode = (next) => {
    setErrors({});
    setMode(next);
    setSent(false);
    setOtp('');
    setPassword('');
    setNewPassword('');
    setCooldown(0);
  };

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  // seconds left before OTP can be requested again
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  /* ================= PHONE ================= */

  const handlePhoneChange = (value) => {
    // Only numbers
    const digits = value
      .replace(/\D/g, '')
      .slice(0, 10);

    setPhone(digits);
    clear('phone');
  };

  /* ================= SEND OTP ================= */

  const send = async () => {
    const phoneProblem = phoneMessage(phone);
    if (phoneProblem) return fail('phone', phoneProblem);

    setLoading(true);

    try {
      const response = await authApi.sendOtp(
        phone
      );

      setSent(true);
      setCooldown(30);

      /*
       * Development:
       * Backend may return OTP.
       *
       * Production:
       * OTP will NOT be returned.
       */
      if (response?.otp) {
        Alert.alert(
          'OTP Sent',
          `Development OTP: ${response.otp}`
        );
      } else {
        Alert.alert(
          'OTP Sent',
          'A 6-digit OTP has been sent to your mobile number.'
        );
      }
    } catch (error) {
      Alert.alert(
        'OTP Error',
        error?.message ||
        'Unable to send OTP. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  /* ================= RESEND OTP ================= */

  const resend = async (via) => {
    if (phone.length !== 10 || cooldown > 0) {
      return;
    }

    setResending(true);

    try {
      const response =
        await authApi.resendOtp(phone, via);

      setCooldown(30);

      if (response?.otp) {
        Alert.alert(
          'OTP Resent',
          `Development OTP: ${response.otp}`
        );
      } else {
        Alert.alert(
          'OTP Resent',
          'A new OTP has been sent to your mobile number.'
        );
      }
    } catch (error) {
      Alert.alert(
        'Resend Failed',
        error?.message ||
        'Unable to resend OTP. Please try again.'
      );
    } finally {
      setResending(false);
    }
  };

  /* ================= AFTER LOGIN ================= */

  // Where the user must go next (same rules as before)
  const targetAfterLogin = (response) => {
    const nextStep = response?.application?.nextStep || 'Vehicle';
    const isFirstTime = response?.application?.isFirstTime === true;

    if (isFirstTime && nextStep === 'Vehicle') {
      return { name: 'ReferralCode', params: { phone } };
    }
    if (nextStep === 'Home') return { name: 'Home' };
    return { name: nextStep, params: { form: { phone } } };
  };

  const finishLogin = async (response, offerPassword) => {
    await saveSession(response);
    const hasPassword = response?.user?.hasPassword === true;
    await rememberLogin(phone, hasPassword);

    const target = targetAfterLogin(response);

    // first OTP login and no password yet: offer to create one (can be skipped)
    if (offerPassword && !hasPassword) {
      navigation.reset({
        index: 0,
        routes: [{ name: 'SetPassword', params: { next: target, phone } }],
      });
      return;
    }
    navigation.reset({ index: 0, routes: [target] });
  };

  /* ================= VERIFY OTP ================= */

  const verify = async () => {
    if (otp.length !== 6) return fail('otp', otp ? 'OTP must be exactly 6 digits' : 'Enter the 6-digit OTP');

    if (mode === 'reset') {
      const problem = !newPassword ? 'Enter a new password' : passwordProblem(newPassword);
      if (problem) return fail('newPassword', problem);
    }

    setLoading(true);

    try {
      if (mode === 'reset') {
        const response = await authApi.resetPassword(phone, otp, newPassword);
        await finishLogin(response, false);
      } else {
        const response = await authApi.verifyOtp(phone, otp);
        await finishLogin(response, true);
      }
    } catch (error) {
      // Wrong / expired OTP is shown under the OTP box; connection problems are shown as a pop-up
      if (error?.status && error.status < 500) {
        fail('otp', error?.message || 'This OTP is not correct. Please check and try again.');
      } else {
        Alert.alert(
          mode === 'reset' ? 'Reset Failed' : 'Verification Failed',
          error?.message || 'Unable to verify OTP. Please try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  /* ================= PASSWORD LOGIN ================= */

  const loginWithPassword = async () => {
    const phoneProblem = phoneMessage(phone);
    if (phoneProblem) return fail('phone', phoneProblem);
    if (!password) return fail('password', 'Enter your password');

    setLoading(true);
    try {
      const response = await authApi.loginPassword(phone, password);
      await finishLogin(response, false);
    } catch (error) {
      if (error?.status && error.status < 500) {
        fail('password', error?.message || 'Mobile number or password is not correct');
      } else {
        Alert.alert('Login Failed', error?.message || 'Unable to login. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={
          Platform.OS === 'ios'
            ? 'padding'
            : undefined
        }
      >

        {/* ================= HEADER ================= */}

        <Header
          title={
            mode === 'password'
              ? 'Welcome back'
              : mode === 'reset'
                ? sent ? 'Reset your password' : 'Forgot password'
                : sent
                  ? 'Verify your number'
                  : 'Enter your mobile number'
          }
          step="01"
          subtitle={
            mode === 'password'
              ? 'Login with your mobile number and password.'
              : sent
                ? 'We sent a 6-digit OTP to your WhatsApp (or SMS) number.'
                : 'We will send an OTP on WhatsApp to securely verify your mobile number.'
          }
        />

        {/* ================= LOGIN TYPE ================= */}

        {!sent && mode !== 'reset' && (
          <View style={styles.tabs}>
            <Pressable
              style={[styles.tab, mode === 'password' && styles.tabOn]}
              onPress={() => switchMode('password')}
            >
              <Text style={[styles.tabText, mode === 'password' && styles.tabTextOn]}>Password</Text>
            </Pressable>
            <Pressable
              style={[styles.tab, mode === 'otp' && styles.tabOn]}
              onPress={() => switchMode('otp')}
            >
              <Text style={[styles.tabText, mode === 'otp' && styles.tabTextOn]}>OTP (new user)</Text>
            </Pressable>
          </View>
        )}

        {/* ================= PHONE CARD ================= */}

        <View style={styles.phoneCard}>

          <View style={styles.sectionIcon}>
            {sent ? (
              <CheckCircle2
                size={21}
                color={colors.success}
              />
            ) : (
              <Phone
                size={21}
                color={colors.blue}
              />
            )}
          </View>

          <View style={styles.sectionContent}>
            <Text style={styles.sectionTitle}>
              Mobile Number
            </Text>

            <Text style={styles.sectionSubtitle}>
              {sent
                ? 'Number verified for OTP'
                : 'Enter your 10-digit mobile number'}
            </Text>
          </View>

          {sent && (
            <LockKeyhole
              size={18}
              color={colors.muted}
            />
          )}
        </View>

        {/* ================= PHONE INPUT ================= */}

        <Input
          ref={refs.phone}
          label="Mobile Number"
          value={phone}
          onChangeText={handlePhoneChange}
          keyboardType="number-pad"
          maxLength={10}
          editable={!sent}
          placeholder="10-digit mobile number"
          autoComplete="tel"
          error={errors.phone}
        />

        {/* ================= OTP ================= */}

        {mode === 'password' ? (
          <>
            <Input
              ref={refs.password}
              error={errors.password}
              label="Password"
              value={password}
              onChangeText={(v) => { setPassword(v); clear('password'); }}
              maxLength={200}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
              placeholder="Your password"
            />

            <Button title="Login" loading={loading} onPress={loginWithPassword} />

            <Pressable onPress={() => switchMode('reset')} style={styles.forgot}>
              <Text style={styles.forgotText}>Forgot password?</Text>
            </Pressable>
            <Pressable onPress={() => switchMode('otp')} style={styles.forgot}>
              <Text style={styles.resendLabel}>No password yet? Login with OTP</Text>
            </Pressable>
          </>
        ) : !sent ? (
          <>
            <View style={styles.securityBox}>
              <ShieldCheck
                size={19}
                color={colors.blue}
              />

              <Text style={styles.securityText}>
                Your number is securely verified
                using OTP authentication.
              </Text>
            </View>

            <Button
              title="Send OTP"
              loading={loading}
              onPress={send}
            />
          </>
        ) : (
          <>
            {/* ================= LOCKED NUMBER ================= */}

            <View style={styles.verifiedCard}>

              <View style={styles.verifiedIcon}>
                <CheckCircle2
                  size={20}
                  color={colors.success}
                />
              </View>

              <View style={styles.verifiedContent}>
                <Text style={styles.verifiedPhone}>
                  +91 {phone}
                </Text>

                <Text style={styles.lockText}>
                  Number locked for verification
                </Text>
              </View>

              <LockKeyhole
                size={18}
                color={colors.muted}
              />
            </View>

            {/* ================= OTP HEADER ================= */}

            <View style={styles.otpHeader}>
              <View>
                <Text style={styles.otpTitle}>
                  Enter OTP
                </Text>

                <Text style={styles.otpSubtitle}>
                  Enter the 6-digit code sent to your number
                </Text>
              </View>

              <MessageCircle
                size={21}
                color={colors.blue}
              />
            </View>

            {/* ================= OTP INPUT ================= */}

            <Input
              ref={refs.otp}
              error={errors.otp}
              label="6-Digit OTP"
              value={otp}
              autoComplete="sms-otp"
              textContentType="oneTimeCode"
              onChangeText={(value) => {
                setOtp(digitsOnly(value, 6));
                clear('otp');
              }}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="••••••"
            />

            {mode === 'reset' && (
              <Input
                ref={refs.newPassword}
                error={errors.newPassword}
                label="New password"
                value={newPassword}
                maxLength={64}
                onChangeText={(v) => { setNewPassword(v); clear('newPassword'); }}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                placeholder="Create a strong password"
              />
            )}
            {mode === 'reset' && <PasswordMeter password={newPassword} />}

            {/* ================= VERIFY ================= */}

            <Button
              title={mode === 'reset' ? 'Reset password & login' : 'Verify & Continue'}
              loading={loading}
              onPress={verify}
            />

            {/* ================= RESEND ================= */}

            <View style={styles.resendRow}>
              <Text style={styles.resendLabel}>
                Didn't receive the OTP?
              </Text>

              <Pressable
                onPress={() => resend()}
                disabled={resending || cooldown > 0}
              >
                <Text
                  style={[
                    styles.resendButton,
                    (resending || cooldown > 0) &&
                    styles.resendDisabled,
                  ]}
                >
                  {resending
                    ? 'Sending...'
                    : cooldown > 0
                      ? `Resend OTP in ${cooldown}s`
                      : 'Resend OTP'}
                </Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() => resend('sms')}
              disabled={resending || cooldown > 0}
              style={styles.forgot}
            >
              <Text style={[styles.forgotText, (resending || cooldown > 0) && styles.resendDisabled]}>
                Didn't get it on WhatsApp? Send by SMS
              </Text>
            </Pressable>

            <Text style={styles.expireText}>
              OTP is valid for a limited time.
            </Text>
          </>
        )}

      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({

  /* ================= LOGIN TYPE TABS ================= */

  tabs: {
    flexDirection: 'row',
    marginBottom: 14,
    padding: 4,
    borderRadius: 12,
    backgroundColor: '#EEF2F8',
  },
  tab: {
    flex: 1,
    height: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabOn: { backgroundColor: '#FFFFFF' },
  tabText: { fontSize: 12, fontWeight: '800', color: '#7B8BA0' },
  tabTextOn: { color: colors.blue },
  forgot: { alignItems: 'center', marginTop: 14, padding: 4 },
  forgotText: { fontSize: 12, fontWeight: '800', color: colors.blue },

  /* ================= PHONE CARD ================= */

  phoneCard: {
    flexDirection: 'row',
    alignItems: 'center',

    padding: 14,

    marginBottom: 14,

    borderRadius: radius?.lg || 16,

    backgroundColor: '#F7FAFF',

    borderWidth: 1,
    borderColor: '#E1EAF6',
  },

  sectionIcon: {
    width: 40,
    height: 40,

    borderRadius: 12,

    alignItems: 'center',
    justifyContent: 'center',

    backgroundColor: '#EAF2FF',
  },
  sectionContent: {
    flex: 1,
    marginLeft: 11,
  },

  sectionTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: colors.navy,
  },

  sectionSubtitle: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 3,
  },

  /* ================= SECURITY ================= */

  securityBox: {
    flexDirection: 'row',
    alignItems: 'center',

    paddingHorizontal: 13,
    paddingVertical: 12,

    marginTop: 2,
    marginBottom: 18,

    borderRadius: 12,

    backgroundColor: '#EEF5FF',
  },

  securityText: {
    flex: 1,

    marginLeft: 9,

    fontSize: 11,
    lineHeight: 15,

    color: '#5E7087',
    fontWeight: '600',
  },

  /* ================= VERIFIED ================= */

  verifiedCard: {
    flexDirection: 'row',
    alignItems: 'center',

    padding: 13,

    marginBottom: 22,

    borderRadius: 14,

    backgroundColor: '#F1FBF5',

    borderWidth: 1,
    borderColor: '#D5F0DE',
  },

  verifiedIcon: {
    width: 38,
    height: 38,

    borderRadius: 11,

    alignItems: 'center',
    justifyContent: 'center',

    backgroundColor: '#E1F6E8',
  },

  verifiedContent: {
    flex: 1,
    marginLeft: 10,
  },

  verifiedPhone: {
    fontSize: 15,
    fontWeight: '900',
    color: colors.navy,
  },

  lockText: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 3,
  },

  /* ================= OTP ================= */

  otpHeader: {
    flexDirection: 'row',
    alignItems: 'center',

    justifyContent: 'space-between',

    marginBottom: 4,
  },

  otpTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: colors.navy,
  },

  otpSubtitle: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 3,
    maxWidth: 275,
  },

  /* ================= RESEND ================= */

  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',

    marginTop: 19,
  },

  resendLabel: {
    fontSize: 11,
    color: colors.muted,
  },

  resendButton: {
    marginLeft: 5,

    fontSize: 11,

    fontWeight: '900',

    color: colors.blue,
  },

  resendDisabled: {
    opacity: 0.45,
  },

  expireText: {
    textAlign: 'center',

    marginTop: 10,

    fontSize: 11,

    color: '#9AA8BA',
  },
});