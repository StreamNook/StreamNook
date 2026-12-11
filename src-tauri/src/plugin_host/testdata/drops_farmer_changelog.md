# Autopilot changes

## 0.5.10 (2026-12-11)

- Pokémon balls: once today's minutes are in, Autopilot leaves the ball alone and says when watching counts again, instead of calling it collected after day one. It goes back to it when the next day opens.
- The Great Ball you watch for only opens a Great Ball you got with a sub. Without one, Autopilot now leaves it alone, so it stops showing progress for a ball that can't move.
- Drops that need a linked game account still earn while you watch. Autopilot tells you once per game when a reward is waiting on a link, and when to link by if the campaign ends soon; a badge from the same drop is claimed even before you link.
- A slow or partial answer from Twitch no longer empties the drops list or drops a campaign.
- "Autopilot connected" shows once per account, not at every app start.

Needs StreamNook 8.9.5 or later.

## 0.5.9 (2026-12-03)

- Mine and Missing badges collect drops again on Windows. Since December 1, Twitch had been sending Autopilot empty answers, so it saw no drops in progress and found nothing to collect, while channel points still came in. Reported by eftar (SN-307).

Needs StreamNook 8.9.5 or later.

## 0.5.8 (2026-12-02)

- One mode switch leads the settings page: Off, Missing badges or All drops. Picking one starts it, and All drops collects your missing badges first. The status card shows the badge being collected and the next two, soonest-ending first.
- Missing badges goes after the badge that ends soonest, and switches to one ending sooner even mid-hunt.
- Pokémon tiers your account can't earn are left alone, like the Night Out Gastly unlock without the ball. A line that stalls is skipped for a day instead of being retried every 30 minutes, and Autopilot says which one it skipped.
- A Twitch timeout no longer ends a badge hunt as if it were earned.

Needs StreamNook 8.9.5 or later.

## 0.5.7 (2026-11-16)

- Missing badges: one switch sends Autopilot after the watch-time badges you don't have yet, going for new ones as soon as they open, with no time limit. StreamNook can keep collecting in the tray after you close its window, and can start with Windows straight into the tray, which says what it's collecting.
- A drop limited to certain channels is worked on any listed channel that is live in its category, even when Twitch's per-channel list leaves it out.
- An idle Autopilot tries a drop again a few minutes after finding no live channel, so a new drop is picked up soon after its streams go live instead of up to an hour later.
- A Pokémon evolution line the app shows as locked is never worked.
- The settings page is one column, with a Right now card that shows what Autopilot is doing.

Needs StreamNook 8.9.2 or later.

## 0.5.6 (2026-10-22)

- Pokémon evolutions: with StreamNook 8.8.15, when no Pokémon is equipped to evolve, Autopilot equips one that can evolve, works its stages in evolution order and moves to the next line when it's done. A line you pick yourself is always kept. The Pokémon evolution switch on Autopilot's settings page turns it off.

## 0.5.5 (2026-10-16)

- Mine works again after you sign back in to Drops. Before, a Drops sign-in that was missing when Autopilot first asked left every later Mine doing nothing until the plugin was turned off and on.
- With StreamNook 8.8.12, Autopilot also lets go of an old Drops sign-in as soon as you sign out or switch accounts.

## 0.5.4 (2026-10-09)

- Drops count again: Twitch changed how it credits watch time, and Autopilot's progress stopped after a minute or two on every game. It now watches the way a player does, at the lowest quality, without downloading any video, so drop progress climbs about a minute every minute.
- Badges only certain channels give are found again when those channels go live.
- Autopilot resumes on its own after a restart more reliably, and a change made in one place no longer undoes one made in another.

Needs StreamNook 8.8.0 or later.
