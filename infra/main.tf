# Registry names must be unique across all of Azure, so this one gets a short random suffix.
resource "random_string" "suffix" {
  length  = 5
  upper   = false
  special = false
}

locals {
  voice = nonsensitive(var.sarvam_api_key != "")
  tags  = { project = "vaaniguard", managed_by = "terraform" }
}

# One folder for every resource, so the whole deployment can be seen, costed and deleted together.
resource "azurerm_resource_group" "this" {
  name     = "rg-vaaniguard"
  location = var.location
  tags     = local.tags
}

# Private registry that stores the app's Docker image. Admin password off; the app pulls with its identity.
resource "azurerm_container_registry" "this" {
  name                = "acrvaaniguard${random_string.suffix.result}"
  resource_group_name = azurerm_resource_group.this.name
  location            = azurerm_resource_group.this.location
  sku                 = "Basic"
  admin_enabled       = false
  tags                = local.tags
}

# The app's own Azure identity, so it can pull its image without any stored password.
resource "azurerm_user_assigned_identity" "app" {
  name                = "id-vaaniguard"
  resource_group_name = azurerm_resource_group.this.name
  location            = azurerm_resource_group.this.location
  tags                = local.tags
}

# Gives that identity permission to pull (read only) from the registry.
resource "azurerm_role_assignment" "pull" {
  scope                = azurerm_container_registry.this.id
  role_definition_name = "AcrPull"
  principal_id         = azurerm_user_assigned_identity.app.principal_id
  principal_type       = "ServicePrincipal"
}

# Keeps the app's logs for 30 days, for debugging after the fact. Required by Container Apps.
resource "azurerm_log_analytics_workspace" "this" {
  name                = "log-vaaniguard"
  resource_group_name = azurerm_resource_group.this.name
  location            = azurerm_resource_group.this.location
  sku                 = "PerGB2018"
  retention_in_days   = 30
  tags                = local.tags
}

# The shared space Container Apps run in: networking, the HTTPS endpoint and log shipping.
resource "azurerm_container_app_environment" "this" {
  name                       = "cae-vaaniguard"
  resource_group_name        = azurerm_resource_group.this.name
  location                   = azurerm_resource_group.this.location
  log_analytics_workspace_id = azurerm_log_analytics_workspace.this.id
  tags                       = local.tags
}

# The app itself: runs the Docker image, gives it a public HTTPS address with a free certificate,
# restarts it if it crashes and adds copies under load.
resource "azurerm_container_app" "web" {
  name                         = "vaaniguard"
  resource_group_name          = azurerm_resource_group.this.name
  container_app_environment_id = azurerm_container_app_environment.this.id
  revision_mode                = "Single"
  tags                         = local.tags

  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.app.id]
  }

  registry {
    server   = azurerm_container_registry.this.login_server
    identity = azurerm_user_assigned_identity.app.id
  }

  # Stored encrypted by Container Apps; never in the image.
  dynamic "secret" {
    for_each = local.voice ? [1] : []
    content {
      name  = "sarvam-api-key"
      value = var.sarvam_api_key
    }
  }

  # Public, HTTPS only.
  ingress {
    external_enabled           = true
    target_port                = 4480
    allow_insecure_connections = false

    traffic_weight {
      latest_revision = true
      percentage      = 100
    }
  }

  template {
    min_replicas = var.min_replicas
    max_replicas = 3

    container {
      name   = "web"
      image  = "${azurerm_container_registry.this.login_server}/vaaniguard-web:${var.image_tag}"
      cpu    = 0.5
      memory = "1Gi"

      dynamic "env" {
        for_each = local.voice ? [1] : []
        content {
          name        = "SARVAM_API_KEY"
          secret_name = "sarvam-api-key"
        }
      }
    }
  }

  depends_on = [azurerm_role_assignment.pull]
}
