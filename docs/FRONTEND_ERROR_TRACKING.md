# Frontend Error Tracking Setup

This document describes how to set up and use Sentry for error tracking in the Admin App.

## Overview

The Admin App includes Sentry integration for capturing and reporting errors from production. This helps identify and fix issues quickly by providing detailed error reports, stack traces, and user context.

## Installation

### Option 1: NPM Package (Recommended)

```bash
cd admin-app
npm install @sentry/react
```

### Option 2: CDN (Alternative)

If you prefer to load Sentry via CDN, add this to your `index.html`:

```html
<script src="https://browser.sentry-cdn.com/8.0.0/bundle.min.js" integrity="sha384-..." crossorigin="anonymous"></script>
```

## Configuration

### Environment Variables

Set the Sentry DSN in your environment:

```bash
# .env or .env.local
VITE_SENTRY_DSN=https://your-sentry-dsn@sentry.io/project-id
VITE_APP_VERSION=1.0.0
```

Or set it at runtime:

```javascript
window.__SENTRY_DSN__ = 'https://your-sentry-dsn@sentry.io/project-id';
```

### Sentry Project Setup

1. Create a Sentry account at https://sentry.io
2. Create a new project (select "React" as the platform)
3. Copy the DSN from the project settings
4. Add the DSN to your environment variables

## Features

### Automatic Error Capture

The following errors are automatically captured:

- **React Error Boundary**: Errors caught by `ErrorBoundary` component
- **Unhandled Errors**: Global `error` event listeners
- **Unhandled Promise Rejections**: Global `unhandledrejection` event listeners
- **API Errors**: Errors from `handleApiError` function

### Manual Error Reporting

You can manually capture errors:

```javascript
import { captureException, captureMessage } from './services/errorTracking';

// Capture an exception
try {
  // Some code
} catch (error) {
  captureException(error, {
    tags: { feature: 'checkout' },
    extra: { userId: '123' },
  });
}

// Capture a message
captureMessage('Something important happened', 'warning', {
  extra: { context: 'user-action' },
});
```

### Breadcrumbs

Breadcrumbs are automatically added for API errors. You can add custom breadcrumbs:

```javascript
import { addBreadcrumb } from './services/errorTracking';

addBreadcrumb({
  message: 'User clicked checkout button',
  category: 'user-action',
  level: 'info',
  data: { buttonId: 'checkout-btn' },
});
```

### User Context

User context is automatically set on login and cleared on logout. You can manually set it:

```javascript
import { setUserContext } from './services/errorTracking';

setUserContext({
  id: 'user-123',
  email: 'user@example.com',
  username: 'johndoe',
});
```

## Error Filtering

Sensitive data is automatically filtered:

- Authorization headers are removed
- API keys are removed from query parameters
- Request bodies are sanitized

## Performance Monitoring

Sentry automatically tracks:

- Page load performance
- API request performance
- User interactions

## Session Replay

Session replay is enabled in production (with privacy settings):

- All text is masked
- All media is blocked
- Only error sessions are recorded by default

## Testing

To test error tracking:

1. Set up Sentry with a test DSN
2. Trigger an error in the app
3. Check the Sentry dashboard for the error

Example test:

```javascript
// In browser console
throw new Error('Test error for Sentry');
```

## Troubleshooting

### Errors Not Appearing in Sentry

1. Check that `VITE_SENTRY_DSN` is set correctly
2. Verify Sentry is initialized (check console logs)
3. Check browser console for Sentry errors
4. Verify network requests to Sentry are not blocked

### Too Many Errors

1. Adjust `tracesSampleRate` in `errorTracking.js`
2. Add filters in Sentry dashboard
3. Use `beforeSend` hook to filter errors

### Performance Impact

Sentry has minimal performance impact:

- Errors are sent asynchronously
- Sampling rates can be adjusted
- Session replay is sampled

## Best Practices

1. **Don't log sensitive data**: Sentry automatically filters some data, but be careful with custom context
2. **Use tags for filtering**: Add tags to errors for easier filtering in Sentry
3. **Set user context**: Always set user context when available
4. **Add breadcrumbs**: Add breadcrumbs for important user actions
5. **Monitor error rates**: Set up alerts in Sentry for high error rates

## Integration Points

- **ErrorBoundary**: Automatically captures React errors
- **errorHandler**: Captures API errors with context
- **index.jsx**: Initializes Sentry and captures global errors
- **App.jsx**: Sets/clears user context on login/logout

## Support

For issues with Sentry integration, check:

- [Sentry Documentation](https://docs.sentry.io/platforms/javascript/react/)
- [Sentry React Integration](https://docs.sentry.io/platforms/javascript/guides/react/)

