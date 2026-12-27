// Fetches the star rating and a few recent Google reviews, and writes reviews.json for the site.
// Runs in the publish workflow (at most every 6 hours, so it stays inside Google's free monthly allowance).
// Needs: GOOGLE_PLACES_API_KEY (repository secret) and googlePlaceId in settings.json.
// Run:  GOOGLE_PLACES_API_KEY=... node menu/build-reviews.mjs
import { readFile, writeFile } from "node:fs/promises";

const settings = JSON.parse(await readFile(new URL("../settings.json", import.meta.url), "utf8"));
const key = process.env.GOOGLE_PLACES_API_KEY;
const id = settings.googlePlaceId;
if (!key || !id) {
  console.log("No GOOGLE_PLACES_API_KEY or googlePlaceId, so Google reviews are skipped.");
  process.exit(0);
}
const res = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(id)}?languageCode=en`, {
  headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "rating,userRatingCount,reviews,googleMapsUri" },
});
if (!res.ok) {
  console.log(`::warning::Google reviews request failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  process.exit(0);
}
const p = await res.json();
const out = {
  updated: new Date().toISOString(),
  rating: p.rating ?? null,
  userRatingCount: p.userRatingCount ?? 0,
  googleMapsUri: p.googleMapsUri ?? "",
  reviews: (p.reviews ?? [])
    .filter(r => r.rating >= 4 && r.text?.text)
    .slice(0, 3)
    .map(r => ({
      rating: r.rating,
      text: r.text.text,
      author: r.authorAttribution?.displayName ?? "Google user",
      authorUri: r.authorAttribution?.uri ?? "",
      when: r.relativePublishTimeDescription ?? "",
    })),
};
await writeFile(new URL("../reviews.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
console.log(`Wrote reviews.json: ${out.rating} stars from ${out.userRatingCount} reviews, ${out.reviews.length} shown.`);
