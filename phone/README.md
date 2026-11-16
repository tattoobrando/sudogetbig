# Gains Support Line

A real phone number for sudogetbig.com, run on Twilio. The menu itself lives on
the website: Twilio calls `https://sudogetbig.com/api/phone` for every step, and
`src/lib/phone.ts` answers with TwiML. Change a joke there, push, and the next
caller hears it.

| Key | What happens |
|---|---|
| 1 | A random approved leg day excuse |
| 2 | Enter your PR in pounds, then #; it gets judged (under 225, 225+, 405+, 1000+) |
| 3 | Random motivation |
| 4 | Random "expert advice" (not medical advice, or advice) |
| 5 | Root's live training stats (from the lift log) |
| 0 | "Speak to a spotter": a fake hold, then the spotter never looks up |
| 7 | Unlisted: the calves department (it doesn't exist) |
| 9 | Repeat the menu |

The menu can be visited at most 6 times and the spotter hold hangs up, so every
call ends on its own within a few minutes. Every request must carry a valid
`X-Twilio-Signature`, so only calls through your Twilio account reach it.

## Set up

1. Twilio: create an account, add funds ($20 is plenty) and **turn off auto-recharge**,
   so the balance is a hard spending cap.
2. Buy a local number (Phone Numbers → Buy a number, area code 602, Voice capability).
3. On the number's page, **A call comes in** → Webhook → `https://sudogetbig.com/api/phone`, HTTP POST. Save.
4. Vercel → Settings → Environment Variables: `TWILIO_AUTH_TOKEN` = the Auth Token from
   the Twilio console home page. Redeploy.
5. Call the number.

## Cost

About $1.15/month for the number, under a penny per minute for the call, and a
few cents per call for the neural voice (`Polly.Matthew-Neural`).
