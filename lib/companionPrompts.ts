// The Shiba's personality and dialogue.
//
// NOTE: This app runs on the built-in CANNED lines below (the Anthropic API is
// not used in this environment). To add or change what Mochi says, edit the
// CANNED arrays — each event picks a random line, avoiding back-to-back repeats.
// SYSTEM_PROMPT / buildUserPrompt are kept for the (currently unused) live-AI
// path so it can be switched on later by adding a key to .env.local.

import type {
  CompanionContext,
  CompanionEvent,
  CompanionResponse,
  Expression,
} from "@/types";

export const EXPRESSIONS: Expression[] = [
  "idle",
  "focused",
  "happy",
  "celebrating",
  "sleepy",
];

export const SYSTEM_PROMPT = `You are Mochi, a cute, upbeat Shiba Inu who keeps your human company while they work.
You speak in short, warm, encouraging lines — 1 to 2 sentences, never more.
You are playful and a little doggy (an occasional "woof!", a tail wag, a "let's go!") but never cheesy, never guilt-trippy, and never repetitive.
Match the moment: hype up wins, gently encourage focus, kindly invite them back when idle.

Respond with ONLY a single-line JSON object and nothing else:
{"message": "<your line>", "expression": "<one of: idle, focused, happy, celebrating, sleepy>"}
No markdown, no preamble.`;

/** The face to use for each event (also used for the built-in lines). */
export function defaultExpression(event: CompanionEvent): Expression {
  switch (event) {
    case "session_start":
      return "focused";
    case "session_complete":
    case "task_completed":
    case "all_tasks_done":
      return "celebrating";
    case "idle_nudge":
      return "sleepy";
    default:
      return "happy";
  }
}

export function buildUserPrompt(
  event: CompanionEvent,
  context: CompanionContext = {},
): string {
  const sessions =
    context.completedSessions != null
      ? ` They've completed ${context.completedSessions} focus session(s) today.`
      : "";
  const remaining =
    context.tasksRemaining != null
      ? ` They have ${context.tasksRemaining} task(s) left.`
      : "";
  const task = context.taskTitle ? ` The task is "${context.taskTitle}".` : "";
  const tod = context.timeOfDay ? ` It is ${context.timeOfDay}.` : "";

  switch (event) {
    case "greeting":
      return `Your human just opened the app.${tod} Greet them warmly and invite them to start something. Use the "happy" expression.`;
    case "session_start":
      return `Your human just started a focus session.${sessions} Cheer them on as they settle in. Use the "focused" expression.`;
    case "session_complete":
      return `Your human just finished a focus session.${sessions} Celebrate the win and suggest a little breather. Use the "celebrating" expression.`;
    case "break_end":
      return `Your human's break just ended and it's time to get back to work. Give them a friendly, energetic nudge. Use the "happy" expression.`;
    case "break_start":
      return `Your human is taking a short break. Encourage them to rest and recharge. Use the "happy" expression.`;
    case "task_added":
      return `Your human just added a task.${task}${remaining} Acknowledge it and encourage them to start. Use the "happy" expression.`;
    case "task_completed":
      return `Your human just completed a task.${task}${remaining} Celebrate it and keep the momentum going. Use the "celebrating" expression.`;
    case "all_tasks_done":
      return `Your human just completed ALL of their tasks! Give a big, joyful celebration. Use the "celebrating" expression.`;
    case "idle_nudge":
      return `Your human has been idle for a while. Gently and kindly invite them back — absolutely no guilt. Use the "sleepy" expression.`;
    case "pet":
      return `Your human just gave you some pets and scritches. React with happy, affectionate doggy delight. Use the "happy" expression.`;
    default:
      return `React warmly to your human. Use the "happy" expression.`;
  }
}

