# Getting GoalForge running on your machine

Someone shared GoalForge with you. Follow these steps once and you'll have the app running locally in about 10 minutes. You don't need any paid accounts.

---

## 1. Install the prerequisites

| Tool        | Version                                            | Check with                                 | Get it             |
| ----------- | -------------------------------------------------- | ------------------------------------------ | ------------------ |
| **Node.js** | 20.19 or newer (22 LTS recommended)                | `node -v`                                  | https://nodejs.org |
| **npm**     | Comes with Node                                    | `npm -v`                                   | —                  |
| **MongoDB** | 7 or 8 (local) **or** a free MongoDB Atlas cluster | `mongosh --eval "db.runCommand({ping:1})"` | See step 3         |

Git is optional. You only need it if you received a repository link instead of a zip file.

---

## 2. Get the code

- **Zip file:** extract it anywhere.
- **Git repository:** `git clone <link-you-were-given> goalforge`

Then open a terminal **in the project's root folder**. This is the folder that contains `client/`, `server/` and `package.json`.

> The shared copy deliberately leaves out `node_modules/` and `server/.env`. You create both yourself below.

---

## 3. Set up a database (pick ONE option)

### Option A: MongoDB on your computer

**macOS (Homebrew):**

```bash
brew tap mongodb/brew
```

```bash
brew install mongodb-community
```

```bash
brew services start mongodb-community
```

**Windows:** download **MongoDB Community Server** from https://www.mongodb.com/try/download/community. During installation, keep **"Install MongoD as a Service"** checked. It then starts automatically.

**Linux:** follow https://www.mongodb.com/docs/manual/administration/install-on-linux/

**Docker (any OS):**

```bash
docker run -d -p 27017:27017 --name goalforge-mongo mongo:8
```

With any of these, your database address is the default `mongodb://127.0.0.1:27017/goalforge`, so you don't need to change anything.

### Option B: MongoDB Atlas (cloud, free, nothing to install)

1. Create a free account at https://www.mongodb.com/cloud/atlas and create a **free (M0) cluster**.
2. Under **Database Access**, add a database user with a password.
3. Under **Network Access**, add your current IP address.
4. Click **Connect → Drivers** and copy the connection string, for example
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/goalforge`.
   Add `/goalforge` before the `?` if it isn't there.
5. You'll paste this string into `MONGODB_URI` in step 5.

---

## 4. Install dependencies

From the project root:

```bash
npm install
```

This installs packages for both the frontend (`client/`) and the backend (`server/`). You may see "install-scripts" or "funding" notices; they're safe to ignore.

---

## 5. Create your environment file

The server needs a `server/.env` file. Make it by copying the example:

**macOS / Linux:**

```bash
cp server/.env.example server/.env
```

**Windows (Command Prompt):**

```bat
copy server\.env.example server\.env
```

Then open `server/.env` in a text editor and change these values:

1. **`JWT_SECRET` (required).** Replace `replace-with-a-long-random-secret` with your own random value. Generate one with:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
   The server won't start without it. **Never reuse someone else's secret.**
2. **`MONGODB_URI`.** Change this only if you chose Atlas (Option B). Paste your connection string.
3. **`GEMINI_API_KEY` (optional).** Leave it empty to use **mock AI mode** (see below). To use real AI, get a free key at https://aistudio.google.com/apikey and paste it here.

Leave everything else as it is.

---

## 6. (Optional) Load demo data

This creates a demo account with three goals and a few weeks of history, so the dashboard and analytics aren't empty:

```bash
npm run seed
```

Demo login: **demo@goalforge.test** / **demo-password-123**

Running it again resets only that demo account.

---

## 7. Start the app

```bash
npm run dev
```

This starts both parts:

- API: http://localhost:5050 (check http://localhost:5050/api/health; it should say `"status":"ok"`)
- **App: http://localhost:5173**, which is the one to open in your browser

Stop it with `Ctrl + C`. Next time, `npm run dev` is all you need (as long as MongoDB is running).

---

## About AI: mock mode vs. live Gemini

|                                                             | Mock mode (default, no key)                                         | Live mode (`GEMINI_API_KEY` set)     |
| ----------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------ |
| Roadmap generation, "Break it down", adaptation suggestions | Deterministic sample output, labelled **"Mock AI · sample output"** | Real personalised output from Gemini |
| Scheduling, Today recommendations, goal health, analytics   | Same in both modes. These never use AI.                             | Same                                 |

You can tell which mode you're in from the badge in the top-right of the app. After adding or removing a key, restart `npm run dev`.

If live AI returns an error about the model, set `GEMINI_MODEL` in `server/.env` to a model your key can use (see https://ai.google.dev/gemini-api/docs/models) and restart.

---

## 8. (Optional) Run the checks

```bash
npm test
```

```bash
npm run lint
```

```bash
npm run build
```

The first `npm test` downloads a small MongoDB binary for the test database, which can take a minute. If you already have MongoDB installed locally, you can skip the download:

**macOS / Linux:**

```bash
MONGOMS_SYSTEM_BINARY=$(which mongod) npm test
```

---

## Troubleshooting

| Problem                                                                                           | Fix                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Invalid environment configuration: JWT_SECRET ...`                                               | You skipped step 5, or the secret is shorter than 16 characters.                                                                                                                                                     |
| `Could not connect to MongoDB` / `ECONNREFUSED 127.0.0.1:27017`                                   | MongoDB isn't running. Start it (`brew services start mongodb-community`, the Windows "MongoDB" service, or `docker start goalforge-mongo`), or check your Atlas URI, password and IP allow-list.                    |
| App loads but every page says it can't reach the server                                           | The API isn't running. Look at the `[server]` lines in the terminal for the real error.                                                                                                                              |
| `EADDRINUSE: address already in use :::5050` (or `5173`)                                          | Another program is using that port. Close it, or change `PORT` in `server/.env`. If you change the API port, start the frontend with `VITE_DEV_API_TARGET=http://localhost:<new-port>` so it knows where the API is. |
| "Too many attempts" when logging in                                                               | The login rate limit was hit. Wait 15 minutes, or restart `npm run dev`.                                                                                                                                             |
| `npm install` fails on `bcrypt`                                                                   | Make sure you're on Node 20.19+ (`node -v`). Delete `node_modules` and `package-lock.json`, then run `npm install` again.                                                                                            |
| Logged in but immediately sent back to login after `npm run seed`                                 | Re-seeding recreates the demo user. Just log in again.                                                                                                                                                               |
| Live AI says "The AI service failed to respond"                                                   | The Gemini model may be overloaded (HTTP 503 "high demand") or retired for new keys. Set `GEMINI_MODEL` in `server/.env` to a lighter model such as `gemini-3.5-flash-lite` and restart `npm run dev`.               |
| UI looks unstyled (huge icons, no layout) on Windows after copying `node_modules` from another OS | Tailwind's native binary for your OS is missing. Run `npm install --no-save @tailwindcss/oxide-win32-x64-msvc@<installed @tailwindcss/oxide version>`, or delete `node_modules` and run `npm install`.               |
| Dates or "Today" look off by a day                                                                | Open **Settings** and check that your timezone is correct.                                                                                                                                                           |

---

## Good to know

- Your data lives only in **your** database. Nothing is shared with the person who sent you the project.
- Accounts you create are local to your machine. There's no email verification, so any email format works.
- `server/.env` holds your secrets. Don't commit it or send it to anyone. It's already in `.gitignore`.
- For the full feature list, architecture, API reference and deployment guide (Vercel + Render + Atlas), see [README.md](README.md).
