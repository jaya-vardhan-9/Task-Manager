/*
 * Easter-egg helpers.
 * Nothing flashy — just small moments that make someone smile.
 */

// ─── Task-title triggers ────────────────────────────────────────
// Returns { emoji, message } if the title matches, or null.
const titleTriggers: { test: (t: string) => boolean; emoji: string; message: string }[] = [
  {
    test: (t) => /^(call|phone)\s+(mom|mum|mama|mother)/i.test(t),
    emoji: '💛',
    message: "She'll love hearing from you",
  },
  {
    test: (t) => /^(call|phone)\s+(dad|papa|father)/i.test(t),
    emoji: '💛',
    message: "He'll appreciate that call",
  },
  {
    test: (t) => /^(call|phone)\s+(grandma|grandpa|nana|dadi|nani)/i.test(t),
    emoji: '🤗',
    message: 'That will make their whole day',
  },
  {
    test: (t) => /buy\s+(milk|groceries|vegetables|fruits)/i.test(t),
    emoji: '🛒',
    message: 'The fridge will thank you',
  },
  {
    test: (t) => /^(drink\s+water|hydrate)/i.test(t),
    emoji: '💧',
    message: 'Your body will thank you!',
  },
  {
    test: (t) => /^(go\s+to\s+(the\s+)?gym|workout|exercise|run|jog)/i.test(t),
    emoji: '💪',
    message: 'Future you is already proud',
  },
  {
    test: (t) => /^(take\s+a\s+break|relax|rest|nap)/i.test(t),
    emoji: '☕',
    message: 'You deserve it. Take your time',
  },
  {
    test: (t) => /^(read|finish\s+reading|read\s+a\s+book)/i.test(t),
    emoji: '📖',
    message: 'A chapter a day keeps boredom away',
  },
  {
    test: (t) => /happy\s*birthday/i.test(t),
    emoji: '🎂',
    message: "Don't forget the cake!",
  },
  {
    test: (t) => /^(cook|make)\s+(dinner|lunch|breakfast|food)/i.test(t),
    emoji: '🍳',
    message: 'Homemade always tastes better',
  },
  {
    test: (t) => /^(clean|tidy|organize)\s+(the\s+)?(house|room|desk|kitchen)/i.test(t),
    emoji: '✨',
    message: 'A clean space, a clear mind',
  },
  {
    test: (t) => /^(walk|feed|play\s+with)\s+(the\s+)?(dog|cat|pet)/i.test(t),
    emoji: '🐾',
    message: "They're already wagging their tail",
  },
  {
    test: (t) => /^(water|tend)\s+(the\s+)?(plants|garden|flowers)/i.test(t),
    emoji: '🌱',
    message: 'Watch them grow!',
  },
  {
    test: (t) => /^(pay|settle)\s+(the\s+)?(bills?|rent|emi)/i.test(t),
    emoji: '📋',
    message: "Done is done. One less thing to worry about",
  },
  {
    test: (t) => /^(study|revise|prepare\s+for|exam|homework)/i.test(t),
    emoji: '📚',
    message: 'You got this. One topic at a time',
  },
  {
    test: (t) => /^(sleep|go\s+to\s+(bed|sleep)|early\s+night)/i.test(t),
    emoji: '🌙',
    message: 'Good sleep is a superpower',
  },
  {
    test: (t) => /^(meditat|pray|journal)/i.test(t),
    emoji: '🧘',
    message: 'A few quiet minutes go a long way',
  },
  {
    test: (t) => /^(save|budget|invest)/i.test(t),
    emoji: '🪙',
    message: 'Small steps build big futures',
  },
];

export function checkTitleEasterEgg(title: string): { emoji: string; message: string } | null {
  const trimmed = title.trim();
  for (const trigger of titleTriggers) {
    if (trigger.test(trimmed)) {
      return { emoji: trigger.emoji, message: trigger.message };
    }
  }
  return null;
}

// ─── Completion encouragement ───────────────────────────────────
// Called when a user marks a task as DONE. Returns a random message
// but only ~40% of the time so it doesn't get annoying.

const completionMessages = [
  { emoji: '🎉', message: 'Nice work! One down' },
  { emoji: '👏', message: 'Done and dusted!' },
  { emoji: '⭐', message: "Look at you go!" },
  { emoji: '🙌', message: 'That feels good, right?' },
  { emoji: '✅', message: 'Checked off. Well done!' },
  { emoji: '🏅', message: "You're on a roll!" },
  { emoji: '😊', message: 'Progress feels great' },
  { emoji: '💪', message: 'Crushed it!' },
  { emoji: '🌟', message: 'Another one bites the dust' },
  { emoji: '👍', message: 'Keep it up!' },
];

export function getCompletionMessage(): { emoji: string; message: string } | null {
  // Only fire ~35% of the time
  if (Math.random() > 0.35) return null;
  return completionMessages[Math.floor(Math.random() * completionMessages.length)];
}

// ─── Milestone detection ────────────────────────────────────────
// Tracks task creation count in localStorage.

const MILESTONE_KEY = 'tm_milestones';

interface Milestones {
  tasksCreated: number;
  celebrated: number[]; // milestone counts already celebrated
}

function getMilestones(): Milestones {
  try {
    const raw = localStorage.getItem(MILESTONE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return { tasksCreated: 0, celebrated: [] };
}

function saveMilestones(m: Milestones) {
  localStorage.setItem(MILESTONE_KEY, JSON.stringify(m));
}

const milestoneMessages: Record<number, { emoji: string; message: string }> = {
  1:   { emoji: '🎯', message: 'Your first task! This is where it begins' },
  10:  { emoji: '🔥', message: "10 tasks created. You're getting organized!" },
  25:  { emoji: '📈', message: '25 tasks! You really mean business' },
  50:  { emoji: '🏆', message: '50 tasks - you\'re a planning pro now' },
  100: { emoji: '💯', message: '100 tasks! Legendary organizer status' },
  200: { emoji: '🚀', message: '200 tasks. Nothing stops you!' },
  500: { emoji: '👑', message: '500 tasks. You should teach a class' },
};

export function recordTaskCreated(): { emoji: string; message: string } | null {
  const m = getMilestones();
  m.tasksCreated += 1;
  const count = m.tasksCreated;
  const milestone = milestoneMessages[count];

  if (milestone && !m.celebrated.includes(count)) {
    m.celebrated.push(count);
    saveMilestones(m);
    return milestone;
  }

  saveMilestones(m);
  return null;
}

// ─── Time-based greeting ────────────────────────────────────────

export function getTimeGreeting(name?: string): string {
  const hour = new Date().getHours();
  const displayName = name || 'there';

  if (hour >= 5 && hour < 12) return `Good morning, ${displayName}`;
  if (hour >= 12 && hour < 17) return `Good afternoon, ${displayName}`;
  if (hour >= 17 && hour < 21) return `Good evening, ${displayName}`;
  if (hour >= 1 && hour < 5) return `You're up late, ${displayName}`;
  return `Good night, ${displayName}`;
}

// ─── Zero overdue ───────────────────────────────────────────────

export function getZeroOverdueMessage(): { emoji: string; message: string } {
  const messages = [
    { emoji: '🏆', message: 'Zero overdue — clean slate!' },
    { emoji: '✨', message: 'All caught up. Nothing overdue!' },
    { emoji: '😌', message: 'No overdue tasks. Breathe easy' },
    { emoji: '🎯', message: 'Right on schedule. No overdue tasks' },
  ];
  return messages[Math.floor(Math.random() * messages.length)];
}
