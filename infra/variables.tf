variable "subscription_id" {
  description = "Azure subscription to deploy into."
  type        = string
}

variable "location" {
  description = "Azure region. UAE North is the closest to India with Container Apps on this subscription."
  type        = string
  default     = "uaenorth"
}

variable "image_tag" {
  description = "Tag of the vaaniguard-web image in the registry."
  type        = string
  default     = "v1"
}

variable "sarvam_api_key" {
  description = "Sarvam AI key for voice and the AI agent. Empty runs without voice."
  type        = string
  default     = ""
  sensitive   = true
}

variable "min_replicas" {
  description = "1 keeps the app always warm; 0 scales to zero when idle."
  type        = number
  default     = 1
}
