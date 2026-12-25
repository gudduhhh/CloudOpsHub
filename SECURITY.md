# Security Policy

## Supported Version

The latest version on the `main` branch is the supported version.

## Reporting a Vulnerability

Please do not disclose security vulnerabilities in a public issue.

Report security concerns privately through the repository owner’s GitHub profile or create a private security advisory.

Include:

- A clear description of the issue
- Steps to reproduce
- Potential impact
- Suggested mitigation, if available

## Security Controls

ColdChain Guardian includes:

- JWT authentication
- bcrypt password hashing
- Password-change session invalidation
- Role-based backend authorization
- Helmet security headers
- API and authentication rate limiting
- Zod request validation
- Audit logging
- Trivy container scanning
- Environment secrets excluded from Git
