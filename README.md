# Bop & Roll website

A one-page website for Bop & Roll, Miranda. It has no build step and no database, so any static host can serve it.

## What to change, and where

| You want to… | Change this |
|---|---|
| Change a price | **Change it in Square.** The website picks up the new price within the hour. |
| Add a new item or deal | Add it in Square, then add one line to `menu/menu-items.csv` saying which section it goes in and what to call it. |
| Add a deal that isn't in Square | Add a line to `menu/menu-items.csv` with the price filled in and the Square columns left empty. |
| Take something off the website | Delete its line from `menu/menu-items.csv`. Square isn't touched. |
| Rename or reorder sections, change a section photo | `menu/sections.csv` |
| Phone, address, opening hours, Uber Eats link, socials | `settings.json` |
| Holiday hours | `specialHours` in `settings.json`. Use `"open"`, `"closed"` or times like `"10:00-17:00"`. Past dates hide themselves. |
| A banner at the top (e.g. "Closed for renovations") | `announcement` in `settings.json`. Leave it as `""` to hide it. |

CSV files open in Excel, Numbers or Google Sheets. Save them as CSV again.

### `menu/menu-items.csv` columns

- **section**: must match a name in `sections.csv`
- **square_item / square_variation**: the item and variation names exactly as they appear in Square. The price comes from there.
- **name**: what customers see on the website
- **details**: extra text. Use ` | ` to split it into bullet points on deal cards.
- **price**: only used when the Square columns are empty. Can be text, like `2 for $5`.
- **flags**: `spicy`, `extra-spicy`, `veg` or `addon`

If a Square item is renamed or deleted, the website keeps its last price, and the update log lists it under "Check these".

## Google reviews (optional)

The site already links to your Google reviews. To also show your star rating and a few recent reviews:

1. In Google Cloud, create an API key with **Places API (New)** turned on. Restrict it in two ways: **Application restrictions > Websites**, adding `https://bopandroll.online/*` (and your other addresses), and **API restrictions**, allowing only Places API (New).
2. Cap its use: in **APIs & Services > Places API (New) > Quotas**, set the daily request limit to 30. That keeps you inside Google's free monthly allowance (1,000 a month for Place Details with reviews). Once the cap is reached, the site shows the review buttons for the rest of the day.
3. Find your Place ID with Google's Place ID Finder.
4. Put the key and the Place ID in `settings.json` as `googleApiKey` and `googlePlaceId`.

The key is visible in the page source. That's normal for Google's browser keys, and the restrictions above stop anyone else using it. Google's terms don't allow saving copies of reviews, so they load live, and only when a visitor scrolls to the reviews section.

Also set `googleReviewUrl` to your "Ask for reviews" link from Google Business Profile, so the "Write a review" buttons open the review box.

## Instagram photos (optional)

1. Make a free account at behold.so and connect @bopnroll.
2. Create a feed and copy its feed ID.
3. Put it in `settings.json` as `instagramWidgetId`.

New posts then appear on the site by themselves. Without an ID, the site shows a button to your Instagram.

## Hosting (free)

1. Put this folder in a GitHub repository.
2. In the repo, go to **Settings > Secrets and variables > Actions** and add a secret named `SQUARE_ACCESS_TOKEN`. To get the token, open developer.squareup.com, create an application and copy the **Production access token**. Treat it like a password.
3. Connect the repo to **Cloudflare Pages** or **Netlify** (free plans). There's no build command, and the output folder is the root (`/`).
4. Add your own domain in Cloudflare or Netlify if you have one, e.g. bopandroll.com.au.

The **Publish website** workflow then runs every hour: it reads the latest prices from Square and puts the site live with them. It never commits, so `menu.json` in the repo is only the fallback used if Square can't be reached. You can also run it by hand from the Actions tab.

To test without Square: `node menu/build-menu.mjs --catalog saved-catalog.json`.

## Blog

The blog pages are in `blog/`. Each post is a plain HTML file, so you can open one and edit the words. To add a post, copy an existing one, change the text, and add a link to it in `blog/index.html` and `sitemap.xml`.

Posts quote prices from December 2026 and point readers to the home page menu for today's prices. If a price in a post changes, edit that line in the post.

## Before going live: search engines

1. In `sitemap.xml` and `robots.txt`, replace `https://bopandroll.online/` if the address changes (e.g. to bopandroll.com.au).
2. Add the site to Google Search Console and submit `sitemap.xml`.
3. Put the website address in your Google Business Profile, Instagram bio and Facebook page.

## Facebook box

`"facebookFeed": true` in `settings.json` shows your latest Facebook posts using Facebook's official page box. Set it to `false` to hide it.

## GitHub Pages

`.github/workflows/site.yml` puts the site live on GitHub Pages whenever `main` changes and every hour with fresh Square prices. There's no build step. One-time setup: in the repo go to Settings > Pages and set Source to "GitHub Actions". For your own domain, add it under Settings > Pages > Custom domain and add the DNS records GitHub shows you. HTTPS is free and automatic.
