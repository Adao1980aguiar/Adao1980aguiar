import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:3000/api';

class ApiService {
  async getAuthToken() {
    try {
      const user = await AsyncStorage.getItem('user');
      if (user) {
        const userData = JSON.parse(user);
        return userData.accessToken || userData.stsTokenManager?.accessToken;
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

      console.log('Making request to:', url, 'with config:', config);
      
      const response = await fetch(url, config);
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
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