// Curated copypasta library for the Ctrl+K palette's 'Snippets' section.
// Evergreen, chat-safe humor only: no slurs, no sexual content.
//
// Keep IDs stable: the snippet store uses them to key favorites and aliases, so
// removing a built-in snippet silently drops that data for anyone who used it.

import type { TranslateFn } from '../i18n';

export interface Snippet {
  id: string;
  title: string;
  category: 'Classic' | 'Hype' | 'Reaction' | 'F / RIP' | 'Forsen Lore' | 'Long Classic' | 'Meme' | 'Chat Commands';
  content: string;
  keywords?: string;
}

type BuiltInSnippetDef = Omit<Snippet, 'title'> & ({ title: string; titleKey?: undefined } | { titleKey: string; title?: undefined });

const SNIPPETS: BuiltInSnippetDef[] = [
  {
    id: 'doritos-pope',
    titleKey: 'command-palette-copypastas-doritos-pope',
    category: 'Classic',
    content: "Doritos & Mountain Dew? In MY gamer house? It's more likely than you think.",
  },
  {
    id: 'guy-fieri',
    titleKey: 'command-palette-copypastas-guy-fieri',
    category: 'Classic',
    content: 'Welcome to Flavortown, population: this chat.',
  },
  {
    id: 'low-tier-god',
    titleKey: 'command-palette-copypastas-low-tier-god',
    category: 'Classic',
    content: "You are everything that's wrong with this chat. You are a sub-human. You don't deserve to be here.",
  },
  {
    id: 'ok-boomer',
    titleKey: 'command-palette-copypastas-ok-boomer',
    category: 'Classic',
    content: 'OK Boomer',
  },
  {
    id: 'thanks-doc',
    titleKey: 'command-palette-copypastas-thanks-doc',
    category: 'Classic',
    content: 'thanks doc',
    keywords: 'dr disrespect',
  },
  {
    id: 'doctor-says',
    titleKey: 'command-palette-copypastas-doctor-says',
    category: 'Classic',
    content: 'doctor says I have a bad case of the yikes',
  },
  {
    id: 'salt-supreme',
    titleKey: 'command-palette-copypastas-salt-supreme',
    category: 'Classic',
    content: 'I would like to subscribe to your salt newsletter',
  },
  {
    id: 'i-have-questions',
    titleKey: 'command-palette-copypastas-i-have-questions',
    category: 'Classic',
    content: 'I have so many questions, and so few of them are appropriate.',
  },

  { id: 'lets-go', titleKey: 'command-palette-copypastas-lets-go', category: 'Hype', content: "LET'S GOOOOOOOOOO" },
  { id: 'pog-spam', titleKey: 'command-palette-copypastas-pog-spam', category: 'Hype', content: 'POGGERS POGGERS POGGERS POGGERS POGGERS' },
  { id: 'w-stream', titleKey: 'command-palette-copypastas-w-stream', category: 'Hype', content: 'W stream' },
  { id: 'l-stream', titleKey: 'command-palette-copypastas-l-stream', category: 'F / RIP', content: 'L stream' },
  { id: 'absolute-cinema', titleKey: 'command-palette-copypastas-absolute-cinema', category: 'Hype', content: 'Absolute cinema 🍿' },
  { id: 'tuned-in', titleKey: 'command-palette-copypastas-tuned-in', category: 'Hype', content: 'TUNED IN. LOCKED IN. CAPS LOCKED IN.' },
  { id: 'clip-it', titleKey: 'command-palette-copypastas-clip-it', category: 'Hype', content: 'CLIP IT CLIP IT CLIP IT CLIP IT' },
  { id: 'goated', titleKey: 'command-palette-copypastas-goated', category: 'Hype', content: 'GOATED with the sauce 🐐' },
  { id: 'cooking', titleKey: 'command-palette-copypastas-cooking', category: 'Hype', content: 'HE IS COOKING 👨‍🍳🔥' },
  {
    id: 'every-time',
    titleKey: 'command-palette-copypastas-every-time',
    category: 'Hype',
    content: 'EVERY TIME. EVERY SINGLE TIME. THIS GUY DOES NOT MISS.',
  },
  {
    id: 'oh-my-god',
    titleKey: 'command-palette-copypastas-oh-my-god',
    category: 'Hype',
    content: "OH MY GOD HE'S DOING IT. HE'S ACTUALLY DOING IT.",
  },
  {
    id: 'standing-ovation',
    titleKey: 'command-palette-copypastas-standing-ovation',
    category: 'Hype',
    content: '👏 standing 👏 ovation 👏',
  },
  {
    id: 'chefs-kiss',
    titleKey: 'command-palette-copypastas-chefs-kiss',
    category: 'Hype',
    content: '🤌 magnifique 🤌',
  },
  {
    id: 'lock-the-thread',
    titleKey: 'command-palette-copypastas-lock-the-thread',
    category: 'Hype',
    content: 'lock the thread, we found the best one',
  },
  {
    id: 'down-bad',
    titleKey: 'command-palette-copypastas-down-bad',
    category: 'Hype',
    content: 'down BAD for this chat right now',
  },

  { id: 'omegalul', title: 'OMEGALUL', category: 'Reaction', content: 'OMEGALUL OMEGALUL OMEGALUL' },
  { id: 'lulw', title: 'LULW', category: 'Reaction', content: 'LULW LULW LULW' },
  { id: 'sadge', title: 'Sadge', category: 'Reaction', content: 'Sadge 😔' },
  { id: 'pepega', title: 'Pepega', category: 'Reaction', content: 'Pepega Clap 👏' },
  { id: 'monkas', title: 'monkaS', category: 'Reaction', content: 'monkaS monkaS monkaS' },
  { id: 'copium', title: 'COPIUM', category: 'Reaction', content: 'COPIUM' },
  { id: 'hopium', title: 'HOPIUM', category: 'Reaction', content: 'HOPIUM' },
  { id: 'no-way', titleKey: 'command-palette-copypastas-no-way', category: 'Reaction', content: 'NO WAY 😱' },
  { id: 'aware', title: 'aware', category: 'Forsen Lore', keywords: 'forsen', content: 'aware' },
  { id: 'plot-twist', titleKey: 'command-palette-copypastas-plot-twist', category: 'Reaction', content: 'plot twist 😳' },
  { id: 'gigachad', title: 'GIGACHAD', category: 'Reaction', content: 'GIGACHAD 💪' },
  { id: 'mald', title: 'MALDING', category: 'Reaction', content: 'MALDING' },
  { id: 'sus', title: 'sus', category: 'Reaction', content: 'sus 😳' },
  { id: 'my-honest-reaction', titleKey: 'command-palette-copypastas-my-honest-reaction', category: 'Reaction', content: 'my honest reaction:' },
  { id: 'skill-issue', titleKey: 'command-palette-copypastas-skill-issue', category: 'Reaction', content: 'skill issue ngl' },
  { id: 'cope-seethe', titleKey: 'command-palette-copypastas-cope-seethe', category: 'Reaction', content: 'cope, seethe, mald' },
  { id: 'ratio', titleKey: 'command-palette-copypastas-ratio', category: 'Reaction', content: 'ratio + L + you fell off' },
  { id: 'real-this-time', titleKey: 'command-palette-copypastas-real-this-time', category: 'Reaction', content: 'no way 😨 for real this time 😨' },
  { id: 'i-am-here', titleKey: 'command-palette-copypastas-i-am-here', category: 'Reaction', content: 'and yet, here I am, on a Tuesday night, in this chat' },

  { id: 'press-f', titleKey: 'command-palette-copypastas-press-f', category: 'F / RIP', keywords: 'pay respects', content: 'Press F to pay respects' },
  { id: 'big-f', title: 'F', category: 'F / RIP', content: 'F' },
  { id: 'rip-chat', titleKey: 'command-palette-copypastas-rip-chat', category: 'F / RIP', content: 'RIP chat 🪦' },
  { id: 'rip-bozo', titleKey: 'command-palette-copypastas-rip-bozo', category: 'F / RIP', content: 'RIP BOZO 🤡' },
  { id: 'gn-king', titleKey: 'command-palette-copypastas-gn-king', category: 'F / RIP', content: 'goodnight sweet prince 🫡' },
  { id: 'we-lost-him', titleKey: 'command-palette-copypastas-we-lost-him', category: 'F / RIP', content: 'we lost him chat' },

  { id: 'bald-spot', titleKey: 'command-palette-copypastas-bald-spot', category: 'Forsen Lore', content: 'bald spot' },
  { id: 'forsen-bait', title: 'forsenBaited', category: 'Forsen Lore', content: 'forsenBaited' },
  { id: 'last-name-eee', titleKey: 'command-palette-copypastas-last-name-eee', category: 'Forsen Lore', content: 'last name eee, first name V' },
  { id: 'forsen-cake', titleKey: 'command-palette-copypastas-forsen-cake', category: 'Forsen Lore', content: 'It was at this moment, that he knew. He f*cked up.' },
  { id: 'forsen-aware', titleKey: 'command-palette-copypastas-forsen-aware', category: 'Forsen Lore', content: 'I am aware that you are aware that I am aware that you are aware' },
  { id: 'tea-baggers', titleKey: 'command-palette-copypastas-tea-baggers', category: 'Forsen Lore', content: 'tea baggers' },
  { id: 'okayeg', title: 'Okayeg', category: 'Forsen Lore', content: 'Okayeg' },

  {
    id: 'doritos-detective',
    titleKey: 'command-palette-copypastas-doritos-detective',
    category: 'Long Classic',
    keywords: 'evidence crumbs',
    content: `I have collected three pieces of evidence so far. (1) An empty bag of Doritos under his desk. (2) A trail of orange crumbs leading to the chat. (3) A faint, but unmistakable, smell of Mountain Dew in the air. Conclusion: gamer detected, opinion respectfully accepted.`,
  },
  {
    id: 'navy-seal',
    titleKey: 'command-palette-copypastas-navy-seal',
    category: 'Long Classic',
    keywords: 'gorilla warfare',
    content: `What the heck did you just say about me, you little noob? I'll have you know I graduated top of my class in Twitch chat, and I've been involved in numerous secret raids on Hasan's stream, and I have over 300 confirmed Pogs. I am trained in gorilla warfare and I'm the top emote spammer in the entire Twitch app. You are nothing to me but just another sub. I will wipe you the heck out with precision the likes of which has never been seen before on this platform, mark my heckin words.`,
  },
  {
    id: 'andy-bernard',
    titleKey: 'command-palette-copypastas-andy-bernard',
    category: 'Long Classic',
    keywords: 'the office andy bernard',
    content: `I wish there was a way to know you're in the good old days before you've actually left them.`,
  },
  {
    id: 'be-water',
    titleKey: 'command-palette-copypastas-be-water',
    category: 'Long Classic',
    keywords: 'bruce lee',
    content: `Empty your mind. Be formless, shapeless — like water. You put water into a cup, it becomes the cup. You put it into a teapot, it becomes the teapot. Now water can flow, or it can crash. Be water, my friend.`,
  },
  {
    id: 'totinos-line',
    titleKey: 'command-palette-copypastas-totinos-line',
    category: 'Long Classic',
    content: `Me waiting in the Totinos Party Line, watching this stream live, knowing full well I should be in bed by now, but also knowing that absolute cinema waits for no one.`,
  },
  {
    id: 'comrade-pasta',
    titleKey: 'command-palette-copypastas-comrade-pasta',
    category: 'Long Classic',
    keywords: 'soviet counter revolutionary',
    content: `Comrade, I have found a counter-revolutionary in the chat. The evidence: they used a non-approved emote, complained about loading screens, and have shown three (3) signs of being a casual. Sentence: hard labor in the salt mines of /r/livestreamfail until they understand the importance of grinding for chat rep.`,
  },
  {
    id: 'fast-food-worker',
    titleKey: 'command-palette-copypastas-fast-food-worker',
    category: 'Long Classic',
    content: `I work the drive-thru. A car pulls up. I ask for their order. They say, "I'll have what HE'S having." I look back. The kitchen is empty. The grill is off. I have been alone in this restaurant for six hours.`,
  },
  {
    id: 'i-am-12',
    titleKey: 'command-palette-copypastas-i-am-12',
    category: 'Long Classic',
    content: "I'm 12 and what is this",
  },
  {
    id: 'gamer-girl-water',
    titleKey: 'command-palette-copypastas-gamer-girl-water',
    category: 'Long Classic',
    content: "I would buy gamer girl water at $40 a bottle if it meant I got to leave this chat one hour earlier.",
  },
  {
    id: 'chilis-greeter',
    titleKey: 'command-palette-copypastas-chilis-greeter',
    category: 'Long Classic',
    content: "Hi welcome to Chili's. Will it be the chat tonight, sir, or shall I get you a table by the window?",
  },
  {
    id: 'aware-aware-aware',
    titleKey: 'command-palette-copypastas-aware-aware-aware',
    category: 'Long Classic',
    content: `I am aware that you spam this in chat. You are aware that I am aware that you spam this in chat. I am aware that you are aware that I am aware. We are all aware. The awareness has reached critical mass.`,
  },
  {
    id: 'mom-said-its-my-turn',
    titleKey: 'command-palette-copypastas-mom-said-its-my-turn',
    category: 'Long Classic',
    content: "mom said it's my turn on the twitch",
  },
  {
    id: 'water-bottle-orange-juice',
    titleKey: 'command-palette-copypastas-water-bottle-orange-juice',
    category: 'Long Classic',
    content: `I have a bottle of orange juice on my desk. Has been there since this stream started. It is now warm. I refuse to leave my chair. This stream owns me now.`,
  },
  {
    id: 'who-up-watching',
    titleKey: 'command-palette-copypastas-who-up-watching',
    category: 'Long Classic',
    content: 'who up watching they stream rn',
  },
  {
    id: 'mom-gets-home',
    titleKey: 'command-palette-copypastas-mom-gets-home',
    category: 'Long Classic',
    content: 'mom gets home in 5 minutes and the dishes still aren\'t done. AND YET I AM HERE',
  },
  {
    id: 'dad-card-pasta',
    titleKey: 'command-palette-copypastas-dad-card-pasta',
    category: 'Long Classic',
    content: "Dad gave me the card to buy groceries. I bought 300 bits instead. Dad doesn't know yet. PrayBee",
  },

  { id: 'shrug', titleKey: 'command-palette-copypastas-shrug', category: 'Meme', content: '¯\\_(ツ)_/¯' },
  { id: 'flip-table', titleKey: 'command-palette-copypastas-flip-table', category: 'Meme', content: '(╯°□°)╯︵ ┻━┻' },
  { id: 'put-table-back', titleKey: 'command-palette-copypastas-put-table-back', category: 'Meme', content: '┬─┬ ノ( ゜-゜ノ)' },
  { id: 'lenny', titleKey: 'command-palette-copypastas-lenny', category: 'Meme', content: '( ͡° ͜ʖ ͡°)' },
  { id: 'this-is-fine', titleKey: 'command-palette-copypastas-this-is-fine', category: 'Meme', content: 'This is fine. 🔥🐕🔥' },
  { id: 'why-no-talk', titleKey: 'command-palette-copypastas-why-no-talk', category: 'Meme', content: 'why are you not talking' },
  { id: 'first', titleKey: 'command-palette-copypastas-first', category: 'Meme', content: 'first' },
  { id: 'subbed', titleKey: 'command-palette-copypastas-subbed', category: 'Meme', content: 'just subbed 🎉' },
  { id: 'no-thoughts', titleKey: 'command-palette-copypastas-no-thoughts', category: 'Meme', content: 'no thoughts head empty 🧠' },
  { id: 'rent-free', titleKey: 'command-palette-copypastas-rent-free', category: 'Meme', content: 'living rent free in my head' },
  { id: 'touch-grass', titleKey: 'command-palette-copypastas-touch-grass', category: 'Meme', content: 'touch grass 🌱' },
  { id: 'ratio-fell-off', titleKey: 'command-palette-copypastas-ratio-fell-off', category: 'Meme', content: 'you fell off' },
  { id: 'cinemax', titleKey: 'command-palette-copypastas-cinemax', category: 'Meme', content: 'this is cinemax tier content' },
  { id: 'tax-fraud', titleKey: 'command-palette-copypastas-tax-fraud', category: 'Meme', content: 'just committed tax fraud LULW' },
  { id: 'i-fear-no-man', titleKey: 'command-palette-copypastas-i-fear-no-man', category: 'Meme', content: 'I fear no man. But that emote… it scares me.' },
  { id: 'ad-block', titleKey: 'command-palette-copypastas-ad-block', category: 'Meme', content: 'block him chat, you don\'t need this in your life' },
  { id: 'reading-comprehension', titleKey: 'command-palette-copypastas-reading-comprehension', category: 'Meme', content: 'this chat has the reading comprehension of a brick wall' },
  { id: 'modern-problems', titleKey: 'command-palette-copypastas-modern-problems', category: 'Meme', content: 'modern problems require modern solutions' },
  { id: 'thanks-i-hate-it', titleKey: 'command-palette-copypastas-thanks-i-hate-it', category: 'Meme', content: 'thanks, I hate it' },

  { id: 'cmd-shrug', title: '/me shrug', category: 'Chat Commands', keywords: 'slash me action italic', content: '/me ¯\\_(ツ)_/¯' },
  { id: 'cmd-uniquechat', title: '/uniquechat', category: 'Chat Commands', keywords: 'slash unique r9k', content: '/uniquechat' },
  { id: 'cmd-uniquechat-off', title: '/uniquechatoff', category: 'Chat Commands', content: '/uniquechatoff' },
  { id: 'cmd-emoteonly', title: '/emoteonly', category: 'Chat Commands', content: '/emoteonly' },
  { id: 'cmd-emoteonly-off', title: '/emoteonlyoff', category: 'Chat Commands', content: '/emoteonlyoff' },
  { id: 'cmd-slow', title: '/slow 30', category: 'Chat Commands', keywords: 'slash slowmode 30 seconds', content: '/slow 30' },
  { id: 'cmd-slow-off', title: '/slowoff', category: 'Chat Commands', content: '/slowoff' },
  { id: 'cmd-subscribers', title: '/subscribers', category: 'Chat Commands', content: '/subscribers' },
  { id: 'cmd-subscribers-off', title: '/subscribersoff', category: 'Chat Commands', content: '/subscribersoff' },
  { id: 'cmd-followers', title: '/followers 10m', category: 'Chat Commands', keywords: 'slash followermode', content: '/followers 10m' },
  { id: 'cmd-followers-off', title: '/followersoff', category: 'Chat Commands', content: '/followersoff' },
  { id: 'cmd-clear', title: '/clear', category: 'Chat Commands', keywords: 'clear chat wipe', content: '/clear' },
  { id: 'cmd-marker', title: '/marker', category: 'Chat Commands', keywords: 'stream marker vod chapter', content: '/marker' },
  { id: 'cmd-color', title: '/color FF0000', category: 'Chat Commands', keywords: 'slash color name red hex', content: '/color FF0000' },
  { id: 'cmd-vip', title: '/vip <user>', category: 'Chat Commands', content: '/vip ' },
  { id: 'cmd-unvip', title: '/unvip <user>', category: 'Chat Commands', content: '/unvip ' },
  { id: 'cmd-mod', title: '/mod <user>', category: 'Chat Commands', content: '/mod ' },
  { id: 'cmd-unmod', title: '/unmod <user>', category: 'Chat Commands', content: '/unmod ' },
  { id: 'cmd-timeout', title: '/timeout <user> 600', category: 'Chat Commands', keywords: 'timeout ban 10 minutes', content: '/timeout ' },
  { id: 'cmd-untimeout', title: '/untimeout <user>', category: 'Chat Commands', content: '/untimeout ' },
  { id: 'cmd-ban', title: '/ban <user>', category: 'Chat Commands', content: '/ban ' },
  { id: 'cmd-unban', title: '/unban <user>', category: 'Chat Commands', content: '/unban ' },
  { id: 'cmd-raid', title: '/raid <channel>', category: 'Chat Commands', content: '/raid ' },
  { id: 'cmd-unraid', title: '/unraid', category: 'Chat Commands', content: '/unraid' },
  { id: 'cmd-host', title: '/shoutout <user>', category: 'Chat Commands', keywords: 'host shoutout so', content: '/shoutout ' },
  { id: 'cmd-commercial', title: '/commercial 30', category: 'Chat Commands', keywords: 'ads commercial break', content: '/commercial 30' },
  { id: 'cmd-poll', title: '/poll', category: 'Chat Commands', content: '/poll' },
  { id: 'cmd-prediction', title: '/prediction', category: 'Chat Commands', content: '/prediction' },
];

export function getBuiltInSnippets(t: TranslateFn): Snippet[] {
  return SNIPPETS.map((s) => ({
    id: s.id,
    title: s.titleKey !== undefined ? t(s.titleKey) : s.title,
    category: s.category,
    content: s.content,
    ...(s.keywords ? { keywords: s.keywords } : {}),
  }));
}

export const BUILTIN_SNIPPET_IDS: ReadonlySet<string> = new Set(SNIPPETS.map((s) => s.id));
