resource "aws_secretsmanager_secret" "database" {
  name                    = "${local.name}/database"
  recovery_window_in_days = 0
  tags                    = local.tags
}

resource "aws_secretsmanager_secret_version" "database" {
  secret_id = aws_secretsmanager_secret.database.id

  secret_string = jsonencode({
    username = "cloudopshub"
    password = var.database_password
    database = "cloudopshub"
  })
}

output "database_secret_arn" {
  value = aws_secretsmanager_secret.database.arn
}
