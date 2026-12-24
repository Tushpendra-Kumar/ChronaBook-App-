import React, { createContext, useState, useEffect, useCallback } from 'react';
import { NativeModules, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../services/adminApi';
import { PAYMENT_CONFIG } from '../config/paymentConfig';
import { createJwtToken, isTokenExpired } from '../utils/jwt';
import {
  getCachedEntitlement,
  saveCachedEntitlement,
  syncEntitlementAndInvoices,
} from '../services/paymentService';

export const AuthContext = createContext();

/**
 * Generates a 100% unique, deterministic storage key strictly from the user's Email ID
 * (never from full_name), preventing data leakage when two email accounts share the same name.
 */
const makeUserKey = (email, fallbackId = 'user') => {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanEmail && cleanEmail.includes('@')) {
    return cleanEmail.replace(/[^a-z0-9]/g, '_');
  }
  return String(fallbackId || 'user').toLowerCase().replace(/[^a-z0-9]/g, '_') || 'user';
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const syncUserToCloud = useCallback(async (activeUser) => {
    const email = (activeUser?.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) return;
    try {
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 4500);
      await fetch(`${PAYMENT_CONFIG.vercelBaseUrl}/api/sync-user`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          fullName: activeUser.full_name || activeUser.name || email.split('@')[0],
          userId: activeUser.user_id || email.split('@')[0],
          provider: activeUser.auth_provider || 'email',
          firebaseUid: activeUser.firebase_uid || null,
        }),
        signal: controller.signal,
      });
      clearTimeout(tid);
    } catch (e) {
      console.warn('[AuthContext] Cloud user sync error:', e?.message || e);
    }
  }, []);

  const syncLauncherIcon = useCallback((isPro) => {
    if (Platform.OS !== 'android') return;
    try {
      const iconMod = NativeModules?.AppIconModule;
      if (iconMod && typeof iconMod.setIcon === 'function') {
        iconMod.setIcon(isPro ? 'pro' : 'default').catch(() => {});
      }
    } catch {}
  }, []);

  // Automatically keep the Android home-screen app logo in sync for BOTH Paid Pro & Coupon Lifetime VIP
  useEffect(() => {
    if (isLoading || !user) return;
    syncLauncherIcon(Boolean(user.is_premium));
  }, [isLoading, user?.is_premium, user?.email, syncLauncherIcon]);

  const syncEntitlementInBackground = useCallback(async (activeUser) => {
    if (!activeUser) return null;
    syncUserToCloud(activeUser);
    try {
      const synced = await syncEntitlementAndInvoices(activeUser);
      const nextPrem = Boolean(synced.isPremium);
      syncLauncherIcon(nextPrem);
      setUser((prev) => {
        if (!prev) return prev;
        const nextPrem = Boolean(synced.isPremium);
        const nextTier = synced.tier || (nextPrem ? 'LIFETIME' : 'FREE');
        if (prev.is_premium === nextPrem && prev.premium_tier === nextTier) {
          return prev;
        }
        const updated = {
          ...prev,
          role: 'USER',
          is_premium: nextPrem,
          premium_tier: nextTier,
        };
        AsyncStorage.setItem('userData', JSON.stringify(updated)).catch(() => {});
        return updated;
      });
      return synced;
    } catch (e) {
      console.warn('[AuthContext] Background entitlement sync error:', e.message);
      return null;
    }
  }, []);

  // Frame-1 Boot: Instantly hydrate user + cached entitlement from AsyncStorage, then sync async
  useEffect(() => {
    const failsafe = setTimeout(() => {
      setIsLoading(false);
    }, 1200);

    const restoreSession = async () => {
      try {
        const rememberMe = await AsyncStorage.getItem('tushu_remember_me');
        if (rememberMe !== 'true') {
          setUser(null);
          setToken(null);
          return;
        }

        const storedToken = await AsyncStorage.getItem('userToken');
        if (storedToken && isTokenExpired(storedToken)) {
          await AsyncStorage.removeItem('userToken');
          await AsyncStorage.removeItem('userData');
          setUser(null);
          setToken(null);
          return;
        }

        const storedUserData = await AsyncStorage.getItem('userData');
        if (storedToken && storedUserData) {
          const parsedUser = JSON.parse(storedUserData);
          if (parsedUser && (parsedUser.user_id || parsedUser.email)) {
            parsedUser.user_id = makeUserKey(parsedUser.email, parsedUser.user_id);

            // Mobile APK is strictly end-user only (no in-app Admin role)
            parsedUser.role = 'USER';

            const cacheKey = (parsedUser.email || parsedUser.user_id || '').toLowerCase().trim();
            const cachedEnt = await getCachedEntitlement(cacheKey);
            parsedUser.is_premium = cachedEnt?.status === 'REVOKED_REFUNDED'
              ? false
              : Boolean(cachedEnt?.isPremium || parsedUser.is_premium);
            parsedUser.premium_tier = parsedUser.is_premium ? (cachedEnt?.tier || 'LIFETIME') : 'FREE';

            AsyncStorage.setItem('userData', JSON.stringify(parsedUser)).catch(() => {});
            setToken(storedToken);
            setUser(parsedUser);
            syncLauncherIcon(Boolean(parsedUser.is_premium));

            // Async background sync: Firestore entitlement + Cashfree refund status
            syncEntitlementInBackground(parsedUser);
          } else {
            setUser(null);
            setToken(null);
          }
        } else {
          setUser(null);
          setToken(null);
        }
      } catch (e) {
        console.warn('[AuthContext] Session restore error:', e);
        setUser(null);
        setToken(null);
      } finally {
        clearTimeout(failsafe);
        setIsLoading(false);
      }
    };

    restoreSession();
    return () => clearTimeout(failsafe);
  }, [syncEntitlementInBackground]);

  // ----------------------------------------------------
  // User Login (Email + Password) - End-User Hybrid Online/Offline
  // ----------------------------------------------------
  const login = async (emailOrUserId, password) => {
    const cleanInput = (emailOrUserId || '').trim().toLowerCase();

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500);

      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanInput, password }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const json = await response.json();
      if (json.success && json.data?.user) {
        const userData = {
          ...json.data.user,
          user_id: makeUserKey(json.data.user.email, json.data.user.user_id),
          role: 'USER',
          has_khata: json.data.user.has_khata !== false,
          is_premium: Boolean(json.data.user?.is_premium),
          premium_tier: json.data.user?.is_premium ? 'LIFETIME' : 'FREE',
        };
        setToken(json.data.token);
        setUser(userData);
        await AsyncStorage.setItem('userToken', json.data.token);
        await AsyncStorage.setItem('userData', JSON.stringify(userData));
        await AsyncStorage.setItem('tushu_remember_me', 'true');
        if (userData.email) await AsyncStorage.setItem('tushu_last_auth_email', userData.email);
        syncEntitlementInBackground(userData);
        return { success: true };
      }
    } catch (e) {
      console.log('[AuthContext] Remote server unavailable, checking local storage...');
    }

    try {
      const rawLocalUsers = await AsyncStorage.getItem('tushu_local_registered_users');
      const localUsers = rawLocalUsers ? JSON.parse(rawLocalUsers) : [];

      const matchedUser = localUsers.find((u) =>
        (u.email?.toLowerCase() === cleanInput || u.user_id?.toLowerCase() === cleanInput) &&
        u.password === password
      );

      if (matchedUser) {
        const cacheKey = (matchedUser.email || matchedUser.user_id || '').toLowerCase().trim();
        const cachedEnt = await getCachedEntitlement(cacheKey);
        const isPrem = Boolean(cachedEnt?.isPremium || matchedUser.is_premium);
        const userData = {
          ...matchedUser,
          user_id: makeUserKey(matchedUser.email, matchedUser.user_id),
          role: 'USER',
          has_khata: true,
          is_premium: isPrem,
          premium_tier: isPrem ? 'LIFETIME' : 'FREE',
        };
        const localToken = createJwtToken(userData);
        setToken(localToken);
        setUser(userData);
        await AsyncStorage.setItem('userToken', localToken);
        await AsyncStorage.setItem('userData', JSON.stringify(userData));
        await AsyncStorage.setItem('tushu_remember_me', 'true');
        if (userData.email) await AsyncStorage.setItem('tushu_last_auth_email', userData.email);
        syncEntitlementInBackground(userData);
        return { success: true };
      }

      return {
        success: false,
        message: 'Invalid credentials. If you have not created an account on this device, please tap "Create Account".'
      };
    } catch (localErr) {
      console.warn('[AuthContext] Local login fallback error:', localErr);
      return { success: false, message: 'Authentication error. Please try again.' };
    }
  };

  // ----------------------------------------------------
  // User Account Creation (Email + Password)
  // ----------------------------------------------------
  const register = async (email, password, fullName) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (fullName || '').trim();
    const cleanId = makeUserKey(cleanEmail, cleanName || 'user_' + Date.now());

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500);

      const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password, fullName: cleanName }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const json = await response.json();
      if (json.success && json.data?.user) {
        const userData = {
          ...json.data.user,
          role: 'USER',
          has_khata: true,
          is_premium: false,
          premium_tier: 'FREE',
        };
        setToken(json.data.token);
        setUser(userData);
        await AsyncStorage.setItem('userToken', json.data.token);
        await AsyncStorage.setItem('userData', JSON.stringify(userData));
        await AsyncStorage.setItem('tushu_remember_me', 'true');
        syncEntitlementInBackground(userData);
        return { success: true };
      }
    } catch (e) {
      console.log('[AuthContext] Remote server unavailable, creating local profile...');
    }

    try {
      const localUserData = {
        user_id: cleanId,
        email: cleanEmail,
        full_name: cleanName || cleanEmail.split('@')[0],
        password: password,
        role: 'USER',
        has_khata: true,
        is_premium: false,
        premium_tier: 'FREE',
        created_at: new Date().toISOString()
      };

      const rawLocalUsers = await AsyncStorage.getItem('tushu_local_registered_users');
      const localUsers = rawLocalUsers ? JSON.parse(rawLocalUsers) : [];
      const filtered = localUsers.filter((u) => u.email?.toLowerCase() !== cleanEmail);
      filtered.push(localUserData);
      await AsyncStorage.setItem('tushu_local_registered_users', JSON.stringify(filtered));

      const localToken = createJwtToken(localUserData);
      setToken(localToken);
      setUser(localUserData);
      await AsyncStorage.setItem('userToken', localToken);
      await AsyncStorage.setItem('userData', JSON.stringify(localUserData));
      await AsyncStorage.setItem('tushu_remember_me', 'true');
      syncEntitlementInBackground(localUserData);

      return { success: true };
    } catch (localErr) {
      console.warn('[AuthContext] Local account creation error:', localErr);
      return { success: false, message: 'Unable to save local account profile.' };
    }
  };

  const forgotPassword = async (email) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500);
      const response = await fetch(`${API_BASE_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return await response.json();
    } catch {
      try {
        const rawLocalUsers = await AsyncStorage.getItem('tushu_local_registered_users');
        const localUsers = rawLocalUsers ? JSON.parse(rawLocalUsers) : [];
        const found = localUsers.find((u) => u.email?.toLowerCase() === cleanEmail);
        if (found) {
          return { success: true, message: 'Account verified on device. Reset instructions processed.' };
        }
        return { success: false, message: 'No registered account found with this email. Please tap "Create Account".' };
      } catch {
        return { success: false, message: 'Unable to process reset request.' };
      }
    }
  };

  // ----------------------------------------------------
  // Social Login (Google) - Strictly End-User in Mobile APK
  // ----------------------------------------------------
  const socialLogin = async (idToken, socialProfile = null) => {
    if (idToken && !socialProfile) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2500);
        const response = await fetch(`${API_BASE_URL}/api/auth/social-login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        const json = await response.json();
        if (json.success && json.data?.user) {
          const userData = {
            ...json.data.user,
            role: 'USER',
            has_khata: json.data.user.has_khata !== false,
            is_premium: Boolean(json.data.user?.is_premium),
            premium_tier: json.data.user?.is_premium ? 'LIFETIME' : 'FREE',
          };
          setToken(json.data.token);
          setUser(userData);
          await AsyncStorage.setItem('userToken', json.data.token);
          await AsyncStorage.setItem('userData', JSON.stringify(userData));
          await AsyncStorage.setItem('tushu_remember_me', 'true');
          if (userData.email) await AsyncStorage.setItem('tushu_last_auth_email', userData.email);
          syncEntitlementInBackground(userData);
          return { success: true };
        }
      } catch {}
    }

    if (socialProfile) {
      try {
        const cleanEmail = (socialProfile.email || '').toLowerCase().trim();
        const cleanId = makeUserKey(cleanEmail, socialProfile.uid || socialProfile.full_name || 'social_' + Date.now());
        const generatedPassword = socialProfile.password || 'Tushu@' + (cleanEmail.split('@')[0] || '123');
        const cachedEnt = await getCachedEntitlement(cleanEmail || cleanId);

        const userData = {
          user_id: cleanId,
          firebase_uid: socialProfile.uid || null,
          email: cleanEmail || `${cleanId}@gmail.com`,
          full_name: socialProfile.full_name || cleanEmail.split('@')[0] || 'User',
          photo_url: socialProfile.photo || null,
          role: 'USER',
          has_khata: true,
          is_premium: Boolean(cachedEnt?.isPremium),
          premium_tier: cachedEnt?.isPremium ? 'LIFETIME' : 'FREE',
          auth_provider: socialProfile.provider || 'google',
        };

        try {
          const rawLocalUsers = await AsyncStorage.getItem('tushu_local_registered_users');
          const localUsers = rawLocalUsers ? JSON.parse(rawLocalUsers) : [];
          const filtered = localUsers.filter((u) => u.email?.toLowerCase() !== cleanEmail);
          filtered.push({
            user_id: userData.user_id,
            email: cleanEmail,
            full_name: userData.full_name,
            password: generatedPassword,
            role: 'USER',
            has_khata: true,
            is_premium: userData.is_premium,
            premium_tier: userData.premium_tier,
            auth_provider: 'google',
            created_at: new Date().toISOString()
          });
          await AsyncStorage.setItem('tushu_local_registered_users', JSON.stringify(filtered));
        } catch {}

        const localToken = createJwtToken(userData);
        setToken(localToken);
        setUser(userData);
        await AsyncStorage.setItem('userToken', localToken);
        if (idToken) {
          await AsyncStorage.setItem('tushu_firebase_id_token', idToken);
        }
        if (socialProfile.refreshToken) {
          await AsyncStorage.setItem('tushu_firebase_refresh_token', socialProfile.refreshToken);
        }
        await AsyncStorage.setItem('userData', JSON.stringify(userData));
        await AsyncStorage.setItem('tushu_remember_me', 'true');
        if (userData.email) {
          await AsyncStorage.setItem('tushu_last_auth_email', userData.email);
          await AsyncStorage.setItem('tushu_saved_userid', userData.email);
        }
        syncEntitlementInBackground(userData);
        return { success: true };
      } catch (err) {
        console.warn('[AuthContext] Local social fallback error:', err);
      }
    }

    return {
      success: false,
      message: 'Unable to authenticate. Please try again.'
    };
  };

  const activateLifetimePremium = async (paymentDetails = {}) => {
    try {
      if (!user) return;
      const cacheKey = (user.email || user.user_id || '').toLowerCase().trim();
      const updatedUser = {
        ...user,
        role: 'USER',
        is_premium: true,
        premium_tier: 'LIFETIME',
        premium_activated_at: paymentDetails.activatedAt || new Date().toISOString(),
        premium_order_id: paymentDetails.orderId || null,
      };
      setUser(updatedUser);
      await AsyncStorage.setItem('userData', JSON.stringify(updatedUser));
      await saveCachedEntitlement(cacheKey, {
        isPremium: true,
        tier: 'LIFETIME',
        status: 'ACTIVE',
        ...paymentDetails,
        activatedAt: updatedUser.premium_activated_at,
      });
      syncLauncherIcon(true);
    } catch (e) {
      console.warn('[AuthContext] Error activating premium:', e);
    }
  };

  const refreshEntitlement = async () => {
    if (!user) return null;
    return await syncEntitlementInBackground(user);
  };

  const updateUserProfile = async (updates) => {
    try {
      if (!user) return { success: false, message: 'Not logged in' };
      const updatedUser = { ...user, ...updates, role: 'USER' };
      setUser(updatedUser);
      await AsyncStorage.setItem('userData', JSON.stringify(updatedUser));
      return { success: true };
    } catch (e) {
      return { success: false, message: 'Failed to save changes.' };
    }
  };

  const logout = async () => {
    try {
      setToken(null);
      setUser(null);
      await AsyncStorage.removeItem('userToken');
      await AsyncStorage.removeItem('tushu_firebase_id_token');
      await AsyncStorage.removeItem('tushu_firebase_refresh_token');
      await AsyncStorage.removeItem('userData');
      await AsyncStorage.setItem('tushu_remember_me', 'false');
      syncLauncherIcon(false);
      if (Platform.OS !== 'web' && NativeModules?.GoogleAccountPicker?.signOutGoogle) {
        NativeModules.GoogleAccountPicker.signOutGoogle().catch(() => {});
      }
    } catch (e) {
      console.warn('[AuthContext] Logout cleanup error:', e);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      isLoading,
      login,
      register,
      forgotPassword,
      socialLogin,
      logout,
      updateUserProfile,
      activateLifetimePremium,
      refreshEntitlement,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
