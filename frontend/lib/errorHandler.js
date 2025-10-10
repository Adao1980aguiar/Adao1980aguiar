// Comprehensive error handling utility for streaming authentication errors

export class StreamingError extends Error {
  constructor(message, requestId, status, attempt, maxRetries) {
    super(message);
    this.name = 'StreamingError';
    this.requestId = requestId;
    this.status = status;
    this.attempt = attempt;
    this.maxRetries = maxRetries;
    this.timestamp = new Date().toISOString();
  }
}

export class AuthenticationError extends Error {
  constructor(message, requestId, canRetry = true) {
    super(message);
    this.name = 'AuthenticationError';
    this.requestId = requestId;
    this.canRetry = canRetry;
    this.timestamp = new Date().toISOString();
  }
}

export class RetryExhaustedError extends Error {
  constructor(message, requestId, totalAttempts) {
    super(message);
    this.name = 'RetryExhaustedError';
    this.requestId = requestId;
    this.totalAttempts = totalAttempts;
    this.timestamp = new Date().toISOString();
  }
}

export class ErrorHandler {
  constructor() {
    this.errorLog = [];
    this.maxLogSize = 100;
  }

  logError(error, context = {}) {
    const errorEntry = {
      id: `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack,
        ...error
      },
      context,
      timestamp: new Date().toISOString()
    };

    this.errorLog.unshift(errorEntry);
    
    // Keep only the most recent errors
    if (this.errorLog.length > this.maxLogSize) {
      this.errorLog = this.errorLog.slice(0, this.maxLogSize);
    }

    console.error('Error logged:', errorEntry);
  }

  getErrorLog() {
    return this.errorLog;
  }

  clearErrorLog() {
    this.errorLog = [];
  }

  formatErrorForUser(error) {
    if (error instanceof AuthenticationError) {
      return {
        title: 'Authentication Error',
        message: 'Please sign in again to continue.',
        action: 'Sign In',
        canRetry: error.canRetry
      };
    }

    if (error instanceof RetryExhaustedError) {
      return {
        title: 'Connection Error',
        message: 'Unable to connect to the server. Please check your internet connection and try again.',
        action: 'Retry',
        canRetry: true
      };
    }

    if (error instanceof StreamingError) {
      return {
        title: 'Streaming Error',
        message: `Connection interrupted (${error.status}). Retrying...`,
        action: 'Retry',
        canRetry: error.attempt < error.maxRetries
      };
    }

    return {
      title: 'Error',
      message: error.message || 'An unexpected error occurred.',
      action: 'OK',
      canRetry: false
    };
  }

  shouldRetry(error, attempt, maxRetries) {
    // Don't retry if we've exceeded max attempts
    if (attempt >= maxRetries) {
      return false;
    }

    // Don't retry on certain error types
    if (error.status && [403, 404, 422].includes(error.status)) {
      return false;
    }

    // Don't retry on authentication errors that can't be retried
    if (error instanceof AuthenticationError && !error.canRetry) {
      return false;
    }

    // Retry on network errors, 401s, 500s, etc.
    return true;
  }

  calculateRetryDelay(attempt, baseDelay = 1000, maxDelay = 10000) {
    const delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
    const jitter = Math.random() * 0.1 * delay; // Add up to 10% jitter
    return delay + jitter;
  }

  async handleStreamingError(error, requestId, attempt, maxRetries, context = {}) {
    this.logError(error, { requestId, attempt, maxRetries, ...context });

    if (error.status === 401) {
      return new AuthenticationError(
        `Authentication failed for request ${requestId}`,
        requestId,
        attempt < maxRetries
      );
    }

    if (attempt >= maxRetries) {
      return new RetryExhaustedError(
        `Request ${requestId} failed after ${maxRetries + 1} attempts`,
        requestId,
        maxRetries + 1
      );
    }

    return new StreamingError(
      `Streaming error for request ${requestId}: ${error.message}`,
      requestId,
      error.status,
      attempt,
      maxRetries
    );
  }
}

export const errorHandler = new ErrorHandler();

// Export error types and handler
export default {
  StreamingError,
  AuthenticationError,
  RetryExhaustedError,
  ErrorHandler,
  errorHandler
};