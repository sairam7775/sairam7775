---
type: non-functional
status: accepted
implementation: shipped
code:
  - bento/src/lib/oss/notices.ts
  - bento/scripts/export-notices.ts
  - bento/LICENSE
last_reviewed: 2026-12-31
---

# Open source

## Target

| # | Requirement |
|---|---|
| O1 | **Every package has a licence Bento can keep to.** Licences that ask only for credit are fine anywhere. MPL is fine in tools only. A licence that mixes "and" with "or" needs every licence it names to be fine. LGPL is fine only for the image library Next.js loads on the server. GPL, AGPL and a missing licence are refused |
| O2 | **Packages are credited.** `/third-party-notices.txt`, linked from "Who runs Bento", lists the packages in what Bento serves, the fonts and the packages inside Next.js included, each with its licence text, or a line saying it includes none. Code copied or adapted from elsewhere is credited there too: the header's book and gear icons are Feather's book-open and settings (MIT, Cole Bemis) |
| O3 | **Known weaknesses are heard about.** GitHub's security alerts are on for the repository, and so is secret scanning, which warns when it finds a key from a known service, such as Google or AWS. It isn't set up to find passwords |
| O4 | **Bento's own code is all rights reserved,** though the repository is public. `bento/LICENSE` says so, and leaves packages and open data to their own licences |
| O5 | **Open data is credited** on `/about` ([privacy](privacy.md), P10) |
| O6 | **The race bench is a development tool, outside O1 and O2.** `bento/supabase/race-tests/` has its own `package.json` and lock file, installed only to run it, on a developer's computer or in CI, never with the app. Nothing in it is built into Bento, shipped or served. What it bundles is listed under Known gaps |

## How it's checked

- `bento/src/lib/oss/licences.test.ts` runs in CI. It fails on a licence that isn't on the list, and when the notices file is out of date.
- The same tests fail when a package Bento installs loses its licence text (not one inside Next.js), and when Bento's code or styles load a package that is installed only as a tool.
- After adding, removing or updating a package, run `npm run notices` and commit the file.
- A new licence is added to the list in `notices.ts` only after reading what it asks for.
- An alert is fixed with the smallest update that clears it, in its own PR.

## Evidence

- 26 December 2026: `npm audit` found three weak packages, in five copies: vite (critical) and minimatch (low), used only by tools, and semver (moderate), used by tools and by Next.js's image library. All were updated and it now finds none.

## Known gaps

- **Share-alike data:** OpenStreetMap (ODbL), Wikipedia and Wikivoyage (CC BY-SA) may require what Bento adapts from them to be shared under the same terms. Not settled; ask a lawyer before Bento earns money.
- Optional packages, such as the image library, are left out of the notices, because which ones are installed depends on the computer. They run on the server and aren't sent to visitors.
- Three packages Bento installs, and fourteen inside Next.js, name a licence but include no text (`@next/env` has shipped its own since Next.js 16.5); nine more inside Next.js name none. The notices say so.
- The two Feather icons in the page header (`bento/src/components/app-header.tsx`) are drawn in the code, not installed, so their licence text is kept in `bento/src/lib/oss/feather.LICENSE.txt` and listed by hand. An icon adapted from another set needs the same.
- `whatwg-fetch`, which Next.js sends to old browsers, has no licence file there, so its text is kept in `bento/src/lib/oss/` and listed by hand. `core-js`, in the same file, is credited only because PostHog uses it too. Look at both again when Next.js or PostHog is updated.
- The race bench (O6) gets Postgres as one `@embedded-postgres/<platform>` package. npm labels those packages MIT, and the programs were built with zonky's tools (Apache-2.0). Besides PostgreSQL (PostgreSQL Licence) each bundles the libraries it was built with. Linux x64: OpenSSL 1.1 (OpenSSL licence), ICU, libxml2, libxslt, zlib, liblzma and OSSP uuid. Mac on Apple silicon: OpenSSL 3 (Apache-2.0), ICU, libxml2, zlib, lz4, zstd, libedit, libuuid, MIT Kerberos and GNU libiconv, which is LGPL. LGPL wouldn't pass O1 in the app; it is accepted here only because the bench is never shipped or served. The package carries no licence files for these libraries: the list is read from the library file names, and their licences are as each project publishes them. The bench's install is about 300 MB on a Mac and 60 MB on Linux; newer npm skips the package's postinstall step, so the harness restores what it would have done (`autoRehydrateSymlinks`). The app's install doesn't include it.
- No lawyer has reviewed the licence list or `bento/LICENSE`.
