# ⚡ HostBot — Discord Hosting Panel

A Discord bot + web panel that lets users register, verify their email, and create hosted servers — all through Discord commands.

---

## 🗂 Project Structure

```
discordbot/
├── bot/
│   └── index.js          # Discord bot (commands + interactions)
├── website/
│   ├── server.js          # Express web server + API
│   └── public/
│       ├── index.html         # Landing page
│       ├── panel-login.html   # Panel login
│       ├── dashboard.html     # Server dashboard
│       ├── verify-success.html
│       ├── verify-error.html
│       └── verify-expired.html
├── shared/
│   ├── db.js              # lowdb JSON database
│   └── email.js           # Nodemailer email utility
├── data/                  # Auto-created, stores db.json
├── .env.example           # Environment variable template
├── render.yaml            # Render deployment config
└── package.json
```

---

## 🤖 Bot Commands

| Command | Description |
|---|---|
| `!new user` | Register + opens email input modal |
| `!user verify` | Resend verification email |
| `!user profile` | View account + servers |
| `!server create [name]` | Create a hosted server instantly |
| `!help` | Show all commands |

---

## 🚀 Deploy to Render (Step-by-Step)

### Step 1: Create Discord Bot

1. Go to [https://discord.com/developers/applications](https://discord.com/developers/applications)
2. Click **New Application** → name it "HostBot"
3. Go to **Bot** tab → click **Add Bot**
4. Under **Privileged Gateway Intents**, enable:
   - ✅ Message Content Intent
   - ✅ Server Members Intent
5. Copy your **Bot Token** (you'll need this)
6. Go to **OAuth2 → URL Generator**
   - Scopes: `bot`
   - Bot Permissions: `Send Messages`, `Read Messages/View Channels`, `Use Slash Commands`, `Send Messages in Threads`
7. Copy the generated URL and invite the bot to your server

### Step 2: Set up Gmail App Password

1. Go to [https://myaccount.google.com/security](https://myaccount.google.com/security)
2. Enable **2-Step Verification** if not already on
3. Search for **App Passwords** → create one for "Mail"
4. Copy the 16-character password (no spaces)

### Step 3: Deploy to Render

#### Option A: Using render.yaml (Recommended)

1. Push this project to a GitHub repo
2. Go to [https://render.com](https://render.com) → New → Blueprint
3. Connect your repo
4. Render will detect `render.yaml` and create both services

#### Option B: Manual Setup

**Website Service:**
1. New → Web Service → connect repo
2. Name: `hostbot-website`
3. Build: `npm install`
4. Start: `node website/server.js`

**Bot Worker:**
1. New → Background Worker → connect repo
2. Name: `hostbot-discord`
3. Build: `npm install`
4. Start: `node bot/index.js`

### Step 4: Set Environment Variables

Set these on **both** services in Render:

```
DISCORD_TOKEN=        your bot token from Discord Developer Portal
DISCORD_CLIENT_ID=    your application/client ID
BASE_URL=             https://your-website.onrender.com   (website service URL)
EMAIL_USER=           yourgmail@gmail.com
EMAIL_PASS=           your 16-char Gmail app password
JWT_SECRET=           any random 32+ character string
ADMIN_PASSWORD=       a password for the admin API
```

---

## 🔐 How It Works

### User Flow

```
1. User types: !new user
   → Bot replies with embed + "Register Now" button

2. User clicks button
   → Discord modal opens asking for Gmail

3. User enters Gmail → submits
   → Account created in db.json
   → Verification email sent via Gmail SMTP
   → DM sent with direct verification link

4. User clicks link in email
   → https://your-site.onrender.com/verify/{token}
   → Account marked verified in database
   → Success page shown

5. User types: !server create MyServer
   → Server provisioned instantly
   → Credentials emailed + DMed to user
   → User can log into panel at /panel/{serverId}
```

### Server Panel Flow

```
1. User visits: https://your-site.onrender.com/panel
2. Enters Server ID, Username, Password (from email/DM)
3. Logs in → JWT token issued
4. Dashboard shows live stats, controls (start/stop/restart)
```

---

## 🌐 Website Routes

| Route | Description |
|---|---|
| `/` | Landing page |
| `/verify/:token` | Email verification |
| `/panel` | Panel login |
| `/panel/:serverId` | Panel login (pre-filled) |
| `/dashboard.html` | Server dashboard (after login) |
| `/api/panel/login` | POST — login API |
| `/api/panel/dashboard` | GET — dashboard data (auth required) |
| `/api/panel/control` | POST — start/stop/restart (auth required) |
| `/api/admin/stats` | GET — admin stats |

---

## 📦 Tech Stack

- **Bot**: discord.js v14
- **Web**: Express.js + EJS
- **Database**: lowdb (JSON file)
- **Email**: Nodemailer (Gmail SMTP)
- **Auth**: JWT (jsonwebtoken)
- **Passwords**: bcryptjs
- **Hosting**: Render.com

---

## ⚠️ Notes

- The database uses a flat JSON file (`data/db.json`). For production scale, migrate to PostgreSQL or MongoDB
- Free Render instances spin down after inactivity — upgrade to a paid plan to avoid this
- Gmail App Passwords require 2FA to be enabled on your Google account
- Bot requires `Message Content Intent` enabled in Discord Developer Portal
