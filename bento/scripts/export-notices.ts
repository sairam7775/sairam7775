/** Writes public/third-party-notices.txt, the licences of the open source
 *  packages in what Bento serves. Run it after changing a package:
 *
 *    npm run notices */
import { readFileSync, writeFileSync } from "node:fs";
import { NOTICES_FILE, buildNotices, licenceProblems, type Lock } from "../src/lib/oss/notices";

const lock = JSON.parse(readFileSync("package-lock.json", "utf8")) as Lock;
const problems = licenceProblems(lock);
if (problems.length) {
  console.error(`Licences to look at first:\n${problems.join("\n")}`);
  process.exit(1);
}
writeFileSync(NOTICES_FILE, buildNotices(process.cwd(), lock));
