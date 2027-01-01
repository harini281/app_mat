import { expect, test, type Browser, type Page } from "@playwright/test";
import postgres from "postgres";
import sharp from "sharp";
import { notifySignature } from "../../src/lib/payhere";

const sql = postgres(process.env.DATABASE_URL!, { max: 2, prepare: false }), run = String(Date.now()).slice(-7), PW = "Journey-pass-1";
const fresh = async (b: Browser) => (await b.newContext()).newPage();
let bride: Page, groom: Page, admin: Page;
const code = async (p: Page) => { await p.waitForTimeout(600); // the production build shows the development code only after asking for a new one
  await sql`delete from rate_limits where key like 'otp-wait%'`; await p.getByRole("button", { name: "Send a new code" }).click(); return (await p.locator("strong.num").textContent())!; };
const photo = (c: string) => sharp({ create: { width: 900, height: 1200, channels: 3, background: c } }).composite([{ input: Buffer.from('<svg width="900" height="1200"><circle cx="450" cy="450" r="220" fill="#e8c3a5"/></svg>') }]).jpeg().withExif({ IFD0: { Copyright: "secret-location" } }).toBuffer();

async function join(p: Page, name: string, n: string, gender: "male" | "female", entry: string) {
  await p.goto(entry); await p.getByRole("link", { name: "Create your profile" }).first().click();
  await p.getByRole("button", { name: "Continue" }).click(); await expect(p.getByText("Enter your full name")).toBeVisible(); // validation shows
  await p.getByLabel("Full name").fill(name); await p.getByLabel("Email", { exact: true }).fill(`${n}${run}@example.com`); await p.getByLabel("Mobile number").fill(`07${n === "bride" ? 1 : 2}${run}`);
  await p.getByLabel("Password", { exact: true }).fill(PW); await p.getByLabel(/updates on WhatsApp/).check(); await p.getByLabel(/18 or older/).check(); await p.getByRole("button", { name: "Continue" }).click();
  await expect(p.getByRole("heading", { name: "Confirm your number" })).toBeVisible(); await p.getByLabel("6 digit code").fill("000000"); await p.getByRole("button", { name: "Confirm number" }).click(); await expect(p.getByText(/wrong or has expired/)).toBeVisible();
  await p.goto("/dashboard"); await expect(p).toHaveURL(/verify/); // unverified accounts cannot get in
  await p.getByLabel("6 digit code").fill(await code(p)); await p.getByRole("button", { name: "Confirm number" }).click(); await expect(p.getByRole("heading", { name: "Confirm your email" })).toBeVisible();
  await p.getByLabel("6 digit code").fill(await code(p)); await p.getByRole("button", { name: "Confirm email" }).click(); await expect(p).toHaveURL(/onboarding\/personal/);
  // Under 18 is refused, then a draft is saved and picked up again.
  await p.getByLabel("Gender").selectOption(gender); await p.getByLabel("Date of birth").fill("2015-01-01"); await p.getByRole("button", { name: "Save draft" }).click(); await expect(p.getByText("You must be 18 or older to join")).toBeVisible();
  await p.getByLabel("Date of birth").fill(gender === "male" ? "1996-05-04" : "1999-05-04"); await expect(p.getByText(/^Age \d\d$/)).toBeVisible(); await p.getByRole("button", { name: "Save draft" }).click(); await expect(p.getByText("Draft saved")).toBeVisible();
  await p.goto("/onboarding/personal"); await expect(p.getByLabel("Gender")).toHaveValue(gender);
  await p.getByLabel("Height").selectOption(gender === "male" ? "178" : "162"); await p.getByLabel("Marital status").selectOption("Never married"); await p.getByLabel("Religion").selectOption("Hindu"); await p.getByLabel("Mother tongue").selectOption("Tamil"); await p.getByLabel("Nationality").fill("Sri Lankan"); await p.getByLabel("Country you live in").selectOption("Sri Lanka"); await p.getByLabel("City or town").fill("Kandy");
  await p.getByLabel("About you").fill("Call 0771234567"); await p.getByRole("button", { name: "Save and continue" }).click(); await expect(p.getByText(/Leave out phone numbers/).last()).toBeVisible();
  await p.getByLabel("About you").fill("I like quiet evenings and big family lunches."); await p.getByRole("button", { name: "Save and continue" }).click();
  await p.getByLabel("Highest qualification").selectOption("Bachelor's degree"); await p.getByLabel("Field of work").selectOption("Engineering"); await p.getByLabel("Monthly income").fill("250000"); await p.getByRole("button", { name: "Save and continue" }).click();
  await p.getByLabel("Number of siblings").fill("2"); await p.getByLabel("Family type").selectOption("Nuclear family"); await p.getByRole("button", { name: "Save and continue" }).click();
  await p.getByLabel("Food preference").selectOption("Vegetarian"); await p.getByText("Tamil", { exact: true }).click(); await p.getByText("Family comes first", { exact: true }).click(); await p.getByRole("button", { name: "Save and continue" }).click();
  await p.getByLabel("Youngest age").selectOption("22"); await p.getByLabel("Oldest age").selectOption("35"); await p.getByText("Hindu", { exact: true }).click(); await p.getByText("Kandy", { exact: true }).click(); await p.getByRole("button", { name: "Save and continue" }).click(); await expect(p).toHaveURL(/photos/);
  await p.getByLabel("Choose a photo").setInputFiles({ name: "x.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a photo") }); await expect(p.getByText(/could not be opened/)).toBeVisible();
  await p.getByLabel("Choose a photo").setInputFiles({ name: "me.jpg", mimeType: "image/jpeg", buffer: await photo(gender === "male" ? "#2c4a6b" : "#8a2a48") }); await p.waitForTimeout(700); await p.getByRole("button", { name: "Save photo", exact: true }).click(); await expect(p.getByText("Profile photo", { exact: true })).toBeVisible();
  await p.getByRole("link", { name: "Continue to review" }).click(); await p.getByRole("button", { name: "Send for review" }).click(); await expect(p.getByText(/We need your agreement/)).toBeVisible();
  await p.getByLabel(/I agree that approved/).check(); await p.getByLabel(/Everything here is true/).check(); await p.getByRole("button", { name: "Send for review" }).click(); await expect(p.getByText("Your profile is with our team")).toBeVisible();
}
test.describe.configure({ mode: "serial" });
test.beforeAll(async ({ browser }) => { await sql`delete from rate_limits`; [bride, groom, admin] = [await fresh(browser), await fresh(browser), await fresh(browser)]; for (const p of [bride, groom, admin]) p.on("pageerror", (e) => { throw e; }); });
test.afterAll(async () => { await sql.end(); });

