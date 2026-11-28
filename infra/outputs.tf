output "app_url" {
  value = "https://${azurerm_container_app.web.ingress[0].fqdn}"
}

output "registry_name" {
  value = azurerm_container_registry.this.name
}
