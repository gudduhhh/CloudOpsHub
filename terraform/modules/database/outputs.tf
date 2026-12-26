output "endpoint" { value = aws_db_instance.main.address }
output "secret_connection_host" { value = aws_db_instance.main.address }
output "db_subnet_group_name" { value = aws_db_subnet_group.main.name }
output "db_identifier" { value = aws_db_instance.main.identifier }
