# 🌿 Serenity — Jeju Mental Health Companion

A warm, empathetic AI-powered mental health support chat app built for Jeju residents. Serenity listens, validates, and gently supports users through emotional challenges — like a caring friend, not a clinical professional.

---

## ✨ Features

- 💬 **AI Chat** — Powered by Groq + Llama 3.3 70B for fast, warm, conversational responses
- 🔐 **User Authentication** — Email/password signup and login via Supabase Auth
- 💾 **Conversation History** — All chats saved per user and reloadable from the sidebar
- 🗂️ **Session Management** — Create new conversations, switch between past ones, delete old ones
- 😌 **Mood Selector** — Users can share their current mood before chatting
- 🚨 **Crisis Detection** — Automatically shows crisis hotline numbers (Korea: 1393, US: 988, UK: 116 123) when distress signals are detected
- 🌊 **Jeju-Specialized** — Context-aware support for Jeju life including isolation, tourism work stress, nature-based grounding, and multicultural residents
- 🌐 **Bilingual** — Responds in the same language the user writes in (Korean / English)

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite |
| AI Model | Llama 3.3 70B via Groq API |
| Auth & Database | Supabase (PostgreSQL + Auth) |
| Deployment | Vercel |

---

## 🚀 Getting Started

### 1. Clone and install

```bash
git clone https://github.com/your-username/serenity-app.git
cd serenity-app
npm install
```

### 2. Set up Supabase

1. Create a free project at [supabase.com](https://supabase.com)
2. Run this SQL in the **SQL Editor**:

```sql
create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users,
  title text,
  created_at timestamptz default now()
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references sessions(id) on delete cascade,
  role text,
  text text,
  created_at timestamptz default now()
);

alter table sessions enable row level security;
alter table messages enable row level security;

create policy "Users own sessions" on sessions
  for all using (auth.uid() = user_id);

create policy "Users own messages" on messages
  for all using (
    session_id in (select id from sessions where user_id = auth.uid())
  );
```

3. Go to **Authentication → Providers → Email** and turn OFF email confirmations (optional, for easier testing)

### 3. Set up environment variables

Create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_KEY=your_supabase_anon_key
VITE_GROQ_KEY=your_groq_api_key
```

- Get Supabase keys from: **Project Settings → API**
- Get Groq API key from: [console.groq.com](https://console.groq.com)

### 4. Run locally

```bash
npm run dev
```

Open [https://my-50zd9cz64-htetsuwai2000-2151s-projects.vercel.app/](https://my-50zd9cz64-htetsuwai2000-2151s-projects.vercel.app/)

---

## 📦 Deployment (Vercel)

```bash
npm install -g vercel
vercel
```

After deploying, add your environment variables in:
**Vercel Dashboard → Project → Settings → Environment Variables**

```
VITE_SUPABASE_URL
VITE_SUPABASE_KEY
VITE_GROQ_KEY
```

Then update Supabase:
**Authentication → URL Configuration → Site URL** → set to your Vercel URL

Redeploy after adding env vars:
```bash
vercel --prod
```

---

## 📁 Project Structure

```
my-app/
├── .env                    # Environment variables (never commit this)
├── .gitignore
├── package.json
├── vite.config.js
└── src/
    ├── main.jsx            # React entry point
    ├── App.jsx             # Root component
    └── SerenityAgent.jsx   # Main app component
```

---

## 🔒 Security Notes

- Never commit your `.env` file — add it to `.gitignore`
- The Groq API key is a **private secret** — keep it in environment variables only
- Supabase Row Level Security (RLS) ensures users can only access their own data
- All user messages are stored securely in Supabase PostgreSQL

---

## 🌿 About Serenity

Serenity is designed with Jeju residents in mind — including those experiencing:
- Feelings of isolation or being far from family
- Tourism and hospitality work stress
- Student pressure and academic anxiety
- Cultural adjustment as international residents
- General emotional fatigue and burnout

Serenity is **not** a replacement for professional mental health care. If you or someone you know is in crisis, please contact:

| Region | Hotline |
|---|---|
| Korea | 1393 |
| US | 988 |
| UK | 116 123 (Samaritans) |

---

## 📄 License
@HtetHsuu all rights reserved

MIT License
