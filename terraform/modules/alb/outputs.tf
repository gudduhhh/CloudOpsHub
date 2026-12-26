output "load_balancer_arn" { value = aws_lb.main.arn }
output "load_balancer_suffix" { value = aws_lb.main.arn_suffix }
output "api_target_group_arn" { value = aws_lb_target_group.api.arn }
output "api_target_group_suffix" { value = aws_lb_target_group.api.arn_suffix }
output "frontend_target_group_arn" { value = aws_lb_target_group.frontend.arn }
output "listener_arn" { value = aws_lb_listener.http.arn }
output "dns_name" { value = aws_lb.main.dns_name }
