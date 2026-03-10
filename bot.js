const { Telegraf } = require('telegraf');
const { message } = require('telegraf/filters');
const fs = require('fs');
const cron = require('node-cron');
const config = require('./config');
require('dotenv').config();

const bot = new Telegraf(process.env.BOT_TOKEN);

console.log(process.env.ADMIN_ID);
const adminIdEnv = parseInt(process.env.ADMIN_ID);
const groupIdEnv = parseInt(process.env.GROUP_ID);

function loadDB() {
    console.log('DB loaded');
    return JSON.parse(fs.readFileSync('db.json', 'utf-8'));
}

function saveDB(data) {
    fs.writeFileSync('db.json', JSON.stringify(data, null, 2));
    console.log('DB saved');
}

function buildList(db) {
    console.log('Building list');
    let text = `Оплата за місяць:\n\n`;
    for (const userId in db.users) {
        const user = db.users[userId];
        const mark = user.balance > 0 ? '\u274C' : '\u2705';
        text += `${user.name}: ${user.balance} ${mark}\n`;
    }
    console.log('List built');
    return text;
}

bot.command('id', (ctx) => {
    ctx.reply(`Ваш айді: ${ctx.from.id}`);
    console.log('ID command executed');
});

bot.on(message('text'), (ctx, next) => {
    if (!ctx.chat || ctx.chat.type === 'private') return;
    console.log('Message received from group');

    const db = loadDB();
    const user = ctx.from;
    let newFlag = false;
    console.log(`Processing message from user: ${user.id} - ${user.first_name}`);
    console.log(`newFlag: ${newFlag}`);

    if (!db.users[user.id]) {
        console.log(user.id + '|' + adminIdEnv);
        if (user.is_bot || user.id === adminIdEnv) {
            console.log('Message from bot or admin ignored');
            return next();
        }
        console.log('New user detected, adding to DB');
        newFlag = true;
        db.users[user.id] = {
            name: user.first_name,
            balance: 0,
            amount: config.defaultAmount
        };
        console.log(`User added to DB: ${user.id} - ${user.first_name}`);
        saveDB(db);
        console.log('DB updated with new user');
    }

    if (!db.countedUsers.includes(user.id) && newFlag === false) {
        console.log(`Counting user: ${user.id} - ${user.first_name}`);
        db.users[user.id].balance -= db.users[user.id].amount;
        db.countedUsers.push(user.id);
        saveDB(db);
        console.log(`User counted: ${user.id} - ${user.first_name}, new balance: ${db.users[user.id].balance}`);
    }
    newFlag = false;
    console.log('Message processed');
    return next();
});

bot.command('set', (ctx) => {
    console.log('Set command received');
    const args = ctx.message.text.split(' ');
    const userID = args[1];
    const name = args[2];
    const amount = parseInt(args[3], 10);
    const balance = parseInt(args[4], 10);

    const adminId = ctx.from.id;
    if (adminId !== adminIdEnv) {
        return ctx.reply('<!>');
    }

    if (isNaN(userID)) {
        return ctx.reply('<!>');
    }

    const db = loadDB();

    if (!db.users[userID]) {
        db.users[userID] = {
            name: name,
            balance: balance || 0,
            amount: amount || config.defaultAmount
        };

        saveDB(db);
        return ctx.reply('\u2705 ++');
    }

    db.users[userID].name = name;
    db.users[userID].amount = amount;
    db.users[userID].balance = balance;
    saveDB(db);
    console.log(`User updated: ${userID} - ${name}, amount: ${amount}, balance: ${balance}`);
    return ctx.reply('\u2705 +');
});

bot.command('list', (ctx) => {
    console.log('List command received');
    const adminId = ctx.from.id;
    if (adminId !== adminIdEnv) {
        return ctx.reply('<!>');
    }
    console.log('List command executed by admin');
    const db = loadDB();
    const text = buildList(db);
    ctx.reply(text);
    console.log(ctx.chat.id);
    console.log('List sent');
    console.log(db.countedUsers);
});

// cron.schedule('* * * * *', async () => {
cron.schedule('0 0 1 * *', async () => {
    const db = loadDB();

    db.cycleId += 1;
    db.countedUsers = [];

    for (const userId in db.users) {
        const user = db.users[userId];
        user.balance += user.amount;
    }

    const text = buildList(db);

    const message = await bot.telegram.sendMessage(groupIdEnv, text);
    db.botMessageId = message.message_id;

    saveDB(db);
    console.log('Monthly cycle completed');
});

bot.launch();
console.log('Bot started');
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));