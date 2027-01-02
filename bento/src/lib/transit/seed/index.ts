/** Every hand-seeded transit network, in export order. A new network is a
 *  new file in this folder, registered here: the exporter, the CLI and the
 *  seed tests all read this list, so a file left out of it is never
 *  exported and never tested. */
import type { Edge, Station } from "../types";
import * as fuji from "./fuji";
import * as kawagoe from "./kawagoe";
import * as kusatsu from "./kusatsu";
import * as hakone from "./hakone";
import * as kanagawa from "./kanagawa";
import * as kanazawa from "./kanazawa";
import * as kansaiSanyo from "./kansai-sanyo";
import * as shirakawaGo from "./shirakawa-go";
import * as kobe from "./kobe";
import * as fukuoka from "./fukuoka";
import * as dazaifu from "./dazaifu";
import * as nagasaki from "./nagasaki";
import * as kumamoto from "./kumamoto";
import * as kagoshima from "./kagoshima";
import * as okayama from "./okayama";
import * as kurashiki from "./kurashiki";
import * as naoshima from "./naoshima";
import * as takamatsu from "./takamatsu";
import * as matsuyama from "./matsuyama";
import * as onomichi from "./onomichi";
import * as sendai from "./sendai";
import * as matsushima from "./matsushima";
import * as hiraizumi from "./hiraizumi";
import * as aomori from "./aomori";
import * as hakodate from "./hakodate";
import * as sapporo from "./sapporo";
import * as otaru from "./otaru";
import * as noboribetsu from "./noboribetsu";
import * as lakeToya from "./lake-toya";
import * as asahikawaFurano from "./asahikawa-furano";
import * as naha from "./naha";
import * as yaeyama from "./yaeyama";
import * as okinawaNorth from "./okinawa-north";
import * as kerama from "./kerama";
import * as miyako from "./miyako";
import * as okinawaFlights from "./okinawa-flights";
import * as kakunodate from "./kakunodate";
import * as matsumoto from "./matsumoto";
import * as kinosaki from "./kinosaki";
import * as uji from "./uji";
import * as hikone from "./hikone";
import * as inuyama from "./inuyama";
import * as nagoya from "./nagoya";
import * as ise from "./ise";
import * as nagano from "./nagano";
import * as kamikochi from "./kamikochi";
import * as kisoValley from "./kiso-valley";
import * as narai from "./narai";
import * as toyama from "./toyama";
import * as tateyama from "./tateyama";
import * as izu from "./izu";
import * as yudanaka from "./yudanaka";
import * as beppuYufuin from "./beppu-yufuin";
import * as koyasan from "./koyasan";
import * as nikko from "./nikko";
import * as takayama from "./takayama";
import * as tokyo from "./tokyo";

export interface TransitNetwork {
  /** The seed's file name in this folder. */
  file: string;
  /** How the generated SQL's header names it. */
  label: string;
  stations: Station[];
  edges: Edge[];
}

