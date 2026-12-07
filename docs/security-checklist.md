# Security Checklist

## Authentication and Authorisation

- [x] Password-based user authentication.
- [x] Secure JWT authentication.
- [x] Role-based access control for attendees, organisers and staff.
- [x] Staff-only ticket check-in access.
- [x] Attendees cannot perform staff check-ins.

## QR Code Security

- [x] QR tokens signed using HMAC-SHA256.
- [x] Timing-safe signature verification.
- [x] QR payload contains only booking reference and issue timestamp.
- [x] Forged or modified QR tokens are rejected.
- [x] Cancelled and refunded bookings cannot be checked in.
- [x] Tickets belonging to another event are rejected.
- [x] Duplicate check-ins are rejected.
- [x] Atomic database update prevents simultaneous duplicate admissions.

## HTTP Security

- [x] Content-Security-Policy header.
- [x] X-Content-Type-Options: nosniff.
- [x] Referrer-Policy header.
- [x] No inline JavaScript required.

## Rate Limiting

- [x] Login requests limited by IP address.
- [x] Check-in requests limited by IP address.

## Environment and Deployment

- [x] Secrets are supplied through environment variables.
- [x] `.env.example` documents required environment variables.
- [x] Real secrets are not committed to version control.

## Automated Testing

- [x] Automated test suite runs with `npm test`.
- [x] GitHub Actions runs tests on pushes and pull requests.
