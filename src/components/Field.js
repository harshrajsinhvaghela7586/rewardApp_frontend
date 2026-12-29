import React, { forwardRef, useContext, useImperativeHandle, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/theme';
import { ScreenScrollContext } from './Screen';

/*
 * Wrapper for fields that are not typed text (date pickers, file uploads...): label, content and an error line.
 * ref.current.focus() scrolls the screen to this field so a mistake can be shown in the right place.
 */
const Field = forwardRef(function Field({ label, error, children, style }, ref) {
  const screen = useContext(ScreenScrollContext);
  const wrapRef = useRef(null);

  useImperativeHandle(ref, () => ({
    focus: () => screen?.scrollToInput(wrapRef.current),
  }));

  return (
    <View ref={wrapRef} collapsable={false} style={[styles.wrap, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      {children}
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
});

export default Field;

const styles = StyleSheet.create({
  wrap: { marginBottom: 14 },
  label: { fontSize: 12, fontWeight: '800', color: colors.text, marginBottom: 7 },
  error: { fontSize: 12, color: colors.danger, marginTop: 5 },
});
