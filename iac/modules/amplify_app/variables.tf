variable "name" {
  description = "Amplify app name (for example docvault-frontend)."
  type        = string
}

variable "description" {
  description = "Human-readable description for the Amplify app."
  type        = string
  default     = "DocVault frontend hosted on AWS Amplify"
}

variable "platform" {
  description = "Amplify platform for the app."
  type        = string
  default     = "WEB"

  validation {
    condition     = contains(["WEB", "WEB_COMPUTE", "WEB_DYNAMIC"], var.platform)
    error_message = "platform must be one of WEB, WEB_COMPUTE or WEB_DYNAMIC."
  }
}

variable "branch_name" {
  description = "Branch that receives manual CD deployments (for example main)."
  type        = string
  default     = "main"
}

variable "stage" {
  description = "Amplify branch stage."
  type        = string
  default     = "PRODUCTION"

  validation {
    condition     = contains(["PRODUCTION", "BETA", "DEVELOPMENT", "PULL_REQUEST"], var.stage)
    error_message = "stage must be one of PRODUCTION, BETA, DEVELOPMENT or PULL_REQUEST."
  }
}

variable "repository" {
  description = "Optional Git repository URL. Leave null for manual CD uploads."
  type        = string
  default     = null
}

variable "access_token" {
  description = "GitHub personal access token used by Amplify when repository is set."
  type        = string
  default     = null
  sensitive   = true
}

variable "build_spec" {
  description = "Optional amplify.yml build spec (only used with a Git repository)."
  type        = string
  default     = null
}

variable "iam_service_role_arn" {
  description = "Optional IAM role Amplify assumes for builds."
  type        = string
  default     = null
}

variable "environment_variables" {
  description = "Environment variables available to every branch build."
  type        = map(string)
  default     = {}
}

variable "branch_environment_variables" {
  description = "Environment variables limited to the managed branch."
  type        = map(string)
  default     = {}
}

variable "enable_auto_build" {
  description = "Let Amplify build on git push (requires repository; CD is manual by default)."
  type        = bool
  default     = false
}

variable "tags" {
  description = "Tags applied to Amplify resources."
  type        = map(string)
  default     = {}
}
