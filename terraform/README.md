# CloudOpsHub Terraform Demo

Resume/demo infrastructure definition for AWS-style deployment. This package is intentionally validation-only: do not run `terraform apply` without AWS credentials and billing approval.

Validate locally:

```powershell
terraform init -backend=false
terraform fmt -recursive
terraform validate
```

The configuration defines networking, ECR, ECS, CloudWatch, RDS and ElastiCache resources for a production-style architecture.
