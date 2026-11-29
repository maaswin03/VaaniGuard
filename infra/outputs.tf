output "app_url" {
  value = "https://${azurerm_linux_web_app.web.default_hostname}"
}

output "app_name" {
  description = "Set this as the AZURE_WEBAPP_NAME variable in GitHub."
  value       = azurerm_linux_web_app.web.name
}

output "resource_group" {
  value = azurerm_resource_group.this.name
}
