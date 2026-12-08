import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const getBaseUrl = () => {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.location) {
      return `http://${window.location.hostname}:3000`;
    }
    return 'http://localhost:3000';
  }

  const debuggerHost = Constants.expoConfig?.hostUri;
  if (debuggerHost) {
    const localhost = debuggerHost.split(':')[0];
    return `http://${localhost}:3000`;
  }

  return 'http://172.28.229.21:3000';
};

export const API_BASE_URL = getBaseUrl();

const getAuthHeaders = async () => {
  const token = await AsyncStorage.getItem('userToken');
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };
};

export const fetchFamilyMembers = async () => {
  try {
    const headers = await getAuthHeaders();
    const response = await fetch(`${API_BASE_URL}/api/user/family`, { headers });
    return await response.json();
  } catch (error) {
    console.error('Error fetching family:', error);
    return { success: false, message: 'Network error' };
  }
};

export const changePassword = async (currentPassword, newPassword) => {
  try {
    const headers = await getAuthHeaders();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);
    const response = await fetch(`${API_BASE_URL}/api/auth/change-password`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ currentPassword, newPassword }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return await response.json();
  } catch (error) {
    console.log('[changePassword] Server unreachable, updating password locally on device...');
    try {
      const rawUser = await AsyncStorage.getItem('userData');
      if (rawUser) {
        const user = JSON.parse(rawUser);
        const rawLocalUsers = await AsyncStorage.getItem('tushu_local_registered_users');
        const localUsers = rawLocalUsers ? JSON.parse(rawLocalUsers) : [];
        const index = localUsers.findIndex(u => u.email?.toLowerCase() === user.email?.toLowerCase());
        if (index !== -1) {
          if (localUsers[index].password && localUsers[index].password !== currentPassword) {
            return { success: false, message: 'Current password does not match.' };
          }
          localUsers[index].password = newPassword;
          await AsyncStorage.setItem('tushu_local_registered_users', JSON.stringify(localUsers));
        }
        user.password = newPassword;
        await AsyncStorage.setItem('userData', JSON.stringify(user));
        return { success: true, message: 'Password updated successfully.' };
      }
    } catch (localErr) {
      console.warn('Local password update error:', localErr);
    }
    return { success: false, message: 'Network error. Please try again.' };
  }
};

export const sendContactAdminMessage = async (subject, message) => {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE_URL}/api/messages/user`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ subject, message })
  });
  const data = await res.json();
  if (!data.success) throw new Error(data.message || 'Failed to send message');
  return data;
};

export const getUserAdminMessages = async () => {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE_URL}/api/messages/user`, { headers });
  const data = await res.json();
  if (!data.success) throw new Error(data.message || 'Failed to fetch messages');
  return data.data;
};
