# Tests of the database rules

`npm install` once, then `npm run test:db`. It takes about a minute and needs no Docker, no account and no internet: Postgres runs inside Node ([PGlite](https://pglite.dev)), in memory, and is gone afterwards. It never connects to the real project. All people in it are made up.

| File | What it does |
| --- | --- |
| `stand-in.sql` | What Supabase gives a project: roles, `auth`, `storage`, `realtime`, `net` |
| `database.mjs` | Runs every file in `supabase/migrations`, in the order they were made |
| `people.mjs` | Fifteen people, what each owns, and the way a test acts as one of them |
| `profile`, `messages`, `market`, `files`, `rides`, `papers` | One area each: others are refused, and the normal use still works |
| `sweep` | Everybody calls every function and reads, changes and deletes in every table. Nobody may meet a word that is not theirs, and no ordinary person may change what belongs to another |
| `shape` | No table without row level security, no function open to logged-out people unless it is on the short list, no rule without a role |

## When you change the database

- **A new migration** runs by itself, after the others, by name. Two files of one day: give them names that sort in the right order.
- **"a function that logged-out people can call"**: take the right away (`revoke all on function … from public, anon`). Only if it really has to be open, add it to `OPEN` in `shape.test.mjs` and say why.
- **"needs example values"** or **"never worked for anybody"**: add good arguments for your function in `values` in `sweep.test.mjs`.
- **A new table with something private in it**: put a row with a secret word into `people.mjs` and say in `MAY` in `sweep.test.mjs` who may see it. The sweep does the rest. Rows that others must not change go into `others` there.

## Where this is not the real thing

- **Sign-up, log-in, passwords and Google** are not here. A test only writes the row in `auth.users` that the service would write, and signs nothing. Whether a token is real is checked by Supabase before the database is asked.
- **The settings of the live project** (confirming addresses, who may register, which schemas the web API shows) are not in the migrations, and neither is anything that was changed there by hand. The tests look at the files.
- **Storage** is one table with rules. The service itself, its limits for size and type, signed addresses and caches are not run. That files in `offers` and `talk` open for anyone with the address is how open boxes work, not something a rule can stop.
- **New tables and functions are open to `anon` and `authenticated` here until a migration closes them**, as in a Supabase project with the usual settings. A project with stricter settings is safer than this test.
- **The owner of the tables** is a superuser here. On Supabase it is not; a function that works here could be refused there, not the other way round.
- **Live updates and phone alerts** are kept in a table instead of being sent. Who can listen to a live line is decided by the service and not tested.
- **The version of Postgres** is the one in PGlite, which can be newer than the project's.
- **Two things at the same moment** (races) are not tested: there is one connection.
