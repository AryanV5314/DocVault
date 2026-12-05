variable "name_prefix" {
  description = "Prefix for the Amplify app name."
  type        = string
}

variable "api_endpoint" {
  description = "Invoke URL of the HTTP API that /api/* is rewritten to."
  type        = string
}

variable "use_domain" {
  description = "Attach a custom domain to the Amplify app."
  type        = bool
}

variable "domain_name" {
  description = "Public app domain, e.g. docvault.example.com."
  type        = string
}

variable "hosted_zone_name" {
  description = "Route 53 public hosted zone that holds the domain."
  type        = string
}
