# GitHub Actions - Complete Guide

## Overview

This project includes **comprehensive GitHub Actions workflows** for CI/CD, security scanning, code quality, and automated deployments.

## 📋 Available Workflows

### 1. **CI - Test and Build** (`.github/workflows/ci.yml`)

**Triggers:**
- Push to `main` or `develop` branches
- Pull requests to `main` or `develop`

**Jobs:**
- ✅ **Lint & Format Check** - ESLint and Prettier validation
- ✅ **Unit Tests** - Run Jest tests with coverage
- ✅ **E2E Tests** - Full integration tests with PostgreSQL and Redis
- ✅ **Build Docker Image** - Validate Docker build
- ✅ **Security Scan** - npm audit and Snyk
- ✅ **Prisma Validation** - Schema validation and migration checks

**Required Secrets:** None (for basic CI)

**Optional Secrets:**
- `SNYK_TOKEN` - For Snyk security scanning

---

### 2. **CD - Deploy to Production** (`.github/workflows/cd.yml`)

**Triggers:**
- Push to `main` branch
- Git tags matching `v*.*.*`
- Manual workflow dispatch

**Jobs:**
- 🐳 **Build and Push** - Build multi-platform Docker images
- 🚀 **Deploy to Staging** - Automatic deployment to staging
- 🎯 **Deploy to Production** - Production deployment (manual approval)
- ⏮️ **Rollback** - Automatic rollback on failure

**Deployment Options:**
- AWS ECS
- Kubernetes
- Docker Compose (VPS)

**Required Secrets:**
```bash
# For GitHub Container Registry
GITHUB_TOKEN  # Automatically provided

# For AWS deployment
AWS_ACCESS_KEY_ID
AWS_SECRET_ACCESS_KEY

# For Kubernetes deployment
KUBECONFIG  # Base64 encoded kubeconfig

# For SSH deployment
STAGING_HOST
STAGING_USER
STAGING_SSH_KEY
PRODUCTION_HOST
PRODUCTION_USER
PRODUCTION_SSH_KEY

# For notifications
SLACK_WEBHOOK  # Optional
```

---

### 3. **Database Migration** (`.github/workflows/db-migrate.yml`)

**Triggers:**
- Manual workflow dispatch only

**Jobs:**
- 📝 **Create Migration** - Create new Prisma migration
- 🚀 **Deploy Migration** - Deploy to staging/production with approval

**Usage:**
```bash
# Go to Actions tab → Database Migration → Run workflow
# Choose environment (staging/production)
# Optionally provide migration name
```

**Required Secrets:**
```bash
DEV_DATABASE_URL
STAGING_DATABASE_URL
PRODUCTION_DATABASE_URL
```

---

### 4. **Code Quality** (`.github/workflows/code-quality.yml`)

**Triggers:**
- Push to `main` or `develop`
- Pull requests

**Jobs:**
- 📊 **Code Coverage** - Jest coverage with Codecov
- 🔍 **SonarCloud** - Code quality analysis
- 📝 **TypeScript Check** - Type validation
- 📈 **Complexity Analysis** - Code complexity metrics

**Required Secrets:**
```bash
CODECOV_TOKEN  # Optional but recommended
SONAR_TOKEN    # For SonarCloud
```

---

### 5. **Security Scan** (`.github/workflows/security-scan.yml`)

**Triggers:**
- Push to `main` or `develop`
- Pull requests
- Weekly schedule (Sundays)

**Jobs:**
- 🔒 **CodeQL** - GitHub security scanning
- 🐳 **Trivy** - Container vulnerability scanning
- 🛡️ **OWASP** - Dependency check
- 🔑 **Gitleaks** - Secret detection
- 📦 **npm Audit** - Package vulnerabilities

**Required Secrets:** None (uses GITHUB_TOKEN)

---

### 6. **Docker Scan** (`.github/workflows/docker-scan.yml`)

