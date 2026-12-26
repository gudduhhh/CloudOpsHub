# ColdChain Guardian

[![CI](https://github.com/gudduhhh/CloudOpsHub/actions/workflows/ci.yml/badge.svg)](https://github.com/gudduhhh/CloudOpsHub/actions/workflows/ci.yml)

ColdChain Guardian is a production-style cold-chain logistics monitoring platform for managing temperature-sensitive shipments, IoT sensors, delivery progress and operational alerts.

The platform provides role-based access, shipment monitoring, temperature health visualization, public shipment tracking, audit history, password recovery and Dockerized deployment.

## Product Screenshots

### Operations Dashboard

![Operations Dashboard](docs/screenshots/overview.png)

### Shipment Management

![Shipment Management](docs/screenshots/shipments.png)

### Alerts

![Alerts](docs/screenshots/alerts.png)

### Sensor Monitoring

![Sensor Monitoring](docs/screenshots/sensors.png)

### Reports

![Reports](docs/screenshots/reports.png)

### Settings and Team Management

![Settings](docs/screenshots/settings-team.png)

### Public Shipment Tracking

![Public Tracking](docs/screenshots/track.png)

## Key Features

- Full-stack cold-chain logistics monitoring platform
- Role-based access for Admin, Manager, Field Employee and Viewer
- Shipment lifecycle management from creation to delivery
- Public shipment tracking using tracking codes
- Temperature health monitoring with safe-range visualization
- Sensor battery, signal, connectivity and calibration monitoring
- Alert acknowledgement, resolution and escalation workflows
- Shipment assignment for field employees
- Team, hub and organization management
- Password change and admin-assisted OTP password recovery
- Session invalidation after password changes
- Audit logging for operational and security actions
- Reports with CSV/PDF export
- Responsive layouts with loading, empty and error states
- Dockerized frontend, API, PostgreSQL and Redis services

## Architecture

```mermaid
flowchart TD
    User[Operations User] --> Frontend[React + TanStack Start Frontend]
    Frontend --> API[Express REST API]
    API --> PostgreSQL[(PostgreSQL)]
    API --> Redis[(Redis)]
    API --> Auth[JWT Authentication]
    API --> Audit[Audit Logging]
```

## Technology Stack

### Frontend

- React 19
- TypeScript
- TanStack Start and TanStack Router
- TanStack Query
- Tailwind CSS
- Recharts
- Lucide Icons
- jsPDF

### Backend

- Bun
- Express
- TypeScript
- JWT authentication
- bcrypt password hashing
- Zod request validation
- REST API architecture

### Infrastructure

- Docker and Docker Compose
- PostgreSQL 16
- Redis 7
- Database migrations
- Container health checks
- Automated API smoke tests

## Role-Based Access

| Role | Capabilities |
|---|---|
| Operations Admin | Full access, team management, hubs, organization settings and audit history |
| Operations Manager | Shipment operations, monitoring, alerts and reports |
| Field Employee | Assigned shipments, shipment updates and issue reporting |
| Viewer | Read-only access to operational data |

## Main Modules

### Dashboard

- Active shipment summary
- At-risk shipment count
- Delivered shipment metrics
- Open alert count
- Temperature health chart
- Last synced indicator and manual refresh
- Attention-required alerts

### Shipments

- Create and manage shipments
- Assign sensors and field employees
- Track origin, destination and ETA
- Monitor current temperature
- Update shipment status
- Release completed assignments

### Sensors

- Online/offline state
- Battery percentage
- Signal strength
- Calibration status
- Assigned shipment
- Latest readings
- Sensor replacement workflow

### Alerts

- Critical and warning alerts
- Acknowledge, resolve and escalate actions
- Shipment-specific issue reporting

### Public Tracking

- Tracking code search
- Shipment status and route
- Current temperature and safe range
- ETA and last update
- Shareable tracking link
- Downloadable shipment summary

### Settings

- Profile and photo management
- Organization preferences
- Alert preferences and temperature rules
- Team and role management
- Hub management
- Audit history
- Password change and recovery

## Database Entities

`users`, `profiles`, `shipments`, `sensors`, `sensor_readings`, `alerts`, `notifications`, `hubs`, `user_hubs`, `invitations`, `audit_log`, `password_reset_requests` and `org_settings`.

## Project Structure

```text
CloudOpsHub/
├── src/
│   ├── components/
│   ├── hooks/
│   ├── lib/
│   ├── routes/
│   └── types/
├── server/
│   ├── database/
│   ├── src/
│   └── tests/
├── drizzle/migrations/
├── docs/screenshots/
├── Dockerfile.frontend
├── docker-compose.yml
└── package.json
```

## Local Development

```bash
bun install
docker compose up -d postgres redis api
bun run dev
```

Development URL: `http://localhost:8080`

## Production-Style Docker Run

```bash
docker compose up -d --build
```

| Service | Address |
|---|---|
| Frontend | http://localhost:3000 |
| API | http://localhost:4000 |
| API Health | http://localhost:4000/api/health |
| PostgreSQL | localhost:5432 |
| Redis | localhost:6379 |

Check services:

```bash
docker compose ps
```

## Testing

```bash
bun run test

cd server
bun run typecheck
bun run test:smoke
```

The API smoke test validates authentication, shipments, alerts, sensors and public tracking.

## Security

- JWT-based authentication
- bcrypt password hashing
- Password-change session invalidation
- Backend role authorization
- Field employee shipment filtering
- Admin-only management routes
- Zod request validation
- Audit logging
- Trivy container vulnerability scanning in CI
- Environment secrets excluded from Git
- PostgreSQL and Redis isolated through Docker networking

## Resume Description

ColdChain Guardian is a full-stack cold-chain logistics monitoring platform built with React, TypeScript, TanStack Start, Bun, Express, PostgreSQL, Redis and Docker. Implemented role-based authentication, shipment and sensor monitoring, temperature health visualization, alert workflows, public tracking, password recovery, audit logging, database migrations, automated API smoke tests and production-style container orchestration.

## Resume Bullet Points

- Built a full-stack cold-chain logistics monitoring platform using React, TypeScript, Bun, Express, PostgreSQL, Redis and Docker.
- Implemented role-based access control for Operations Admins, Managers, Field Employees and Viewers with backend authorization.
- Developed shipment, sensor and alert workflows with temperature safe-range monitoring, sensor assignment and operational status tracking.
- Added public shipment tracking, password recovery, audit logging, session invalidation and admin-controlled team management.
- Containerized frontend, API, PostgreSQL and Redis services using Docker Compose with health checks and production-style runtime configuration.
- Added database migrations, indexed operational queries and automated API smoke tests covering authentication, shipments, alerts, sensors and public tracking.

## Author

**Guddu Yadav**

Cloud and DevOps focused full-stack project built for portfolio and production-style learning.

## API Documentation and Observability

API documentation: http://localhost:4000/api/docs

Prometheus metrics: http://localhost:4000/api/metrics

Health check: http://localhost:4000/api/health

The API includes Helmet security headers and rate limiting.

## AWS Production Deployment

CloudOpsHub is deployed on AWS using Terraform and ECS Fargate.

### AWS Architecture

- Amazon VPC with public and private subnets
- Application Load Balancer for frontend and API routing
- ECS Fargate services for API, frontend and worker
- Amazon ECR repositories for container images
- Amazon RDS PostgreSQL
- Amazon ElastiCache Redis
- AWS Secrets Manager for database credentials
- CloudWatch logs, metrics and alarms
- SNS email alerts
- ECS CPU target-tracking autoscaling
- GitHub Actions OIDC with IAM least-privilege access

### Terraform Modules

Terraform infrastructure is organized into reusable modules:

- Network
- ECR
- ECS
- ALB
- Database
- Redis
- IAM
- Monitoring

### Validation

The project has been verified with:

- Terraform validation
- TypeScript typecheck
- Docker integration tests
- Trivy security scanning
- Production API smoke tests
- ECS service health checks
- Database connectivity verification

