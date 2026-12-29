import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { Fingerprint } from 'lucide-react-native';

import { getToken } from '../services/api';
import {
  LOCK_AFTER_MS,
  authenticate,
  biometricAvailable,
  biometricEnabled,
} from '../services/biometric';
import { colors } from '../theme/theme';

/*
 * Covers the whole app with a lock screen when:
 *  - the app is opened (cold start) and the user turned "Fingerprint unlock" ON, or
 *  - the app returns from the background after more than a minute.
 * If the phone no longer has any screen lock / fingerprint, the lock is skipped so the user
 * is never locked out of their own account.
 */
export default function AppLock({ children, onLogout, startLocked = false }) {
  const [locked, setLocked] = useState(startLocked);
  const [busy, setBusy] = useState(false);
  const leftAt = useRef(null);
  const prompting = useRef(false);

  const unlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    setBusy(true);
    try {
      if (!(await biometricAvailable())) {
        setLocked(false); // lock removed from the phone: do not trap the user
        return;
      }
      if (await authenticate('Unlock Vinsure')) setLocked(false);
    } finally {
      prompting.current = false;
      setBusy(false);
    }
  }, []);

  // ask right away when the lock screen is shown
  useEffect(() => {
    if (locked) unlock();
  }, [locked, unlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', async (state) => {
      if (state === 'background' || state === 'inactive') {
        if (leftAt.current === null) leftAt.current = Date.now();
        return;
      }
      if (state === 'active') {
        const left = leftAt.current;
        leftAt.current = null;
        // the system fingerprint dialog itself makes the app "inactive" for a moment: ignore short breaks
        if (left && Date.now() - left > LOCK_AFTER_MS && !prompting.current) {
          if ((await getToken()) && (await biometricEnabled())) setLocked(true);
        }
      }
    });
    return () => sub.remove();
  }, []);

  return (
    <View style={styles.fill}>
      {children}

      {locked && (
        <View style={styles.cover}>
          <View style={styles.iconWrap}>
            <Fingerprint size={44} color={colors.blue} />
          </View>
          <Text style={styles.title}>Vinsure is locked</Text>
          <Text style={styles.sub}>
            Use your fingerprint, face or phone screen lock to continue.
          </Text>

          <Pressable style={styles.button} onPress={unlock} disabled={busy}>
            <Text style={styles.buttonText}>{busy ? 'Waiting...' : 'Unlock'}</Text>
          </Pressable>

          <Pressable onPress={onLogout} style={styles.link}>
            <Text style={styles.linkText}>Can't unlock? Logout</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  cover: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  iconWrap: {
    width: 84,
    height: 84,
    borderRadius: 28,
    backgroundColor: '#EAF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: { fontSize: 20, fontWeight: '900', color: colors.navy },
  sub: { marginTop: 8, fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 19 },
  button: {
    marginTop: 26,
    height: 50,
    minWidth: 180,
    borderRadius: 14,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  link: { marginTop: 18, padding: 8 },
  linkText: { color: colors.blue, fontWeight: '800', fontSize: 13 },
});