**Triggers:**
- Push to `main` or `develop`
- Pull requests
- Weekly schedule (Mondays)

**Jobs:**
- 📋 **Hadolint** - Dockerfile linting
- 🏗️ **Build Test** - Validate Docker build
- ✅ **Structure Test** - Container structure validation
- 📏 **Size Check** - Image size monitoring

---

### 7. **Release** (`.github/workflows/release.yml`)

**Triggers:**
- Git tags matching `v*.*.*`

**Jobs:**
- 📦 **Create Release** - GitHub release with changelog
- 🐳 **Publish Docker** - Multi-platform images to GHCR
- 📢 **Notify** - Slack/Teams notifications

**Required Secrets:**
```bash
GITHUB_TOKEN  # Auto-provided

# Optional: Docker Hub
DOCKERHUB_USERNAME
DOCKERHUB_TOKEN

# Optional: Notifications
SLACK_WEBHOOK
```

---

### 8. **Performance Testing** (`.github/workflows/performance-test.yml`)

**Triggers:**
- Manual workflow dispatch

**Jobs:**
- ⚡ **k6 Load Test** - API load testing
- 🗄️ **Database Performance** - Query performance testing

**Usage:**
```bash
# Go to Actions → Performance Testing → Run workflow
# Specify:
# - Target URL
# - Duration (seconds)
# - Virtual users
```

---

### 9. **Dependency Review** (`.github/workflows/dependency-review.yml`)

**Triggers:**
- Pull requests
- Weekly schedule (Mondays)

**Jobs:**
- 🔍 **Review** - Check for vulnerable dependencies
- 📋 **Outdated** - List outdated packages
- 🔄 **Auto-update** - Create PR with updates (weekly)

---

## 🚀 Quick Setup Guide

### 1. Enable GitHub Actions

```bash
# GitHub Actions are enabled by default
# Just push your code with workflows
```

### 2. Configure Required Secrets

Go to: **Settings → Secrets and variables → Actions**

**Minimum Required:**
```bash
# For production deployment
PRODUCTION_HOST=your-server-ip
PRODUCTION_USER=deploy
PRODUCTION_SSH_KEY=<private-key>

# For database migrations
PRODUCTION_DATABASE_URL=postgresql://...
```

### 3. First Deployment

```bash
# 1. Create a release tag
git tag -a v1.0.0 -m "First release"
git push origin v1.0.0

# 2. GitHub Actions will:
#    - Run all CI tests
#    - Build Docker image
#    - Create GitHub release
#    - Deploy to production (with approval)
```

---

## 📊 Workflow Status Badges

Add to your README.md:

```markdown
[![CI](https://github.com/YOUR_USERNAME/YOUR_REPO/workflows/CI%20-%20Test%20and%20Build/badge.svg)](https://github.com/YOUR_USERNAME/YOUR_REPO/actions)
[![Security](https://github.com/YOUR_USERNAME/YOUR_REPO/workflows/Security%20Scan/badge.svg)](https://github.com/YOUR_USERNAME/YOUR_REPO/actions)
[![Coverage](https://codecov.io/gh/YOUR_USERNAME/YOUR_REPO/branch/main/graph/badge.svg)](https://codecov.io/gh/YOUR_USERNAME/YOUR_REPO)
```

---

## 🔐 Security Best Practices

1. **Never commit secrets** to the repository
2. **Use GitHub Secrets** for sensitive data
3. **Enable branch protection** on `main`:
   - Require pull request reviews
   - Require status checks to pass
   - Require conversation resolution

4. **Enable CodeQL scanning**
5. **Review Dependabot PRs** regularly

---

## 🏗️ Deployment Strategies

### Strategy 1: Docker Compose (Simplest)

```yaml
# In cd.yml, use SSH deployment
- name: Deploy via SSH
  uses: appleboy/ssh-action@v1.0.0
  with:
    host: ${{ secrets.PRODUCTION_HOST }}
    script: |
      cd /opt/card-management
      docker-compose pull
      docker-compose up -d
```

