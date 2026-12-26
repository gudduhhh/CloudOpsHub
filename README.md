# CloudOpsHub

<div align="center">

## Cold-chain logistics monitoring, built like a production platform.

Track temperature-sensitive shipments, sensor health, operational alerts and delivery progress from one focused workspace.

<a href="https://github.com/gudduhhh/CloudOpsHub/releases/tag/v1.2.0"><img src="https://img.shields.io/github/v/release/gudduhhh/CloudOpsHub?style=for-the-badge&color=2563EB&label=latest%20release" alt="Latest release"></a>
<a href="https://github.com/gudduhhh/CloudOpsHub/actions"><img src="https://img.shields.io/github/actions/workflow/status/gudduhhh/CloudOpsHub/ci.yml?style=for-the-badge&label=CI" alt="CI status"></a>
<a href="https://github.com/gudduhhh/CloudOpsHub"><img src="https://img.shields.io/github/license/gudduhhh/CloudOpsHub?style=for-the-badge&color=0EA5E9" alt="License"></a>

<br><br>

<img src="docs/screenshots/overview.png" alt="CloudOpsHub operations dashboard" width="900">

</div>

## Overview

CloudOpsHub is a full-stack cold-chain logistics platform for teams that need a clear operational view of shipments, sensors, temperature compliance and alerts.

The project combines a polished operations dashboard with a containerized backend and reusable AWS infrastructure. It was deployed and verified on ECS Fargate, then safely decommissioned after validation to avoid unnecessary cloud cost.

## Product highlights

| Area | What it provides |
|---|---|
| **Operations dashboard** | KPIs, temperature health, shipment risk and attention-required alerts |
| **Shipments** | Creation, assignment, status updates, routes, ETA and live tracking context |
| **Sensors** | Connectivity, battery, signal, calibration and latest readings |
| **Alerts** | Critical/warning workflows with acknowledge, resolve and escalate actions |
| **Reports** | Historical performance, compliance trends and CSV/PDF export |
| **Settings** | Profile, organization, hubs, alert rules, team roles and security controls |
| **Public tracking** | Shareable tracking-code experience for shipment visibility |

## Interface preview

<div align="center">

<table>
<tr>
<td><img src="docs/screenshots/overview.png" alt="Overview dashboard" width="430"></td>
<td><img src="docs/screenshots/shipments.png" alt="Shipment management" width="430"></td>
</tr>
<tr>
<td><img src="docs/screenshots/alerts.png" alt="Operational alerts" width="430"></td>
<td><img src="docs/screenshots/sensors.png" alt="Sensor monitoring" width="430"></td>
</tr>
<tr>
<td><img src="docs/screenshots/reports.png" alt="Reports" width="430"></td>
<td><img src="docs/screenshots/settings-team.png" alt="Team management" width="430"></td>
</tr>
</table>

<sub>Additional views: <a href="docs/screenshots/login%20page.png">login</a> · <a href="docs/screenshots/track.png">public tracking</a> · <a href="docs/screenshots/settings-organization.png">organization settings</a> · <a href="docs/screenshots/settings-profile.png">profile settings</a></sub>

</div>

## Architecture

```mermaid
flowchart TB
    User[Operations users] --> Frontend[React frontend]
    Frontend --> ALB[Application Load Balancer]
    ALB --> API[Express REST API]
    API --> RDS[(Amazon RDS PostgreSQL)]
    API --> Redis[(Amazon ElastiCache Redis)]
    API --> Worker[Background worker]
    API --> Secrets[AWS Secrets Manager]
    API --> Observability[CloudWatch and SNS]
```

## Technology stack

### Application

