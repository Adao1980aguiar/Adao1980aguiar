import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth } from './firebase';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:3000/api';

class ApiService {
  async getAuthToken(forceRefresh = false) {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) return null;
      return await currentUser.getIdToken(forceRefresh);
    } catch (error) {
      console.error('Error getting auth token:', error);
      return null;
    }
  }

  async makeRequest(endpoint, options = {}) {
    try {
      let token = await this.getAuthToken();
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

      console.log('Making request to:', url, 'with config:', { ...config, headers: { ...config.headers, Authorization: token ? 'Bearer [redacted]' : undefined } });
      
      let response = await fetch(url, config);
      
      if (!response.ok && response.status === 401) {
        console.warn('Request unauthorized (401). Attempting token refresh and single retry...');
        token = await this.getAuthToken(true);
        if (token) {
          const retryConfig = {
            ...config,
            headers: {
              ...config.headers,
              Authorization: `Bearer ${token}`,
            },
          };
          response = await fetch(url, retryConfig);
        }
      }

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        // Try to extract request-id either from header or from JSON/text body
        let requestId = response.headers?.get?.('x-request-id');
        if (!requestId && errorText) {
          const match = errorText.match(/request-id:\s*([a-f0-9\-]+)/i);
          if (match && match[1]) requestId = match[1];
        }
        const message = `HTTP ${response.status}${requestId ? ` (request-id: ${requestId})` : ''}: ${errorText || response.statusText}`;
        throw new Error(message);
      }

      return await response.json();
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