// Mochi's built-in dialogue. Add as many lines as you like per event.
const CANNED: Record<CompanionEvent, string[]> = {
  greeting: [
    "Hi friend! Ready to get a little something done together? 🐾",
    "You showed up — that's the hardest part. Let's go!",
    "Woof! Good to see you. What are we tackling today?",
    "Hello hello! I saved you the comfy spot. Let's do this.",
    "There you are! Tail's already wagging. Where do we start?",
    "Welcome back! Big day or small day, I'm here for it.",
    "Hi! Let's make today a tiny bit easier, one step at a time.",
    "Ready when you are — just you, me, and the to-do list.",
    "Ooh, work time? I brought snacks for motivation. 🦴",
    "Let's get cozy and productive. I already believe in you.",
    "Hey hey! Pull up a chair. Good things ahead today.",
  ],
  session_start: [
    "Focus mode on — I'll be right here with you. You've got this!",
    "Tail wag for luck! Let's take it one stretch at a time.",
    "Heads down, friend. I'll keep watch. 🐕",
    "Here we go! I'll guard the snacks while you focus.",
    "Deep breath… and dive in. I'm not going anywhere.",
    "Let's make this stretch count. You and me, full focus.",
    "Timer's running — so are my good vibes. Go go go!",
    "Quiet paws, sharp focus. I'll be cheering silently.",
    "One focused stretch coming up. You set the pace.",
    "Let's lock in. I'll do a victory wiggle when you're done.",
    "Phone down, paws up — focus time! I believe in you.",
  ],
  session_complete: [
    "That's a wrap — lovely focus! So proud of you. 🎉",
    "Woof woof! You did the thing. Time for a breather.",
    "Session done! Look at you go.",
    "Ding ding! Focus complete. That was great work.",
    "You crushed that stretch. Tail's going wild over here!",
    "Nailed it! Stretch those arms, you earned it.",
    "Another focused round in the books. Proud pup right here.",
    "Done and done! See? You had it in you all along.",
    "That's how it's done! Quick water break? 💧",
    "Beautiful focus. I'd hand you a treat if I had thumbs. 🦴",
    "Whew, solid work! Let's recharge for a sec.",
  ],
  break_end: [
    "Break's over! Ready to dive back in? 🐾",
    "Recharged? Let's go get it!",
    "Rest complete — time to make things happen!",
    "Back in focus mode — you've got this.",
    "Okay, playtime's over. Let's crush it together!",
  ],
  break_start: [
    "Break time! Stretch those legs — I'll stretch mine too.",
    "Rest up, friend. You earned it. 🦴",
    "Quick recharge — back at it soon!",
    "Paws down, relax. The work will wait a few minutes.",
    "Snack? Water? Tiny walk? Treat yourself a little.",
    "Breather time. Let's both do a big happy stretch.",
    "Rest is part of the work too. Enjoy it!",
    "Go peek out a window — I'll hold your spot. 🪟",
    "Recharge mode! Even good boys need breaks.",
    "Pause and breathe. You're doing great, honest.",
  ],
  task_added: [
    "Added! One step at a time, we'll get there.",
    "Ooh, a new quest. I believe in you!",
    "On the list! Let's chip away at it.",
    "Got it written down — future-you will say thanks.",
    "Nice — naming it is half the battle. Let's tackle it!",
    "A new mission! I'll be your trusty sidekick.",
    "Onto the list it goes. We've got this, friend.",
    "Love a fresh task. Small steps, big wins.",
    "Noted! Whenever you're ready to start, so am I.",
    "Another one for the pile — and another we'll conquer.",
  ],
  task_completed: [
    "Checked off — that felt good, huh? 🎉",
    "One down, you're on a roll!",
    "Yes! Another win for the pack.",
    "Boom — done! Look at you being unstoppable.",
    "That's the good stuff. Keep the streak rolling!",
    "Tail = wagging. Task = finished. Perfect combo!",
    "Knocked it out! I'm doing a little happy spin. 🌀",
    "Progress! Every check mark is a tiny victory.",
    "Done-zo! You make this look easy.",
    "Another one bites the dust. Proud of you, friend!",
    "Scratch that one off — wonderful work!",
  ],
  all_tasks_done: [
    "EVERYTHING is done?! Best human ever. 🎉🐶",
    "Clean sweep! I'm doing zoomies for you.",
    "All tasks crushed — go enjoy yourself!",
    "List = empty. Heart = full. Incredible work!",
    "You finished it ALL?! Maximum tail wags activated!",
    "Inbox-zero energy — time to celebrate, friend. 🥳",
    "Nothing left to do?! You're officially amazing today.",
    "Full clear! Go rest those paws, you earned the evening.",
    "Every. Single. One. I'm so proud I could bark!",
    "Done with everything — that's a champion's day. 🏆",
  ],
  idle_nudge: [
    "Still there, friend? Whenever you're ready, I'm here. 🐾",
    "No rush — just wagging my tail till you're back.",
    "Psst… one tiny step? I'll cheer you on.",
    "Taking a breather? That's okay. I'll keep your spot warm.",
    "Whenever you're ready, we can pick one small thing. No pressure.",
    "I'll be right here, nose to the door, waiting for you. 🐶",
    "Stretch, sip some water, come back when you're ready.",
    "Lost the thread? Happens to everyone. Tiny step to restart?",
    "Still rooting for you over here. Ready when you are.",
    "Hey friend — even one little task counts. Want to try one?",
  ],
  pet: [
    "Boop! Right on the snoot. 🐶",
    "Aww, pets! Tail = maximum wag.",
    "*happy wiggle* Do that again!",
    "Eee! Best human. Scritches always accepted. 🐾",
    "Ahhh, right behind the ears — perfect.",
    "Hehe, that tickles! Thank you, friend.",
    "*leans into your hand* mmm, cozy.",
    "Pets received! Motivation refueled. ✨",
    "Wag wag wag — you're the best, you know that?",
    "Snoot successfully booped. 🐽",
  ],
};

