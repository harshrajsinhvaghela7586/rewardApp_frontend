import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Landmark, ShieldCheck } from 'lucide-react-native';

import Screen from '../components/Screen';
import Header from '../components/Header';
import Input from '../components/Input';
import Button from '../components/Button';

import { userApi } from '../services/api';
import { colors, spacing } from '../theme/theme';
import {
  collectErrors,
  focusFirst,
  nameMessage,
  digitsOnly,
  lettersOnly,
  validAccount,
  validIfsc,
  validUpi,
  NAME_MAX,
} from '../utils/forms';

/*
 * Where the customer wants the cashback to be sent.
 * The full account number is only ever sent TO the server; the app only gets back the last 4 digits.
 * Changing saved details needs the account password (so a lost, unlocked phone cannot redirect the money).
 */
export default function BankScreen({ navigation }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bank, setBank] = useState({ saved: false });
  const [editing, setEditing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [holderName, setHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [confirmAccountNumber, setConfirm] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [upi, setUpi] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [errors, setErrors] = useState({});

  const refs = {
    holderName: useRef(null),
    accountNumber: useRef(null),
    confirmAccountNumber: useRef(null),
    ifsc: useRef(null),
    upi: useRef(null),
    currentPassword: useRef(null),
  };
  const clear = (k) => setErrors((e) => (e[k] ? { ...e, [k]: '' } : e));

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await userApi.getBank();
      setBank(res?.bank || { saved: false });
      setEditing(!res?.bank?.saved);
    } catch (e) {
      setLoadError(e?.message || 'Could not load your bank details.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const startEdit = () => {
    setHolderName(bank.holderName || '');
    setAccountNumber('');
    setConfirm('');
    setIfsc(bank.ifsc || '');
    setUpi('');
    setCurrentPassword('');
    setErrors({});
    setEditing(true);
  };

  const save = async () => {
    const name = holderName.trim();
    const code = ifsc.trim().toUpperCase();
    const { errors: found, first } = collectErrors([
      ['holderName', nameMessage(name, 'the account holder name')],
      ['accountNumber', !accountNumber ? 'Enter the account number' : !validAccount(accountNumber) ? 'Account number must be 9 to 18 digits' : ''],
      ['confirmAccountNumber', !confirmAccountNumber ? 'Enter the account number again' : confirmAccountNumber !== accountNumber ? 'Account numbers do not match' : ''],
      ['ifsc', !code ? 'Enter the IFSC code' : !validIfsc(code) ? 'IFSC must be 11 characters, like SBIN0001234' : ''],
      ['upi', upi.trim() && !validUpi(upi) ? 'Enter a valid UPI ID, like name@bank' : ''],
      ['currentPassword', bank.saved && !currentPassword ? 'Enter your password to change saved bank details' : ''],
    ]);
    setErrors(found);
    if (first) {
      focusFirst(refs, first);
      return;
    }

    setSaving(true);
    try {
      const res = await userApi.saveBank({
        holderName: name,
        accountNumber,
        confirmAccountNumber,
        ifsc: code,
        upi: upi.trim(),
        currentPassword: bank.saved ? currentPassword : undefined,
      });
      setBank(res?.bank || { saved: true });
      setEditing(false);
      setAccountNumber('');
      setConfirm('');
      setCurrentPassword('');
      Alert.alert('Saved', 'Your bank details are saved. Cashback will be sent to this account.');
    } catch (e) {
      const fields = e?.data?.fields;
      const key = (e?.data?.field) || (fields && Object.keys(fields)[0]);
      if (e?.status && e.status < 500 && key && refs[key]) {
        setErrors({ [key]: (fields && fields[key]) || e.message });
        focusFirst(refs, key);
      } else {
        Alert.alert('Could not save', e?.message || 'Please try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = () => {
    Alert.alert('Remove bank details?', 'We will not be able to send cashback until you add them again.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await userApi.deleteBank();
            setBank({ saved: false });
            setEditing(true);
            setHolderName('');
            setIfsc('');
          } catch (e) {
            Alert.alert('Could not remove', e?.message || 'Please try again.');
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <Screen contentStyle={styles.center}>
        <ActivityIndicator size="large" color={colors.blue} />
      </Screen>
    );
  }

  if (loadError) {
    return (
      <Screen>
        <Header title="Bank details" subtitle={loadError} />
        <Button title="Try again" onPress={load} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header
        title="Bank details"
        subtitle="Your cashback is sent to this bank account within 24 hours after your reward is issued."
      />

      {bank.saved && !editing ? (
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <View style={styles.iconBox}>
              <Landmark size={19} color={colors.blue} />
            </View>
            <Text style={styles.cardTitle}>Saved account</Text>
          </View>
          <Row label="Account holder" value={bank.holderName} />
          <Row label="Account number" value={`XXXXXX${bank.accountLast4}`} />
          <Row label="IFSC" value={bank.ifsc} />
          {bank.upi ? <Row label="UPI ID" value={bank.upi} /> : null}
          <View style={styles.actions}>
            <Button title="Change details" onPress={startEdit} />
            <Pressable onPress={remove} style={styles.removeLink} accessibilityRole="button">
              <Text style={styles.removeText}>Remove bank details</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View>
          <Input
            ref={refs.holderName}
            label="Account holder name"
            value={holderName}
            onChangeText={(v) => { setHolderName(lettersOnly(v)); clear('holderName'); }}
            placeholder="Name as in the bank account"
            autoCapitalize="words"
            maxLength={NAME_MAX}
            returnKeyType="next"
            onSubmitEditing={() => refs.accountNumber.current?.focus()}
            error={errors.holderName}
          />
          <Input
            ref={refs.accountNumber}
            label="Account number"
            value={accountNumber}
            onChangeText={(v) => { setAccountNumber(digitsOnly(v, 18)); clear('accountNumber'); }}
            keyboardType="number-pad"
            placeholder="9 to 18 digits"
            maxLength={18}
            secureTextEntry
            autoComplete="off"
            error={errors.accountNumber}
          />
          <Input
            ref={refs.confirmAccountNumber}
            label="Confirm account number"
            value={confirmAccountNumber}
            onChangeText={(v) => { setConfirm(digitsOnly(v, 18)); clear('confirmAccountNumber'); }}
            keyboardType="number-pad"
            placeholder="Type the account number again"
            maxLength={18}
            autoComplete="off"
            error={errors.confirmAccountNumber}
          />
          <Input
            ref={refs.ifsc}
            label="IFSC code"
            value={ifsc}
            onChangeText={(v) => { setIfsc(v.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 11)); clear('ifsc'); }}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="e.g. SBIN0001234"
            maxLength={11}
            error={errors.ifsc}
          />
          <Input
            ref={refs.upi}
            label="UPI ID (optional)"
            value={upi}
            onChangeText={(v) => { setUpi(v.replace(/\s/g, '').slice(0, 100)); clear('upi'); }}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="name@bank"
            maxLength={100}
            error={errors.upi}
          />
          {bank.saved ? (
            <Input
              ref={refs.currentPassword}
              label="Your password"
              value={currentPassword}
              onChangeText={(v) => { setCurrentPassword(v); clear('currentPassword'); }}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
              placeholder="Needed to change saved details"
              maxLength={200}
              error={errors.currentPassword}
            />
          ) : null}

          <View style={styles.note}>
            <ShieldCheck size={18} color={colors.blue} />
            <Text style={styles.noteText}>
              Your account number is stored encrypted and is seen only by the staff who send your cashback. Add only an account in your own name.
            </Text>
          </View>

          <Button title="Save bank details" loading={saving} onPress={save} />
          {bank.saved ? (
            <Pressable onPress={() => { setEditing(false); setErrors({}); }} style={styles.removeLink} accessibilityRole="button">
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </Screen>
  );
}

function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { padding: spacing.md, borderRadius: 18, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  cardHead: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF5FF', marginRight: 10 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: colors.navy },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#EEF2F8' },
  rowLabel: { fontSize: 12, color: colors.muted },
  rowValue: { fontSize: 14, fontWeight: '700', color: colors.text, flexShrink: 1, textAlign: 'right', marginLeft: 12 },
  actions: { marginTop: spacing.md },
  removeLink: { alignItems: 'center', paddingVertical: 14 },
  removeText: { fontSize: 13, fontWeight: '700', color: colors.danger },
  cancelText: { fontSize: 13, fontWeight: '700', color: colors.muted },
  note: { flexDirection: 'row', alignItems: 'flex-start', padding: 12, marginBottom: spacing.md, borderRadius: 12, backgroundColor: colors.blueSoft },
  noteText: { flex: 1, marginLeft: 10, fontSize: 12, lineHeight: 18, color: colors.muted },
});
