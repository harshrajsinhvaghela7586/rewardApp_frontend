import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Check, Circle } from 'lucide-react-native';

import { colors } from '../theme/theme';

/*
 * Password rules (the server enforces the same ones):
 *   1. at least 8 characters
 *   2. at least 1 uppercase letter
 *   3. at least 1 number
 *   4. at least 1 special character
 */
export const PASSWORD_RULES = [
  { key: 'len', label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { key: 'upper', label: '1 uppercase letter (A-Z)', test: (p) => /[A-Z]/.test(p) },
  { key: 'num', label: '1 number (0-9)', test: (p) => /[0-9]/.test(p) },
  { key: 'special', label: '1 special character (! @ # $ % ...)', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export const passwordChecks = (p = '') => PASSWORD_RULES.map((r) => ({ ...r, ok: r.test(p) }));

export function passwordProblem(p) {
  if (!p) return 'Please enter a password.';
  if (p.length > 64) return 'Password is too long (maximum 64 characters).';
  if (!passwordChecks(p).every((r) => r.ok)) {
    return 'Password needs at least 8 characters, one uppercase letter, one number and one special character.';
  }
  return '';
}

const BAR_COLORS = ['#E5E7EB', '#EF4444', '#F59E0B', '#EAB308', '#16A34A'];

/*
 * Four lines under the password box. Each rule that is met fills one more line
 * (red -> orange -> yellow -> green), and the rules are listed with a tick.
 */
export default function PasswordMeter({ password = '' }) {
  const checks = passwordChecks(password);
  const done = checks.filter((c) => c.ok).length;
  const color = BAR_COLORS[done];

  return (
    <View style={styles.wrap}>
      <View style={styles.bars}>
        {checks.map((c, i) => (
          <View
            key={c.key}
            style={[styles.bar, { backgroundColor: i < done ? color : BAR_COLORS[0] }]}
          />
        ))}
      </View>

      {checks.map((c) => (
        <View key={c.key} style={styles.row}>
          {c.ok ? (
            <Check size={14} color="#16A34A" />
          ) : (
            <Circle size={14} color="#9AA8BA" />
          )}
          <Text style={[styles.text, c.ok && styles.textOk]}>{c.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: -4, marginBottom: 16 },
  bars: { flexDirection: 'row', marginBottom: 10 },
  bar: { flex: 1, height: 5, borderRadius: 3, marginRight: 6 },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  text: { marginLeft: 8, fontSize: 12, color: '#64748B', fontWeight: '600' },
  textOk: { color: '#15803D' },
});
