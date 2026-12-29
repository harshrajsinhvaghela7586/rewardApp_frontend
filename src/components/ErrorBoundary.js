import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/theme';

/*
 * Last safety net: if a screen crashes while drawing, the customer sees a calm message with a "Try again" button
 * instead of a closed app or a blank screen.
 */
export default class ErrorBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    if (__DEV__) console.warn('Screen crashed:', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={styles.box} accessibilityRole="alert">
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.text}>Please try again. If it keeps happening, close the app and open it again.</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Try again"
          style={styles.btn}
          onPress={() => this.setState({ failed: false })}
        >
          <Text style={styles.btnText}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: colors.bg },
  title: { fontSize: 20, fontWeight: '900', color: colors.navy, marginBottom: 8 },
  text: { fontSize: 14, lineHeight: 21, color: colors.muted, textAlign: 'center', marginBottom: 22 },
  btn: { height: 50, minWidth: 160, borderRadius: 14, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  btnText: { fontSize: 16, fontWeight: '800', color: colors.white },
});
