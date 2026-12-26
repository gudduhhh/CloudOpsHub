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

module "alb" {
  source            = "./modules/alb"
  project_name      = var.project_name
  environment       = var.environment
  vpc_id            = module.network.vpc_id
  public_subnet_ids = module.network.public_subnet_ids
  security_group_id = aws_security_group.alb.id
  container_port    = var.container_port
}

module "ecs" {
  source       = "./modules/ecs"
  project_name = var.project_name
  environment  = var.environment
}

module "iam" {
  source                  = "./modules/iam"
  project_name            = var.project_name
  environment             = var.environment
  github_repository       = var.github_repository
  ecs_execution_role_arn  = aws_iam_role.ecs_execution.arn
  api_repository_arn      = module.ecr.api_repository_arn
  frontend_repository_arn = module.ecr.frontend_repository_arn
  worker_repository_arn   = module.ecr.worker_repository_arn
}
module "monitoring" {
  source               = "./modules/monitoring"
  project_name         = var.project_name
  environment          = var.environment
  alert_email          = var.alert_email
  cluster_name         = module.ecs.cluster_name
  service_name         = aws_ecs_service.api.name
  load_balancer_suffix = module.alb.load_balancer_suffix
  target_group_suffix  = module.alb.api_target_group_suffix
  db_identifier        = module.database.db_identifier
}
module "database" {
  source             = "./modules/database"
  project_name       = var.project_name
  environment        = var.environment
  private_subnet_ids = module.network.private_subnet_ids
  security_group_id  = aws_security_group.rds.id
  database_password  = var.database_password
}

module "redis" {
  source             = "./modules/redis"
  project_name       = var.project_name
  environment        = var.environment
  private_subnet_ids = module.network.private_subnet_ids
  security_group_id  = aws_security_group.redis.id
}

output "vpc_id" { value = module.network.vpc_id }
output "ecr_repository_url" { value = module.ecr.api_repository_url }
output "ecs_cluster_name" { value = module.ecs.cluster_name }
output "rds_endpoint" { value = module.database.endpoint }
output "redis_endpoint" { value = module.redis.endpoint }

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
moved {
  from = aws_db_subnet_group.main
  to   = module.database.aws_db_subnet_group.main
}
moved {
  from = aws_db_instance.main
  to   = module.database.aws_db_instance.main
}
moved {
  from = aws_elasticache_subnet_group.main
  to   = module.redis.aws_elasticache_subnet_group.main
}
moved {
  from = aws_elasticache_replication_group.main
  to   = module.redis.aws_elasticache_replication_group.main
}
moved {
  from = aws_cloudwatch_log_group.api
  to   = module.monitoring.aws_cloudwatch_log_group.api
}
moved {
  from = aws_sns_topic.alerts
  to   = module.monitoring.aws_sns_topic.alerts
}
moved {
  from = aws_sns_topic_subscription.email
  to   = module.monitoring.aws_sns_topic_subscription.email
}
moved {
  from = aws_cloudwatch_metric_alarm.ecs_cpu_high
  to   = module.monitoring.aws_cloudwatch_metric_alarm.ecs_cpu_high
}
moved {
  from = aws_cloudwatch_metric_alarm.alb_5xx
  to   = module.monitoring.aws_cloudwatch_metric_alarm.alb_5xx
}
moved {
  from = aws_cloudwatch_metric_alarm.rds_cpu_high
  to   = module.monitoring.aws_cloudwatch_metric_alarm.rds_cpu_high
}
moved {
  from = aws_lb.main
  to   = module.alb.aws_lb.main
}
moved {
  from = aws_lb_target_group.api
  to   = module.alb.aws_lb_target_group.api
}
moved {
  from = aws_lb_target_group.frontend
  to   = module.alb.aws_lb_target_group.frontend
}
moved {
  from = aws_lb_listener.http
  to   = module.alb.aws_lb_listener.http
}
moved {
  from = aws_lb_listener_rule.api
  to   = module.alb.aws_lb_listener_rule.api
}
moved {
  from = aws_ecs_cluster.main
  to   = module.ecs.aws_ecs_cluster.main
}
moved {
  from = aws_iam_openid_connect_provider.github
  to   = module.iam.aws_iam_openid_connect_provider.github
}
moved {
  from = aws_iam_role.github_actions
  to   = module.iam.aws_iam_role.github_actions
}
moved {
  from = aws_iam_policy.github_actions
  to   = module.iam.aws_iam_policy.github_actions
}
moved {
  from = aws_iam_role_policy_attachment.github_actions
  to   = module.iam.aws_iam_role_policy_attachment.github_actions
}

output "github_actions_role_arn" {
  value = module.iam.github_actions_role_arn
}
