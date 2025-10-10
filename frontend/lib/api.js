import AsyncStorage from '@react-native-async-storage/async-storage';
import { signOut } from 'firebase/auth';
import { auth } from './firebase';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:3000/api';

class ApiService {
  async getAuthToken(forceRefresh = false) {
    try {
      // Prefer the live Firebase user token; refresh when needed
      if (auth?.currentUser) {
        return await auth.currentUser.getIdToken(forceRefresh);
      }

      // Fallback to any persisted token shape if user isn't initialized yet
      const user = await AsyncStorage.getItem('user');
      if (user) {
        const userData = JSON.parse(user);
        return (
          userData?.stsTokenManager?.accessToken ||
          userData?.accessToken ||
          null
        );
      }
      return null;
    } catch (error) {
      console.error('Error getting auth token:', error);
      return null;
    }
  }

  async makeRequest(endpoint, options = {}) {
    try {
      const token = await this.getAuthToken();
      const url = `${API_BASE_URL}${endpoint}`;
      
      const config = {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
      };

      if (token) {
        config.headers['Authorization'] = `Bearer ${token}`;
      }

      console.log('Making request to:', url, 'with method:', config.method || 'GET');
      
      let response = await fetch(url, config);

      // If unauthorized, try once with a forced token refresh
      if (response.status === 401) {
        const refreshedToken = await this.getAuthToken(true);
        if (refreshedToken) {
          const retryConfig = {
            ...config,
            headers: {
              ...config.headers,
              Authorization: `Bearer ${refreshedToken}`,
            },
          };
          response = await fetch(url, retryConfig);
        }
      }

      if (!response.ok) {
        if (response.status === 401) {
          // Clear any stale session and sign out to force re-authentication
          try {
            await AsyncStorage.removeItem('user');
          } catch {}
          try {
            if (auth) {
              await signOut(auth);
            }
          } catch (e) {
            console.warn('Sign out after 401 failed:', e?.message || e);
          }
        }

        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      // Safely parse JSON when available
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        return await response.json();
      }
      // No JSON body (e.g., 204 No Content)
      return null;
    } catch (error) {
      console.error('API Request failed:', error);
      throw error;
    }
  }

  // Alarm endpoints
  async createAlarm(alarmData) {
    return this.makeRequest('/alarms', {
      method: 'POST',
      body: JSON.stringify(alarmData),
    });
  }

  async getAlarms() {
    return this.makeRequest('/alarms');
  }

  async getAlarm(alarmId) {
    return this.makeRequest(`/alarms/${alarmId}`);
  }

  async updateAlarm(alarmId, alarmData) {
    return this.makeRequest(`/alarms/${alarmId}`, {
      method: 'PUT',
      body: JSON.stringify(alarmData),
    });
  }

  async deleteAlarm(alarmId) {
    return this.makeRequest(`/alarms/${alarmId}`, {
      method: 'DELETE',
    });
  }

  async toggleAlarm(alarmId) {
    return this.makeRequest(`/alarms/${alarmId}/toggle`, {
      method: 'PATCH',
    });
  }

  // Health check
  async healthCheck() {
    return this.makeRequest('/health');
  }
}

export default new ApiService();