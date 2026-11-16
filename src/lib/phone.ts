/* ------------------------------------------------------------------
   Gains Support Line: the phone menu Twilio plays, as TwiML.
   Twilio calls /api/phone for every step (see src/app/api/phone/route.ts);
   this file holds every voice line and the menu logic.

   Every path ends in a hang-up: the main menu can be visited at most
   MAX_VISITS times, and the spotter "hold" ends the call.
   ------------------------------------------------------------------ */

import { LOG, legsTrend, nf } from "@/lib/lifts";

export const VOICE = "Polly.Matthew-Neural";
const MAX_VISITS = 6;
const SITE = '<sub alias="sue doo get big dot com">sudogetbig.com</sub>';

const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
const br = (ms: number) => `<break time="${ms}ms"/>`;

/** One <Say> with SSML inside. Text is ours; the only caller input we echo is digits. */
const say = (ssml: string) => `<Say voice="${VOICE}">${ssml}</Say>`;
const twiml = (...parts: string[]) => `<?xml version="1.0" encoding="UTF-8"?><Response>${parts.join("")}</Response>`;
const go = (step: string, v: number) => `<Redirect method="POST">/api/phone?s=${step}&amp;v=${v}</Redirect>`;

const MENU =
  `For leg day excuses, press 1. ${br(250)}` +
  `To report a new personal record, press 2. ${br(250)}` +
  `For motivation, press 3. ${br(250)}` +
  `For expert gym advice, press 4. ${br(250)}` +
  `For root's training stats, press 5. ${br(250)}` +
  `To speak with a spotter, press 0. ${br(250)}` +
  `To hear these options again, press 9. ${br(400)}` +
  `Or just breathe heavily, like you do between sets.`;

const EXCUSES = [
  `you have a big meeting tomorrow, and you'll need your legs to walk into it.`,
  `your legs are already genetically gifted. You don't want to make the other legs jealous.`,
  `someone is doing curls in the squat rack, and you are not one to make a scene.`,
  `you read that rest is when the muscle grows. You are growing so much right now.`,
];
const MOTIVATION = [
  `Remember: ${br(300)} the weight doesn't care how you feel. ${br(400)} Neither do we. Go lift.`,
  `Every rep you skip is a rep someone else is doing. ${br(400)} Probably with worse form. But still.`,
  `You are one workout away from a good mood. ${br(400)} And one leg day away from a bad one.`,
];
const ADVICE = [
  `If it doesn't hurt, add weight. ${br(300)} If it does hurt, call a doctor. Not this number.`,
  `Protein is a personality trait now. ${br(300)} Act accordingly.`,
  `The gym mirror adds ten pounds of muscle. The lighting adds five more. ${br(300)} Check your progress in a gas station bathroom to stay humble.`,
];

function stats() {
  const t = LOG.totals;
  const legs = legsTrend();
  const streak = t.current_streak === t.longest_streak ? `${t.current_streak} weeks in a row without missing a week` : `a ${t.current_streak} week streak`;
  return (
    `Root's training log, live from the website: ${br(300)} ${nf(t.sessions)} workouts logged, and ${streak}. ${br(400)}` +
    `Leg training has fallen from ${legs.early} percent of sets to ${legs.recent} percent. ${br(300)} An investigation is ongoing. ${br(400)}` +
    `For charts, visit ${SITE} slash lifts.`
  );
}

/** Build the TwiML for one step. `digits` is what the caller pressed, if anything. */
export function step(s: string, v: number, digits: string): string {
  const menuAgain = go("menu", v);
  switch (s) {
    case "start":
      return twiml(
        say(
          `Thank you for calling the Gains Support Line, a service of ${SITE}. ${br(400)}` +
            `Your call is important to us. ${br(350)} More important than cardio. ${br(300)} Less important than protein.`,
        ),
        go("menu", 0),
      );

    case "menu": {
      if (v >= MAX_VISITS) return step("goodbye", v, "");
      return twiml(
        `<Gather input="dtmf" numDigits="1" timeout="8" action="/api/phone?s=pick&amp;v=${v + 1}" method="POST">${say(MENU)}</Gather>`,
        say(`Still there? ${br(300)} Take your time. Rest periods are important.`),
        go("menu", v + 1),
      );
    }

    case "pick":
      switch (digits) {
        case "1":
          return twiml(
            say(`Today's approved leg day excuse: ${br(300)} ${pick(EXCUSES)} ${br(400)} This excuse is valid for twenty four hours.`),
            menuAgain,
          );
        case "2":
          return twiml(
            `<Gather input="dtmf" finishOnKey="#" timeout="10" action="/api/phone?s=pr&amp;v=${v}" method="POST">` +
              say(`Please enter your new personal record in pounds, then press pound. ${br(300)} Yes, the pound key. We know.`) +
              `</Gather>`,
            say(`We didn't catch a number. ${br(300)} That's fine. We'll call it a rest day.`),
            menuAgain,
          );
        case "3":
          return twiml(say(pick(MOTIVATION)), menuAgain);
        case "4":
          return twiml(say(`The following is not medical advice. ${br(300)} Or advice. ${br(500)} ${pick(ADVICE)}`), menuAgain);
        case "5":
          return twiml(say(stats()), menuAgain);
        case "7": // unlisted
          return twiml(
            say(`You found the secret menu. ${br(300)} Connecting you to the calves department.`),
            `<Pause length="2"/>`,
            say(`We're sorry. ${br(200)} The calves you are trying to reach do not exist. ${br(300)} Please check the genetics and try again.`),
            menuAgain,
          );
        case "0":
          return twiml(
            say(`Please hold while we connect you to the next available spotter.`),
            `<Pause length="3"/>`,
            say(`All spotters are currently filming themselves. Please continue to hold.`),
            `<Pause length="3"/>`,
            say(`Your estimated wait time is: ${br(300)} one more set.`),
            `<Pause length="3"/>`,
            say(`Good news. A spotter has been located. ${br(500)} They are on their phone.`),
            `<Pause length="2"/>`,
            say(`They did not look up. ${br(300)} Please try again after your next set. Goodbye.`),
            `<Hangup/>`,
          );
        case "9":
          return step("menu", v, "");
        default:
          return twiml(say(`That is not an option. ${br(300)} Neither is skipping leg day. ${br(400)} Allegedly.`), menuAgain);
      }

    case "pr": {
      const n = Number(digits);
      if (!/^\d{1,5}$/.test(digits) || n < 1) {
        return twiml(say(`We didn't catch a number. ${br(300)} That's fine. We'll call it a rest day.`), menuAgain);
      }
      const lbs = `<say-as interpret-as="cardinal">${n}</say-as> pounds.`;
      const verdict =
        n >= 1000
          ? `That is not a personal record. That is a forklift. ${br(300)} Please return it to the warehouse.`
          : n >= 405
            ? `Okay. We're going to need to see the video. Raw. Unedited. Plates visible.`
            : n >= 225
              ? `Respectable. Your record has been logged in a database that definitely exists.`
              : `Every record counts. ${br(300)} This one counts too. Barely. We're proud of you anyway.`;
      return twiml(say(`${lbs} ${br(400)} ${verdict}`), menuAgain);
    }

    case "goodbye":
    default:
      return twiml(
        say(
          `That's the whole menu. ${br(300)} That's more cardio than most callers get. ${br(400)}` +
            `Thanks for calling the Gains Support Line. ${br(300)} Go hit legs.`,
        ),
        `<Hangup/>`,
      );
  }
}