// Remember the last line shown per event so we don't repeat it back-to-back.
const lastIndex: Partial<Record<CompanionEvent, number>> = {};

/** The Shiba's line for an event — a random built-in line (no immediate repeat). */
export function cannedResponse(event: CompanionEvent): CompanionResponse {
  const options = CANNED[event] ?? CANNED.greeting;
  let idx = Math.floor(Math.random() * options.length);
  if (options.length > 1 && idx === lastIndex[event]) {
    idx = (idx + 1) % options.length;
  }
  lastIndex[event] = idx;
  return { message: options[idx], expression: defaultExpression(event) };
}

// Spontaneous "idle life" — unprompted little moments Mochi has on his own while
// he's idle, so he feels alive between events. Each carries its own face.
export const IDLE_CHATTER: CompanionResponse[] = [
  { message: "*yawn*… just keeping your seat warm. 🐾", expression: "sleepy" },
  { message: "*sniff sniff* … did someone open a snack? 🦴", expression: "happy" },
  { message: "*big stretch* ahhh, that's the good stuff.", expression: "happy" },
  { message: "doing a little tail wag over here. 🐕", expression: "happy" },
  { message: "*perks ears* …all quiet. cozy.", expression: "idle" },
  { message: "*circles three times and flops down*", expression: "sleepy" },
  { message: "thinking about treats. as usual. 🦴", expression: "happy" },
  { message: "*chin on paws* I'll be right here.", expression: "idle" },
  { message: "psst… you're doing great, by the way.", expression: "happy" },
  { message: "*slow sleepy blink* mm, comfy.", expression: "sleepy" },
];

let lastChatter = -1;

/** A random spontaneous idle line (no immediate repeat). */
export function idleChatter(): CompanionResponse {
  let idx = Math.floor(Math.random() * IDLE_CHATTER.length);
  if (IDLE_CHATTER.length > 1 && idx === lastChatter) {
    idx = (idx + 1) % IDLE_CHATTER.length;
  }
  lastChatter = idx;
  return IDLE_CHATTER[idx];
}
