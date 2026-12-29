import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import DateSheet, { parseDmy } from '../components/DateSheet';

import Screen from '../components/Screen';
import Header from '../components/Header';
import Input from '../components/Input';
import Field from '../components/Field';
import Button from '../components/Button';
import Progress from '../components/Progress';

import { collectErrors, focusFirst, nameMessage, emailMessage, phoneMessage, lettersOnly, EMAIL_MAX, NAME_MAX } from '../utils/forms';
import { userApi } from '../services/api';
import { colors, spacing } from '../theme/theme';

export default function PersonalScreen({ navigation, route }) {
  const form = route.params?.form || {};

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('');
  const [mobile, setMobile] = useState(form.phone || '');

  // If the app was restarted, the phone number is not in the navigation data. Load it from the account.
  useEffect(() => {
    if (mobile) return;
    userApi
      .me()
      .then((res) => {
        if (res?.user?.phone) setMobile(res.user.phone);
      })
      .catch(() => {});
  }, []);

  // Policyholder must be at least 18 years old
  const latestAdultDob = new Date();
  latestAdultDob.setFullYear(latestAdultDob.getFullYear() - 18);

  const [errors, setErrors] = useState({});
  const refs = { name: useRef(null), email: useRef(null), dob: useRef(null) };
  const clear = (k) => setErrors((e) => (e[k] ? { ...e, [k]: '' } : e));

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleDateChange = (selectedDate) => {
    setShowDatePicker(false);

    const day = String(selectedDate.getDate()).padStart(2, '0');
    const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
    const year = selectedDate.getFullYear();

    setDob(`${day}/${month}/${year}`);
    clear('dob');
  };

  const handleContinue = () => {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    const { errors: found, first } = collectErrors([
      ['name', nameMessage(trimmedName, 'your full name')],
      ['email', emailMessage(trimmedEmail)],
      ['dob', dob ? '' : 'Select your date of birth'],
      ['mobile', phoneMessage(mobile)],
    ]);
    setErrors(found);
    if (first) {
      if (first === 'mobile') {
        Alert.alert('Mobile number missing', 'Please log in again so your 10-digit mobile number is loaded.');
      } else {
        focusFirst(refs, first);
      }
      return;
    }

    setLoading(true);

    navigation.navigate('Kyc', {
      form: {
        ...form,
        name: trimmedName,
        email: trimmedEmail,
        dob,
        mobile,
      },
    });

    setLoading(false);
  };

  return (
    <Screen>
      <Progress current={2} />

      <Header
        title="Tell us about yourself"
        step="03"
        subtitle="These details help us prepare your insurance request."
      />

      <View style={styles.form}>
        <Input
          ref={refs.name}
          label="Full Name"
          value={name}
          onChangeText={(v) => { setName(lettersOnly(v)); clear('name'); }}
          placeholder="Enter your full name"
          autoCapitalize="words"
          maxLength={NAME_MAX}
          returnKeyType="next"
          onSubmitEditing={() => refs.email.current?.focus()}
          error={errors.name}
        />

        <Input
          ref={refs.email}
          label="Email Address"
          value={email}
          onChangeText={(v) => { setEmail(v.replace(/\s/g, '')); clear('email'); }}
          maxLength={EMAIL_MAX}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Enter your email"
          error={errors.email}
        />

        {/* Date of Birth */}
        <Field ref={refs.dob} label="Date of Birth" error={errors.dob}>
          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.dateInput, errors.dob && styles.dateError]}
            onPress={() => setShowDatePicker(true)}
          >
            <Text
              style={[
                styles.dateText,
                !dob && styles.placeholder,
              ]}
            >
              {dob || 'Select your date of birth'}
            </Text>

            <Text style={styles.calendarIcon}>📅</Text>
          </TouchableOpacity>
        </Field>

        <DateSheet
          visible={showDatePicker}
          value={parseDmy(dob)}
          initial={new Date(2000, 0, 1)}
          maximumDate={latestAdultDob}
          onConfirm={handleDateChange}
          onCancel={() => setShowDatePicker(false)}
        />

        {/* Mobile Number */}
        <Input
          label="Mobile Number"
          value={mobile}
          editable={false}
          keyboardType="number-pad"
          maxLength={10}
        />
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>
          🔒 Your information is secure
        </Text>

        <Text style={styles.infoText}>
          Your personal details are securely stored and used only
          for processing your insurance request.
        </Text>
      </View>

      <Button
        title="Continue"
        loading={loading}
        onPress={handleContinue}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    marginTop: spacing.sm,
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
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.white,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  dateText: {
    fontSize: 14,
    color: colors.text,
  },

  placeholder: {
    color: colors.muted,
  },

  dateError: {
    borderColor: colors.danger,
  },

  calendarIcon: {
    fontSize: 18,
  },

  infoCard: {
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
    padding: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },

  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
  },

  infoText: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
  },
});