/* Writes docs/bento/30-software/network-map.geojson from the transit and
   places seeds: `npm run map`. See src/lib/transit/network-map.ts. */
import { writeFileSync } from "node:fs";
import { networks } from "../src/lib/transit/seed";
import { allPlaces } from "../src/lib/places/seed";
import { buildNetworkMap } from "../src/lib/transit/network-map";

const out = "../docs/bento/30-software/network-map.geojson";
const text = buildNetworkMap(networks, allPlaces);
writeFileSync(out, text);
console.log(`${out}: ${text.split("\n").length - 3} features, ${text.length} bytes`);
