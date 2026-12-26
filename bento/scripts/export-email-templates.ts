/** Writes the two emails Supabase sends to supabase/templates/, ready to
 *  paste into Authentication → Emails. With a folder as its argument it also
 *  writes the welcome there, to look at.
 *
 *    npx tsx scripts/export-email-templates.ts [preview folder] */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { confirmTemplate, resetTemplate, welcomeEmail } from "../src/lib/email/emails";

mkdirSync("supabase/templates", { recursive: true });
writeFileSync("supabase/templates/confirm-sign-up.html", confirmTemplate());
writeFileSync("supabase/templates/reset-password.html", resetTemplate());

const preview = process.argv[2];
if (preview) {
  const welcome = welcomeEmail("https://bentoman.app");
  mkdirSync(preview, { recursive: true });
  writeFileSync(join(preview, "welcome.html"), welcome.html);
  writeFileSync(join(preview, "welcome.txt"), welcome.text);
}
