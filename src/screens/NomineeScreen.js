import React, { useRef, useState } from 'react';

import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import DateSheet, { parseDmy } from '../components/DateSheet';
import { UserRound } from 'lucide-react-native';

import Screen from '../components/Screen';
import Header from '../components/Header';
import Input from '../components/Input';
import Field from '../components/Field';
import Button from '../components/Button';
import Progress from '../components/Progress';

import { colors, radius, spacing } from '../theme/theme';
import { collectErrors, focusFirst, nameMessage, phoneMessage, lettersOnly, digitsOnly, NAME_MAX } from '../utils/forms';

export default function NomineeScreen({ navigation, route }) {
  const form = route.params?.form || {};

  const [nominee, setNominee] = useState({
    name: '',
    relationship: '',
    dob: '',
    mobile: '',
  });

  const [errors, setErrors] = useState({});
  const refs = { name: useRef(null), relationship: useRef(null), dob: useRef(null), mobile: useRef(null) };
  const clear = (k) => setErrors((e) => (e[k] ? { ...e, [k]: '' } : e));
  const [datePicker, setDatePicker] = useState(false);
  const [loading, setLoading] = useState(false);

  const set = (key, value) => {
    setNominee((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const formatDate = (date) => {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();

    return `${day}/${month}/${year}`;
  };

  const handleDateChange = (selectedDate) => {
    setDatePicker(false);
    set('dob', formatDate(selectedDate));
    clear('dob');
  };

  const handleContinue = () => {
    const rel = nominee.relationship.trim();
    const { errors: found, first } = collectErrors([
      ['name', nameMessage(nominee.name, 'the nominee name')],
      ['relationship', !rel ? 'Enter the relationship (for example Spouse, Parent)' : !/^[A-Za-z .'-]{2,50}$/.test(rel) ? 'Relationship can have letters only' : ''],
      ['dob', nominee.dob ? '' : 'Select the nominee date of birth'],
      ['mobile', phoneMessage(nominee.mobile)],
    ]);
    setErrors(found);
    if (first) {
      focusFirst(refs, first);
      return;
    }

    setLoading(true);

    navigation.navigate('Review', {
      form: {
        ...form,

        nominee: {
          ...nominee,
          name: nominee.name.trim(),
          relationship: nominee.relationship.trim(),
          mobile: nominee.mobile.trim(),
        },
      },
    });

    setLoading(false);
  };

  return (
    <Screen>
      <Progress current={4} />

      <Header
        title="Add nominee details"
        step="05"
        subtitle="Add someone who should be associated with your policy."
      />

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.iconBox}>
            <UserRound
              size={19}
              color={colors.blue}
            />
          </View>

          <View style={styles.headerText}>
            <Text style={styles.cardTitle}>
              Nominee
            </Text>

            <Text style={styles.cardSubtitle}>
              Required
            </Text>
          </View>

          <View style={styles.requiredBadge}>
            <Text style={styles.requiredText}>
              Required
            </Text>
          </View>
        </View>

        <Input
          ref={refs.name}
          label="Full Name"
          value={nominee.name}
          onChangeText={(value) => { set('name', lettersOnly(value)); clear('name'); }}
          placeholder="Enter nominee full name"
          autoCapitalize="words"
          maxLength={NAME_MAX}
          returnKeyType="next"
          onSubmitEditing={() => refs.relationship.current?.focus()}
          error={errors.name}
        />

        <Input
          ref={refs.relationship}
          label="Relationship"
          value={nominee.relationship}
          onChangeText={(value) => { set('relationship', lettersOnly(value).slice(0, 50)); clear('relationship'); }}
          placeholder="e.g. Spouse, Parent, Sibling"
          autoCapitalize="words"
          maxLength={50}
          error={errors.relationship}
        />

        <Field ref={refs.dob} label="Date of Birth" error={errors.dob}>
          <Pressable
            style={[styles.dateInput, errors.dob && styles.dateError]}
            onPress={() => setDatePicker(true)}
          >
            <Text
              style={[
                styles.dateText,
                !nominee.dob && styles.placeholder,
              ]}
            >
              {nominee.dob || 'Select date of birth'}
            </Text>

            <Text style={styles.calendar}>
              📅
            </Text>
          </Pressable>
        </Field>

        <Input
          ref={refs.mobile}
          label="Mobile Number"
          value={nominee.mobile}
          onChangeText={(value) => { set('mobile', digitsOnly(value, 10)); clear('mobile'); }}
          error={errors.mobile}
          keyboardType="number-pad"
          maxLength={10}
          placeholder="10-digit mobile number"
        />
      </View>

      <DateSheet
        visible={datePicker}
        value={parseDmy(nominee.dob)}
        initial={new Date(2000, 0, 1)}
        maximumDate={new Date()}
        onConfirm={handleDateChange}
        onCancel={() => setDatePicker(false)}
      />

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>
          🔒 Nominee information is secure
        </Text>

        <Text style={styles.infoText}>
          Please provide accurate nominee details. This
          information will be associated with your insurance
          application.
        </Text>
      </View>

      <Button
        title="Review & Submit"
        loading={loading}
        onPress={handleContinue}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: 18,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },

  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },

  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF5FF',
    marginRight: 10,
  },

  headerText: {
    flex: 1,
  },

  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },

  cardSubtitle: {
    marginTop: 3,
    fontSize: 11,
    color: colors.muted,
  },

  requiredBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: '#EEF5FF',
  },

  requiredText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.blue,
  },

  field: {
    marginBottom: spacing.md,
  },

  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 7,
  },

  dateInput: {
    minHeight: 52,
    paddingHorizontal: 15,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  dateError: {
    borderColor: colors.danger,
  },

  dateText: {
    fontSize: 14,
    color: colors.text,
  },

  placeholder: {
    color: colors.muted,
  },

  calendar: {
    fontSize: 18,
  },

  infoCard: {
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
    padding: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },

  infoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 5,
  },

  infoText: {
    fontSize: 11,
    lineHeight: 17,
    color: colors.muted,
  },
});