# Switching on AI scoring

Claude reads each customer's record and gives a score from 0 to 100, the reasons, and what to do next. For salespeople it reads counts of their last 30 days of work. It is a judgement, not a proven chance of a sale.

Do [logins.md](logins.md) first, because scoring needs real accounts. The demo only shows examples written in advance.

## What you do

1. **Make an Anthropic Console account** at platform.claude.com. It is separate from a claude.ai account and is paid by use.
2. **Set a monthly spending limit** there before anything else.
3. **Create an API key.** Treat it like a password: don't put it in the code, in GitHub or in a chat.
4. **Prepare the database.** In Supabase open the SQL Editor, paste all of `supabase/scoring.sql` and run it once.
5. **Store the key.** In Supabase open Edge Functions, then Secrets, and add `ANTHROPIC_API_KEY`.
6. **Add the scoring service.** Under Edge Functions choose Deploy a new function, then Via Editor. Name it exactly `score`, replace the example with all of `supabase/functions/score/index.ts`, and deploy. Leave JWT checking on.
7. **Try it.** Sign in to Sila and press Score with AI on the Customers page.

To try real scores on this computer first, set `ANTHROPIC_API_KEY` in the terminal and run `npm run logins`.

## What it costs

Nothing is spent until someone presses the button, and only customers whose record changed, or whose score is over a week old, are scored again. Each request holds up to 12 customers, or the whole team. The model is Claude Opus 5.6, at $4 per million tokens read and $20 per million written when this was written.

What was really used is in the `score_runs` table. Each company can make 30 requests a day. To change that, edit `app.score_limit()`.

## What is sent

- **The type of business,** so Claude uses the right words.
- **Customers:** stage, dates of calls and meetings, what they need, budget, wishes, answers after meetings, planned tasks and notes. Customers are sent as B1, B2 and so on. Names Sila knows, emails, links and phone numbers are cut out first. A name it doesn't know, such as a customer's sister in a note, can still get through.
- **Salespeople:** counts only. Nothing anyone typed is sent, so nobody can write themselves a better score.

This model requires Anthropic to be able to keep requests for 30 days. If Claude's safety checks decline a request, the service lets the API try another Claude model once.

Tell the companies about this before you switch it on, and get advice on the privacy rules where they work. Scores about staff can fall under employment rules too. Use them to start a conversation, not to decide pay or a job.

## Your own model, later

Each time a customer is scored, Sila keeps the numbers behind the score in `score_facts`, with the type of business but no names, notes or product names. When that customer later becomes a deal or is lost, the two are matched. Removing a customer removes their rows.

In the SQL Editor, `select * from app.training` shows every row with Claude's score and what really happened. It answers two questions:

- **Is Claude any good?** Compare the scores of customers who bought with those who didn't.
- **Is there enough to train on?** A first simple model needs a few hundred finished customers, with plenty of both deals and losses.

Only then is it worth swapping Claude for your own model, and only if it does better on customers it has never seen.

## Changing the service

The code is in `src/server`. Run `npm run server` to pack it again, then paste the new file into Supabase. A test fails if the packed file is out of date.
