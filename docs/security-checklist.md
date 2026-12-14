# Security Checklist — Build 9

## Authentication
- [x] Passwords are hashed using scrypt with random salts.
- [x] Authentication tokens are signed using HS256.
- [x] Invalid and expired tokens are rejected.
- [x] Role-based access controls protect restricted routes.

## Secrets
- [ ] Use a strong JWT_SECRET from environment variables.
- [ ] Use a separate TICKET_TOKEN_SECRET for ticket QR signatures.
- [ ] Never commit actual secrets or .env files.

## HTTP Security
- [ ] Add Content-Security-Policy.
- [ ] Add X-Content-Type-Options.
- [ ] Add Referrer-Policy.
- [ ] Rate-limit login and check-in endpoints.

## Ticket Check-in
- [ ] Sign ticket tokens using HMAC-SHA256.
- [ ] Reject forged and cancelled tickets.
- [ ] Reject duplicate scans.
- [ ] Ensure simultaneous scans admit only one request.

## Verification
- [x] Automated tests run using Node.js.
- [ ] GitHub Actions CI passes on push and pull requests.