### Strategy 2: Kubernetes

```yaml
# In cd.yml, use kubectl
- name: Deploy to Kubernetes
  run: |
    kubectl set image deployment/card-management \
      app=ghcr.io/${{ github.repository }}:latest
```

### Strategy 3: AWS ECS

```yaml
# In cd.yml, use AWS CLI
- name: Update ECS service
  run: |
    aws ecs update-service \
      --cluster card-management \
      --service api \
      --force-new-deployment
```

---

## 📈 Monitoring Workflow Runs

### View All Workflows
```
https://github.com/YOUR_USERNAME/YOUR_REPO/actions
```

### Check Specific Run
- Click on workflow run
- View logs for each job
- Download artifacts

### Failed Workflows
- GitHub sends email notifications
- Check job logs for errors
- Re-run failed jobs if needed

---

## 🧪 Testing Workflows Locally

Use **act** to test workflows locally:

```bash
# Install act
brew install act  # macOS
# or
curl https://raw.githubusercontent.com/nektos/act/master/install.sh | sudo bash

# Run CI workflow locally
act -j test

# Run specific job
act -j lint

# With secrets
act -s GITHUB_TOKEN=your_token
```

---

## 📝 Common Tasks

### Create a Release

```bash
# 1. Update version in package.json
npm version patch  # or minor, major

# 2. Create and push tag
git push origin main --tags

# 3. GitHub Actions will:
#    - Create release
#    - Build images
#    - Deploy to production
```

### Run Database Migration

```bash
# 1. Go to Actions → Database Migration
# 2. Click "Run workflow"
# 3. Select environment
# 4. Approve if production
```

### Rollback Deployment

```bash
# Option 1: Re-deploy previous tag
git tag -d v1.0.1  # Delete bad tag
git push origin :refs/tags/v1.0.1
git tag -a v1.0.0 HEAD -f  # Re-tag previous commit
git push origin v1.0.0 --force

# Option 2: Use Kubernetes rollback
kubectl rollout undo deployment/card-management
```

---

## 🔧 Customization

### Adjust CI Jobs

Edit `.github/workflows/ci.yml`:

```yaml
# Change Node version
env:
  NODE_VERSION: '20'  # Use Node 20

# Add custom test command
- name: Custom tests
  run: npm run test:custom
```

### Add Deployment Environment

Edit `.github/workflows/cd.yml`:

```yaml
deploy-qa:
  name: Deploy to QA
  environment:
    name: qa
    url: https://qa-api.yourcompany.com
  steps:
    # ... deployment steps
```

### Change Coverage Threshold

Edit `.github/workflows/code-quality.yml`:

```yaml
if (( $(echo "$COVERAGE < 80" | bc -l) )); then  # 80% threshold
  echo "❌ Coverage is below 80%!"
  exit 1
fi
```

---

## 🆘 Troubleshooting

### Issue: Workflow not triggering

**Solution:**
```bash
# Ensure workflow is on the branch
git branch -a | grep workflows

# Push workflow file
git add .github/workflows/*.yml
git commit -m "Add workflows"
git push
```

### Issue: Secrets not working

**Solution:**
1. Check secret name matches exactly (case-sensitive)
2. Re-create secret (copy-paste issues)
3. Check environment-specific secrets

### Issue: Docker build fails

**Solution:**
```bash
# Test locally first
docker build -t test .

# Check Dockerfile syntax
docker build --check .

# View build logs in Actions tab
```

---

## 📚 Additional Resources

- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [Docker Actions](https://github.com/docker/build-push-action)
- [Prisma in CI/CD](https://www.prisma.io/docs/guides/deployment)
- [k6 Load Testing](https://k6.io/docs/)

---

**All workflows are production-ready and configured! 🚀**
