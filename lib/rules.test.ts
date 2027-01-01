import test from "node:test";
import assert from "node:assert/strict";
import { buildMessage, campaignProblem, hasKeyword, pickCampaign, readKeywords } from "./rules.ts";

test("finds the word whatever the capitals, emojis or punctuation", () => {
   for (const comment of ["GRXND", "grxnd!! 🔥", "can i get Grxnd pls", "#grxnd"]) assert.ok(hasKeyword(comment, ["grxnd"]), comment);
   for (const comment of ["happy", "grxnds", ""]) assert.ok(!hasKeyword(comment, ["app", "grxnd"]), comment);
});

test("reads words and phrases, without repeats", () => {
   assert.deepEqual(readKeywords("GRXND, Study App,, grxnd "), ["grxnd", "study app"]);
});

test("a campaign for that post wins over one for all posts", () => {
   const all = { mediaId: null, keywords: ["grxnd"] }, one = { mediaId: "1", keywords: ["grxnd"] };
   assert.equal(pickCampaign([all, one], "1", "grxnd"), one);
   assert.equal(pickCampaign([all, one], "2", "grxnd"), all);
   assert.equal(pickCampaign([all, one], "2", "nice"), undefined);
});

test("puts the link in, or adds it", () => {
   assert.equal(buildMessage("Here: {link}!", "L"), "Here: L!");
   assert.equal(buildMessage("Hi", "L"), "Hi\nL");
   assert.equal(buildMessage("Get it: https://www.grxnd.app/download", "L"), "Get it: https://www.grxnd.app/download");
});

test("refuses a form with no word, or a message that's too long", () => {
   const form = { keywords: "grxnd", mediaId: "", mediaLabel: "", message: "Hi", publicReply: "" };
   assert.equal(campaignProblem(form), null);
   assert.ok(campaignProblem({ ...form, keywords: "🔥" }));
   assert.ok(campaignProblem({ ...form, message: "é".repeat(500) }));
});