test("register from Facebook and WhatsApp campaigns, verify, fill every step, upload, submit", async () => {
  test.setTimeout(240_000);
  await join(bride, "Bride Tester", "bride", "female", "/join/facebook?c=avurudu&ref=FB77"); await join(groom, "Groom Tester", "groom", "male", "/join/whatsapp?c=status-post");
  const r = await sql`select s.source, s.campaign, s.referral_id from social_registrations s join users u on u.id = s.user_id where u.email like ${"%" + run + "@example.com"} order by u.created_at`;
  expect(r.map((x) => ({ ...x }))).toEqual([{ source: "facebook", campaign: "avurudu", referral_id: "FB77" }, { source: "whatsapp", campaign: "status-post", referral_id: null }]);
});
test("an unapproved member cannot browse, and a stranger cannot reach private pages or photos", async ({ browser, request }) => {
  await bride.goto("/dashboard/matches"); await expect(bride).toHaveURL(/dashboard$/);
  const [ph] = await sql`select ph.id from profile_photos ph join user_profiles p on p.id = ph.profile_id join users u on u.id = p.user_id where u.email = ${`bride${run}@example.com`}`;
  expect((await request.get(`/api/photos/${ph.id}`)).status()).toBe(404); expect((await groom.request.get(`/api/photos/${ph.id}`)).status()).toBe(404);
  const own = await bride.request.get(`/api/photos/${ph.id}`); expect(own.status()).toBe(200); expect((await own.body()).includes("secret-location")).toBe(false);
  const p = await fresh(browser); await p.goto("/dashboard/messages"); await expect(p).toHaveURL(/login/); await bride.goto("/admin"); await expect(bride).toHaveURL(/admin\/login/);
});
test("admin asks for a change, the member fixes it, admin approves", async () => {
  await admin.goto("/admin/login"); await admin.getByLabel("Email").fill("admin@example.com"); await admin.getByLabel("Password").fill("wrong"); await admin.getByRole("button", { name: "Log in" }).click(); await expect(admin.getByText(/do not match/)).toBeVisible();
  await admin.getByLabel("Password").fill("LocalAdmin1234"); await admin.getByRole("button", { name: "Log in" }).click(); await expect(admin.getByRole("heading", { name: "Overview" })).toBeVisible();
  const open = async (n: string) => { await admin.goto("/admin/approvals"); await admin.getByRole("row", { name: new RegExp(n) }).getByRole("link", { name: "Review" }).click(); };
  await open("Bride"); await admin.getByRole("button", { name: "Reject profile" }).click(); await expect(admin.getByText(/Tell the member what is wrong/)).toBeVisible();
  await admin.getByLabel(/Note to the member/).fill("Please add a few more words about your family"); await admin.getByRole("button", { name: "Ask for a change" }).click(); await expect(admin.getByRole("button", { name: "Approve profile" })).toHaveCount(0);
  await bride.goto("/dashboard"); await expect(bride.getByText("Please add a few more words")).toBeVisible(); await bride.goto("/onboarding/family?from=review"); await bride.getByLabel("Family background").fill("We are from Kandy and love a full table."); await bride.getByRole("button", { name: "Save and return" }).click();
  await bride.getByLabel(/I agree that approved/).check(); await bride.getByLabel(/Everything here is true/).check(); await bride.getByRole("button", { name: "Send for review" }).click(); await expect(bride.getByText("with our team")).toBeVisible();
  for (const n of ["Bride", "Groom"]) { await open(n); await admin.getByRole("button", { name: "Approve profile" }).click(); await expect(admin.getByText("Withdraw approval")).toBeVisible(); }
  const [l] = await sql`select count(*)::int as n from audit_logs where action like 'profile.%'`; expect(l.n).toBeGreaterThanOrEqual(3); await expect(sql`delete from audit_logs`).rejects.toThrow(/append only/);
});
let groomId = "", brideId = "";
test("approved members find each other, interest is accepted, chat opens", async () => {
  [{ display_id: brideId }] = await sql`select p.display_id from user_profiles p join users u on u.id = p.user_id where u.email = ${`bride${run}@example.com`}` as any; [{ display_id: groomId }] = await sql`select p.display_id from user_profiles p join users u on u.id = p.user_id where u.email = ${`groom${run}@example.com`}` as any;
  await groom.goto(`/dashboard/matches?q=${brideId}`); const card = groom.getByRole("article"); await expect(card).toHaveCount(1); await expect(card.getByText("100%")).toBeVisible(); await expect(groom.getByText("Bride Tester")).toHaveCount(0);
  await card.getByRole("button", { name: "Shortlist" }).click(); await expect(card.getByRole("button", { name: "Shortlisted" })).toBeVisible();
  await card.getByRole("link", { name: "View profile" }).click(); await expect(groom.getByText("Identity not verified")).toBeVisible(); await expect(groom.getByText("250,000")).toHaveCount(0);
  await groom.getByRole("button", { name: "Express interest" }).click(); await groom.getByLabel("Add a short note").fill("Hello from Kandy"); await groom.getByRole("button", { name: "Send interest" }).click(); await expect(groom.getByText("Interest sent").first()).toBeVisible();
  await bride.goto("/dashboard/viewers"); await expect(bride.getByText("1 member has looked")).toBeVisible();
  await bride.goto("/dashboard/interests/received"); await expect(bride.getByText("Hello from Kandy")).toBeVisible(); await bride.getByRole("button", { name: "Accept interest" }).click(); await bride.getByRole("link", { name: "Open chat" }).click();
  await bride.getByRole("link", { name: new RegExp(groomId) }).click(); await bride.getByLabel("Message", { exact: true }).fill("Nice to meet you <b>x</b>"); await bride.getByRole("button", { name: "Send", exact: true }).click(); await expect(bride.getByText("Nice to meet you <b>x</b>")).toBeVisible();
  await groom.goto("/dashboard/messages"); await groom.getByRole("link", { name: new RegExp(brideId) }).click(); await expect(groom.getByText("Nice to meet you")).toBeVisible();
  const [c] = await sql`select id from conversations order by created_at desc limit 1`; await admin.context().newPage(); const other = await fresh(groom.context().browser()!); await other.goto("/login"); await other.getByLabel("Email or mobile").fill("sample1@example.com"); await other.getByLabel("Password", { exact: true }).fill("SamplePass123"); await other.getByRole("button", { name: "Log in" }).click(); await expect(other).toHaveURL(/dashboard/); await other.goto(`/dashboard/messages/${c.id}`); await expect(other.getByText("This page is not available")).toBeVisible();
});
test("photo privacy and hiding take effect at once", async () => {
  const ph = (await sql`select ph.id from profile_photos ph join user_profiles p on p.id = ph.profile_id where p.display_id = ${groomId}`)[0].id, look = async (p: Page) => (await p.request.get(`/api/photos/${ph}`)).status();
  expect(await look(bride)).toBe(200); await groom.goto("/dashboard/privacy"); await groom.getByLabel("No one for now").check(); await groom.getByLabel(/Show my profile in search/).uncheck(); await groom.getByRole("button", { name: "Save privacy" }).click(); await expect(groom.getByText("Privacy settings saved")).toBeVisible();
  expect(await look(bride)).toBe(404); await bride.goto(`/dashboard/matches?q=${groomId}`); await expect(bride.getByRole("article")).toHaveCount(0);
});
test("payment only counts after a signed notice, and unlocks the plan", async ({ request }) => {
  await groom.goto("/dashboard/matches"); await groom.getByText("Advanced filters").click(); await expect(groom.getByText(/with Premium or Elite/)).toBeVisible();
  await groom.goto("/dashboard/membership"); await groom.getByRole("button", { name: "Get Premium" }).click(); await expect(groom.getByRole("heading", { name: "Check your order" })).toBeVisible(); const order = groom.url().split("/").pop()!;
  const f = { merchant_id: "TEST-MERCHANT", order_id: order, payment_id: "X1", payhere_amount: "7500.00", payhere_currency: "LKR", status_code: "2" }, post = (x: Record<string, string>) => request.post("/api/webhooks/payhere", { form: x }), status = async () => (await sql`select status from payments where order_ref = ${order}`)[0].status;
  expect((await post({ ...f, md5sig: "0".repeat(32) })).status()).toBe(400); expect(await status()).toBe("pending");
  const cheap = { ...f, payhere_amount: "1.00" }; await post({ ...cheap, md5sig: notifySignature(cheap) }); expect(await status()).toBe("pending");
  await groom.goto(`/dashboard/payments?order=${order}`); await expect(groom.getByText("We are waiting for PayHere")).toBeVisible(); await groom.goto(`/dashboard/checkout/${order}`);
  await groom.getByRole("button", { name: /^Pay/ }).click(); await expect(groom.getByText("Payment confirmed.")).toBeVisible(); await post({ ...f, md5sig: notifySignature(f) }); expect((await sql`select count(*)::int as n from memberships m join payments p on p.id = m.payment_id where p.order_ref = ${order}`)[0].n).toBe(1);
  await groom.getByRole("link", { name: /^INV-/ }).click(); await expect(groom.getByText("Total paid")).toBeVisible(); await groom.goto("/dashboard/matches"); await groom.getByText("Advanced filters").click(); await expect(groom.getByLabel("Height from (cm)")).toBeVisible();
});
test("reports, blocking, staff roles and suspension", async ({ browser }) => {
  await bride.goto("/dashboard/interests/received"); await bride.getByRole("heading", { level: 2 }).getByRole("link").first().click(); await bride.getByRole("button", { name: "Report" }).click(); await bride.getByLabel("What is wrong?").selectOption("Asked for money"); await bride.getByRole("button", { name: "Send report" }).click(); await expect(bride.getByText("Our team will look into it")).toBeVisible();
  await bride.keyboard.press("Escape"); await bride.getByRole("button", { name: "Block", exact: true }).click(); await bride.getByRole("button", { name: "Block member" }).click(); await expect(bride.getByText("Member blocked")).toBeVisible(); await groom.goto(`/dashboard/members/${brideId}`); await expect(groom.getByText("This page is not available")).toBeVisible();
  await admin.goto("/admin/reports"); await admin.getByLabel("What did you decide?").first().fill("Suspended"); await admin.getByRole("button", { name: "Close, action taken" }).first().click(); await expect(admin.getByText("Action taken").first()).toBeVisible();
  await admin.goto("/admin/admins"); await admin.getByLabel("Name").fill("Fin"); await admin.getByLabel("Email").fill(`fin${run}@example.com`); await admin.locator("#newrole").selectOption("finance"); await admin.getByLabel("Temporary password").fill("FinancePass12"); await admin.getByRole("button", { name: "Add administrator" }).click(); await expect(admin.getByText("Administrator added")).toBeVisible();
  const fin = await fresh(browser); await fin.goto("/admin/login"); await fin.getByLabel("Email").fill(`fin${run}@example.com`); await fin.getByLabel("Password").fill("FinancePass12"); await fin.getByRole("button", { name: "Log in" }).click(); await expect(fin.getByRole("heading", { name: "Overview" })).toBeVisible();
  for (const u of ["/admin/users", "/admin/approvals", "/admin/content", "/admin/audit", "/admin/matching"]) { await fin.goto(u); await expect(fin.getByText("Your role does not include that page")).toBeVisible(); } await fin.goto("/admin/payments"); await expect(fin.getByRole("heading", { name: "Payments" })).toBeVisible();
  const [ph] = await sql`select id from profile_photos limit 1`; expect((await fin.request.get(`/api/photos/${ph.id}`)).status()).toBe(404);
  await admin.goto(`/admin/users?q=${groomId}`); await admin.getByRole("link", { name: "Groom Tester" }).click(); await admin.getByRole("button", { name: "Suspend", exact: true }).click(); await admin.locator("dialog[open]").getByLabel("Reason").fill("Reported for asking for money"); await admin.getByRole("button", { name: "Suspend account" }).click(); await expect(admin.getByText("This account is suspended")).toBeVisible(); await groom.goto("/dashboard"); await expect(groom).toHaveURL(/login/);
});
test("admin edits are logged, plans, weights, stories and content save", async () => {
  await admin.goto("/admin/matching"); await admin.getByLabel("Religion").fill("30"); await admin.getByRole("button", { name: "Save weights" }).click(); await expect(admin.getByText("Weights saved")).toBeVisible(); await admin.getByLabel("Religion").fill("18"); await admin.getByRole("button", { name: "Save weights" }).click();
  await admin.goto("/admin/stories"); await admin.getByLabel("Names, as they agreed").first().fill("Test Couple"); await admin.getByLabel("Their words").first().fill("A test story that is long enough to save."); await admin.getByLabel("Show on the website").first().check(); await admin.getByRole("button", { name: "Add story" }).click(); await expect(admin.getByText("You need written permission")).toBeVisible();
  await admin.goto("/admin/content"); await admin.getByLabel("Contact email").fill("hello@example.com"); await admin.getByRole("button", { name: "Save content" }).click(); await expect(admin.getByText("Saved.")).toBeVisible(); await admin.goto("/"); await expect(admin.getByRole("link", { name: "hello@example.com" })).toBeVisible();
  await admin.goto(`/admin/users?q=${brideId}`); await admin.getByRole("link", { name: "Bride Tester" }).click(); await admin.getByText("Correct this section").nth(1).click(); await admin.getByLabel("Institution").fill("University of Peradeniya"); await admin.getByLabel("Reason for this change").nth(1).fill("Member asked by email"); await admin.getByRole("button", { name: "Save changes" }).first().click(); await expect(admin.getByText("Saved and logged")).toBeVisible();
  const [l] = await sql`select details from audit_logs where action = 'profile.edited' order by id desc limit 1`; expect(l.details.changes.institution).toEqual({ from: null, to: "University of Peradeniya" });
});
test("webhooks, cron, headers and indexing", async ({ request }) => {
  expect((await request.post("/api/webhooks/whatsapp", { data: {} })).status()).toBe(401); expect((await request.get("/api/cron")).status()).toBe(401); expect((await request.get("/api/cron", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })).status()).toBe(200);
  const h = (await request.get("/login")).headers(); expect(h["x-robots-tag"]).toContain("noindex"); expect(h["content-security-policy"]).toContain("nonce-"); expect(h["x-frame-options"]).toBe("DENY"); expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /dashboard"); expect(await (await request.get("/sitemap.xml")).text()).not.toContain("members");
});
test("password reset and account deletion", async ({ browser }) => {
  const p = await fresh(browser); await p.goto("/forgot-password"); await p.getByLabel("Email").fill(`bride${run}@example.com`); await p.getByRole("button", { name: "Send me a code" }).click(); const c = (await p.locator("strong.num").textContent())!; await p.getByLabel("6 digit code").fill(c); await p.getByLabel("New password").fill("Another-pass-2"); await p.getByRole("button", { name: "Save new password" }).click(); await expect(p).toHaveURL(/dashboard/);
  await bride.goto("/dashboard"); await expect(bride).toHaveURL(/login/); // other sessions end
  await p.goto("/dashboard/settings"); await p.getByRole("button", { name: "Delete my account" }).click(); await p.locator("dialog[open]").getByLabel("Your password").fill("Another-pass-2"); await p.getByLabel(/I understand/).check(); await p.locator("dialog[open]").getByRole("button", { name: "Delete my account" }).click(); await expect(p).toHaveURL(/goodbye/); await p.goto("/login"); await p.getByLabel("Email or mobile").fill(`bride${run}@example.com`); await p.getByLabel("Password", { exact: true }).fill("Another-pass-2"); await p.getByRole("button", { name: "Log in" }).click(); await expect(p.getByText(/being deleted/)).toBeVisible();
});
