import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth } from './firebase';
import { errorHandler, StreamingError, AuthenticationError, RetryExhaustedError } from './errorHandler';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:3000/api';

class ApiService {
  constructor() {
    this.maxRetries = 5;
    this.baseDelay = 1000; // 1 second base delay
    this.maxDelay = 10000; // 10 seconds max delay
  }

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

  async refreshAuthToken() {
    try {
      if (auth.currentUser) {
        const newToken = await auth.currentUser.getIdToken(true); // Force refresh
        const userData = {
          accessToken: newToken,
          uid: auth.currentUser.uid,
          email: auth.currentUser.email
        };
        await AsyncStorage.setItem('user', JSON.stringify(userData));
        return newToken;
      }
      return null;
    } catch (error) {
      console.error('Error refreshing auth token:', error);
      return null;
    }
  }

  calculateDelay(attempt) {
    // Exponential backoff with jitter
    const delay = Math.min(this.baseDelay * Math.pow(2, attempt), this.maxDelay);
    const jitter = Math.random() * 0.1 * delay; // Add up to 10% jitter
    return delay + jitter;
  }

  async makeRequest(endpoint, options = {}) {
    let lastError;
    
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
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

        console.log(`Making request to: ${url} (attempt ${attempt + 1}/${this.maxRetries + 1})`);
        
        const response = await fetch(url, config);
        
        if (response.ok) {
          return await response.json();
        }

        // Handle authentication errors
        if (response.status === 401) {
          console.warn(`Authentication failed (401) on attempt ${attempt + 1}`);
          
          if (attempt < this.maxRetries) {
            // Try to refresh the token
            const newToken = await this.refreshAuthToken();
            if (newToken) {
              console.log('Token refreshed, retrying request...');
              continue; // Retry with new token
            } else {
              console.error('Failed to refresh token, redirecting to login');
              // Could emit an event here to trigger login redirect
              throw new Error('Authentication failed: Unable to refresh token');
            }
          } else {
            throw new Error(`Authentication failed after ${this.maxRetries + 1} attempts`);
          }
        }

        // Handle other HTTP errors
        if (!response.ok) {
          const errorText = await response.text();
          const error = new Error(`HTTP ${response.status}: ${errorText}`);
          error.status = response.status;
          throw error;
        }

      } catch (error) {
        lastError = error;
        console.error(`API Request failed on attempt ${attempt + 1}:`, error);
        
        // Don't retry on certain errors
        if (error.status && (error.status === 403 || error.status === 404 || error.status === 422)) {
          throw error;
        }
        
        // Don't retry on the last attempt
        if (attempt === this.maxRetries) {
          break;
        }
        
        // Calculate delay for next retry
        const delay = this.calculateDelay(attempt);
        console.log(`Retrying in ${Math.round(delay)}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    throw lastError || new Error('Request failed after all retry attempts');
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

  // Streaming request handler with enhanced error handling
  async makeStreamingRequest(endpoint, options = {}) {
    let lastError;
    const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    console.log(`Starting streaming request ${requestId} to: ${endpoint}`);
    
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const token = await this.getAuthToken();
        const url = `${API_BASE_URL}${endpoint}`;
        
        const config = {
          ...options,
          headers: {
            'Content-Type': 'application/json',
            'X-Request-ID': requestId,
            ...options.headers,
          },
        };

        if (token) {
          config.headers['Authorization'] = `Bearer ${token}`;
        }

        console.log(`Streaming request ${requestId} (attempt ${attempt + 1}/${this.maxRetries + 1})`);
        
        const response = await fetch(url, config);
        
        if (response.ok) {
          console.log(`Streaming request ${requestId} successful`);
          return response;
        }

        // Handle authentication errors
        if (response.status === 401) {
          console.warn(`Streaming authentication failed (401) for request ${requestId} on attempt ${attempt + 1}`);
          
          if (attempt < this.maxRetries) {
            // Try to refresh the token
            const newToken = await this.refreshAuthToken();
            if (newToken) {
              console.log(`Token refreshed for streaming request ${requestId}, retrying...`);
              continue; // Retry with new token
            } else {
              console.error(`Failed to refresh token for streaming request ${requestId}`);
              const authError = new AuthenticationError(
                `Streaming authentication failed: Unable to refresh token (request ${requestId})`,
                requestId,
                false
              );
              errorHandler.logError(authError, { endpoint, attempt, maxRetries: this.maxRetries });
              throw authError;
            }
          } else {
            const authError = new AuthenticationError(
              `Streaming authentication failed after ${this.maxRetries + 1} attempts (request ${requestId})`,
              requestId,
              false
            );
            errorHandler.logError(authError, { endpoint, attempt, maxRetries: this.maxRetries });
            throw authError;
          }
        }

        // Handle other HTTP errors
        if (!response.ok) {
          const errorText = await response.text();
          const error = new Error(`Streaming HTTP ${response.status}: ${errorText} (request ${requestId})`);
          error.status = response.status;
          error.requestId = requestId;
          throw error;
        }

      } catch (error) {
        lastError = error;
        console.error(`Streaming request ${requestId} failed on attempt ${attempt + 1}:`, error);
        
        // Check if we should retry this error
        if (!errorHandler.shouldRetry(error, attempt, this.maxRetries)) {
          const finalError = await errorHandler.handleStreamingError(
            error, 
            requestId, 
            attempt, 
            this.maxRetries, 
            { endpoint }
          );
          throw finalError;
        }
        
        // Don't retry on the last attempt
        if (attempt === this.maxRetries) {
          break;
        }
        
        // Calculate delay for next retry
        const delay = errorHandler.calculateRetryDelay(attempt, this.baseDelay, this.maxDelay);
        console.log(`Streaming request ${requestId} retrying in ${Math.round(delay)}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    const finalError = await errorHandler.handleStreamingError(
      lastError || new Error(`Streaming request ${requestId} failed after all retry attempts`),
      requestId,
      this.maxRetries,
      this.maxRetries,
      { endpoint }
    );
    throw finalError;
  }
}

export default new ApiService();