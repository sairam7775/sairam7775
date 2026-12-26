---
type: non-functional
status: accepted
implementation: shipped
code:
  - bento/src/lib/oss/notices.ts
  - bento/scripts/export-notices.ts
  - bento/LICENSE
last_reviewed: 2026-12-26
---

# Open source

## Target

| # | Requirement |
|---|---|
| O1 | **Every package has a licence Bento can keep to.** Licences that ask only for credit are fine anywhere. MPL is fine in tools only. LGPL is fine only for the image library Next.js loads on the server. GPL, AGPL and a missing licence are refused |
| O2 | **Packages are credited.** `/third-party-notices.txt`, linked from "Who runs Bento", carries the licence text of every package in what Bento serves, the fonts included |
| O3 | **Known weaknesses are heard about.** GitHub's security alerts are on for the repository |
| O4 | **Bento's own code is all rights reserved,** though the repository is public. `bento/LICENSE` says so, and leaves packages and open data to their own licences |
| O5 | **Open data is credited** on `/about` ([privacy](privacy.md), P10) |

## How it's checked

- `bento/src/lib/oss/licences.test.ts` runs in CI. It fails on a licence that isn't on the list, and when the notices file is out of date.
- After adding, removing or updating a package, run `npm run notices` and commit the file.
- A new licence is added to the list in `notices.ts` only after reading what it asks for.
- An alert is fixed with the smallest update that clears it, in its own PR.

## Evidence

- 26 December 2026: `npm audit` found four weak packages (semver, used by Next.js's image library, and vite, minimatch and another semver, used only by tools). All were updated and it now finds none.

## Known gaps

- **Share-alike data:** OpenStreetMap (ODbL), Wikipedia and Wikivoyage (CC BY-SA) may require what Bento adapts from them to be shared under the same terms. Not settled; ask a lawyer before Bento earns money.
- Optional packages, such as the image library, are left out of the notices, because which ones are installed depends on the computer. They run on the server and aren't sent to visitors.
- Four small packages name the MIT licence but include no text; the notices say so.
- No lawyer has reviewed the licence list or `bento/LICENSE`.
