import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";
import { datesFrom } from "./dates-from";

const c = "tokyo-city";

/** Tokyo — 51 drafts. Seed values throughout; verify hours and prices.
 *  Reviewed by Codex and Gemini (October 2026); their sourced fixes are in.
 *  Station ids point at src/lib/transit/seed/tokyo.ts. */
export const tokyo: PlaceSeed[] = [
  // ---- Asakusa and Sumida
  draft({ id: "tky-sensoji", city: c, name: "Senso-ji", nameJa: "浅草寺", category: "temple", lat: 35.7148, lon: 139.7967,
    station: "asakusa", walk: 5, tags: ["shrines", "history"], energy: 0.25, crowd: 0.95, discovery: 0.05, signature: 0.95,
    taste: 30, typical: 60, full: 90, window: ["before 08:00", "after 17:30"],
    crowdNote: "Nakamise-dori is shoulder to shoulder from ten until the shops shut. After dark the lit hall and pagoda are nearly empty.",
    worthIf: ["photography", "early_riser"],
    tip: "The grounds never close; the main hall opens 06:00 (06:30 October to March) and shuts at 17:00. Come at dusk, when the shops pull their shutters down and the buildings are lit.",
    cost: 0, pairs: ["tky-kappabashi", "tky-skytree"], sources: ["senso-ji.jp"] }),

  draft({ id: "tky-kappabashi", city: c, name: "Kappabashi Dougu Street", nameJa: "かっぱ橋道具街", category: "shopping", shelter: "partly", lat: 35.7128, lon: 139.7880,
    station: "tawaramachi", walk: 5, tags: ["shopping", "offbeat"], energy: 0.2, crowd: 0.4, discovery: 0.5, signature: 0.4,
    taste: 20, typical: 60, full: 90, opens: "10:00", closes: "17:00",
    crowdNote: "Weekday trade buyers and a few visitors; never a crush.",
    tip: "The street that supplies Tokyo's kitchens: knives, plastic food samples, lacquer and ceramics at trade prices. Each shop keeps its own hours, so come in the daytime; about seven in ten close on Sundays and holidays.",
    cost: 0, pairs: ["tky-sensoji"], sources: ["kappabashi.or.jp"] }),

  draft({ id: "tky-skytree", city: c, name: "Tokyo Skytree", nameJa: "東京スカイツリー", category: "viewpoint", shelter: "indoor", lat: 35.7101, lon: 139.8107,
    station: "oshiage", walk: 3, tags: ["popculture"], energy: 0.15, crowd: 0.7, discovery: 0.05, signature: 0.6,
    taste: 45, typical: 90, full: 120, window: ["after 17:30"], booking: "recommended", opens: "10:00", closes: "22:00",
    crowdNote: "Ticket queues at weekends and around sunset; weekday mornings you walk straight up.",
    tip: "At 350 m the Tembo Deck is the highest view in Tokyo. Dated tickets online are cheaper than at the counter and the price changes with the day and hour; the higher Tembo Galleria needs its own or a combined ticket and adds little. Opens an hour earlier at weekends.",
    cost: 1800, conflicts: ["tky-shibuya-sky"], pairs: ["tky-sensoji"], sources: ["tokyo-skytree.jp"] }),

  draft({ id: "tky-edo-tokyo-museum", city: c, name: "Edo-Tokyo Museum", nameJa: "江戸東京博物館", category: "museum", lat: 35.6966, lon: 139.7957,
    station: "ryogoku", walk: 3, tags: ["history"], energy: 0.3, crowd: 0.4, discovery: 0.3, signature: 0.5,
    taste: 60, typical: 120, full: 180, opens: "09:30", closes: "17:30", closedWeekdays: [1], closedDates: afterHoliday([1]),
    crowdNote: "School groups on weekday mornings; afternoons are calm.",
    tip: "The best single place to see how Edo became Tokyo — a full-size half of the Nihonbashi bridge, a kabuki theatre front, scale models of the old city. It reopened in March 2026 after a long renovation. Open until 19:30 on Saturdays; special exhibitions cost extra.",
    cost: 800, pairs: ["tky-kokugikan", "tky-hokusai-museum"], sources: ["edo-tokyo-museum.or.jp"] }),

  draft({ id: "tky-kokugikan", city: c, name: "Ryogoku Kokugikan (sumo)", nameJa: "両国国技館", category: "sport", shelter: "indoor", lat: 35.6969, lon: 139.7934,
    station: "ryogoku", walk: 2, tags: ["history", "popculture"], energy: 0.2, crowd: 0.7, discovery: 0.2, signature: 0.7,
    taste: 120, typical: 240, full: 480, window: ["after 14:00"], booking: "required", opens: "08:45", closes: "18:00",
    crowdNote: "Sold out for the top-division hours; the morning bouts of the junior ranks are played to a near-empty hall.",
    tip: "Tokyo's grand tournaments are in January, May and September only, fifteen days each. Tickets go on sale five to seven weeks before and the cheap seats go on the first day. The top division enters the ring at about 15:40 and fights from about 16:10 to 18:00; the last days open later.",
    cost: 3500, pairs: ["tky-edo-tokyo-museum"], sources: ["sumo.or.jp"] }),

  draft({ id: "tky-hokusai-museum", city: c, name: "Sumida Hokusai Museum", nameJa: "すみだ北斎美術館", category: "museum", lat: 35.6963, lon: 139.8001,
    station: "ryogoku", walk: 9, tags: ["art"], energy: 0.15, crowd: 0.3, discovery: 0.6, signature: 0.4,
    taste: 45, typical: 60, full: 90, opens: "09:30", closes: "17:30", closedWeekdays: [1], closedDates: afterHoliday([1]),
    crowdNote: "Quiet; the special exhibitions draw more.",
    tip: "Hokusai was born nearby. The aluminium-clad building by Kazuyo Sejima is half the visit; the permanent gallery is small, so check which special exhibition is on.",
    cost: 400, pairs: ["tky-edo-tokyo-museum"], sources: ["hokusai-museum.jp"] }),

  draft({ id: "tky-kiyosumi-garden", city: c, name: "Kiyosumi Gardens", nameJa: "清澄庭園", category: "garden", lat: 35.6807, lon: 139.7973,
    station: "kiyosumi-shirakawa", walk: 3, tags: ["nature", "offbeat"], energy: 0.2, crowd: 0.2, discovery: 0.6, signature: 0.4,
    taste: 30, typical: 45, full: 60, opens: "09:00", closes: "17:00",
    crowdNote: "Rarely more than a handful of people.",
    tip: "Stepping stones across a big pond of turtles and herons; last entry 16:30. The streets around it are Tokyo's coffee-roastery district — come for a garden and a good cup.",
    cost: 150, sources: ["tokyo-park.or.jp"] }),

  // ---- Ueno and Yanaka
  draft({ id: "tky-ueno-park", city: c, name: "Ueno Park", nameJa: "上野恩賜公園", category: "park", lat: 35.7146, lon: 139.7732,
    station: "ueno", walk: 3, tags: ["nature", "history"], energy: 0.3, crowd: 0.6, discovery: 0.1, signature: 0.5,
    taste: 20, typical: 60, full: 120, opens: "05:00", closes: "23:00",
    crowdNote: "Comfortable most of the year. In cherry-blossom week it is the busiest hanami spot in Tokyo, with tarps laid out from dawn.",
    tip: "The front door to the National Museum, the art museums and the zoo. Shinobazu Pond at the south end is covered in lotus in July and August.",
    cost: 0, seasons: ["sakura"], pairs: ["tky-national-museum", "tky-ameyoko"], sources: ["kensetsu.metro.tokyo.lg.jp"] }),

  draft({ id: "tky-national-museum", city: c, name: "Tokyo National Museum", nameJa: "東京国立博物館", category: "museum", lat: 35.7189, lon: 139.7766,
    station: "ueno", walk: 10, tags: ["history", "art"], energy: 0.35, crowd: 0.4, discovery: 0.2, signature: 0.6,
    taste: 60, typical: 120, full: 240, opens: "09:30", closes: "17:00", closedWeekdays: [1], closedDates: afterHoliday([1]),
    crowdNote: "The permanent galleries are calm; a big special exhibition brings timed tickets and queues.",
    tip: "Start in the Honkan for samurai armour, swords and screens, then the Gallery of Horyu-ji Treasures, a quiet modern building to the left inside the main gate that most people miss. Open until 20:00 on Fridays and Saturdays.",
    cost: 1000, pairs: ["tky-ueno-park"], sources: ["tnm.jp"] }),

  draft({ id: "tky-ameyoko", city: c, name: "Ameyoko", nameJa: "アメ横商店街", category: "market", lat: 35.7100, lon: 139.7745,
    station: "ueno", walk: 3, tags: ["food", "shopping"], energy: 0.2, crowd: 0.8, discovery: 0.2, signature: 0.5,
    taste: 20, typical: 45, full: 90, window: ["after 17:30"],
    crowdNote: "Busy every weekend and wall to wall in the last days of December, when Tokyo buys its New Year food here.",
    tip: "A market street running under the tracks from Ueno to Okachimachi. Stalls by day; by night the standing bars and izakaya under the arches are the reason to come.",
    cost: 0, pairs: ["tky-ueno-park"], sources: ["ameyoko.net"] }),

  draft({ id: "tky-yanaka", city: c, name: "Yanaka Ginza", nameJa: "谷中銀座", category: "district", lat: 35.7276, lon: 139.7663,
    station: "nippori", walk: 5, tags: ["history", "food", "offbeat"], energy: 0.3, crowd: 0.4, discovery: 0.6, signature: 0.5,
    taste: 30, typical: 90, full: 150,
    crowdNote: "A neighbourhood shopping street that visitors seek out too; it gets busy on weekend afternoons.",
    tip: "The old-Tokyo pocket the war missed: temples, wooden houses, a shopping street of croquettes and cats. Walk from Nippori through Yanaka Cemetery, down Yanaka Ginza and on to Nezu Shrine.",
    cost: 0, pairs: ["tky-nezu-shrine"], sources: ["yanakaginza.com"] }),

  // Its Karamon gate, inside which stand the lacquered halls the visit is
  // for: 6:00 to 17:00 from November to January, the shortest; as late as
  // 18:00 and from 5:00 in summer; 1 January 0:00 to 19:00
  // (nedujinja.or.jp/openclose/ and its schedule,
  // nedujinja.or.jp/wp-content/uploads/2023/10/karamonkaiheijikan.pdf, read
  // 31 Dec 2026).
  draft({ id: "tky-nezu-shrine", city: c, name: "Nezu Shrine", nameJa: "根津神社", category: "shrine", lat: 35.7202, lon: 139.7607,
    station: "nezu", walk: 5, tags: ["shrines", "nature"], energy: 0.15, crowd: 0.3, discovery: 0.6, signature: 0.4,
    taste: 15, typical: 30, full: 45, opens: "06:00", closes: "17:00", hoursVary: true,
    datedHours: [{ date: "2027-01-01", opens: "00:00", closes: "19:00" }],
    crowdNote: "Quiet most of the year; packed during the azalea festival in April.",
    tip: "A lacquered 1706 shrine with a small tunnel of red torii — Fushimi Inari in miniature, without the queue. The shrine is free; the azalea garden charges ¥500–1,000 in April, depending on the bloom.",
    cost: 0, pairs: ["tky-yanaka"], sources: ["nedujinja.or.jp"] }),

  draft({ id: "tky-rikugien", city: c, name: "Rikugien", nameJa: "六義園", category: "garden", lat: 35.7329, lon: 139.7468,
    station: "komagome", walk: 7, tags: ["nature", "history"], energy: 0.25, crowd: 0.4, discovery: 0.4, signature: 0.5,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "17:00",
    crowdNote: "Calm, except the weeping-cherry and autumn-maple evenings, when the light-ups queue at the gate.",
    tip: "An Edo-period stroll garden laid out around eighty-eight scenes from poems; last entry 16:30. The giant weeping cherry by the entrance blooms in late March. The evening light-ups in blossom and maple season are separate events with their own tickets.",
    cost: 300, seasons: ["sakura", "koyo"], sources: ["tokyo-park.or.jp"] }),

  draft({ id: "tky-shibamata", city: c, name: "Shibamata Taishakuten", nameJa: "柴又帝釈天", category: "temple", lat: 35.7584, lon: 139.8783,
    station: "shibamata", walk: 3, tags: ["history", "shrines", "offbeat"], energy: 0.2, crowd: 0.3, discovery: 0.7, signature: 0.4,
    taste: 30, typical: 75, full: 120, opens: "09:00", closes: "16:30",
    crowdNote: "Busy only on weekend afternoons and the temple's festival days.",
    tip: "A lane of dango shops leads to a temple whose outer walls are covered in astonishing wood carvings — the carving gallery and garden are the reason to come. Old Tokyo as the Tora-san films remember it.",
    cost: 400, sources: ["taishakuten.com"] }),

  // ---- Harajuku, Omotesando, Shibuya
  draft({ id: "tky-meiji-jingu", city: c, name: "Meiji Jingu", nameJa: "明治神宮", category: "shrine", lat: 35.6764, lon: 139.6993,
    station: "harajuku", walk: 10, tags: ["shrines", "nature"], energy: 0.35, crowd: 0.7, discovery: 0.05, signature: 0.85,
    taste: 30, typical: 60, full: 90, window: ["before 09:00"], opens: "06:40", closes: "16:00", hoursVary: true,
    crowdNote: "Busy all day, but the wide gravel paths absorb it. New Year's first three days bring around three million visitors.",
    tip: "Gates open at sunrise and close at sunset, so the hours change every month. The forest walk in from Harajuku is the point; the inner garden's irises bloom in June.",
    cost: 0, pairs: ["tky-takeshita", "tky-yoyogi-park"], sources: ["meijijingu.or.jp"] }),

  draft({ id: "tky-takeshita", city: c, name: "Takeshita Street", nameJa: "竹下通り", category: "street", lat: 35.6715, lon: 139.7031,
    station: "harajuku", walk: 1, tags: ["popculture", "shopping", "food"], energy: 0.2, crowd: 0.95, discovery: 0.05, signature: 0.5,
    taste: 15, typical: 30, full: 60,
    crowdNote: "A crush on weekend afternoons; half asleep on weekday mornings, when shops are still opening.",
    tip: "Crêpes, rainbow candy floss and kawaii fashion in 350 metres. Fifteen minutes is enough for most adults; Cat Street, behind Omotesando, is the calmer half of Harajuku.",
    cost: 0, pairs: ["tky-meiji-jingu", "tky-omotesando"], sources: ["takeshita-street.com"] }),

  draft({ id: "tky-omotesando", city: c, name: "Omotesando & Cat Street", nameJa: "表参道", category: "street", lat: 35.6670, lon: 139.7088,
    station: "omotesando", walk: 2, tags: ["shopping", "art"], energy: 0.25, crowd: 0.6, discovery: 0.3, signature: 0.5,
    taste: 30, typical: 75, full: 120,
    crowdNote: "Busy at weekends, but a wide avenue — it never feels like Takeshita.",
    tip: "Tokyo's architecture walk: Tod's by Toyo Ito, Prada by Herzog & de Meuron, Omotesando Hills by Tadao Ando. Window-shopping as a design tour; Cat Street runs behind it down to Shibuya.",
    cost: 0, pairs: ["tky-takeshita", "tky-nezu-museum"], sources: ["gotokyo.org"] }),

  draft({ id: "tky-nezu-museum", city: c, name: "Nezu Museum", nameJa: "根津美術館", category: "museum", lat: 35.6623, lon: 139.7173,
    station: "omotesando", walk: 8, tags: ["art", "nature"], energy: 0.2, crowd: 0.4, discovery: 0.6, signature: 0.5,
    taste: 45, typical: 90, full: 120, booking: "recommended", lead: 3, opens: "10:00", closes: "17:00", closedWeekdays: [1], closedDates: afterHoliday([1]),
    crowdNote: "Calm, except in late April and May, when Korin's Irises screen is shown and the garden irises bloom.",
    tip: "A Kengo Kuma building and a hillside garden with teahouses and stone lanterns — the garden alone is worth the ticket. Book a time online; walk-ins get in only if there is room, and pay more. Closed between exhibitions.",
    cost: 1400, pairs: ["tky-omotesando"], sources: ["nezu-muse.or.jp"] }),

  draft({ id: "tky-yoyogi-park", city: c, name: "Yoyogi Park", nameJa: "代々木公園", category: "park", lat: 35.6717, lon: 139.6949,
    station: "harajuku", walk: 5, tags: ["nature", "offbeat"], energy: 0.25, crowd: 0.5, discovery: 0.2, signature: 0.4,
    taste: 20, typical: 60, full: 120,
    crowdNote: "Sunday afternoons are the show; weekdays it is just a big park.",
    tip: "On Sundays the rockabilly dancers by the Harajuku entrance, drum circles and picnics are Tokyo at leisure. Weekend food festivals fill the event plaza across the road.",
    cost: 0, seasons: ["sakura"], pairs: ["tky-meiji-jingu"], sources: ["tokyo-park.or.jp"] }),

  draft({ id: "tky-shibuya-crossing", city: c, name: "Shibuya Crossing", nameJa: "渋谷スクランブル交差点", category: "district", lat: 35.6595, lon: 139.7005,
    station: "shibuya", walk: 1, tags: ["popculture", "nightlife"], energy: 0.1, crowd: 0.95, discovery: 0.0, signature: 0.8,
    taste: 10, typical: 30, full: 60, window: ["after 17:30"],
    crowdNote: "Crowds are the point. Drinking in the street around the station is banned every night from 18:00 to 05:00, and police manage the crowds at Halloween and New Year.",
    tip: "Look from above first, then cross with everyone. The Hachiko statue is at the station exit; the alleys up behind the crossing are better for dinner than the main drag.",
    cost: 0, pairs: ["tky-shibuya-sky"], sources: ["city.shibuya.tokyo.jp"] }),

  draft({ id: "tky-shibuya-sky", city: c, name: "Shibuya Sky", nameJa: "渋谷スカイ", category: "viewpoint", shelter: "partly", lat: 35.6584, lon: 139.7022,
    station: "shibuya", walk: 2, tags: ["popculture"], energy: 0.15, crowd: 0.8, discovery: 0.1, signature: 0.7,
    taste: 45, typical: 60, full: 90, window: ["after 17:30"], booking: "recommended", lead: 14, opens: "10:00", closes: "22:30",
    crowdNote: "Tickets go on sale online at midnight Japan time, 14 days ahead, and sunset slots go first; morning slots rarely sell out.",
    tip: "An open-air roof 229 m above the crossing. Bags go in lockers and strong wind closes the roof deck. Book the slot just before sunset and stay for the lights; tickets before 15:00 cost less, and online is cheaper than the counter.",
    cost: 3400, conflicts: ["tky-skytree"], pairs: ["tky-shibuya-crossing"], sources: ["shibuya-scramble-square.com"] }),

  draft({ id: "tky-shimokitazawa", city: c, name: "Shimokitazawa", nameJa: "下北沢", category: "district", lat: 35.6615, lon: 139.6680,
    station: "shimokitazawa", walk: 1, tags: ["shopping", "nightlife", "offbeat"], energy: 0.25, crowd: 0.5, discovery: 0.5, signature: 0.4,
    taste: 30, typical: 120, full: 180,
    crowdNote: "Busy at weekends; shops open late, so mornings are dead.",
    tip: "Vintage clothes, small live-music venues, theatres and coffee. The rail line went underground and its old route is now a long strip of shops and green space. Come after noon.",
    cost: 0, pairs: ["tky-gotokuji"], sources: ["odakyu.jp"] }),

  draft({ id: "tky-gotokuji", city: c, name: "Gotoku-ji", nameJa: "豪徳寺", category: "temple", shelter: "outdoor", lat: 35.6484, lon: 139.6474,
    station: "miyanosaka", walk: 5, tags: ["shrines", "offbeat", "popculture"], energy: 0.2, crowd: 0.4, discovery: 0.6, signature: 0.4,
    taste: 20, typical: 40, full: 60, opens: "06:00", closes: "17:00",
    crowdNote: "A steady trickle for the cats; quiet otherwise.",
    tip: "Shelves of thousands of white beckoning-cat figures, left by people whose wishes came true — the temple claims to be where the maneki-neko began. Miyanosaka on the little Setagaya Line is closest; from Shimokitazawa, take the Odakyu Line to Gotokuji station and walk fifteen minutes.",
    cost: 0, pairs: ["tky-shimokitazawa"], sources: ["gotokuji.jp"] }),

  // ---- Shinjuku
  draft({ id: "tky-shinjuku-gyoen", city: c, name: "Shinjuku Gyoen", nameJa: "新宿御苑", category: "garden", lat: 35.6852, lon: 139.7100,
    station: "shinjuku-gyoemmae", walk: 5, tags: ["nature"], energy: 0.3, crowd: 0.6, discovery: 0.2, signature: 0.6,
    taste: 30, typical: 90, full: 150, opens: "09:00", closes: "16:30", hoursVary: true, closedWeekdays: [1], closedDates: afterHoliday([1]),
    crowdNote: "Spacious all year. On the busiest cherry-blossom days entry can need a timed ticket booked online; check that spring's notice.",
    tip: "French, English and Japanese gardens in one, and alcohol is banned — the calm hanami spot. Closing time moves with the season and last entry is half an hour before it. Closed on Mondays except in the cherry-blossom and autumn-colour weeks, when it opens every day.",
    cost: 500, seasons: ["sakura", "koyo"], sources: ["env.go.jp"] }),

  // Evening-only (0035): an alley of yakitori and drinking counters that wakes up
  // after work; by day only a few lunch counters and chain shops are open. Time
  // Out Tokyo ("When to go? 8pm–early morning", timeout.com/tokyo/restaurants/
  // tokyo-alleyway-guide), read 23 Nov 2026. The association's own site
  // (shinjuku-omoide.com) lists about 60 eateries but no hours.
  draft({ id: "tky-omoide-yokocho", city: c, name: "Omoide Yokocho", nameJa: "思い出横丁", category: "street", shelter: "partly", lat: 35.6929, lon: 139.6996,
    station: "shinjuku", walk: 2, tags: ["food", "nightlife"], energy: 0.1, crowd: 0.8, discovery: 0.2, signature: 0.5,
    taste: 20, typical: 60, full: 90, window: ["after 17:30"], eveningOnly: true,
    crowdNote: "Tour groups shuffle through from seven to nine; seats free up fast.",
    tip: "Yakitori smoke in a narrow lane by the tracks at Shinjuku's west exit. It comes alive in the evening; by day only a few counters are open. Most counters seat under ten, some charge a small seat fee, and some ask you not to photograph.",
    cost: 0, pairs: ["tky-golden-gai", "tky-tocho"], sources: ["shinjuku-omoide.com"] }),

  draft({ id: "tky-golden-gai", city: c, name: "Shinjuku Golden Gai", nameJa: "新宿ゴールデン街", category: "street", shelter: "partly", lat: 35.6940, lon: 139.7046,
    station: "shinjuku", walk: 8, tags: ["nightlife", "offbeat"], energy: 0.1, crowd: 0.6, discovery: 0.3, signature: 0.5,
    taste: 30, typical: 90, full: 180, window: ["after 17:30"], eveningOnly: true, opens: "19:00", closes: "23:59",
    crowdNote: "Quiet before nine; the six alleys fill late and stay full past midnight.",
    tip: "Around 280 bars the size of a lift, each with its own crowd. Many charge a cover of ¥500–1,500 and say on the door whether visitors are welcome. Bars stay open into the small hours. Don't photograph in the alleys.",
    cost: 0, pairs: ["tky-omoide-yokocho"], sources: ["goldengai.jp"] }),

  draft({ id: "tky-tocho", city: c, name: "Tokyo Metropolitan Government Building", nameJa: "東京都庁", category: "viewpoint", shelter: "indoor", lat: 35.6896, lon: 139.6922,
    station: "tochomae", walk: 3, tags: ["popculture", "offbeat"], energy: 0.1, crowd: 0.4, discovery: 0.3, signature: 0.4,
    taste: 20, typical: 40, full: 60, opens: "09:30", closes: "22:00",
    crowdNote: "Short lift queues; worst on weekend afternoons.",
    tip: "Free observation decks 202 m up, ten minutes' walk from Shinjuku Station. On clear winter mornings Mount Fuji shows. After dark the building's own facade becomes a projection-mapping show. The South deck is the one open in the evening; each deck closes on a couple of days a month, so check the calendar.",
    cost: 0, pairs: ["tky-omoide-yokocho"], sources: ["zaimu.metro.tokyo.lg.jp"] }),

  draft({ id: "tky-nakano-broadway", city: c, name: "Nakano Broadway", nameJa: "中野ブロードウェイ", category: "shopping", lat: 35.7090, lon: 139.6656,
    station: "nakano", walk: 5, tags: ["popculture", "shopping", "offbeat"], energy: 0.2, crowd: 0.4, discovery: 0.6, signature: 0.4,
    taste: 30, typical: 90, full: 180, opens: "12:00", closes: "20:00",
    crowdNote: "The narrow corridors get busy at weekends.",
    tip: "A 1966 apartment block whose lower floors became a collectors' mall: dozens of Mandarake shops, vintage toys, watches, idol photos. Shabbier and cheaper than Akihabara. Many shops open at noon.",
    cost: 0, sources: ["nakano-broadway.com"] }),

  // ---- Chiyoda, Ginza, Tsukiji
  // The day after a holiday Monday unless that is a holiday too, so none in Golden Week (its opening rules, koukaiyouryou.pdf).
  draft({ id: "tky-imperial-east-garden", city: c, name: "Imperial Palace East Gardens", nameJa: "皇居東御苑", category: "garden", lat: 35.6870, lon: 139.7580,
    station: "otemachi", walk: 5, tags: ["history", "nature"], energy: 0.3, crowd: 0.4, discovery: 0.2, signature: 0.5,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "16:00", hoursVary: true, closedWeekdays: [1, 5], closedDates: ["2027-01-12", "2027-03-23", "2027-07-20", "2027-09-21", "2027-10-12"],
    crowdNote: "Roomy; it is big and free.",
    tip: "Free, on the site of Edo Castle's inner citadel — the great stone base of the vanished keep is still there. Usually closed Mondays and Fridays; closing time moves with the season. The palace grounds are seen only on a separate free guided walk, booked ahead or joined on the day while places last, and it doesn't go inside the buildings.",
    cost: 0, pairs: ["tky-tokyo-station"], sources: ["kunaicho.go.jp"] }),

  draft({ id: "tky-tokyo-station", city: c, name: "Tokyo Station & Marunouchi", nameJa: "東京駅 丸の内駅舎", category: "district", shelter: "partly", lat: 35.6812, lon: 139.7671,
    station: "tokyo", walk: 1, tags: ["history", "shopping"], energy: 0.15, crowd: 0.6, discovery: 0.2, signature: 0.4,
    taste: 15, typical: 45, full: 90,
    crowdNote: "Commuters at rush hour; easy the rest of the day.",
    tip: "The 1914 red-brick station, restored with its domes. The free roof garden of the KITTE building opposite has the best view of it. Underground, Ramen Street and Character Street.",
    cost: 0, pairs: ["tky-imperial-east-garden"], sources: ["tokyostationcity.com"] }),

  draft({ id: "tky-ginza", city: c, name: "Ginza", nameJa: "銀座", category: "district", shelter: "partly", lat: 35.6717, lon: 139.7649,
    station: "ginza", walk: 1, tags: ["shopping", "food"], energy: 0.25, crowd: 0.6, discovery: 0.1, signature: 0.5,
    taste: 30, typical: 90, full: 180,
    crowdNote: "Busy at weekends but well spread out.",
    tip: "On weekend afternoons Chuo-dori closes to cars and becomes a promenade. Itoya for stationery, the department-store food halls in the basements, and the free roof garden on GINZA SIX.",
    cost: 0, pairs: ["tky-kabukiza", "tky-tsukiji-outer"], sources: ["ginza.jp"] }),

  draft({ id: "tky-kabukiza", city: c, name: "Kabuki-za", nameJa: "歌舞伎座", category: "performance", lat: 35.6695, lon: 139.7678,
    station: "higashi-ginza", walk: 1, tags: ["history", "art"], energy: 0.15, crowd: 0.5, discovery: 0.3, signature: 0.6,
    taste: 60, typical: 90, full: 240, booking: "recommended", lead: 1, opens: "11:00", closes: "21:00",
    crowdNote: "Single-act seats for popular months go fast; the rest are rarely full.",
    tip: "Single-act tickets on the fourth floor let you see one act for a fraction of a full programme — the right way to try kabuki. They go on sale online at noon the day before, priced by act. English captions come on a device you rent at the theatre. Times follow the month's programme, with a few dark days between runs.",
    cost: 1500, pairs: ["tky-ginza"], sources: ["kabuki-za.co.jp"] }),

  // Many shops close on Sundays and Wednesdays (manyClosedWeekdays, 0035): "The
  // market is closed on Wednesdays, Sundays, and national holidays, so many shops
  // are closed on those days as well" (GO TOKYO, gotokyo.org/en/story/guide/
  // tsukijioutermarket), read 23 Nov 2026. The market's own calendar
  // (tsukiji.or.jp/english/calendar) follows the Tokyo Central Wholesale Market's
  // and says each shop keeps its own days. Holidays aren't in Bento's data.
  draft({ id: "tky-tsukiji-outer", city: c, name: "Tsukiji Outer Market", nameJa: "築地場外市場", category: "market", lat: 35.6654, lon: 139.7707,
    station: "tsukiji", walk: 2, tags: ["food"], energy: 0.2, crowd: 0.85, discovery: 0.1, signature: 0.7,
    taste: 30, typical: 75, full: 120, window: ["before 10:00"], opens: "09:00", closes: "14:00", manyClosedWeekdays: [0, 3],
    crowdNote: "Shoulder to shoulder from ten; by two most stalls have shut.",
    tip: "The wholesale fish market moved to Toyosu in 2018; this is the retail fringe that stayed — tamagoyaki, grilled scallops, sushi breakfasts. Eat at the stall rather than walking. Earlier hours are for trade buyers. Each shop has its own days off: many close on Sundays, holidays and Wednesdays, though about a third open on Sundays.",
    cost: 0, pairs: ["tky-tsukiji-honganji", "tky-hamarikyu"], sources: ["tsukiji.or.jp"] }),

  draft({ id: "tky-tsukiji-honganji", city: c, name: "Tsukiji Hongan-ji", nameJa: "築地本願寺", category: "temple", shelter: "indoor", lat: 35.6664, lon: 139.7724,
    station: "tsukiji", walk: 1, tags: ["shrines", "history", "offbeat"], energy: 0.1, crowd: 0.3, discovery: 0.6, signature: 0.4,
    taste: 15, typical: 30, full: 60, opens: "06:00", closes: "16:00",
    crowdNote: "Never busy.",
    tip: "A 1934 temple in the style of ancient India, with a pipe organ inside the main hall. The café on site serves a breakfast of eighteen small dishes. A minute from the outer market.",
    cost: 0, pairs: ["tky-tsukiji-outer"], sources: ["tsukijihongwanji.jp"] }),

  draft({ id: "tky-hamarikyu", city: c, name: "Hama-rikyu Gardens", nameJa: "浜離宮恩賜庭園", category: "garden", lat: 35.6600, lon: 139.7633,
    station: "shiodome", walk: 7, tags: ["nature", "history"], energy: 0.3, crowd: 0.3, discovery: 0.4, signature: 0.5,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "17:00",
    crowdNote: "Spacious; never crowded.",
    tip: "A shogun's duck-hunting garden with a seawater pond and a teahouse on an island (matcha and a sweet extra), the Shiodome towers rising behind. Some water buses from Asakusa stop here, but only to let people off, so leave on foot. Last entry 16:30.",
    cost: 300, pairs: ["tky-tsukiji-outer"], sources: ["tokyo-park.or.jp"] }),

  draft({ id: "tky-tsukishima", city: c, name: "Tsukishima Monja Street", nameJa: "月島もんじゃストリート", category: "food", lat: 35.6633, lon: 139.7826,
    station: "tsukishima", walk: 2, tags: ["food"], energy: 0.1, crowd: 0.4, discovery: 0.5, signature: 0.4,
    taste: 60, typical: 90, full: 120, window: ["after 17:30"], opens: "17:00", closes: "22:00",
    crowdNote: "Queues at the famous places on weekend evenings; plenty of others with seats.",
    tip: "Dozens of restaurants making monjayaki, Tokyo's runny cousin of okonomiyaki, cooked on the hotplate at your table and eaten off a tiny spatula. Staff will show you the first one. Some open for lunch, but many only from 17:00 on weekdays.",
    cost: 0, sources: ["monja.gr.jp"] }),

  // ---- Bay
  draft({ id: "tky-toyosu-market", city: c, name: "Toyosu Market", nameJa: "豊洲市場", category: "market", shelter: "indoor", lat: 35.6455, lon: 139.7850,
    station: "shijo-mae", walk: 1, tags: ["food", "offbeat"], energy: 0.25, crowd: 0.4, discovery: 0.4, signature: 0.5,
    taste: 30, typical: 60, full: 120, window: ["before 08:00"], opens: "05:00", closes: "17:00", closedWeekdays: [0],
    crowdNote: "The sushi counters inside queue from five in the morning; the galleries are calm.",
    tip: "The tuna auction runs from about 05:30 and is watched from glass galleries above; the close-up lower deck is by online lottery a month ahead. The restaurants and shops close well before the galleries. Closed Sundays, holidays and some Wednesdays.",
    cost: 0, pairs: ["tky-senkyaku-banrai", "tky-teamlab-planets"], sources: ["shijou.metro.tokyo.lg.jp"] }),

  draft({ id: "tky-senkyaku-banrai", city: c, name: "Toyosu Senkyaku Banrai", nameJa: "豊洲 千客万来", category: "food", lat: 35.6464, lon: 139.7835,
    station: "shijo-mae", walk: 1, tags: ["food", "onsen"], energy: 0.15, crowd: 0.6, discovery: 0.4, signature: 0.4,
    taste: 30, typical: 60, full: 180, opens: "10:00", closes: "20:00",
    crowdNote: "Busy at lunch and weekends; easy in the afternoon.",
    tip: "An Edo-style food street next to Toyosu Market, opened in 2024, with a hot-spring spa on the floors above. The free footbath looking over the bay is on the eighth floor; the rooftop one is for spa guests. Shops shut at 18:00 and most restaurants at 20:00. Prices are pitched at visitors.",
    cost: 0, pairs: ["tky-toyosu-market"], sources: ["toyosu-senkyakubanrai.jp"] }),

  draft({ id: "tky-teamlab-planets", city: c, name: "teamLab Planets", nameJa: "チームラボプラネッツ", category: "museum", lat: 35.6492, lon: 139.7898,
    station: "shin-toyosu", walk: 1, tags: ["art", "popculture"], energy: 0.3, crowd: 0.7, discovery: 0.1, signature: 0.6,
    taste: 60, typical: 90, full: 120, booking: "required", lead: 7, opens: "09:00", closes: "22:00", hoursVary: true,
    crowdNote: "Timed entry keeps it moving; weekend and holiday slots sell out.",
    tip: "You walk barefoot through knee-deep water in some rooms — wear something that rolls up above the knee. Prices and hours change by day, with a few maintenance closures; it is set to run until 2027. Pick this or Borderless, not both.",
    cost: 3800, conflicts: ["tky-teamlab-borderless"], pairs: ["tky-toyosu-market"], sources: ["teamlab.art"] }),

  draft({ id: "tky-teamlab-borderless", city: c, name: "teamLab Borderless", nameJa: "チームラボボーダレス", category: "museum", lat: 35.6605, lon: 139.7403,
    station: "kamiyacho", walk: 3, tags: ["art", "popculture"], energy: 0.3, crowd: 0.7, discovery: 0.1, signature: 0.6,
    taste: 60, typical: 120, full: 180, booking: "required", lead: 7, opens: "09:00", closes: "21:00", hoursVary: true,
    crowdNote: "Timed entry, but the popular rooms still queue inside.",
    tip: "Moved from Odaiba to Azabudai Hills in 2024. Rooms with no map that bleed into each other; plan two hours. Prices and hours change by day, with a few closed days. Pick this or Planets, not both.",
    cost: 3400, conflicts: ["tky-teamlab-planets"], sources: ["teamlab.art"] }),

  draft({ id: "tky-odaiba", city: c, name: "Odaiba waterfront", nameJa: "お台場", category: "district", shelter: "partly", lat: 35.6290, lon: 139.7752,
    station: "odaiba-kaihinkoen", walk: 3, tags: ["popculture", "nature"], energy: 0.3, crowd: 0.5, discovery: 0.2, signature: 0.4,
    taste: 30, typical: 90, full: 180, window: ["after 17:30"],
    crowdNote: "Families at weekends; quiet on weekday evenings.",
    tip: "Ride the driverless Yurikamome over the Rainbow Bridge loop, then walk the beach for the bridge and skyline at dusk. The life-size Gundam outside DiverCity left at the end of August 2026, and the big Ferris wheel and VenusFort are gone too.",
    cost: 0, sources: ["gotokyo.org"] }),

  // ---- Minato
  draft({ id: "tky-tokyo-tower", city: c, name: "Tokyo Tower", nameJa: "東京タワー", category: "viewpoint", shelter: "indoor", lat: 35.6586, lon: 139.7454,
    station: "akabanebashi", walk: 5, tags: ["popculture", "history"], energy: 0.15, crowd: 0.5, discovery: 0.05, signature: 0.5,
    taste: 30, typical: 60, full: 90, window: ["after 17:30"], opens: "09:00", closes: "23:00",
    crowdNote: "Short queues except weekend evenings.",
    tip: "Better to look at than from: the classic view is of the lit tower from Zojo-ji or Shiba Park. The Main Deck is enough; the Top Deck is a pricier booked tour.",
    cost: 1500, pairs: ["tky-zojoji"], sources: ["tokyotower.co.jp"] }),

  // The main hall 6:00 to 17:30, Ankokuden 9:00 to 17:00 (zojoji.or.jp/faq/,
  // read 31 Dec 2026). The visit is the grounds (the Tokyo Tower view, the
  // jizo garden), for which the site gives no hours: none stored.
  draft({ id: "tky-zojoji", city: c, name: "Zojo-ji", nameJa: "増上寺", category: "temple", lat: 35.6575, lon: 139.7483,
    station: "onarimon", walk: 3, tags: ["shrines", "history"], energy: 0.15, crowd: 0.4, discovery: 0.3, signature: 0.5,
    taste: 20, typical: 40, full: 60,
    crowdNote: "Calm except at New Year.",
    tip: "The Tokugawa shoguns' family temple, with Tokyo Tower rising behind the main hall — the photograph. In the garden, rows of small stone jizo in knitted red caps hold spinning pinwheels. The great main gate is under a restoration expected to last about ten years from 2025. The main hall is open 6:00 to 17:30.",
    cost: 0, pairs: ["tky-tokyo-tower"], sources: ["zojoji.or.jp"] }),

  draft({ id: "tky-mori-art", city: c, name: "Mori Art Museum", nameJa: "森美術館", category: "museum", lat: 35.6604, lon: 139.7292,
    station: "roppongi", walk: 5, tags: ["art"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.5,
    taste: 60, typical: 90, full: 150, booking: "recommended", opens: "10:00", closes: "17:00", hoursVary: true,
    crowdNote: "Weekend afternoons are busiest; weekday mornings are calm.",
    tip: "Contemporary art on the 53rd floor of Roppongi Hills; the Tokyo City View deck below is a separate or combined ticket. Timed tickets online. Open late most nights but closes early on Tuesdays, and closed between exhibitions, with a long renovation planned from September 2027 to April 2028.",
    cost: 2600, sources: ["mori.art.museum"] }),

  // ---- Akihabara and Bunkyo
  draft({ id: "tky-akihabara", city: c, name: "Akihabara", nameJa: "秋葉原", category: "district", shelter: "partly", lat: 35.6995, lon: 139.7713,
    station: "akihabara", walk: 1, tags: ["popculture", "shopping"], energy: 0.3, crowd: 0.7, discovery: 0.05, signature: 0.7,
    taste: 30, typical: 120, full: 240, opens: "11:00", closes: "20:00",
    crowdNote: "Sunday afternoons, when Chuo-dori closes to cars, are the busiest.",
    tip: "Retro games, figures, gachapon halls and maid cafés. The shops stack upward — the good ones are on the fourth floor, not at street level.",
    cost: 0, pairs: ["tky-kanda-myojin"], sources: ["keishicho.metro.tokyo.lg.jp"] }),

  draft({ id: "tky-kanda-myojin", city: c, name: "Kanda Myojin", nameJa: "神田明神", category: "shrine", lat: 35.7021, lon: 139.7679,
    station: "akihabara", walk: 8, tags: ["shrines", "popculture"], energy: 0.1, crowd: 0.3, discovery: 0.5, signature: 0.4,
    taste: 15, typical: 30, full: 45,
    crowdNote: "Quiet, except early January when Tokyo's offices come to pray for the year's business.",
    tip: "A shrine founded in 730 that sells charms to protect your electronics. Anime fans leave drawn ema plaques. Ten minutes uphill from Akihabara.",
    cost: 0, pairs: ["tky-akihabara"], sources: ["kandamyoujin.or.jp"] }),

  draft({ id: "tky-koishikawa-korakuen", city: c, name: "Koishikawa Korakuen", nameJa: "小石川後楽園", category: "garden", lat: 35.7056, lon: 139.7497,
    station: "iidabashi", walk: 8, tags: ["nature", "history"], energy: 0.25, crowd: 0.3, discovery: 0.5, signature: 0.4,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "17:00",
    crowdNote: "Calm except for autumn-colour weekends.",
    tip: "One of Tokyo's oldest daimyo gardens, begun in 1629, with a stone full-moon bridge — next door to Tokyo Dome, so a rollercoaster sometimes screams over the trees. Last entry 16:30.",
    cost: 300, seasons: ["koyo"], pairs: ["tky-kagurazaka"], sources: ["tokyo-park.or.jp"] }),

  draft({ id: "tky-kagurazaka", city: c, name: "Kagurazaka", nameJa: "神楽坂", category: "district", lat: 35.7022, lon: 139.7405,
    station: "iidabashi", walk: 3, tags: ["food", "history", "offbeat"], energy: 0.2, crowd: 0.3, discovery: 0.6, signature: 0.4,
    taste: 30, typical: 75, full: 150, window: ["after 17:30"],
    crowdNote: "Local diners, not tour groups.",
    tip: "A slope of bistros and izakaya with stone-paved alleys of old geisha houses running off it — a little Kyoto at a fraction of the crowd. Best for dinner.",
    cost: 0, pairs: ["tky-koishikawa-korakuen"], sources: ["gotokyo.org"] }),

  // ---- West Tokyo
  draft({ id: "tky-ghibli", city: c, name: "Ghibli Museum", nameJa: "三鷹の森ジブリ美術館", category: "museum", lat: 35.6962, lon: 139.5704,
    station: "mitaka", walk: 15, tags: ["art", "popculture"], energy: 0.25, crowd: 0.6, discovery: 0.2, signature: 0.7,
    taste: 60, typical: 120, full: 180, booking: "required", opens: "10:00", closes: "18:00", closedWeekdays: [2],
    crowdNote: "Timed entry; inside it is busy but never a queue.",
    tip: "Tickets only in advance for a set entry time, released at 10:00 Japan time on the 10th of the month before and gone fast; none at the door. Also closed for maintenance a few weeks a year. No photos inside. Walk through Inokashira Park from Kichijoji to get there.",
    cost: 1000, sources: ["ghibli-museum.jp"] }),

  draft({ id: "tky-harry-potter", city: c, name: "Warner Bros. Studio Tour Tokyo", nameJa: "ワーナー ブラザース スタジオツアー東京", category: "museum", lat: 35.7434, lon: 139.6487,
    station: "toshimaen", walk: 2, tags: ["popculture"], energy: 0.4, crowd: 0.6, discovery: 0.2, signature: 0.5,
    taste: 180, typical: 240, full: 300, booking: "required", lead: 14, opens: "08:30", closes: "22:00", hoursVary: true,
    crowdNote: "Timed entry; the Great Hall and Diagon Alley are busiest mid-morning.",
    tip: "The Making of Harry Potter: sets, costumes and props on the old Toshimaen site. Timed tickets online only, priced by date; allow four hours. Fans love it; for everyone else the day is better spent elsewhere.",
    cost: 6300, sources: ["wbstudiotour.jp"] }),

  draft({ id: "tky-takao", city: c, name: "Mount Takao", nameJa: "高尾山", category: "hike", lat: 35.6323, lon: 139.2700,
    station: "takaosanguchi", walk: 5, tags: ["nature", "shrines"], energy: 0.6, crowd: 0.7, discovery: 0.3, signature: 0.5, physical: 0.55,
    taste: 120, typical: 240, full: 360, window: ["before 09:00"],
    crowdNote: "November weekends are among the busiest trails in the world. Weekdays are pleasant.",
    tip: "Fifty minutes from Shinjuku on the Keio line. A cable car or chairlift takes you halfway, then Yakuo-in temple and the summit, with Fuji on clear winter days. Trail 1 is paved; the others are real paths.",
    cost: 0, skipIf: ["limited_mobility"], seasons: ["koyo"], sources: ["takaotozan.co.jp"] }),
  // Added 7 Nov 2026 from Codex's list of missing places: drafted by Gemini (agy) from the official sites, every fact rechecked there.
  draft({ id: "tky-nature-science-museum", city: c, name: "National Museum of Nature and Science", nameJa: "国立科学博物館", category: "museum", lat: 35.7159, lon: 139.7765,
    station: "ueno", walk: 5, tags: ["nature", "history"], energy: 0.4, crowd: 0.5, discovery: 0.3, signature: 0.4,
    taste: 60, typical: 120, full: 240, opens: "09:00", closes: "17:00", closedWeekdays: [1], closedDates: afterHoliday([1]),
    crowdNote: "Weekends and school holidays fill with families; weekday mornings are much quieter.",
    tip: "Japan's natural history in two buildings: the Japan Gallery, then the Global Gallery for the dinosaur skeletons. The Global Gallery's third basement floor is closed for renovation from 8 September 2026. A good rainy-day pair with the Tokyo National Museum.",
    cost: 630, pairs: ["tky-ueno-park", "tky-national-museum"], sources: ["kahaku.go.jp"] }),

  // Closed 28 December to 1 January every year, and the whole museum 22 February
  // to 19 March 2027 for building work; its collection galleries shut from 12
  // January, while its special exhibition stays open to 21 February
  // (nmwa.go.jp/jp/visit/ and its calendar, read 30 December 2026). The
  // collection's own closure is a part closure, 12 January to 19 March 2027
  // as published (常設展は長期休室, 2027年1月12日～3月19日（予定）, visit page,
  // read again 30 December 2026); the full closure wins from 22 February. The
  // dates are marked provisional (予定): look again in early January 2027.
  draft({ id: "tky-western-art-museum", city: c, name: "National Museum of Western Art", nameJa: "国立西洋美術館", category: "museum", lat: 35.7154, lon: 139.7758,
    station: "ueno", walk: 1, tags: ["art"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.4,
    taste: 45, typical: 90, full: 150, opens: "09:30", closes: "17:30", closedWeekdays: [1], closedDates: [...afterHoliday([1]), ...datesFrom("2027-02-22", "2027-03-19")], closedYearly: ["12-28..01-01"],
    crowdNote: "The permanent collection is calm; a big special exhibition brings queues at the forecourt ticket booths.",
    tip: "Rodin bronzes in the forecourt, then the Matsukata Collection of French painting inside Le Corbusier's only building in Japan, a World Heritage site. Open until 20:00 on Fridays and Saturdays. The permanent collection is closed from 12 January to 19 March 2027.",
    cost: 500, partClosures: [{ part: "permanent collection", dates: datesFrom("2027-01-12", "2027-03-19") }],
    pairs: ["tky-ueno-park", "tky-national-museum"], sources: ["nmwa.go.jp"] }),

  draft({ id: "tky-national-art-center", city: c, name: "The National Art Center, Tokyo", nameJa: "国立新美術館", category: "museum", lat: 35.6650, lon: 139.7265,
    station: "nogizaka", walk: 1, tags: ["art"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.3,
    taste: 30, typical: 90, full: 150, opens: "10:00", closes: "18:00", closedWeekdays: [2], closedDates: afterHoliday([2]),
    crowdNote: "The glass atrium never feels full; a blockbuster exhibition brings queues on weekend afternoons.",
    tip: "No collection of its own, only changing exhibitions, each with its own ticket. The building is free to walk into: Kisho Kurokawa's rippling glass front, with cafes on top of the giant inverted cones. Open until 20:00 on Fridays and Saturdays during its own exhibitions.",
    cost: 0, pairs: ["tky-mori-art"], sources: ["nact.jp"] }),

  draft({ id: "tky-sengakuji", city: c, name: "Sengaku-ji", nameJa: "泉岳寺", category: "temple", lat: 35.6380, lon: 139.7367,
    station: "sengakuji", walk: 3, tags: ["history", "shrines"], energy: 0.2, crowd: 0.2, discovery: 0.6, signature: 0.3,
    taste: 20, typical: 45, full: 75, opens: "07:00", closes: "16:00",
    crowdNote: "Quiet most days; busy on 14 December, when the Gishi-sai festival marks the forty-seven ronin.",
    tip: "The graves of the forty-seven ronin and their lord are at the back; the temple asks for a ¥500 offering of incense there. The grounds are free. The memorial hall and wooden statue museum share a ¥500 ticket and are open 9:00 to 15:30.",
    cost: 0, sources: ["sengakuji.or.jp"] }),

  draft({ id: "tky-jimbocho", city: c, name: "Jimbocho Book Town", nameJa: "神田神保町古書店街", category: "street", shelter: "partly", lat: 35.6958, lon: 139.7581,
    station: "jimbocho", walk: 1, tags: ["shopping", "history", "offbeat"], energy: 0.3, crowd: 0.3, discovery: 0.6, signature: 0.2,
    taste: 30, typical: 90, full: 180,
    crowdNote: "Busy pavements on Saturday afternoons and during the autumn book festival; inside, the shops stay quiet.",
    tip: "Secondhand and antiquarian bookshops around the Jimbocho crossing, many with old maps, prints and art books. Browse the cheap racks outside, then sit in one of the old coffee houses on the side streets.",
    cost: 0, sources: ["jimbou.info"] }),

  draft({ id: "tky-inokashira-park", city: c, name: "Inokashira Park", nameJa: "井の頭恩賜公園", category: "park", lat: 35.7000, lon: 139.5730,
    station: "kichijoji", walk: 5, tags: ["nature"], energy: 0.3, crowd: 0.5, discovery: 0.4, signature: 0.3,
    taste: 30, typical: 75, full: 150,
    crowdNote: "Weekend afternoons bring families and buskers; cherry-blossom weekends are packed. Weekday mornings are calm.",
    tip: "A long pond under old trees, five minutes from Kichijoji. Walk the loop, or hire a rowing boat from the pier. The south edge of the park is the walk to the Ghibli Museum, so it fills the time around a Ghibli ticket.",
    cost: 0, seasons: ["sakura", "koyo"], pairs: ["tky-ghibli"], sources: ["tokyo-park.or.jp"] }),
];
