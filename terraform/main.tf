locals {
  name = "${var.project_name}-${var.environment}"
  tags = {
    Project     = var.project_name
    Environment = var.environment
    ManagedBy   = "Terraform"
  }
}

data "aws_availability_zones" "available" {
  state = "available"
}

module "ecr" {
  source       = "./modules/ecr"
  project_name = var.project_name
  environment  = var.environment
}

module "network" {
  source             = "./modules/network"
  project_name       = var.project_name
  environment        = var.environment
  vpc_cidr           = var.vpc_cidr
  availability_zones = slice(data.aws_availability_zones.available.names, 0, 2)
}

resource "aws_ecs_cluster" "main" {
  name = "${local.name}-cluster"
  setting {
    name  = "containerInsights"
    value = "enabled"
  }
  tags = local.tags
}

resource "aws_cloudwatch_log_group" "api" {
  name              = "/ecs/${local.name}/api"
  retention_in_days = 30
  tags              = local.tags
}

resource "aws_db_subnet_group" "main" {
  name       = "${local.name}-db-subnets"
  subnet_ids = module.network.private_subnet_ids
  tags       = local.tags
}

resource "aws_db_instance" "main" {
  identifier              = "${local.name}-postgres"
  engine                  = "postgres"
  engine_version          = "16"
  instance_class          = "db.t4g.micro"
  allocated_storage       = 20
  db_name                 = "cloudopshub"
  username                = "cloudopshub"
  password                = var.database_password
  db_subnet_group_name    = aws_db_subnet_group.main.name
  skip_final_snapshot     = true
  storage_encrypted       = true
  publicly_accessible     = false
  vpc_security_group_ids  = [aws_security_group.rds.id]
  backup_retention_period = 7
  tags                    = local.tags
}

resource "aws_elasticache_subnet_group" "main" {
  name       = "${local.name}-redis-subnets"
  subnet_ids = module.network.private_subnet_ids
}

resource "aws_elasticache_replication_group" "main" {
  replication_group_id       = replace(local.name, "_", "-")
  description                = "Redis cache for CloudOpsHub"
  engine                     = "redis"
  node_type                  = "cache.t4g.micro"
  num_cache_clusters         = 1
  port                       = 6379
  subnet_group_name          = aws_elasticache_subnet_group.main.name
  automatic_failover_enabled = false
  security_group_ids         = [aws_security_group.redis.id]
  tags                       = local.tags
}

output "vpc_id" { value = module.network.vpc_id }
output "ecr_repository_url" { value = module.ecr.api_repository_url }
output "ecs_cluster_name" { value = aws_ecs_cluster.main.name }
output "rds_endpoint" { value = aws_db_instance.main.address }
output "redis_endpoint" { value = aws_elasticache_replication_group.main.primary_endpoint_address }

moved {
  from = aws_vpc.main
  to   = module.network.aws_vpc.main
}
moved {
  from = aws_subnet.public
  to   = module.network.aws_subnet.public
}
moved {
  from = aws_subnet.private
  to   = module.network.aws_subnet.private
}
moved {
  from = aws_internet_gateway.main
  to   = module.network.aws_internet_gateway.main
}
moved {
  from = aws_route_table.public
  to   = module.network.aws_route_table.public
}
moved {
  from = aws_route_table.private
  to   = module.network.aws_route_table.private
}
moved {
  from = aws_route_table_association.public
  to   = module.network.aws_route_table_association.public
}
moved {
  from = aws_route_table_association.private
  to   = module.network.aws_route_table_association.private
}
moved {
  from = aws_eip.nat
  to   = module.network.aws_eip.nat
}
moved {
  from = aws_nat_gateway.main
  to   = module.network.aws_nat_gateway.main
}
moved {
  from = aws_ecr_repository.api
  to   = module.ecr.aws_ecr_repository.api
}
moved {
  from = aws_ecr_repository.frontend
  to   = module.ecr.aws_ecr_repository.frontend
}
moved {
  from = aws_ecr_repository.worker
  to   = module.ecr.aws_ecr_repository.worker
}

output "frontend_ecr_repository_url" {
  value = module.ecr.frontend_repository_url
}
