# Patient messages: WhatsApp OTP and SMS setup

The website sends the login/booking code (OTP) and appointment and payment messages through **MSG91**.
Until it is set up, messages only go to the server log (`NOTIFY_PROVIDER="console"`).

There are two routes. Do **A** first: it is quick. Start **B** at the same time, because DLT approval is slow.

---

## A. WhatsApp OTP (about 1–2 days, no DLT)

1. **Get a phone number for WhatsApp Business API.** It must not be in use on the normal WhatsApp or WhatsApp Business app.
   A new SIM or a landline works.
2. **Create an MSG91 account** (msg91.com), open **WhatsApp**, and connect the number (MSG91 walks you through the
   Meta / Facebook Business sign-up). Business verification on Meta is optional at first: unverified accounts can
   message about 250 people a day.
3. **Create the OTP template** in MSG91 → WhatsApp → Templates:
   - Category: **Authentication**
   - Name: `narayani_login_code`
   - Language: English
   - Button: **Copy code**
   - Meta fixes the wording ("*{{1}} is your verification code.*"). Tick "Add security recommendation" and set the
     expiry to 5 minutes.
   Approval is usually within minutes to a few hours.
4. **Fill in `.env` on the server**, then restart the site:

   ```
   NOTIFY_PROVIDER="msg91"
   MSG91_AUTH_KEY="<from MSG91 → Authkey>"
   MSG91_WHATSAPP_NUMBER="91XXXXXXXXXX"        # the connected number, with 91
   OTP_CHANNEL="whatsapp"
   MSG91_WHATSAPP_TEMPLATE_OTP="narayani_login_code"
   ```

5. **Test it**: Admin → Settings → Integrations → *Send a test message* → Login code → WhatsApp → your number.

**Cost:** an authentication message in India is about ₹0.12–0.15 (Meta's rate) plus MSG91's fee.
**Limit:** a patient who doesn't use WhatsApp won't get the code. Once SMS (B) is set up, the site falls back to SMS
automatically when WhatsApp fails.

> With `NOTIFY_PROVIDER="msg91"`, appointment and payment messages also try to go out. They fail (and are logged
> under Admin → Notifications) until their SMS templates (B) or WhatsApp templates are approved. That is harmless.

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