export const networks: TransitNetwork[] = [
  { file: "kansai-sanyo.ts", label: "the Kansai–Sanyo corridor", stations: kansaiSanyo.stations, edges: kansaiSanyo.edges },
  { file: "tokyo.ts", label: "Tokyo", stations: tokyo.stations, edges: tokyo.edges },
  { file: "kanagawa.ts", label: "Kanagawa (Yokohama and Kamakura)", stations: kanagawa.stations, edges: kanagawa.edges },
  { file: "hakone.ts", label: "Hakone", stations: hakone.stations, edges: hakone.edges },
  { file: "nikko.ts", label: "Nikko", stations: nikko.stations, edges: nikko.edges },
  { file: "fuji.ts", label: "Mount Fuji (Kawaguchiko)", stations: fuji.stations, edges: fuji.edges },
  { file: "kawagoe.ts", label: "Kawagoe", stations: kawagoe.stations, edges: kawagoe.edges },
  { file: "kusatsu.ts", label: "Kusatsu Onsen", stations: kusatsu.stations, edges: kusatsu.edges },
  { file: "kanazawa.ts", label: "Kanazawa", stations: kanazawa.stations, edges: kanazawa.edges },
  { file: "shirakawa-go.ts", label: "Shirakawa-go", stations: shirakawaGo.stations, edges: shirakawaGo.edges },
  { file: "koyasan.ts", label: "Koyasan", stations: koyasan.stations, edges: koyasan.edges },
  { file: "takayama.ts", label: "Takayama", stations: takayama.stations, edges: takayama.edges },
  { file: "kobe.ts", label: "Kobe", stations: kobe.stations, edges: kobe.edges },
  { file: "fukuoka.ts", label: "Fukuoka", stations: fukuoka.stations, edges: fukuoka.edges },
  { file: "dazaifu.ts", label: "Dazaifu", stations: dazaifu.stations, edges: dazaifu.edges },
  { file: "nagasaki.ts", label: "Nagasaki", stations: nagasaki.stations, edges: nagasaki.edges },
  { file: "kumamoto.ts", label: "Kumamoto", stations: kumamoto.stations, edges: kumamoto.edges },
  { file: "kagoshima.ts", label: "Kagoshima", stations: kagoshima.stations, edges: kagoshima.edges },
  { file: "okayama.ts", label: "Okayama", stations: okayama.stations, edges: okayama.edges },
  { file: "kurashiki.ts", label: "Kurashiki", stations: kurashiki.stations, edges: kurashiki.edges },
  { file: "naoshima.ts", label: "Naoshima", stations: naoshima.stations, edges: naoshima.edges },
  { file: "takamatsu.ts", label: "Takamatsu", stations: takamatsu.stations, edges: takamatsu.edges },
  { file: "matsuyama.ts", label: "Matsuyama", stations: matsuyama.stations, edges: matsuyama.edges },
  { file: "onomichi.ts", label: "Onomichi", stations: onomichi.stations, edges: onomichi.edges },
  { file: "sendai.ts", label: "Sendai", stations: sendai.stations, edges: sendai.edges },
  { file: "matsushima.ts", label: "Matsushima", stations: matsushima.stations, edges: matsushima.edges },
  { file: "hiraizumi.ts", label: "Hiraizumi", stations: hiraizumi.stations, edges: hiraizumi.edges },
  { file: "aomori.ts", label: "Aomori", stations: aomori.stations, edges: aomori.edges },
  { file: "hakodate.ts", label: "Hakodate", stations: hakodate.stations, edges: hakodate.edges },
  { file: "kakunodate.ts", label: "Kakunodate", stations: kakunodate.stations, edges: kakunodate.edges },
  { file: "matsumoto.ts", label: "Matsumoto", stations: matsumoto.stations, edges: matsumoto.edges },
  { file: "kinosaki.ts", label: "Kinosaki Onsen", stations: kinosaki.stations, edges: kinosaki.edges },
  { file: "uji.ts", label: "Uji", stations: uji.stations, edges: uji.edges },
  { file: "hikone.ts", label: "Hikone", stations: hikone.stations, edges: hikone.edges },
  { file: "inuyama.ts", label: "Inuyama", stations: inuyama.stations, edges: inuyama.edges },
  { file: "nagoya.ts", label: "Nagoya", stations: nagoya.stations, edges: nagoya.edges },
  { file: "ise.ts", label: "Ise", stations: ise.stations, edges: ise.edges },
  { file: "nagano.ts", label: "Nagano", stations: nagano.stations, edges: nagano.edges },
  { file: "kamikochi.ts", label: "Kamikochi", stations: kamikochi.stations, edges: kamikochi.edges },
  { file: "kiso-valley.ts", label: "Kiso Valley", stations: kisoValley.stations, edges: kisoValley.edges },
  { file: "narai.ts", label: "Narai", stations: narai.stations, edges: narai.edges },
  { file: "toyama.ts", label: "Toyama", stations: toyama.stations, edges: toyama.edges },
  { file: "tateyama.ts", label: "Tateyama Kurobe Alpine Route", stations: tateyama.stations, edges: tateyama.edges },
  { file: "izu.ts", label: "Izu Peninsula", stations: izu.stations, edges: izu.edges },
  { file: "yudanaka.ts", label: "Yudanaka", stations: yudanaka.stations, edges: yudanaka.edges },
  { file: "beppu-yufuin.ts", label: "Beppu and Yufuin", stations: beppuYufuin.stations, edges: beppuYufuin.edges },
  { file: "sapporo.ts", label: "Sapporo", stations: sapporo.stations, edges: sapporo.edges },
  { file: "otaru.ts", label: "Otaru", stations: otaru.stations, edges: otaru.edges },
  { file: "noboribetsu.ts", label: "Noboribetsu", stations: noboribetsu.stations, edges: noboribetsu.edges },
  { file: "lake-toya.ts", label: "Lake Toya", stations: lakeToya.stations, edges: lakeToya.edges },
  { file: "asahikawa-furano.ts", label: "Asahikawa, Biei and Furano", stations: asahikawaFurano.stations, edges: asahikawaFurano.edges },
  { file: "naha.ts", label: "Naha (Yui Rail)", stations: naha.stations, edges: naha.edges },
  { file: "yaeyama.ts", label: "Ishigaki and Taketomi", stations: yaeyama.stations, edges: yaeyama.edges },
  { file: "okinawa-north.ts", label: "Motobu (Yanbaru Express)", stations: okinawaNorth.stations, edges: okinawaNorth.edges },
  { file: "kerama.ts", label: "Kerama Islands (Zamami and Tokashiki)", stations: kerama.stations, edges: kerama.edges },
  { file: "miyako.ts", label: "Miyakojima", stations: miyako.stations, edges: miyako.edges },
  { file: "okinawa-flights.ts", label: "Flights to Okinawa", stations: okinawaFlights.stations, edges: okinawaFlights.edges },
];

/** Every station of every network. Edges cross networks (Tokyo's
 *  Shinkansen ends at Kansai stations), so build graphs from all of them. */
export const stations: Station[] = networks.flatMap((n) => n.stations);
export const edges: Edge[] = networks.flatMap((n) => n.edges);
