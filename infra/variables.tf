variable "subscription_id" {
  description = "Azure subscription to deploy into."
  type        = string
}

variable "location" {
  description = "Region of the resource group (it only holds metadata)."
  type        = string
  default     = "uaenorth"
}

variable "app_location" {
  description = "Region of the web app. India South Central is the closest allowed region to most Indian users."
  type        = string
  default     = "indiasouthcentral"
}

variable "app_sku" {
  description = "App Service plan size. B1 stays on all the time; F1 is free but sleeps and is too small."
  type        = string
  default     = "B1"
}

variable "sarvam_api_key" {
  description = "Sarvam AI key for voice and the AI agent. Empty runs without voice."
  type        = string
  default     = ""
  sensitive   = true
}
