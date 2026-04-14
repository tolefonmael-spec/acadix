# infrastructure/terraform/environments/prod/main.tf
# Infrastructure AWS Acadix — Production (af-south-1 / Cape Town)

terraform {
  required_version = ">= 1.6.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
  backend "s3" {
    bucket         = "acadix-terraform-state"
    key            = "prod/terraform.tfstate"
    region         = "af-south-1"
    encrypt        = true
    dynamodb_table = "acadix-terraform-locks"
  }
}

provider "aws" {
  region = var.aws_region
  default_tags {
    tags = {
      Project     = "Acadix"
      Environment = "prod"
      ManagedBy   = "Terraform"
    }
  }
}

# ─────────────────────────────────────────────────────────────────────────────
# VARIABLES
# ─────────────────────────────────────────────────────────────────────────────

variable "aws_region"        { default = "af-south-1" }
variable "app_name"          { default = "acadix" }
variable "environment"       { default = "prod" }
variable "db_password"       { sensitive = true }
variable "redis_auth_token"  { sensitive = true }

# ─────────────────────────────────────────────────────────────────────────────
# VPC
# ─────────────────────────────────────────────────────────────────────────────

module "vpc" {
  source = "../../modules/vpc"

  app_name    = var.app_name
  environment = var.environment
  aws_region  = var.aws_region

  vpc_cidr             = "10.0.0.0/16"
  public_subnet_cidrs  = ["10.0.1.0/24", "10.0.2.0/24"]
  private_subnet_cidrs = ["10.0.10.0/24", "10.0.11.0/24"]
  database_subnet_cidrs = ["10.0.20.0/24", "10.0.21.0/24"]
}

# ─────────────────────────────────────────────────────────────────────────────
# AURORA POSTGRESQL
# ─────────────────────────────────────────────────────────────────────────────

module "rds" {
  source = "../../modules/rds"

  app_name    = var.app_name
  environment = var.environment

  vpc_id              = module.vpc.vpc_id
  subnet_ids          = module.vpc.database_subnet_ids
  allowed_cidr_blocks = module.vpc.private_subnet_cidrs

  engine_version          = "15.4"
  instance_class          = "db.serverless"
  min_capacity            = 0.5   # ACU
  max_capacity            = 16    # ACU
  database_name           = "acadix"
  master_username         = "acadix_admin"
  master_password         = var.db_password
  backup_retention_days   = 7
  deletion_protection     = true
  skip_final_snapshot     = false
  final_snapshot_id       = "acadix-prod-final-snapshot"
}

# ─────────────────────────────────────────────────────────────────────────────
# ELASTICACHE REDIS
# ─────────────────────────────────────────────────────────────────────────────

module "redis" {
  source = "../../modules/redis"

  app_name    = var.app_name
  environment = var.environment

  vpc_id     = module.vpc.vpc_id
  subnet_ids = module.vpc.private_subnet_ids

  node_type       = "cache.r7g.large"
  num_cache_nodes = 3
  auth_token      = var.redis_auth_token
  engine_version  = "7.1"
  at_rest_encryption = true
  transit_encryption = true
}

# ─────────────────────────────────────────────────────────────────────────────
# S3 BUCKETS
# ─────────────────────────────────────────────────────────────────────────────

module "s3" {
  source = "../../modules/s3"

  app_name    = var.app_name
  environment = var.environment

  buckets = {
    files = {
      name              = "acadix-files-prod"
      versioning        = true
      lifecycle_enabled = true
      cors_enabled      = true
    }
    backups = {
      name              = "acadix-backups-prod"
      versioning        = true
      lifecycle_enabled = true
      cors_enabled      = false
    }
  }
}

# ─────────────────────────────────────────────────────────────────────────────
# ECS FARGATE — 7 microservices
# ─────────────────────────────────────────────────────────────────────────────

module "ecs" {
  source = "../../modules/ecs"

  app_name    = var.app_name
  environment = var.environment

  vpc_id          = module.vpc.vpc_id
  private_subnet_ids = module.vpc.private_subnet_ids
  public_subnet_ids  = module.vpc.public_subnet_ids

  database_url   = module.rds.connection_string
  redis_url      = module.redis.connection_string

  services = {
    auth-service = {
      image        = "${var.app_name}/auth-service:latest"
      port         = 3001
      cpu          = 512
      memory       = 1024
      desired_count = 2
      auto_scaling = { min = 1, max = 10, target_cpu = 70 }
    }
    academic-service = {
      image        = "${var.app_name}/academic-service:latest"
      port         = 3002
      cpu          = 512
      memory       = 1024
      desired_count = 2
      auto_scaling = { min = 1, max = 8, target_cpu = 70 }
    }
    exam-service = {
      image        = "${var.app_name}/exam-service:latest"
      port         = 3003
      cpu          = 1024
      memory       = 2048
      desired_count = 3  # Plus d'instances pour les pics d'examens
      auto_scaling = { min = 2, max = 20, target_cpu = 60 }
    }
    grading-service = {
      image        = "${var.app_name}/grading-service:latest"
      port         = 3004
      cpu          = 512
      memory       = 1024
      desired_count = 2
      auto_scaling = { min = 1, max = 5, target_cpu = 70 }
    }
    assignment-service = {
      image        = "${var.app_name}/assignment-service:latest"
      port         = 3005
      cpu          = 512
      memory       = 1024
      desired_count = 2
      auto_scaling = { min = 1, max = 8, target_cpu = 70 }
    }
    messaging-service = {
      image        = "${var.app_name}/messaging-service:latest"
      port         = 3006
      cpu          = 512
      memory       = 1024
      desired_count = 2
      auto_scaling = { min = 1, max = 10, target_cpu = 65 }
    }
    billing-service = {
      image        = "${var.app_name}/billing-service:latest"
      port         = 3007
      cpu          = 256
      memory       = 512
      desired_count = 1
      auto_scaling = { min = 1, max = 3, target_cpu = 70 }
    }
  }
}

# ─────────────────────────────────────────────────────────────────────────────
# COGNITO
# ─────────────────────────────────────────────────────────────────────────────

module "cognito" {
  source = "../../modules/cognito"

  app_name    = var.app_name
  environment = var.environment

  user_pool_name         = "acadix-users-prod"
  mfa_configuration      = "OPTIONAL"
  password_min_length    = 8
  password_require_upper = true
  password_require_lower = true
  password_require_number = true

  lambda_triggers = {
    pre_token_generation = module.ecs.lambda_arns.pre_token
  }
}

# ─────────────────────────────────────────────────────────────────────────────
# CLOUDFRONT CDN
# ─────────────────────────────────────────────────────────────────────────────

module "cloudfront" {
  source = "../../modules/cloudfront"

  app_name    = var.app_name
  environment = var.environment

  s3_bucket_domain = module.s3.files_bucket_domain
  api_gateway_url  = module.ecs.api_gateway_url
  certificate_arn  = var.acm_certificate_arn
  domain_name      = "acadix.bj"
  aliases          = ["acadix.bj", "www.acadix.bj", "api.acadix.bj"]
}

# ─────────────────────────────────────────────────────────────────────────────
# OUTPUTS
# ─────────────────────────────────────────────────────────────────────────────

output "api_gateway_url"    { value = module.ecs.api_gateway_url }
output "cloudfront_domain"  { value = module.cloudfront.domain_name }
output "cognito_pool_id"    { value = module.cognito.user_pool_id }
output "cognito_client_id"  { value = module.cognito.client_id }
output "rds_endpoint"       { value = module.rds.endpoint; sensitive = true }
output "redis_endpoint"     { value = module.redis.endpoint; sensitive = true }
