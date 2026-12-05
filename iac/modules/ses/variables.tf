variable "name_prefix" {
  description = "Prefix for the SMTP IAM user name."
  type        = string
}

variable "region" {
  description = "Region used in the SMTP endpoint and the MAIL FROM feedback record."
  type        = string
}

variable "use_domain" {
  description = "Verify a whole domain (with DKIM and MAIL FROM) instead of one address."
  type        = bool
}

variable "hosted_zone_name" {
  description = "Route 53 public hosted zone of the domain."
  type        = string
}

variable "zone_id" {
  description = "Hosted zone ID that receives the verification records."
  type        = string
  default     = null
}

variable "ses_from" {
  description = "Verified sender address used when no domain is configured."
  type        = string
}

variable "alarm_email" {
  description = "Address that receives DMARC aggregate reports."
  type        = string
}
