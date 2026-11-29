# Web app names must be unique across all of Azure, so the app gets a short random suffix.
resource "random_string" "suffix" {
  length  = 5
  upper   = false
  special = false
}

locals {
  tags = { project = "vaaniguard", managed_by = "terraform" }
}

# One folder for every resource, so the whole deployment can be seen, costed and deleted together.
resource "azurerm_resource_group" "this" {
  name     = "rg-vaaniguard"
  location = var.location
  tags     = local.tags
}

# The Linux machine the app runs on. B1 is the smallest size that stays on all the time (no cold starts).
resource "azurerm_service_plan" "this" {
  name                = "asp-vaaniguard"
  resource_group_name = azurerm_resource_group.this.name
  location            = var.app_location
  os_type             = "Linux"
  sku_name            = var.app_sku
  tags                = local.tags
}

# The app: Node.js, deployed from GitHub Actions (.github/workflows/deploy-azure.yml), HTTPS only.
resource "azurerm_linux_web_app" "web" {
  name                = "vaaniguard-${random_string.suffix.result}"
  resource_group_name = azurerm_resource_group.this.name
  location            = var.app_location
  service_plan_id     = azurerm_service_plan.this.id
  https_only          = true
  tags                = local.tags

  # GitHub Actions deploys with the app's publish profile.
  webdeploy_publish_basic_authentication_enabled = true
  ftp_publish_basic_authentication_enabled       = false

  site_config {
    always_on                         = true
    app_command_line                  = "node server.js"
    health_check_path                 = "/api/health"
    health_check_eviction_time_in_min = 2
    minimum_tls_version               = "1.2"
    ftps_state                        = "Disabled"
    http2_enabled                     = true

    application_stack {
      node_version = "22-lts"
    }
  }

  app_settings = {
    # The workflow uploads an app that is already built; don't build again on the server.
    SCM_DO_BUILD_DURING_DEPLOYMENT = "false"
    HOSTNAME                       = "0.0.0.0"
    NEXT_TELEMETRY_DISABLED        = "1"
    SARVAM_API_KEY                 = var.sarvam_api_key
  }
}
