import React, { useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, StyleSheet, Switch, Text, View } from 'react-native';
import { Fingerprint } from 'lucide-react-native';

import Screen from '../components/Screen';
import Header from '../components/Header';
import Input from '../components/Input';
import Button from '../components/Button';
import { focusFirst } from '../utils/forms';
import PasswordMeter, { passwordProblem } from '../components/PasswordRules';

import { rememberLogin, userApi } from '../services/api';
import {
  authenticate,
  biometricAvailable,
  setBiometricEnabled,
} from '../services/biometric';
import { colors } from '../theme/theme';

export { passwordProblem };

/*
 * Shown right after the first OTP login (and from Profile > Set / Change password).
 * Creating the first password is COMPULSORY: there is no skip, and if the app is closed on this
 * screen it opens here again next time.
 * route.params:
 *   next      - { name, params } screen to open afterwards
 *   phone     - number (used only to remember the login tab)
 *   change    - true when the user already has a password (current password is required)
 */
export default function SetPasswordScreen({ navigation, route }) {
  const { next, phone, change } = route.params || {};

  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [useBio, setUseBio] = useState(false);
  const [bioOk, setBioOk] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const refs = { current: useRef(null), password: useRef(null), confirm: useRef(null) };
  const clear = (k) => setErrors((e) => (e[k] ? { ...e, [k]: '' } : e));
  const fail = (key, message) => {
    setErrors({ [key]: message });
    focusFirst(refs, key);
  };

  useEffect(() => {
    biometricAvailable().then(setBioOk);
  }, []);

  // first password is compulsory: the Android back button must not leave this screen
  useEffect(() => {
    if (change) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [change]);

  const goNext = () => {
    if (next?.name) {
      navigation.reset({ index: 0, routes: [{ name: next.name, params: next.params }] });
    } else {
      navigation.goBack();
    }
  };

  // turn the fingerprint lock ON only after the user proves it works on this phone
  const applyBiometric = async () => {
    if (!useBio) return;
    if (await authenticate('Confirm to turn on fingerprint unlock')) {
      await setBiometricEnabled(true);
    } else {
      Alert.alert('Fingerprint unlock not turned on', 'You can turn it on later from Profile.');
    }
  };

  const save = async () => {
    const problem = passwordProblem(password);
    if (change && !current) return fail('current', 'Enter your current password');
    if (!password) return fail('password', 'Enter a password');
    if (problem) return fail('password', problem);
    if (!confirm) return fail('confirm', 'Type the password again');
    if (password !== confirm) return fail('confirm', 'Passwords do not match');

    setLoading(true);
    try {
      await userApi.setPassword(password, change ? current : undefined);
      if (phone) await rememberLogin(phone, true);
      await applyBiometric();
      Alert.alert('Password saved', 'Next time you can login with your mobile number and password.', [
        { text: 'OK', onPress: goNext },
      ]);
    } catch (e) {
      if (change && e?.status && e.status < 500) fail('current', e?.message || 'Current password is not correct');
      else Alert.alert('Could not save password', e?.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Header
        title={change ? 'Change password' : 'Create a password'}
        subtitle={
          change
            ? 'Other phones will be logged out when you change it.'
            : 'Create a password to finish. From next time you login with your mobile number and password, no OTP needed.'
        }
      />

      {change ? (
        <Input
          ref={refs.current}
          error={errors.current}
          label="Current password"
          value={current}
          maxLength={200}
          onChangeText={(v) => { setCurrent(v); clear('current'); }}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          placeholder="Current password"
        />
      ) : null}

      <Input
        ref={refs.password}
        error={errors.password}
        label={change ? 'New password' : 'Password'}
        value={password}
        maxLength={64}
        onChangeText={(v) => { setPassword(v); clear('password'); }}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        placeholder="Create a password"
      />
      <PasswordMeter password={password} />
      <Input
        ref={refs.confirm}
        error={errors.confirm}
        label="Confirm password"
        value={confirm}
        maxLength={64}
        onChangeText={(v) => { setConfirm(v); clear('confirm'); }}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        placeholder="Type it again"
      />

      {!change && bioOk ? (
        <View style={styles.bioRow}>
          <Fingerprint size={22} color={colors.blue} />
          <View style={styles.bioText}>
            <Text style={styles.bioTitle}>Unlock with fingerprint / face</Text>
            <Text style={styles.bioSub}>Ask for fingerprint when the app is opened.</Text>
          </View>
          <Switch value={useBio} onValueChange={setUseBio} trackColor={{ true: colors.blue }} accessibilityLabel="Unlock with fingerprint or face" />
        </View>
      ) : null}

      <Button title={change ? 'Change password' : 'Save password & continue'} loading={loading} onPress={save} />

    </Screen>
  );
}

const styles = StyleSheet.create({
  bioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginBottom: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E1EAF6',
    backgroundColor: '#F7FAFF',
  },
  bioText: { flex: 1, marginLeft: 11 },
  bioTitle: { fontSize: 13, fontWeight: '800', color: colors.navy },
  bioSub: { fontSize: 11, color: colors.muted, marginTop: 2 },
});
