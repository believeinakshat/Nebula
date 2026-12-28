<img src="docs/believe-in-akshat.svg" alt="Believe in Akshat" width="96">

# Nebula

**A CRM for real estate agencies.** Agents get one list for the day, agency admins run the team, and the platform team looks after the agencies that subscribe.

## Three roles

| Role | Sees | Can do |
|---|---|---|
| Agent | Their own buyers | Log what happened, plan next steps, book viewings, see which homes fit and why |
| Agency admin | The whole agency, plus where buyers come from and where they stop | Assign buyers, invite people, switch each person's access on or off, set targets |
| Platform team | Totals for each agency, never a buyer | Approve or pause agencies, change plans, follow monthly income |

One admin is the owner. Only the owner can change the plan, and nobody can remove the owner's access.

## How it works

- **One list for the day.** Calls, tasks, viewings and buyers without a plan sit in one list. The top one is ready to finish, and the next takes its place.
- **Find anything.** Press `/` to search buyers, homes and pages.
- **Log once.** A call, viewing or offer moves the deal, fills the agent's targets and updates the team page.
- **Nobody is forgotten.** A call is due after 3 days without contact, and a buyer has gone quiet after 7. A new enquiry needs a call the same day. These are rules of thumb, not research. Someone with a call or viewing already planned isn't flagged.
- **Every buyer has a next step.** Plan a call, a task or a viewing, or say why you're waiting. Buyers without one get their own list.
- **Viewings teach the match.** After a viewing, say how it went. If someone said no because there was no balcony, Nebula asks whether to save that as a must-have.
- **Matches come with reasons.** Each home shows what fits, what doesn't and what nobody knows yet. There's no score.
- **Homes get checked.** Each home shows who last checked it and when. After 7 days it asks for a new check.
- **One note can fill in the rest.** Type "2-bed in Marina, up to 2.5M, call Friday", look at the changes and agree. It uses simple word rules, not AI.
- **Nothing gets lost in a handover.** Plans move with the buyer, and the new agent gets a short summary.
- **Access is per person.** Adding buyers, recording deals, adding homes, seeing the whole team and downloading buyers each have their own switch.
- **Seats follow the plan.** Invited people hold a seat. Pausing someone frees it, and their open buyers go back to "No agent".

## Accounts

Nebula can run as a demo only, or with real accounts next to the demo.

- People sign up with an email and password, start an agency or join one that invited them. The platform team approves new agencies.
- Each agency's data is kept apart, and agents only get their own buyers unless an admin allows more. The rules are in the database ([supabase/setup.sql](supabase/setup.sql)), so changing the page in a browser doesn't get around them. `npm test` tries to break them.
- If two people change the same buyer at once, the second one is told instead of overwriting the first. If the connection drops, changes wait and save when it's back.
- To try it on your own computer without Supabase, run `npm run logins`. To turn it on for real, follow [docs/logins.md](docs/logins.md).

## AI scores

- Claude gives each open buyer a score from 0 to 100 with its reasons and one thing to do next. The best chances come first in the list of calls.
- Admins can have Claude score how each agent looks after their buyers. It sees counts only, never what someone typed, and agents see the same words their manager sees.
- Known names, emails and phone numbers are cut out before anything is sent. Only the server can write a score.
- A score is Claude's opinion, not a proven chance. Nebula keeps the numbers behind each one, so they can be compared with what really happened and used to train its own model later.
- The scores in the demo are examples written in advance. To switch on real ones, follow [docs/ai-scoring.md](docs/ai-scoring.md).

## Limits

- In the demo you switch between people from a menu, so its access rules aren't real security. With accounts turned on, the database enforces them.
- The note reader only knows common words in English, and only the areas in its list or on your homes.
- The demo is saved in one browser. A team shares its work only with accounts.
- The people, agencies, homes and prices in the demo are made up. Nobody is charged, and admins send invites from their own email.

## Run it

Needs Node.js 22 or newer.

```
npm install
npm run dev
```

`npm test` checks the rules, and `npm run export -- ../Portfolio/public/nebula` copies the finished page into the Portfolio.

Built with Next.js, React and TypeScript.
