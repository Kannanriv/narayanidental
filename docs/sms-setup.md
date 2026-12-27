# Patient messages: WhatsApp OTP and SMS setup

The website sends the login/booking code (OTP) on **WhatsApp through Meta's WhatsApp Cloud API** (direct, no reseller),
and text messages through **MSG91**. Until they are set up, messages only go to the server log.

Do **A** first: it is quick. Start **B** (SMS) at the same time if you want an SMS fallback, because DLT approval is slow.

---

## A. WhatsApp OTP with Meta Cloud API (about 1–2 days, no DLT)

1. **Get a phone number for the WhatsApp Business Platform.** It must not be in use on the normal WhatsApp or
   WhatsApp Business app (a new SIM or a landline works; it must receive one SMS or call for verification).
2. **Create a Meta Business account** at business.facebook.com (use the clinic's legal name and address).
3. **Create a Meta app**: developers.facebook.com → My Apps → Create app → type **Business** → add the
   **WhatsApp** product. Under WhatsApp → API Setup, click **Add phone number** and verify the clinic number.
   Copy the **Phone number ID** (a long number, not the phone number itself).
4. **Create a permanent access token**: Business Settings → Users → **System users** → Add (role Admin) →
   *Assign assets* → your WhatsApp account (full control) → *Generate new token* for the app with the permissions
   `whatsapp_business_messaging` and `whatsapp_business_management`. Copy the token: it is shown once.
5. **Add a payment method** in WhatsApp Manager → Settings → Payment methods (authentication messages are charged).
6. **Create the OTP template** in WhatsApp Manager → Message templates → Create:
   - Category: **Authentication**
   - Name: `narayani_login_code`
   - Language: **English** (`en`)
   - Code delivery: **Copy code**
   - Tick "Add security recommendation" and set the expiry to 5 minutes.
   Meta fixes the wording ("*{{1}} is your verification code.*"). Approval usually takes minutes to a few hours.
7. **Fill in `.env` on the server**, then restart the site:

   ```
   WHATSAPP_PROVIDER="meta"
   META_WA_TOKEN="<system user token>"
   META_WA_PHONE_NUMBER_ID="<phone number ID>"
   META_WA_TEMPLATE_OTP="narayani_login_code"
   OTP_CHANNEL="whatsapp"
   ```

   Optional: `META_WA_TEMPLATE_LANG` (default `en`) and `META_WA_API_VERSION` (default `v23.0`; raise it when
   Meta retires that version).
8. **Test it**: Admin → Settings → Integrations → *Send a test message* → Login code → WhatsApp → your number.
   Meta's own error text appears there and under Admin → Notifications if something is wrong.

**Cost:** an authentication message in India is about ₹0.12–0.15 (Meta's rate, billed by Meta). No reseller fee.
**Limits:** a new, unverified business can message about 250 people a day; complete *Business verification* in
Business Settings to raise it. A patient who doesn't use WhatsApp won't get the code: once SMS (B) is set up, the site
falls back to SMS automatically.

**Other WhatsApp messages** (booking confirmed, reminder, payment…) are optional. Each needs its own approved
*Utility* template, named after the message in lower case (`appointment_confirmed`, `reminder`, …) or set with
`META_WA_TEMPLATE_<MESSAGE>`, with its details as `{{1}}`, `{{2}}`… in the same order as the SMS table below.
Until they exist those sends fail quietly and are logged under Admin → Notifications.

---

## B. SMS (DLT registration, about 1 week)

TRAI's DLT rules mean an SMS is delivered only if its wording matches an approved template exactly.

1. **Register the clinic as a Principal Entity** on a DLT portal (e.g. Jio TrueConnect, Airtel, Vodafone Idea).
   Needs PAN/GST and a letter of authorisation. About ₹5,900, 2–7 days.
2. **Register the sender ID (header)** `NARDNT` as *Transactional / Service implicit*.
3. **Submit each template below** exactly as written (type: *Service Implicit*, except the OTP which is *Transactional*).
   Each `{#var#}` is a value filled in when it is sent (max 30 characters).
4. **In MSG91 → SMS → Templates**, create one template per message with the **MSG91 text** column, and paste its
   DLT template ID. MSG91 gives each one a template ID.
5. **Put those IDs in `.env`** as `MSG91_TEMPLATE_<MESSAGE>` (see the table), restart, and test each from Settings.
   Leave `OTP_CHANNEL="whatsapp"` to keep WhatsApp first, or set it to `"sms"`.

| `.env` key | DLT text (submit this) | MSG91 text |
|---|---|---|
| `MSG91_TEMPLATE_OTP` | {#var#} is your Narayani Dental Clinic login OTP. Valid for 5 minutes. Do not share it with anyone. | ##otp## is your Narayani Dental Clinic login OTP. Valid for 5 minutes. Do not share it with anyone. |
| `MSG91_TEMPLATE_APPOINTMENT_REQUESTED` | Hi {#var#}, we received your appointment request {#var#} for {#var#}. We will confirm shortly. - Narayani Dental Clinic | Hi ##name##, we received your appointment request ##code## for ##when##. We will confirm shortly. - Narayani Dental Clinic |
| `MSG91_TEMPLATE_APPOINTMENT_CONFIRMED` | Hi {#var#}, your appointment {#var#} is confirmed for {#var#} with {#var#}. - Narayani Dental Clinic | Hi ##name##, your appointment ##code## is confirmed for ##when## with ##doctor##. - Narayani Dental Clinic |
| `MSG91_TEMPLATE_APPOINTMENT_RESCHEDULED` | Hi {#var#}, your appointment {#var#} has been moved to {#var#}. - Narayani Dental Clinic | Hi ##name##, your appointment ##code## has been moved to ##when##. - Narayani Dental Clinic |
| `MSG91_TEMPLATE_APPOINTMENT_CANCELLED` | Hi {#var#}, your appointment {#var#} on {#var#} has been cancelled. Call us to rebook. - Narayani Dental Clinic | Hi ##name##, your appointment ##code## on ##when## has been cancelled. Call us to rebook. - Narayani Dental Clinic |
| `MSG91_TEMPLATE_REMINDER` | Reminder: {#var#}, your dental appointment is on {#var#} with {#var#}. Please arrive 10 mins early. - Narayani Dental Clinic | Reminder: ##name##, your dental appointment is on ##when## with ##doctor##. Please arrive 10 mins early. - Narayani Dental Clinic |
| `MSG91_TEMPLATE_PAYMENT_RECEIVED` | Payment of {#var#} received for invoice {#var#}. Receipt {#var#}. Thank you. - Narayani Dental Clinic | Payment of ##amount## received for invoice ##invoice##. Receipt ##receipt##. Thank you. - Narayani Dental Clinic |
| `MSG91_TEMPLATE_PAYMENT_DUE` | Hi {#var#}, a balance of {#var#} is due on invoice {#var#}. Pay securely online: {#var#} - Narayani Dental Clinic | Hi ##name##, a balance of ##amount## is due on invoice ##invoice##. Pay securely online: ##link## - Narayani Dental Clinic |
| `MSG91_TEMPLATE_REVIEW_REQUEST` | Hi {#var#}, thank you for visiting Narayani Dental Clinic. How was your experience? Share a quick review: {#var#} | Hi ##name##, thank you for visiting Narayani Dental Clinic. How was your experience? Share a quick review: ##link## |
| `MSG91_TEMPLATE_RECALL` | Hi {#var#}, it is time for your dental check-up at Narayani Dental Clinic. Book in seconds: {#var#} | Hi ##name##, it is time for your dental check-up at Narayani Dental Clinic. Book in seconds: ##link## |

Notes:
- Messages with a link (payment due, review, recall): also whitelist the website's domain on the DLT portal.
- Free-text messages from Admin → Notifications (`GENERAL`) can't go by SMS under DLT. Send those on WhatsApp.
- The wording lives in `src/server/notify/templates.ts`. If you change it there, re-submit it on DLT first.
  `tests/server/notify-templates.test.ts` keeps this table and the code in step.

**Cost:** about ₹0.20–0.25 per SMS on MSG91, plus the one-time DLT fee.
