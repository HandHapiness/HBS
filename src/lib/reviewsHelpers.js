// src/lib/reviewsHelpers.js
// Pure client-safe review constants and bucket helper.

export const VISIBLE_REVIEWS_LIMIT = 30;

export function getReviewBucket(overall) {
  const n = Number(overall) || 0;
  if (n >= 4.75) return 5;
  if (n >= 3.75) return 4;
  if (n >= 2.75) return 3;
  return 2; // under 3 stars
}
