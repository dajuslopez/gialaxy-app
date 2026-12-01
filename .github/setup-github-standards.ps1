<#
.SYNOPSIS
    Configures industry-standard GitHub branch protection, squash-merge history,
    and secret scanning / push protection via the GitHub CLI (gh).
.EXAMPLE
    .\.github\setup-github-standards.ps1 -Repo "owner/repo"
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$Repo
)

$ErrorActionPreference = "Stop"

Write-Host "Applying GitHub standards to $Repo..." -ForegroundColor Cyan

# 1. Enforce squash merging only (clean one-commit-per-story main history)
gh api -X PATCH "repos/$Repo" `
    -F allow_squash_merge=true `
    -F allow_merge_commit=false `
    -F allow_rebase_merge=false `
    -F delete_branch_on_merge=true | Out-Null

# 2. Protect main branch (PR required, strict CI check, no direct pushes/force-pushes)
$protectionPayload = @'
{
  "required_status_checks": {
    "strict": true,
    "contexts": ["Doc Budgets & Stack Quality Checks"]
  },
  "enforce_admins": true,
  "required_pull_request_reviews": {
    "dismiss_stale_reviews": true,
    "required_approving_review_count": 1
  },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false
}
'@

$protectionPayload | gh api -X PUT "repos/$Repo/branches/main/protection" --input - | Out-Null

# 3. Enable Secret Scanning & Push Protection (requires GitHub Advanced Security or public repo)
try {
    gh api -X PATCH "repos/$Repo" `
        -f "security_and_analysis[secret_scanning][status]=enabled" `
        -f "security_and_analysis[secret_scanning_push_protection][status]=enabled" | Out-Null
    Write-Host "Secret scanning & push protection enabled." -ForegroundColor Green
} catch {
    Write-Warning "Could not enable secret scanning automatically (may require public repo or GHAS license)."
}

Write-Host "GitHub branch safeguards applied successfully." -ForegroundColor Green
