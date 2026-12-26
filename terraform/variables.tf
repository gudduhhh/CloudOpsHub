variable "aws_region" {
  type    = string
  default = "ap-south-1"
}

variable "project_name" {
  type    = string
  default = "cloudopshub"
}

variable "environment" {
  type    = string
  default = "production"
}

variable "vpc_cidr" {
  type    = string
  default = "10.20.0.0/16"
}

variable "database_password" {
  type      = string
  sensitive = true
  default   = "change-me-before-apply"
}

variable "cpu_target" {
  type    = number
  default = 70
}

variable "alert_email" {
  type    = string
  default = ""
}

variable "jwt_secret" {
  type      = string
  sensitive = true
  default   = "cloudopshub-demo-jwt-secret-change-me"
}

variable "github_repository" {
  type    = string
  default = "gudduhhh/CloudOpsHub"
}
