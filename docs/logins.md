# Turning on accounts

Nebula uses [Supabase](https://supabase.com) for accounts and the database. Without the steps below, it runs as the demo only.

1. **Make a project.** Create a Supabase account and a new project. Pick a region near your users and keep the database password safe. Nebula never needs it.
2. **Set up the database.** Open the SQL editor, paste all of [supabase/setup.sql](../supabase/setup.sql) and run it once.
3. **Say where Nebula lives.** In the authentication settings, open URL Configuration. Set the Site URL to Nebula's address and add the same address to the redirect list.
4. **Check the email settings.** Keep "Confirm email" on, because invites rely on it. Set the shortest password to 8 characters or more.
5. **Connect a mail service.** Supabase's own emails only reach people in your Supabase team, about 2 an hour. For anyone else to sign up, add a mail service under SMTP settings.
6. **Give Nebula two settings.** Add these where Nebula is hosted (for Vercel: Project, Settings, Environment Variables), then publish again:
   - `NEXT_PUBLIC_SUPABASE_URL`: the project's address
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the key that starts with `sb_publishable_`. It's meant to be public. Never use the secret key here.
7. **Join the platform team.** Sign up in Nebula with your own email, then run this in the SQL editor with that email:

   ```sql
   insert into public.staff select id from auth.users where email = 'you@example.com';
   ```

   This account approves agencies. Use a different email if you also want to run an agency.

## Good to know

- Supabase pauses free projects after about a week without use. Accounts stop working until you restore the project in its dashboard. The demo keeps working.
- Whoever runs the Supabase project can open everything in it. Before real agencies add real buyers, you need a privacy notice and a way to delete someone's data when they ask.
