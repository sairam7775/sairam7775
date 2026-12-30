/** What was typed stays when a save never reaches Bento, or its answer is lost. */
import { redirect } from "next/navigation";
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { sendBooking } from "./send-booking";

const form = new FormData();

describe("sendBooking", () => {
  it("passes the answer on", async () => {
    expect(await sendBooking(async () => ({ error: "No name" }), null, form)).toEqual({ error: "No name" });
  });

  it("answers in place when the request failed: offline, signed out, or a crash", async () => {
    const lost = async () => { throw new TypeError("Failed to fetch"); };
    expect(await sendBooking(lost, null, form)).toEqual({ error: copy.vault.errors.saveUnknown });
  });

  it("lets a finished save move on: its redirect is not a failure", async () => {
    const saved = async () => redirect("/trips/t1/vault?saved=1");
    await expect(sendBooking(saved, null, form)).rejects.toMatchObject({ digest: expect.stringContaining("/trips/t1/vault?saved=1") });
  });
});
