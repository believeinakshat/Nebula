# How Sila was made

It remembers who you forgot to call.

| | |
|---|---|
| First version | March 2026 |
| Rebuilt | December 2026 |
| Design language | Claymorphism |
| Made by | Akshat Sharma |

## The idea

It's easy to lose a customer because nobody called them back. Not on purpose. The day was busy and the name was in somebody's notebook.

So Sila keeps the list. If you sell, it tells you who to call and why. If you run the team, it shows who is being forgotten while there's still time to call.

## How it got here

1. **Started as a scoreboard.** The first version was called Nebula. It gave estate agents points for calls and meetings. Fun, but points don't call anyone back.
2. **Threw it out and asked a better question.** Not "who worked hardest?" but "who is waiting for us?" That became one list for the day, with the next thing always on top.
3. **Made every suggestion explain itself.** When a product fits a customer, you see what fits, what doesn't and what nobody has asked yet.
4. **Gave everyone their own view.** Salespeople see their own customers. Admins see the company and decide who can do what. The platform team sees totals, never a customer's name.
5. **Added accounts and AI scores.** Real logins, with the access rules inside the database. Claude can score each customer and say why. Both are built and tested on my laptop, but not switched on here yet.
6. **Opened the door to everyone.** It only spoke real estate. Now each company picks its type, and Sila changes its words and its matching to suit.

## Ideas that didn't make it

- **A star map of customers.** Fading stars for forgotten people. Poetic, but a list is quicker when the phone is ringing.
- **The leaderboard.** It rewarded being busy. A customer doesn't care who's on top.
- **The name Nebula.** A cloud of dust in space. Sila says what the thing is for.

## Colours and look

| Colour | Code | Used for |
|---|---|---|
| Off-white | `#F1EDEE` | The page |
| Light grey | `#C3C2C7` | Soft edges |
| Grey | `#9496A0` | Quiet details |
| Slate | `#373F51` | Text and main buttons |
| Blue | `#008DD5` | Links, and half the logo |
| Coral | `#FC6471` | The other half of the logo |
| Green | `#16DB93` | In touch |
| Rose | `#E43F6F` | Gone quiet |

Two people, and two hooks holding on to each other. Together they make an S. Font: Manrope.

## Tools

- **Built with:** Next.js, React, TypeScript
- **Accounts and data:** Supabase, PostgreSQL
- **AI scores:** Claude
- **Tests:** Node.js test runner, PGlite

## Skills it took

Product thinking, Workflow design, Access and roles, Database rules, AI prompts, Writing.

## Good to know

- The people, companies and prices in the demo are made up, and it saves only in your browser.
- The AI scores in the demo were written in advance as examples. A score is an opinion, not a proven chance.
- Three days for a call and seven for "gone quiet" are rules of thumb, not research.

---

[See this page on my portfolio](https://believeinakshat.vercel.app/made/index.html#sila). It's written from `src/made/projects.json` in the Portfolio repo, so change it there.
