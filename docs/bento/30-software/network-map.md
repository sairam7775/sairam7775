---
type: design
status: accepted
code:
  - bento/src/lib/transit/network-map.ts
  - bento/scripts/build-network-map.ts
last_reviewed: 2026-12-13
---

# The network map

**One file shows everything Bento knows where to go:** [network-map.geojson](network-map.geojson) holds every station, every place and each link between two stations, built from the seed files. It is for people checking the data, not for travellers. When a city is added, the map shows it in the same pull request.

## Looking at it

- **On GitHub:** open the file. GitHub draws a GeoJSON file as a map you can zoom, over a street map; click a dot or a line for its details.
- **In Obsidian:** Obsidian doesn't draw maps itself. Install and enable the community plugin "Leaflet", turn on Settings → Files and links → "Detect all file extensions" so the vault lists the file, then add this block to a note (the `id` is required and must be unique; `zoomFeatures` fits the map to the data). The plugin reads the file's colours too. Not tried from this repo yet.

  ```leaflet
  id: bento-network
  geojson: [[network-map.geojson]]
  zoomFeatures: true
  ```
- **Anywhere else:** the file is plain GeoJSON, so geojson.io or QGIS open it too.

Colours: the Shinkansen red, other trains dark blue, buses amber, ferries blue, walks grey; stations dark blue, places red.

## What it shows, and what it doesn't

- **Each link once:** a seed edge and its way back are one line. Two lines between the same stations are two services (the Nozomi and the Hikari, say).
- **Straight lines:** a link is drawn straight between its two stations, not along the track or the road, so it is a network diagram, not a railway map.
- **Positions as seeded:** some stations and stops are marked approximate in their seed files, and the map draws them where the seed puts them.
- **Places by their own position,** not their station's; a place with `station: null` still shows.
- Each feature keeps a few facts for checking: a station's id, city and seed file; a link's line, mode, minutes and exact fare (null when the fare comes from a band table); a place's id, city, category and station.

## Keeping it current

`npm run map` (in `bento/`) writes the file from the transit seeds and the places seeds (`buildNetworkMap`, pure, one feature a line so a new city reads well in a diff). `network-map.test.ts` fails while the committed file differs from what the seeds build, so a city's pull request carries its map too. It also checks every station, place and link is there once and that each link starts and ends at its stations.

Related: [transit](transit.md), [place data](place-data.md).
