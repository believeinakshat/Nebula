<img src="docs/believe-in-akshat.svg" alt="Believe in Akshat" width="96">

# Sila

**A CRM for any business that sells to people.** Sila (صلة) is Arabic for "connection". Salespeople get one list for the day, admins run the team, and nobody gets forgotten.

## What it does, and who it helps

- **If you sell,** you don't have to remember who's waiting. Do the thing at the top of the list and tap what happened. The next one is ready.
- **If you run the team,** you see who is being forgotten while there's still time to call. Nobody writes a report, because it fills up as people work.
- **Your customers** get called back. If their contact changes, the new person already knows what they want.

## It speaks your language

A company picks its type when it signs up. The type sets the words and the matching.

| Type | People and things | Matches on |
|---|---|---|
| Any business | Customers, products, meetings, salespeople | Kind of product, budget, and the features you list yourself, such as delivery or a warranty |
| Real estate | Buyers, homes, viewings, agents | Type of home, areas, budget, and things like a balcony or parking |

The demo has both: an office supplier and an estate agency. The words live in one file, [src/lib/trade.ts](src/lib/trade.ts), so another type can be added there.

## Three roles

| Role | Sees | Can do |
|---|---|---|
| Salesperson | Their own customers | Log what happened, plan next steps, book meetings, see which products fit and why |
| Admin | The whole company, plus where customers come from and where they stop | Assign customers, invite people, switch each person's access on or off, set targets |
| Platform team | Totals for each company, never a customer | Approve or pause companies, change plans, follow monthly income |

One admin is the owner. Only the owner can change the plan, and nobody can remove the owner's access.

## How it works

- **One list for the day.** Calls, tasks, meetings and customers without a plan sit in one list. The top one is ready to finish, and the next takes its place.
- **Find anything.** Press `/` to search customers, products and pages.
- **Log once.** A call, meeting or offer moves the deal, fills the person's targets and updates the team page.
- **Nobody is forgotten.** A call is due after 3 days without contact, and a customer has gone quiet after 7. A new enquiry needs a call the same day. These are rules of thumb, not research. Someone with a call or meeting already planned isn't flagged.
- **Every customer has a next step.** Plan a call, a task or a meeting, or say why you're waiting. Customers without one get their own list.
- **Contact in one tap.** Call, WhatsApp and Email open in your own apps. Sila doesn't send anything itself.
- **The same person isn't added twice.** Sila compares phone numbers, emails and names while you type. An admin can put two entries together, and nothing logged for either is lost. It never does that on its own.
- **Bring in a list.** Choose a CSV file or paste rows from a spreadsheet. You see what was understood, and who was left out, before anything is added.
- **New customers get shared out.** They go to whoever has the fewest open customers, or to the person you pick.
- **Customers can choose.** Hand them the screen and they say yes or no to each product and ask for a time. They don't see budgets, scores or notes. It works on your own device, not yet as a link you can send.
- **Offers have a history.** Each offer keeps its amount, date and name. A list shows what's left before the sale is finished, and you can write your own steps.
- **Hoped-for money stays apart from earned money.** The overview shows what open offers could bring in, by the month someone thinks they'll close. There are no made-up chances in it.
- **Meetings teach the match.** Afterwards, say how it went. If someone said no because there was no installation, Sila asks whether to save that as a must-have.
- **Matches come with reasons.** Each product shows what fits, what doesn't and what nobody knows yet.
- **Products get checked.** Each one shows who last checked its price and when. After 7 days it asks for a new check. Earlier prices are kept, with the date and who changed them.
- **One note can fill in the rest.** Type "Needs desks, up to 20K, call Friday", look at the changes and agree. It uses simple word rules, not AI.
- **Nothing gets lost in a handover.** Plans move with the customer, and the new person gets a short summary.
- **Access is per person.** Adding customers, recording deals, adding products, seeing the whole team and downloading customers each have their own switch.
- **Seats follow the plan.** Invited people hold a seat. Pausing someone frees it, and their open customers go back to "Not assigned".

## Accounts

Sila can run as a demo only, or with real accounts next to the demo.

- People sign up with an email and password, set up a company or join one that invited them. The platform team approves new companies.
- Each company's data is kept apart, and salespeople only get their own customers unless an admin allows more. The rules are in the database ([supabase/setup.sql](supabase/setup.sql)), so changing the page in a browser doesn't get around them. `npm test` tries to break them.
- If two people change the same customer at once, the second one is told instead of overwriting the first. If the connection drops, changes wait and save when it's back.
- To try it on your own computer without Supabase, run `npm run logins`. To turn it on for real, follow [docs/logins.md](docs/logins.md).

## AI scores

- Claude gives each open customer a score from 0 to 100 with its reasons and one thing to do next. The best chances come first in the list of calls.
- Admins can have Claude score how each salesperson looks after their customers. It sees counts only, never what someone typed, and people see the same words their manager sees.
- Known names, emails and phone numbers are cut out before anything is sent. Only the server can write a score.
- A score is Claude's opinion, not a proven chance. Sila keeps the numbers behind each one, so they can be compared with what really happened and used to train its own model later.
- The scores in the demo are examples written in advance. To switch on real ones, follow [docs/ai-scoring.md](docs/ai-scoring.md).

## Limits

- In the demo you switch between people from a menu, so its access rules aren't real security. With accounts turned on, the database enforces them.
- The note reader only knows common words in English, and only the areas, products and features it finds in Sila.
- A company can't change its type later. Renaming a feature forgets it on products saved before.
- Prices are in dirhams (AED) only.
- In the code and the database, customers are still called buyers, products listings and meetings viewings, from when Sila was only for real estate.
- The list of who changed what is only in the demo, under Settings. With accounts it has to be kept by the database, and that isn't built yet.
- With accounts, a salesperson is only warned about doubles among the customers they can see.
- Lists have to be CSV files of up to 500 rows. Excel files need saving as CSV first.
- The demo is saved in one browser. A team shares its work only with accounts.
- The people, companies, products, homes and prices in the demo are made up, and the phone numbers are ones kept free for films and books. Nobody is charged, and admins send invites from their own email.

## Run it

Needs Node.js 22 or newer.

```
npm install
npm run dev
```

`npm test` checks the rules, and `npm run export -- ../Portfolio/public/sila` copies the finished page into the Portfolio.

Built with Next.js, React and TypeScript.