![React](https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Bun](https://img.shields.io/badge/Bun-runtime-000000?logo=bun&logoColor=white)
![Express](https://img.shields.io/badge/Express-REST-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7-DC382D?logo=redis&logoColor=white)

- React, TypeScript, TanStack Start and TanStack Router
- Tailwind CSS, Recharts and Lucide Icons
- Bun, Express, JWT, bcrypt and Zod
- PostgreSQL, Redis and database migrations

### Cloud and DevOps

![AWS](https://img.shields.io/badge/AWS-ECS%20%7C%20RDS%20%7C%20ECR-232F3E?logo=amazonaws&logoColor=FF9900)
![Terraform](https://img.shields.io/badge/Terraform-modular-7B42BC?logo=terraform&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-containerized-2496ED?logo=docker&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-CI%2FCD-2088FF?logo=githubactions&logoColor=white)
![Trivy](https://img.shields.io/badge/Trivy-security%20scan-1904DA?logo=aqua&logoColor=white)

- ECS Fargate, ECR, RDS PostgreSQL and ElastiCache Redis
- VPC with public/private subnet design and ALB routing
- AWS Secrets Manager, CloudWatch logs, alarms and SNS notifications
- GitHub Actions with OIDC-based IAM access
- Docker Compose integration environment
- Trivy container vulnerability scanning

## Terraform modules

The infrastructure is split into reusable modules with state-safe migration history:

| Module | Responsibility |
|---|---|
| `network` | VPC, public/private subnets, routes, NAT and internet gateway |
| `ecr` | API, frontend and worker image repositories |
| `ecs` | ECS cluster and container insights |
| `alb` | Load balancer, target groups, listener and API routing |
| `database` | RDS PostgreSQL and subnet group |
| `redis` | ElastiCache Redis and subnet group |
| `iam` | ECS execution role and GitHub OIDC deployment role |
| `monitoring` | CloudWatch logs, alarms and SNS notifications |

## CI/CD and quality gates

The repository includes GitHub Actions workflows for:

- Application verification and typechecking
- Docker integration testing
- Terraform validation
- Trivy security scanning
- ECR image workflows
- ECS deployment workflow

The deployment workflow uses GitHub OIDC instead of long-lived AWS access keys.

## Verification evidence

The project was verified with:

- Terraform plan showing no infrastructure drift
- TypeScript typecheck with no errors
- Docker integration test with API, worker, PostgreSQL and Redis
- Production API health and database connectivity checks
- ECS service health checks
- API smoke test covering authentication, shipments, alerts, sensors and public tracking

Saved evidence:

- [`API health`](docs/evidence/api-health.txt)
- [`ECS services`](docs/evidence/ecs-services.txt)
- [`Terraform plan`](docs/evidence/terraform-plan.txt)

## Local development

### Requirements

- Bun 1.5+
- Docker Desktop
- Git

### Start the full stack

```bash
git clone https://github.com/gudduhhh/CloudOpsHub.git
cd CloudOpsHub
bun install
docker compose up -d --build
```

### Service URLs

| Service | URL |
|---|---|
| Frontend | `http://localhost:3000` |
| API | `http://localhost:4000` |
| API health | `http://localhost:4000/api/health` |
| API documentation | `http://localhost:4000/api/docs` |
| Prometheus | `http://localhost:9090` |
| Grafana | `http://localhost:3001` |

### Run checks

```bash
bun run test
cd server
bun run typecheck
bun run test:smoke
```

## Security

- JWT authentication and bcrypt password hashing
- Backend role authorization and protected routes
- Zod request validation
- Session invalidation after password changes
- Secrets excluded from Git
- GitHub OIDC for AWS access
- Trivy security scanning in CI
- Private networking for database services
- CloudWatch monitoring and SNS alerting

## Project structure

```text
CloudOpsHub/
├── src/                 # Frontend application
├── server/              # API, worker and database bootstrap
├── terraform/           # AWS infrastructure and reusable modules
├── docs/screenshots/    # Product interface previews
├── docs/evidence/       # Verification outputs
├── monitoring/          # Prometheus and Grafana configuration
├── .github/workflows/   # CI/CD workflows
├── docker-compose.yml
└── README.md
```

## Release

Latest portfolio release: **[v1.2.0](https://github.com/gudduhhh/CloudOpsHub/releases/tag/v1.2.0)**

## Author

**Guddu Yadav** · Cloud and DevOps focused developer

Built to demonstrate practical AWS infrastructure, Terraform modularization, container orchestration, CI/CD, security scanning and production-style application delivery.
