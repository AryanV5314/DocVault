variable "repository_name" {
  description = "Full Amazon ECR repository name (for example: docvault-user-api)."
  type        = string
}

variable "image_tag_mutability" {
  description = "Tag mutability setting for the repository (MUTABLE or IMMUTABLE)."
  type        = string
  default     = "MUTABLE"

  validation {
    condition     = contains(["MUTABLE", "IMMUTABLE"], var.image_tag_mutability)
    error_message = "image_tag_mutability must be either MUTABLE or IMMUTABLE."
  }
}

variable "scan_on_push" {
  description = "Whether Amazon ECR automatically scans images when pushed."
  type        = bool
  default     = true
}

variable "encryption_type" {
  description = "Encryption type for stored images (AES256 or KMS)."
  type        = string
  default     = "AES256"

  validation {
    condition     = contains(["AES256", "KMS"], var.encryption_type)
    error_message = "encryption_type must be either AES256 or KMS."
  }
}

variable "kms_key_arn" {
  description = "Optional KMS key ARN when encryption_type is set to KMS."
  type        = string
  default     = null
}

variable "untagged_expire_days" {
  description = "Number of days after which untagged images are expired."
  type        = number
  default     = 7

  validation {
    condition     = var.untagged_expire_days >= 1
    error_message = "untagged_expire_days must be at least 1."
  }
}

variable "keep_tagged_count" {
  description = "Maximum number of images to retain per repository."
  type        = number
  default     = 20

  validation {
    condition     = var.keep_tagged_count >= 1
    error_message = "keep_tagged_count must be at least 1."
  }
}

variable "force_delete" {
  description = "Allow Terraform destroy to delete the repository even if it contains images."
  type        = bool
  default     = false
}

variable "tags" {
  description = "Tags applied to the ECR repository."
  type        = map(string)
  default     = {}
}
