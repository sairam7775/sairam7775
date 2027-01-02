---
type: design
status: draft
---

# Hokkaido, Okinawa and the rest of the list: plan

The owner asked on 18 December 2026 for Bento to cover Japan's major sights, Hokkaido and Okinawa included, with their routes. This is the order of work. Flights are settled first in [flights between cities](../70-decisions/2026-12-flights.md).

Every figure on this page is approximate, for planning only. Each city's PR sources its own times, fares and opening facts.

## How each step is done

1. **Places:** list the candidate places for the city. Antigravity (agy) checks each one against its official site: opening hours, closing days, fee, closures announced, and how to get there by public transport. Bento keeps only facts read from an official page, as it does today.
2. **Build:** one city (or one tight group) per branch and PR: the transit seed, 8 to 10 draft places, tests written first, the generated SQL and network map, and the docs.
3. **Review:** Codex reviews each PR (agy when Codex is out). Merge when the review is clean and CI passes (the owner's standing instruction); then check main's CI.
4. **Live:** ask the owner before loading each city's train data and places on the live database, and before the flight migration.
5. **Drafts:** places stay drafts until the owner checks them in /admin.

agy's quota is weekly (about 14 calls), so a city's places go to it in one call where possible. While it is out, Codex checks the places and agy re-checks them when it is back.

## Step 1: flights in the graph

One code PR: the `flight` mode, the airport time added before routes are ranked, one flight per journey, typical fares shown as "~¥", no pass covering a flight, the two candidates (with exactly one flight, and with none), the travel card's wording, Bento Man's tool results, and the migration widening the `mode` check. No real flight is loaded in this step; the tests use a small fixture. Before the first real flight reaches travellers: a live evaluation of Bento Man about a flight (the fare as an estimate, the airport time, the train as the other way), compared with the current live prompt, with the owner's OK for the quota.

## Hokkaido

Progress: step 1 (flights) merged in #209; step 2 (Hakodate: the Hayabusa, the Liner, the trams, the ropeway, the Haneda flight and 13 places) is the PR after it. The Keikyu fare to Haneda follows as its own PR; until then a Tokyo → Hakodate total says a fare is missing.

Reached by air (New Chitose for Sapporo, Hakodate's own airport) or by train: the Hokkaido Shinkansen from Shin-Aomori, which Bento already has, to Shin-Hakodate-Hokuto, then the Limited Express Hokuto to Sapporo.

| Step | City | Routes to add | Candidate places |
|---|---|---|---|
| 2 | Hakodate | Hayabusa Shin-Aomori–Shin-Hakodate-Hokuto (one ride through from Tokyo at the published fare: either a through ticket across JR East and JR Hokkaido in `THROUGH_FARES`, which today joins one operator only, or exact fares on the through edges, as the Narita Express has; tested as one leg at that fare, covered by the Japan Rail Pass, with the change to the Hokuto at Shin-Hakodate-Hokuto), Hakodate Liner, the tram, the ropeway; flight Haneda–Hakodate with the airport bus; the fares of the trains to Haneda; JR Hokkaido in the Japan Rail Pass | Mount Hakodate and its ropeway, Goryokaku Park and Tower, the Magistrate's Office, the Morning Market, the Kanemori Red Brick Warehouses, the Motomachi slopes and churches, the Old Public Hall, the Trappistine Convent, Yunokawa Onsen |
| 3 | Sapporo | Limited Express Hokuto from Hakodate, the Rapid Airport from New Chitose, the Namboku and Tozai subway lines; flights from Haneda, Kansai and Fukuoka | Odori Park, the TV Tower, the Clock Tower, the former Hokkaido Government Office, Nijo Market, the Sapporo Beer Museum, the Mount Moiwa ropeway, Hokkaido Shrine, Moerenuma Park, Shiroi Koibito Park, the Okurayama ski jump |
| 4 | Otaru | JR Hakodate Line rapid from Sapporo and New Chitose | the canal, Sakaimachi Street, the Music Box Museum, Kitaichi Glass, the Otaru Museum, the Mount Tengu ropeway, the Nikka distillery at Yoichi |
| 5 | Noboribetsu and Lake Toya | Hokuto stops at Noboribetsu and Toya, the buses up to each onsen town | Jigokudani, Oyunuma, the Date Jidaimura, the bear park; the lake cruise, the Usuzan ropeway, Showa-Shinzan, the Nishiyama crater walk |
| 6 | Asahikawa, Biei and Furano | Limited Express Kamui or Lilac from Sapporo, the Furano Line, the bus to the Blue Pond | Asahiyama Zoo, the Blue Pond, Shirahige Falls, Shikisai-no-oka, Farm Tomita, Ningle Terrace; added 25 December 2026 with Shikisai-no-oka: the Otokoyama Sake Museum, the Ramen Village, the Cheese Factory. The Furano ropeway is still to do: its site refuses automated reads |

Later, by demand: Niseko (mostly skiing), Shiretoko and Kushiro (car country, summer).

## Okinawa

Reached only by air in practice. On the main island there is the Naha monorail (Yui Rail) and buses; most visitors rent a car, and Bento says so.

| Step | City | Routes to add | Candidate places |
|---|---|---|---|
| 7 | Naha | Flights from Haneda, Kansai and Fukuoka to Naha; the Yui Rail; buses to the south | Shurijo Castle, Kokusai-dori, the Makishi Public Market, Tsuboya Pottery Street, Shikinaen, Tamaudun, Naminoue Shrine, the Prefectural Museum, the Navy Underground Headquarters, the Peace Memorial Park, Sefa-utaki |
| 8 | The Kerama Islands | The ferry from Tomari Port to Zamami or Tokashiki, as a day trip from Naha | the beaches and viewpoints a walk or the village bus reaches. Drafted 26 December 2026 |
| 9 | Ishigaki and Taketomi | Flights from Naha and Haneda, the airport bus to the port; the ferry to Taketomi | Kabira Bay, Taketomi's village and Kondoi Beach, the Yaeyama Museum, Tamatorizaki; Iriomote as a day trip by ferry (Yubu Island or the Nakama River cruise). Drafted by 25 December 2026, and Tamatorizaki the day after as a car or taxi stop: its daily buses are few (in at 12:16, back at 14:09), and Bento doesn't plan around a bus's times, so it would send people before the first or back before the second. Not in: Shiraho (its reef is seen by guided boat, and no official page could be read) and Iriomote's north, whose boats rough seas often cancel in winter |
| 10 | Miyakojima | Flights from Naha and Haneda; the island buses | Yonaha Maehama Beach, the Irabu and Ikema bridges, Higashi-Hennazaki |

Okinawa's flights were drafted on 25 December 2026 ([the transit data](../30-software/transit.md) lists them). None is live. Travel days follow the times of the flights and the last boats, and say when a journey can't be made in a day. Still first: the live evaluation of Bento Man with flights, then the owner's OK to load.

**Motobu** (the Churaumi Aquarium, Bise, Nakijin Castle) is a destination of its own: the owner decided on 24 December 2026. Travellers stay there or come for the day from Naha on the Yanbaru Express. Its row is in `seed_destinations.sql`; adding it to the live database still needs the owner's OK. Kouri Island and Ocean Expo Park's other sights were drafted on 25 December 2026, and Junglia Okinawa after them. Junglia's closed Mondays are its own calendar's to 26 April 2027 and provisional for May and June: update them each month as the park publishes them.

**The Kerama Islands** are two destinations, Zamami and Tokashiki, with seven drafts between them (26 December 2026). Neither is live: their rows in `seed_destinations.sql` go in first, with the owner's OK. Not in: whale watching (January to March), because its boats leave at set times and Bento can't yet hold a booked trip to its real one; Aka Island; Tokashiki's museum, whose hours couldn't be read. Aharen Beach has a bus stop in Bento although its buses back are hours apart, which made Tamatorizaki a car stop: a beach is a place to stay until the bus, and a lookout isn't. Its usual visit is long for that reason, and the tip gives the times.

**Miyakojima** has twelve drafts, from 25 December 2026. Eight are by car or taxi, because no dependable bus reaches them ([the transit data](../30-software/transit.md) says why). Bento has no car setting, so it plans those legs at 45 minutes each and doesn't group them by where they are. A third day there can come out with one stop, because each long leg costs a place more than a lesser sight is worth.

## Ready-made trips for the two regions

After their cities merge: Hokkaido in five to seven days (Hakodate, Sapporo, Otaru, one onsen), and Okinawa in four to five (Naha, a day in the north, Ishigaki). Then Tokyo with Hokkaido, and Kyushu with Okinawa.

## The rest of the list

The destinations in Bento's catalogue of 99 that have no places yet, roughly in order of how many first-time visitors go there. Each follows the same steps.

1. The Tateyama Kurobe Alpine Route was drafted on 2 January 2027: the crossing from Tateyama Station to Ogizawa, shut in Bento from 1 December to 14 April, the Chitetsu train up from Toyama, Alpico's bus down to Nagano, and five places at Murodo, Daikanbo, Kurobedaira and Kurobe Dam; its destination row already existed. It can't be loaded live until the mountain rides' last departures are in (the 2027 timetable isn't out). Narai, up the line from the Kiso Valley's post towns, was drafted on 31 December 2026: a destination row of its own, its station with Yabuhara and Kiso-Hirasawa, and nine places, among them the walk over the Torii Pass from Yabuhara, shut in Bento until April 2027 for snow and trail works
2. Izu was drafted on 2 January 2027: one area from Atami down the east coast to Shimoda and in Shuzenji, hub Ito, with the Kodama to Atami and Mishima, the local trains through onto the Izukyu Line, the Odoriko from Tokyo, the Sunzu Line and the bus into Shuzenji Onsen, and ten places; the west coast is left out, and Tokai Bus's times (only on NAVITIME's service) aren't in, so Mount Omuro and the seven falls have no station; its destination row already existed. Kawagoe was drafted on 1 January 2027: its three stations (Kawagoe, Kawagoeshi and Hon-Kawagoe) on the Tobu, JR and Seibu lines from Ikebukuro and Takadanobaba, and nine places, from the warehouse street to Kita-in; its destination row already existed. Kusatsu Onsen was drafted the same day: Takasaki, Naganohara-Kusatsuguchi and the town's bus terminal, JR's timed locals and limited express and the bus up, and eight places round the Yubatake; Mount Shirane is left out while its alert level is raised and the road over it is shut; its destination row already existed
3. Matsue and Izumo, Kumano Kodo and Nachi, Amanohashidate
4. Hirosaki, Aizu-Wakamatsu, Ginzan Onsen, Yamadera, Zao Onsen
5. Aso, Takachiho, Kurokawa Onsen, Yakushima, Ibusuki
6. The rest, by what travellers ask for ([phase 5](ready-made-trips.md#phase-5-the-rest-of-japan-led-by-demand))

## Not decided yet

Nothing at the moment.
