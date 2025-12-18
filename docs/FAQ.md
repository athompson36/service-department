# Frequently Asked Questions (FAQ)

## General

### What is The Service Department?

The Service Department is a comprehensive field operations management system designed for electrical contractors. It helps manage customers, jobs, quotes, invoices, parts inventory, scheduling, and more.

### Who is this system for?

This system is designed for:
- Electrical contractors
- Field service businesses
- Small to medium-sized service companies
- Businesses needing job tracking and invoicing

### What are the main features?

- Customer management
- Job tracking and scheduling
- Quote and invoice generation
- Parts and materials inventory
- Employee management
- Financial tracking
- AI-powered job interpretation
- Mobile app for field technicians
- Integration with QuickBooks, Google Calendar, and more

## Technical

### What are the system requirements?

**Backend:**
- Node.js 20.19+, 22.12+, or 24.0+
- PostgreSQL 14+
- 2GB+ RAM
- 10GB+ disk space

**Admin Dashboard:**
- Modern web browser (Chrome, Firefox, Safari, Edge)
- Internet connection

**Mobile App:**
- iOS 14+ or Android 8+
- Internet connection (offline mode available)

### Do I need to install anything?

For end users:
- **Admin Dashboard**: No installation needed, access via web browser
- **Mobile App**: Download from App Store or Google Play Store

For developers:
- See [Setup and Installation Guide](./SETUP_INSTALLATION.md)

### Can I use this offline?

- **Mobile App**: Yes, supports offline mode for viewing jobs, recording time, taking photos
- **Admin Dashboard**: Requires internet connection
- **Backend API**: Requires database connection

### How do I update the system?

Updates are handled by your system administrator. Contact them for update procedures.

## API

### How do I get an API key?

Contact your system administrator to create an API key. API keys are managed through the admin dashboard (admin access required).

### What's the API rate limit?

Default rate limits:
- 100 requests per minute
- 1000 requests per hour

Rate limits can be customized per API key by administrators.

### How do I authenticate API requests?

Use either:
1. Header: `x-api-key: tsd_your_api_key_here`
2. Bearer token: `Authorization: Bearer tsd_your_api_key_here`

### Where can I find API documentation?

- Interactive documentation: Visit `/api-docs` when server is running
- API guide: See [API Documentation](./API_DOCUMENTATION.md)

## Data and Security

### Is my data secure?

Yes, the system includes:
- Encrypted data transmission (HTTPS)
- Secure API key authentication
- Database encryption at rest (production)
- Regular security updates

### Where is my data stored?

Data is stored in your PostgreSQL database. For cloud deployments, data is stored according to your hosting provider's location.

### Can I export my data?

Yes, data can be exported through:
- API endpoints
- Admin dashboard export features
- Database backup tools

### How often is data backed up?

Backup frequency depends on your deployment configuration. Contact your administrator for backup schedule details.

## Features

### How do I create a job?

1. Navigate to Jobs in the admin dashboard
2. Click "+ New Job"
3. Select or create a customer
4. Enter job details
5. Save

See [Admin Dashboard User Guide](./USER_GUIDE_ADMIN.md) for details.

### Can I use AI to interpret job descriptions?

Yes! The system includes AI-powered job interpretation:
- Upload photos of job sites
- Provide voice notes or text descriptions
- AI extracts materials, scope, and requirements

### How do I send quotes and invoices?

1. Create the quote or invoice
2. Click "Send to Customer"
3. Review the email template
4. Send

### Can I integrate with QuickBooks?

Yes, QuickBooks integration is available:
1. Connect your QuickBooks account
2. Sync invoices and payments
3. Export financial data

See integration documentation for setup.

### How does scheduling work?

- View calendar in admin dashboard
- Create schedule entries for jobs
- Assign employees
- Mobile app shows technician schedules
- Syncs with Google Calendar (optional)

## Mobile App

### How do I download the mobile app?

- **iOS**: App Store
- **Android**: Google Play Store

Search for "Service Department" or use the link provided by your administrator.

### Can I use the app without internet?

Yes, the mobile app supports offline mode:
- View previously loaded jobs
- Record time entries
- Take photos
- Add notes

Data syncs automatically when connection is restored.

### How do I track time on a job?

1. Open the job in the mobile app
2. Tap "Start Time"
3. Work on the job
4. Tap "Stop Time" when done

See [Mobile App User Guide](./USER_GUIDE_MOBILE.md) for details.

## Troubleshooting

### I can't log in

1. Check your username and password
2. Ensure your account is active
3. Contact your administrator if issues persist

### The app is slow

1. Check your internet connection
2. Clear app cache
3. Restart the app
4. Contact support if issues continue

### Data is not saving

1. Check internet connection
2. Look for validation errors (usually shown in red)
3. Try refreshing the page
4. Contact support if problems persist

### I'm getting API errors

1. Check your API key is correct
2. Verify API key is active
3. Check rate limits
4. Review error message for details
5. See [Troubleshooting Guide](./TROUBLESHOOTING.md)

## Support

### How do I get help?

1. Check this FAQ
2. Review [Troubleshooting Guide](./TROUBLESHOOTING.md)
3. Contact your system administrator
4. Review documentation

### Who do I contact for support?

Contact your system administrator for:
- Account issues
- Feature requests
- Bug reports
- Technical support

### How do I report a bug?

1. Note the steps to reproduce
2. Capture error messages or screenshots
3. Contact your administrator with details

## Pricing and Licensing

### How much does this cost?

Contact your administrator for pricing information.

### Can I try it before buying?

Contact your administrator for trial access.

### What's included?

- Admin dashboard
- Mobile app
- API access
- Support and updates
- Documentation

## Development

### Can I contribute to development?

Yes! See [Contributing Guidelines](./CONTRIBUTING.md) for details.

### Is the code open source?

Check with your administrator for licensing details.

### How do I set up for development?

See [Developer Guide](./DEVELOPER_GUIDE.md) and [Setup Guide](./SETUP_INSTALLATION.md).

## Still Have Questions?

- Review the [Troubleshooting Guide](./TROUBLESHOOTING.md)
- Check the [API Documentation](./API_DOCUMENTATION.md)
- Contact your system administrator
- Review other documentation files

