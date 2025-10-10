# Streaming Authentication Error Handling

This document explains how to handle streaming authentication errors in the Pontual app, specifically addressing the error pattern:

```
stream error: exceeded retry limit, last status: 401 Unauthorized, request id: 98c25ec42ca9e0f5-GIG; retrying 2/5 in 412ms…
```

## Overview

The application now includes comprehensive error handling for streaming authentication errors with the following features:

- **Automatic retry logic** with exponential backoff
- **Token refresh mechanism** for expired authentication
- **Detailed error logging** and categorization
- **User-friendly error messages**
- **Request tracking** with unique IDs

## Implementation

### 1. Enhanced API Service (`frontend/lib/api.js`)

The `ApiService` class now includes:

- **Retry Configuration**: 5 max retries with exponential backoff (1s base, 10s max)
- **Token Refresh**: Automatic Firebase token refresh on 401 errors
- **Request Tracking**: Unique request IDs for debugging
- **Streaming Support**: Specialized `makeStreamingRequest()` method

### 2. Error Handling System (`frontend/lib/errorHandler.js`)

Custom error classes and utilities:

- `StreamingError`: For streaming-specific errors
- `AuthenticationError`: For authentication failures
- `RetryExhaustedError`: When all retry attempts are exhausted
- `ErrorHandler`: Centralized error management

### 3. Key Features

#### Automatic Retry Logic
```javascript
// Exponential backoff with jitter
const delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
const jitter = Math.random() * 0.1 * delay;
```

#### Token Refresh
```javascript
async refreshAuthToken() {
  if (auth.currentUser) {
    const newToken = await auth.currentUser.getIdToken(true); // Force refresh
    // Update stored token
  }
}
```

#### Error Categorization
- **401 Unauthorized**: Attempts token refresh before retrying
- **403 Forbidden**: No retry (permission issue)
- **404 Not Found**: No retry (resource doesn't exist)
- **422 Validation Error**: No retry (client error)
- **5xx Server Errors**: Retries with backoff

## Usage

### Basic API Calls
```javascript
import ApiService from './lib/api';

// Regular API calls with automatic retry
const alarms = await ApiService.getAlarms();
```

### Streaming Requests
```javascript
// For streaming endpoints
const response = await ApiService.makeStreamingRequest('/stream-endpoint');
```

### Error Handling
```javascript
import { errorHandler } from './lib/errorHandler';

try {
  const result = await ApiService.getAlarms();
} catch (error) {
  // Log the error
  errorHandler.logError(error, { context: 'alarm-fetch' });
  
  // Get user-friendly message
  const userMessage = errorHandler.formatErrorForUser(error);
  console.log(userMessage.title, userMessage.message);
}
```

## Configuration

### Retry Settings
```javascript
const apiService = new ApiService();
apiService.maxRetries = 5;        // Maximum retry attempts
apiService.baseDelay = 1000;      // Base delay in milliseconds
apiService.maxDelay = 10000;      // Maximum delay in milliseconds
```

### Error Logging
```javascript
// Get error log
const errors = errorHandler.getErrorLog();

// Clear error log
errorHandler.clearErrorLog();
```

## Error Patterns Handled

### 1. Original Error Pattern
```
stream error: exceeded retry limit, last status: 401 Unauthorized, request id: 98c25ec42ca9e0f5-GIG; retrying 2/5 in 412ms…
```

**Solution**: The new system provides:
- Better retry logic with exponential backoff
- Automatic token refresh on 401 errors
- Detailed logging with request IDs
- User-friendly error messages

### 2. Authentication Failures
- **Token Expired**: Automatically refreshes and retries
- **Invalid Token**: Logs error and prompts re-authentication
- **No Token**: Redirects to login screen

### 3. Network Issues
- **Connection Timeout**: Retries with increasing delays
- **Server Errors**: Retries with backoff
- **Rate Limiting**: Respects retry-after headers

## Monitoring and Debugging

### Request Tracking
Every request gets a unique ID:
```javascript
const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
```

### Error Logging
Errors are logged with context:
```javascript
{
  id: "err_1760060139030_fiwawg8dm",
  error: { name, message, stack, ... },
  context: { requestId, attempt, maxRetries, endpoint },
  timestamp: "2025-01-23T19:00:00.000Z"
}
```

### Console Output
```
Starting streaming request req_1760060139030_abc123 to: /stream-endpoint
Streaming request req_1760060139030_abc123 (attempt 1/6)
Streaming authentication failed (401) for request req_1760060139030_abc123 on attempt 1
Token refreshed for streaming request req_1760060139030_abc123, retrying...
Streaming request req_1760060139030_abc123 (attempt 2/6)
Streaming request req_1760060139030_abc123 successful
```

## Testing

Run the error handling tests:
```bash
node test_error_handling.js
```

Expected output:
```
🧪 Testing Error Handling Logic...

Test 1: Should retry logic
Network error (500) should retry: true
Auth error (retryable) should retry: true
404 error should not retry: false
Max attempts reached should not retry: false

Test 2: Retry delay calculation
Attempt 0: 1048ms delay
Attempt 1: 2107ms delay
Attempt 2: 4358ms delay
Attempt 3: 8431ms delay
Attempt 4: 10366ms delay

Test 3: Error handling
Error logged: err_1760060139030_fiwawg8dm
Handled error type: AuthenticationError
Handled error message: Authentication failed for request req_test_123
Can retry: true

Test 4: Error log
Total errors logged: 1
Latest error ID: err_1760060139030_fiwawg8dm

🎉 Error handling tests completed!
```

## Best Practices

1. **Always handle errors gracefully** - Use try-catch blocks
2. **Log errors with context** - Include request IDs and relevant data
3. **Provide user feedback** - Show meaningful error messages
4. **Monitor error patterns** - Check error logs regularly
5. **Test error scenarios** - Verify retry logic works correctly

## Troubleshooting

### Common Issues

1. **Infinite retry loops**: Check that non-retryable errors (403, 404, 422) are properly handled
2. **Token refresh failures**: Ensure Firebase is properly configured
3. **Memory leaks**: Clear error logs periodically
4. **Network timeouts**: Adjust retry delays based on network conditions

### Debug Commands

```javascript
// Check error log
console.log(errorHandler.getErrorLog());

// Test retry logic
console.log(errorHandler.shouldRetry(error, attempt, maxRetries));

// Calculate retry delay
console.log(errorHandler.calculateRetryDelay(attempt, baseDelay, maxDelay));
```

## Conclusion

The new streaming authentication error handling system provides:

- ✅ **Robust retry logic** with exponential backoff
- ✅ **Automatic token refresh** for expired authentication
- ✅ **Comprehensive error logging** and tracking
- ✅ **User-friendly error messages**
- ✅ **Request ID tracking** for debugging
- ✅ **Configurable retry settings**
- ✅ **Test coverage** for error scenarios

This implementation should resolve the original streaming authentication error and provide a much better user experience when network or authentication issues occur.