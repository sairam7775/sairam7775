/** Every city's drafted places, in export order. A new city is a new file
 *  in this folder, registered here: the exporter and the seed tests read
 *  this list, so a file left out of it is never exported and never
 *  tested. (The eval's MemoryStore loads the corridor files on its own, on
 *  purpose.) */
import type { PlaceSeed } from "./types";
import { hakone } from "./hakone";
import { himeji } from "./himeji";
import { hiroshima } from "./hiroshima";
import { kamakura } from "./kamakura";
import { kanazawa } from "./kanazawa";
import { kawaguchiko } from "./kawaguchiko";
import { kobe } from "./kobe";
import { fukuoka } from "./fukuoka";
import { dazaifu } from "./dazaifu";
import { nagasaki } from "./nagasaki";
import { kumamoto } from "./kumamoto";
import { kagoshima } from "./kagoshima";
import { okayama } from "./okayama";
import { kurashiki } from "./kurashiki";
import { naoshima } from "./naoshima";
import { takamatsu } from "./takamatsu";
import { matsuyama } from "./matsuyama";
import { onomichi } from "./onomichi";
import { sendai } from "./sendai";
import { matsushima } from "./matsushima";
import { hiraizumi } from "./hiraizumi";
import { aomori } from "./aomori";
import { hakodate } from "./hakodate";
import { sapporo } from "./sapporo";
import { otaru } from "./otaru";
import { noboribetsu } from "./noboribetsu";
import { lakeToya } from "./lake-toya";
import { asahikawa } from "./asahikawa";
import { biei } from "./biei";
import { naha } from "./naha";
import { motobu } from "./motobu";
import { ishigaki } from "./ishigaki";
import { miyakojima } from "./miyakojima";
import { taketomi } from "./taketomi";
import { furano } from "./furano";
import { kakunodate } from "./kakunodate";
import { matsumoto } from "./matsumoto";
import { kinosaki } from "./kinosaki";
import { uji } from "./uji";
import { hikone } from "./hikone";
import { inuyama } from "./inuyama";
import { nagano } from "./nagano";
import { beppuYufuin } from "./beppu-yufuin";
import { koyasan } from "./koyasan";
import { kyoto } from "./kyoto";
import { miyajima } from "./miyajima";
import { nara } from "./nara";
import { shirakawaGo } from "./shirakawa-go";
import { nikko } from "./nikko";
import { osaka } from "./osaka";
import { takayama } from "./takayama";
import { tokyo } from "./tokyo";
import { yokohama } from "./yokohama";

export const placeSeeds: { file: string; places: PlaceSeed[] }[] = [
  { file: "kyoto.ts", places: kyoto },
  { file: "osaka.ts", places: osaka },
  { file: "nara.ts", places: nara },
  { file: "hiroshima.ts", places: hiroshima },
  { file: "miyajima.ts", places: miyajima },
  { file: "himeji.ts", places: himeji },
  { file: "tokyo.ts", places: tokyo },
  { file: "yokohama.ts", places: yokohama },
  { file: "kamakura.ts", places: kamakura },
  { file: "hakone.ts", places: hakone },
  { file: "nikko.ts", places: nikko },
  { file: "kawaguchiko.ts", places: kawaguchiko },
  { file: "kanazawa.ts", places: kanazawa },
  { file: "shirakawa-go.ts", places: shirakawaGo },
  { file: "koyasan.ts", places: koyasan },
  { file: "takayama.ts", places: takayama },
  { file: "kobe.ts", places: kobe },
  { file: "fukuoka.ts", places: fukuoka },
  { file: "dazaifu.ts", places: dazaifu },
  { file: "nagasaki.ts", places: nagasaki },
  { file: "kumamoto.ts", places: kumamoto },
  { file: "kagoshima.ts", places: kagoshima },
  { file: "okayama.ts", places: okayama },
  { file: "kurashiki.ts", places: kurashiki },
  { file: "naoshima.ts", places: naoshima },
  { file: "takamatsu.ts", places: takamatsu },
  { file: "matsuyama.ts", places: matsuyama },
  { file: "onomichi.ts", places: onomichi },
  { file: "sendai.ts", places: sendai },
  { file: "matsushima.ts", places: matsushima },
  { file: "hiraizumi.ts", places: hiraizumi },
  { file: "aomori.ts", places: aomori },
  { file: "hakodate.ts", places: hakodate },
  { file: "sapporo.ts", places: sapporo },
  { file: "otaru.ts", places: otaru },
  { file: "noboribetsu.ts", places: noboribetsu },
  { file: "lake-toya.ts", places: lakeToya },
  { file: "asahikawa.ts", places: asahikawa },
  { file: "biei.ts", places: biei },
  { file: "naha.ts", places: naha },
  { file: "motobu.ts", places: motobu },
  { file: "ishigaki.ts", places: ishigaki },
  { file: "taketomi.ts", places: taketomi },
  { file: "miyakojima.ts", places: miyakojima },
  { file: "furano.ts", places: furano },
  { file: "kakunodate.ts", places: kakunodate },
  { file: "matsumoto.ts", places: matsumoto },
  { file: "kinosaki.ts", places: kinosaki },
  { file: "uji.ts", places: uji },
  { file: "hikone.ts", places: hikone },
  { file: "inuyama.ts", places: inuyama },
  { file: "nagano.ts", places: nagano },
  { file: "beppu-yufuin.ts", places: beppuYufuin },
];

export const allPlaces: PlaceSeed[] = placeSeeds.flatMap((s) => s.places);
