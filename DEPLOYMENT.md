# Putting RS Matrimony online

Do these in order. Steps 1 to 4 give you a working site. The rest switch on each channel.

## 1. Database and photos (Supabase)

The project already exists: **rs-matrimony**, in Mumbai, reference `tfbevrgldivnlsnqhlvi`. All tables, rules, starting plans and the private `member-photos` bucket are in place.

You need two secrets that only you can see:

1. **Database password.** In the Supabase dashboard open rs-matrimony, then Project Settings, Database, and reset the database password. Keep it somewhere safe.
2. **Secret key.** Under Project Settings, API Keys, copy the key that starts with `sb_secret_`.

Also press **Connect** and copy the **Transaction pooler** address. Then run:

`npm run live:setup`

It asks for those three things on your own computer, checks the database and photo storage for real, makes your administrator login, and writes `.env.live`. Never paste the password or the key into a chat or an email.

The Free plan pauses a project after a period without use and has no automatic backups. Move to a paid plan before real members join.

## 2. Website (Vercel)

1. Put the code in a **private** GitHub repository. `.env` is ignored, so your keys stay out.
2. In Vercel, import the repository.
3. Under Environment Variables, import the whole `.env.live` file. It already contains fresh random secrets.
4. In the project settings set the function region to Mumbai (bom1), next to the database.
5. Deploy, then set `SITE_URL` to your real https address and deploy again.

`vercel.json` runs the daily job at 8:00 in the morning, Sri Lanka time: renewal reminders, expiry, message retries and erasing deleted accounts.

## 3. Domain

Add your domain in Vercel, set the DNS records it shows, and update `SITE_URL`. Vercel provides HTTPS. Redeploy after changing any variable.

## The quick way for steps 3 to 7

Run `npm run live:services`, or double click `connect-services.bat`. It asks for each key, checks it with the provider, creates the WhatsApp templates and updates `.env.live`. Import that file into Vercel again and redeploy. The steps below explain where each key comes from.

## 4. Email and SMS codes

Members cannot finish registering without these.

- **Resend**: verify your domain, then set `RESEND_API_KEY` and `EMAIL_FROM`.
- **Notify.lk**: get a sender ID approved, then set the three `NOTIFYLK_` values. WhatsApp can send codes instead once step 5 is done.

## 5. WhatsApp Business Cloud API

1. At developers.facebook.com create a Business app, add WhatsApp, and verify your business.
2. Set the phone number ID, a permanent system user token, and the app secret.
3. Choose your own `WHATSAPP_VERIFY_TOKEN`. Set the webhook to `https://YOURDOMAIN/api/webhooks/whatsapp` and subscribe to `messages`.
4. Create the templates listed in the administrator dashboard under **WhatsApp and email**, with the exact names, plus `verification_code` as an Authentication template with a copy code button.

## 6. Facebook Login and adverts

1. In the same Meta app add Facebook Login. Set the redirect address to `https://YOURDOMAIN/api/auth/facebook/callback`.
2. Set `FACEBOOK_APP_ID` and `FACEBOOK_APP_SECRET`. Link `/privacy` in the app settings, then switch the app to Live.
3. Make advert links in the administrator dashboard under **Campaigns**.

## 7. Payments (PayHere)

1. Open a PayHere merchant account, and a sandbox account for testing.
2. Add your domain to get the merchant secret. Set the ID, secret and `PAYHERE_MODE=sandbox`.
3. PayHere must be able to reach `https://YOURDOMAIN/api/webhooks/payhere`, so test on the deployed site, not on your computer.
4. Pay with a sandbox card. Check that **Payments** shows Paid. Then switch to the live keys and `PAYHERE_MODE=live`.

## Before real members join

- [ ] Have a lawyer check `/privacy` and `/terms`. You will hold religion, income and photos, which Sri Lanka's data protection law treats with extra care.
- [ ] Set your own prices under **Memberships**. The current ones are placeholders.
- [ ] Add contact details under **Website content**.
- [ ] Give each staff member their own administrator login with the smallest role that works.
- [ ] Register one real account from a phone and take it through approval, an interest, a chat and a payment.
- [ ] Ask someone independent to test the security. Two step login for administrators is not built yet and is worth adding.

## If something goes wrong

| What you see | Check |
|---|---|
| "We could not send a code" | The email and SMS keys, then the Vercel logs |
| Photos do not save | The bucket name, and the `sb_secret_` key |
| Payment stays on "Waiting" | Notices at the bottom of **Payments**. No notice means PayHere cannot reach the site. "Signature did not match" means the secret is wrong |
| WhatsApp messages say Failed | The reason under each message. Usually the template name or language |
