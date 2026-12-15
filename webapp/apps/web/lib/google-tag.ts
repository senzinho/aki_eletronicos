/**
 * Google Ads tag used on the public site until someone changes it in
 * Admin > Integrações (setting key `google_ads_id`). A setting that was never
 * saved falls back to this; a saved empty value turns the Ads tag off.
 */
export const DEFAULT_GOOGLE_ADS_ID = 'AW-310365644';

/**
 * Normalises a Google tag ID typed in the admin (AW-…, G-…, GT-…). Accepts the
 * "AW-123/label" form people copy from Google Ads by dropping the label.
 * Returns undefined for anything that doesn't look like an ID, because the
 * value ends up inside an inline <script> and a URL.
 */
export function cleanGoogleTagId(raw?: string | null): string | undefined {
  const id = (raw ?? '').trim().split('/')[0].toUpperCase();
  return /^[A-Z]{1,3}-[A-Z0-9]{4,}$/.test(id) ? id : undefined;
}
