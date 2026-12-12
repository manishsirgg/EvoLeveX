// Server-side release control. Unset or any value other than exact true fails closed.
// Do not enable until purchase terms, provider mode and operational acceptance are approved.
export function vaultPurchasesEnabled(): boolean {
  return process.env.EVO_VAULT_PURCHASES_ENABLED === 'true'
}

// Independent release control for the hosted Razorpay support payment button.
export function donationsEnabled(): boolean {
  return process.env.EVO_DONATIONS_ENABLED === 'true'
}
