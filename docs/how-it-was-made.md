# How Sila was made

Who were you supposed to call today?

| | |
|---|---|
| First version | March 2026 |
| Rebuilt | December 2026 |
| Design language | Claymorphism |
| Made by | Akshat Sharma |

## The idea

You meant to call them back. Then the day got busy, and by the time you remembered, they'd bought from someone else.

Sila keeps track so you don't have to. Open it and you'll see who to call and why. If you run the team, you'll also see who's still waiting, while there's time to do something about it.

## How it got here

1. **It started as a points game.** The first version was called Nebula. Estate agents got points for calls and meetings. It was fun, but you could be winning and still forget a customer.
2. **Then I started again.** I dropped the points and built one list for the day. Whoever needs you most is at the top.
3. **Suggestions had to give a reason.** Sila doesn't just say a product suits someone. It shows what fits, what doesn't, and what you still need to ask.
4. **Everyone got their own view.** Salespeople see their own customers. Admins see the whole company and choose who can do what. The platform team only sees totals, never a customer's name.
5. **Accounts and AI scores came next.** People can have real logins, and the database itself checks what each person is allowed to see. Claude can score a customer and say why. I've built and tested both on my laptop, but they're not switched on here yet.
6. **It stopped being just for real estate.** Any business can lose track of a customer. So now you pick your type of business, and the words and suggestions change to match.
7. **Last, the boring but useful bits.** One tap to call. A warning before you add the same person twice. Offers that keep their history. And a screen you can hand to a customer so they can pick what they like.

## Ideas that didn't make it

- **The star map.** Every customer was a star, and the forgotten ones faded. It looked nice. It was also a slow way to find out who to call.
- **The leaderboard.** It showed who was busiest. It didn't show who was still waiting for a call.
- **The name Nebula.** It's a cloud in space, which tells you nothing about the app. Sila means connection, and that's what it's for.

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

Two hooks holding on to each other, with a dot for each person. Together they make an S. Font: Manrope.

## Tools

- **Built with:** Next.js, React, TypeScript
- **Accounts and data:** Supabase, PostgreSQL
- **AI scores:** Claude
- **Tests:** Node.js test runner, PGlite

## Skills it took

Product thinking, Workflow design, Access and roles, Database rules, AI prompts, Writing.

## Good to know

- The people, companies and prices in the demo are made up. Anything you change stays in your browser.
- The AI scores in the demo are examples written in advance. Even a real score is only an opinion, so don't treat it as a promise.
- Sila says to call after three days, and calls a customer "gone quiet" after seven. Those numbers are my rule of thumb, not research.

---

[See this page on my portfolio](https://believeinakshat.vercel.app/made/index.html#sila). It's written from `src/made/projects.json` in the Portfolio repo, so change it there.
