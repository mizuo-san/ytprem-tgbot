# tg-ytprem-notify

Telegram bot for tracking monthly group payments. Each month the bot automatically charges members a configured amount and displays payment status in the group chat.

## Features

- Automatic monthly billing via cron (`1st of each month, 00:00`)
- Payment status list per member
- Admin-only commands (`/set`, `/list`)
- Persistent JSON storage

## Commands

| Command | Access | Description |
|---------|--------|-------------|
| `/id` | All | Show your Telegram user ID |
| `/list` | Admin | Show current payment status for all members |
| `/set <id> <name> <amount> <balance>` | Admin | Add or update a member |

## Setup

1. **Clone the repo**
   ```bash
   git clone https://github.com/mizuo-san/ytprem-tgbot.git
   cd ytprem-tgbot
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and fill in:
   - `BOT_TOKEN` — from [@BotFather](https://t.me/BotFather)
   - `ADMIN_ID` — your Telegram user ID (use `/id` command to find out)
   - `GROUP_ID` — target group chat ID

4. **Initialize the database**
   ```bash
   cp db.example.json db.json
   ```

5. **Run the bot**
   ```bash
   npm start
   ```

## How it works

- When a group member sends their first message, they are auto-registered with the default monthly amount (`config.js → defaultAmount`).
- On the 1st of each month the bot charges all members and posts a summary to the group.
- Each member is counted once per cycle (first message triggers the charge).

## Stack

- [Node.js](https://nodejs.org/)
- [Telegraf](https://telegraf.js.org/) — Telegram Bot framework
- [node-cron](https://github.com/node-cron/node-cron) — task scheduler
- [dotenv](https://github.com/motdotla/dotenv) — environment variables
