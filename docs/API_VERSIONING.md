# API Versioning Guide

## Overview

The Service Department API uses semantic versioning to manage API changes while maintaining backward compatibility. This guide explains how versioning works, how to handle deprecations, and how to migrate between versions.

## Version Format

API versions follow the format `v1`, `v2`, etc. The version is specified in the URL path:

```
/api/v1/jobs
/api/v2/jobs
```

## Current Versions

### v1 (Current)
- **Status**: Current
- **Released**: January 1, 2024
- **Features**:
  - RESTful API endpoints
  - Authentication with API keys
  - Comprehensive CRUD operations
  - Webhook support
  - Real-time notifications

## Version Detection

The API detects the version from multiple sources (in order of precedence):

1. **URL Path**: `/api/v1/...` or `/api/v2/...`
2. **Accept Header**: `application/vnd.api+json;version=1`
3. **Custom Header**: `X-API-Version: v1`
4. **Default**: If no version is specified, defaults to `v1`

## Response Headers

All API responses include version information in headers:

- `X-API-Version`: The version used for the request
- `X-API-Status`: Status of the version (current, deprecated, sunset, retired)
- `Deprecation`: Set to `true` if the version/endpoint is deprecated
- `Sunset`: Date when the version/endpoint will be retired
- `Link`: Link to the latest version if using a deprecated version

## Deprecation Strategy

### Deprecation Timeline

1. **Announcement**: Endpoints are marked as deprecated with a deprecation date
2. **Deprecation Period**: Endpoints remain functional but return deprecation warnings
3. **Sunset Date**: Endpoints are retired and return 410 Gone status
4. **Removal**: Endpoints are completely removed from the API

### Deprecation Warnings

When accessing a deprecated endpoint, you'll receive:

- `Deprecation: true` header
- `Sunset: <date>` header with retirement date
- `Link` header pointing to the alternative endpoint

Example response headers:
```
X-API-Version: v1
X-API-Status: deprecated
Deprecation: true
Sunset: 2024-12-01T00:00:00Z
Link: </api/v2/jobs>; rel="latest"
```

## Migration Guides

### Getting Migration Guides

You can retrieve migration guides via the API:

```bash
GET /api/v1/versioning/versions/v1/migration/v2
```

Or programmatically:

```javascript
const response = await fetch('/api/v1/versioning/versions/v1/migration/v2');
const { data } = await response.json();
console.log(data.guide);
```

### Migration Process

1. **Review Breaking Changes**: Check the migration guide for breaking changes
2. **Update Endpoints**: Update all API calls to use the new version
3. **Update Request/Response Formats**: Adjust data structures if changed
4. **Test Thoroughly**: Test all functionality before deploying
5. **Monitor Warnings**: Watch for deprecation warnings in production

## Version Information Endpoints

### Get All Versions

```bash
GET /api/v1/versioning/versions
```

Response:
```json
{
  "data": [
    {
      "version": "v1",
      "status": "current",
      "releasedAt": "2024-01-01T00:00:00Z",
      "newFeatures": [...]
    }
  ]
}
```

### Get Current Version

```bash
GET /api/v1/versioning/versions/current
```

### Get Specific Version

```bash
GET /api/v1/versioning/versions/v1
```

### Get Supported Versions

```bash
GET /api/v1/versioning/versions/supported
```

### Get Version Info for Request

```bash
GET /api/v1/versioning/version-info
```

## Best Practices

### 1. Always Specify Version

Always include the API version in your requests:

```javascript
// Good
fetch('/api/v1/jobs')

// Bad (relies on default)
fetch('/api/jobs')
```

### 2. Monitor Deprecation Headers

Check for deprecation warnings in response headers:

```javascript
const response = await fetch('/api/v1/jobs');
const isDeprecated = response.headers.get('Deprecation') === 'true';
const sunsetDate = response.headers.get('Sunset');

if (isDeprecated) {
  console.warn(`Endpoint deprecated. Sunset date: ${sunsetDate}`);
}
```

### 3. Plan Migrations Early

Start planning migrations as soon as deprecation warnings appear. Don't wait until the sunset date.

### 4. Test New Versions

Test new API versions in a staging environment before migrating production code.

### 5. Use Version-Specific Clients

Consider using version-specific API clients or SDKs that handle versioning automatically.

## Error Handling

### Invalid Version

If you specify an invalid version, you'll receive a 400 error:

```json
{
  "error": {
    "code": "INVALID_API_VERSION",
    "message": "Invalid API version: v99. Supported versions: v1",
    "supportedVersions": ["v1"]
  }
}
```

### Deprecated Endpoint

Deprecated endpoints continue to work but include deprecation headers. After the sunset date, they return 410 Gone:

```json
{
  "error": {
    "code": "GONE",
    "message": "This API version has been retired. Please migrate to v2.",
    "sunsetDate": "2024-12-01T00:00:00Z",
    "migrationGuide": "/api/v1/versioning/versions/v1/migration/v2"
  }
}
```

## Version Lifecycle

```
Released → Current → Deprecated → Sunset → Retired
```

- **Released**: Version is available but may not be current
- **Current**: Version is the recommended version
- **Deprecated**: Version is still functional but will be retired
- **Sunset**: Version is retired and returns 410 Gone
- **Retired**: Version is completely removed

## Support

For questions about API versioning or migration assistance:

1. Check the migration guides: `/api/v1/versioning/versions/{from}/migration/{to}`
2. Review deprecation warnings: `/api/v1/versioning/deprecation-warnings`
3. Contact support with your API version and endpoint

## Examples

### Using Version in URL

```bash
curl -X GET https://api.example.com/api/v1/jobs \
  -H "Authorization: Bearer YOUR_API_KEY"
```

### Using Version in Header

```bash
curl -X GET https://api.example.com/api/jobs \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "X-API-Version: v1"
```

### Checking Version Status

```javascript
async function checkVersionStatus(version) {
  const response = await fetch(`/api/v1/versioning/versions/${version}`);
  const { data } = await response.json();
  
  if (data.status === 'deprecated') {
    console.warn(`Version ${version} is deprecated. Sunset: ${data.sunsetDate}`);
  }
  
  return data;
}
```

