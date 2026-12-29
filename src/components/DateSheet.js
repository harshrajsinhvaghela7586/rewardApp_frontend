import React, { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { colors, radius } from '../theme/theme';

// "dd/mm/yyyy" -> Date (or null)
export function parseDmy(text) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text || '');
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/*
 * Date picker that works the same on both phones.
 * Android: the system dialog. iPhone: a bottom sheet with Cancel / Done (the bare spinner has no way to close).
 * It opens on the date already chosen, or on `initial` when nothing is chosen yet.
 */
export default function DateSheet({ visible, value, initial, maximumDate, onConfirm, onCancel }) {
  const start = value || initial || new Date(2000, 0, 1);
  const [temp, setTemp] = useState(start);

  useEffect(() => {
    if (visible) setTemp(value || initial || new Date(2000, 0, 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!visible) return null;

  if (Platform.OS === 'android') {
    return (
      <DateTimePicker
        value={start}
        mode="date"
        display="default"
        maximumDate={maximumDate}
        onChange={(event, date) => {
          if (event?.type === 'set' && date) onConfirm(date);
          else onCancel();
        }}
      />
    );
  }

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel} accessibilityLabel="Close date picker" />
      <View style={styles.sheet}>
        <View style={styles.bar}>
          <Pressable onPress={onCancel} hitSlop={10} accessibilityRole="button">
            <Text style={styles.cancel}>Cancel</Text>
          </Pressable>
          <Pressable onPress={() => onConfirm(temp)} hitSlop={10} accessibilityRole="button">
            <Text style={styles.done}>Done</Text>
          </Pressable>
        </View>
        <DateTimePicker
          value={temp}
          mode="date"
          display="spinner"
          maximumDate={maximumDate}
          onChange={(_e, date) => date && setTemp(date)}
          style={styles.picker}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,33,61,0.35)' },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingBottom: 28,
  },
  bar: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: '#E7ECF3' },
  cancel: { fontSize: 15, fontWeight: '700', color: colors.muted },
  done: { fontSize: 15, fontWeight: '800', color: colors.blue },
  picker: { alignSelf: 'center', width: '100%' },
});
