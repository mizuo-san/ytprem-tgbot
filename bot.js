const { Telegraf } = require('telegraf');
const { message } = require('telegraf/filters');
const fs = require('fs');
const cron = require('node-cron');
const config = require('./config');
require('dotenv').config();

const bot = new Telegraf(process.env.BOT_TOKEN);

const adminIdEnv = parseInt(process.env.ADMIN_ID);
const groupIdEnv = parseInt(process.env.GROUP_ID);

function loadDB() {
    try {
        return JSON.parse(fs.readFileSync('db.json', 'utf-8'));
    } catch (err) {
        console.error('Failed to load DB:', err.message);
        process.exit(1);
    }
}

function saveDB(data) {
    try {
        fs.writeFileSync('db.json', JSON.stringify(data, null, 2));
    } catch (err) {
        console.error('Failed to save DB:', err.message);
    }
}

function buildList(db) {
    let text = `Оплата за місяць:\n\n`;
    for (const userId in db.users) {
        const user = db.users[userId];
        const mark = user.balance > 0 ? '❌' : '✅';
        text += `${user.name}: ${user.balance} ${mark}\n`;
    }
    return text;
}

bot.command('id', (ctx) => {
    ctx.reply(`Ваш айді: ${ctx.from.id}`);
});

bot.on(message('text'), (ctx, next) => {
    if (!ctx.chat || ctx.chat.type === 'private') return;

    const db = loadDB();
    const user = ctx.from;
    let newFlag = false;

    if (!db.users[user.id]) {
        if (user.is_bot || user.id === adminIdEnv) {
            return next();
        }
        newFlag = true;
        db.users[user.id] = {
            name: user.first_name,
            balance: 0,
            amount: config.defaultAmount
        };
        saveDB(db);
    }

    if (!db.countedUsers.includes(user.id) && newFlag === false) {
        db.users[user.id].balance -= db.users[user.id].amount;
        db.countedUsers.push(user.id);
        saveDB(db);
    }

    return next();
});

bot.command('set', (ctx) => {
    const args = ctx.message.text.split(' ');
    const userID = args[1];
    const name = args[2];
    const amount = parseInt(args[3], 10);
    const balance = parseInt(args[4], 10);

    if (ctx.from.id !== adminIdEnv) {
        return ctx.reply('⛔ Доступ заборонено');
    }

    if (!userID || isNaN(parseInt(userID))) {
        return ctx.reply('⚠️ Вкажіть коректний ID користувача');
    }

    const db = loadDB();

    if (!db.users[userID]) {
        db.users[userID] = {
            name: name,
            balance: balance || 0,
            amount: amount || config.defaultAmount
        };
        saveDB(db);
        return ctx.reply('✅ Користувача додано');
    }

    db.users[userID].name = name;
    db.users[userID].amount = amount;
    db.users[userID].balance = balance;
    saveDB(db);
    return ctx.reply('✅ Дані оновлено');
});

bot.command('list', (ctx) => {
    if (ctx.from.id !== adminIdEnv) {
        return ctx.reply('⛔ Доступ заборонено');
    }
    const db = loadDB();
    const text = buildList(db);
    ctx.reply(text);
});

cron.schedule('0 0 1 * *', async () => {
    const db = loadDB();

    db.cycleId += 1;
    db.countedUsers = [];

    for (const userId in db.users) {
        db.users[userId].balance += db.users[userId].amount;
    }

    const text = buildList(db);

    try {
        const msg = await bot.telegram.sendMessage(groupIdEnv, text);
        db.botMessageId = msg.message_id;
    } catch (err) {
        console.error('Failed to send monthly message:', err.message);
    }

    saveDB(db);
    console.log('Monthly cycle completed, cycleId:', db.cycleId);
});

bot.launch();
console.log('Bot started');
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
