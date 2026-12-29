import React, { forwardRef, useContext, useImperativeHandle, useRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius } from '../theme/theme';
import { ScreenScrollContext } from './Screen';

/*
 * Text field with a label and an error line right under it.
 * A screen can keep a ref to it and call ref.current.focus() to jump to the field that has a mistake
 * (the screen also scrolls so the field is visible above the keyboard).
 */
const Input = forwardRef(function Input({ label, error, onFocus, style, noScroll, ...props }, ref) {
  const screen = useContext(ScreenScrollContext);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

  useImperativeHandle(ref, () => ({
    focus: () => {
      if (inputRef.current) inputRef.current.focus();
      if (!noScroll) screen?.scrollToInput(wrapRef.current);
    },
    blur: () => inputRef.current?.blur(),
  }));

  return (
    <View ref={wrapRef} collapsable={false} style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}

      <TextInput
        {...props}
        ref={inputRef}
        placeholderTextColor="#9AA5B5"
        accessibilityLabel={props.accessibilityLabel || label}
        style={[styles.input, error ? styles.errorBorder : null, style]}
        onFocus={(event) => {
          // When this input gets focus it scrolls up above the keyboard
          if (!noScroll) screen?.scrollToInput(wrapRef.current);
          onFocus?.(event);
        }}
      />

      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
});

export default Input;

const styles = StyleSheet.create({
  wrap: { marginBottom: 14 },
  label: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 7,
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 15,
  },
  errorBorder: { borderColor: colors.danger },
  error: { fontSize: 12, color: colors.danger, marginTop: 5 },
});
