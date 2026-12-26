output "endpoint" { value = aws_elasticache_replication_group.main.primary_endpoint_address }
output "replication_group_id" { value = aws_elasticache_replication_group.main.id }
