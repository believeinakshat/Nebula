<img src="docs/believe-in-akshat.svg" alt="Believe in Akshat" width="96">

# Nebula

**A CRM for real estate agencies.** Agents see who to call next, agency admins run the team, and the platform team looks after the agencies that subscribe.

## Three roles

| Role | Sees | Can do |
|---|---|---|
| Agent | Their own buyers | Log calls, viewings and offers, move deals along, plan tasks, match homes to buyers |
| Agency admin | The whole agency | Assign buyers, invite people, switch each person's access on or off, set targets |
| Platform team | Totals for each agency, never a buyer | Approve or pause agencies, change plans, follow monthly income |

One admin is the owner. Only the owner can change the plan, and nobody can remove the owner's access.

## How it works

- **Log once.** A call, viewing or offer moves the deal, fills the agent's targets and updates the team page.
- **Nobody is forgotten.** A call is due after 3 days without contact, and a buyer has gone quiet after 7. A new enquiry needs a call the same day. These are rules of thumb, not research.
- **Access is per person.** Adding buyers, recording deals, changing listings, seeing the whole team and downloading buyers each have their own switch.
- **Seats follow the plan.** Invited people hold a seat. Pausing someone frees it, and their open buyers go back to "No agent".

## Limits

- This is a working demo. You switch between people from a menu, so there are no logins and the access rules aren't real security.
- Everything is saved in one browser. A team can't share it yet.
- The people, agencies, homes and prices are made up. No email is sent and nobody is charged.

## Run it

Needs Node.js 22 or newer.

```
npm install
npm run dev
```

`npm test` checks the rules, and `npm run export -- ../Portfolio/public/nebula` copies the finished page into the Portfolio.

Built with Next.js, React and TypeScript.
