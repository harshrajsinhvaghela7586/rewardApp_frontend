import { useEffect, useState } from 'react';

import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
} from 'react-native';

import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';

import {
  createNativeStackNavigator,
} from '@react-navigation/native-stack';

import {
  getToken,
  logout,
  setSessionEndedHandler,
  userApi,
} from '../services/api';
import { biometricAvailable, biometricEnabled } from '../services/biometric';
import AppLock from '../components/AppLock';

import { colors } from '../theme/theme';

import SplashScreen from '../screens/SplashScreen';
import WelcomeScreen from '../screens/WelcomeScreen';
import AuthScreen from '../screens/AuthScreen';
import VehicleScreen from '../screens/VehicleScreen';
import PersonalScreen from '../screens/PersonalScreen';
import KycScreen from '../screens/KycScreen';
import NomineeScreen from '../screens/NomineeScreen';
import ReviewScreen from '../screens/ReviewScreen';
import ThankYouScreen from '../screens/ThankYouScreen';
import ScratchScreen from '../screens/ScratchScreen';
import HomeScreen from '../screens/HomeScreen';
import ReferralScreen from '../screens/ReferralScreen';
import ProfileScreen from '../screens/ProfileScreen';
import ReferralCodeScreen from '../screens/ReferralCodeScreen';
import SetPasswordScreen from '../screens/SetPasswordScreen';
import BankScreen from '../screens/BankScreen';

const navigationRef = createNavigationContainerRef();
const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const [boot, setBoot] = useState(true);
  const [initialRoute, setInitialRoute] = useState('Splash');
  const [offline, setOffline] = useState(false);
  const [startLocked, setStartLocked] = useState(false);
  const [passwordParams, setPasswordParams] = useState(null);

  useEffect(() => {
    // the 30-day login ended (or was ended from another phone / by the admin): go to login
    setSessionEndedHandler(() => {
      if (navigationRef.isReady()) {
        navigationRef.reset({ index: 0, routes: [{ name: 'Splash' }] });
      }
    });
    checkSession();
    return () => setSessionEndedHandler(null);
  }, []);

  const checkSession = async () => {
    setOffline(false);
    setBoot(true);

    try {
      const token = await getToken();

      // No token = new user
      if (!token) {
        setInitialRoute('Splash');
        return;
      }

      // Fingerprint unlock turned on: lock the app until the user unlocks it
      if ((await biometricEnabled()) && (await biometricAvailable())) {
        setStartLocked(true);
      }

      // Token exists -> ask backend for actual application status
      // (an expired access token is renewed silently inside api())
      const response = await userApi.me();

      const nextStep =
        response?.application?.nextStep ||
        'Vehicle';

      const isFirstTime =
        response?.application?.isFirstTime === true;

      const target =
        isFirstTime && nextStep === 'Vehicle' ? 'ReferralCode' : nextStep;

      // Password is compulsory: anyone logged in without one (new user who closed the app, or an
      // older app version's user) must create it first, then continues where he was.
      if (response?.user?.hasPassword === false) {
        setPasswordParams({
          next: {
            name: target,
            params: target === 'ReferralCode' ? { phone: response?.user?.phone } : undefined,
          },
          phone: response?.user?.phone,
        });
        setInitialRoute('SetPassword');
      } else {
        setInitialRoute(target);
      }
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        // Login really ended / account blocked: log out
        await logout();
        setInitialRoute('Splash');
      } else {
        // No internet, server waking up or a temporary 5xx: keep the login and let the user retry
        setOffline(true);
      }
    } finally {
      setTimeout(() => {
        setBoot(false);
      }, 300);
    }
  };

  if (!boot && offline) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.white,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 32,
        }}
      >
        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.navy, textAlign: 'center' }}>
          Unable to connect
        </Text>
        <Text style={{ marginTop: 8, color: '#64748B', textAlign: 'center' }}>
          Please check your internet connection. You are still logged in.
        </Text>
        <Pressable
          onPress={checkSession}
          style={{ marginTop: 20, backgroundColor: colors.blue, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 12 }}
        >
          <Text style={{ color: colors.white, fontWeight: '800' }}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  if (boot) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.white,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator
          color={colors.blue}
          size="large"
        />
      </View>
    );
  }

  return (
    <AppLock startLocked={startLocked} onLogout={async () => { await logout(); navigationRef.isReady() && navigationRef.reset({ index: 0, routes: [{ name: 'Splash' }] }); }}>
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
        }}
        initialRouteName={initialRoute}
      >
        <Stack.Screen
          name="Splash"
          component={SplashScreen}
        />

        <Stack.Screen
          name="Welcome"
          component={WelcomeScreen}
        />

        <Stack.Screen
          name="Auth"
          component={AuthScreen}
        />

        <Stack.Screen
          name="Vehicle"
          component={VehicleScreen}
        />

        <Stack.Screen
          name="ReferralCode"
          component={ReferralCodeScreen}
        />
        <Stack.Screen
          name="Personal"
          component={PersonalScreen}
        />

        <Stack.Screen
          name="Kyc"
          component={KycScreen}
        />

        <Stack.Screen
          name="Nominee"
          component={NomineeScreen}
        />

        <Stack.Screen
          name="Review"
          component={ReviewScreen}
        />

        <Stack.Screen
          name="ThankYou"
          component={ThankYouScreen}
        />

        <Stack.Screen
          name="Scratch"
          component={ScratchScreen}
        />

        <Stack.Screen
          name="Home"
          component={HomeScreen}
        />

        <Stack.Screen
          name="Referral"
          component={ReferralScreen}
        />
        <Stack.Screen
          name="Profile"
          component={ProfileScreen}
        />

        <Stack.Screen
          name="Bank"
          component={BankScreen}
        />

        <Stack.Screen
          name="SetPassword"
          component={SetPasswordScreen}
          initialParams={passwordParams || undefined}
          options={{ gestureEnabled: false }}
        />
      </Stack.Navigator>
    </NavigationContainer>
    </AppLock>
  );
}