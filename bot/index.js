require('dotenv').config();
const {
  Client,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  Events,
} = require('discord.js');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const db = require('../shared/db');
const { sendVerificationEmail, sendServerCredentials } = require('../shared/email');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [Partials.Channel, Partials.Message],
});

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

// ─── Helper: generate random password ───
function generatePassword(length = 12) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

// ─── Helper: slugify server name ───
function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

// ─── Ready ───
client.once(Events.ClientReady, () => {
  console.log(`✅ Bot logged in as ${client.user.tag}`);
  client.user.setActivity('!new user | !help', { type: 'WATCHING' });
});

// ─── Message handler ───
client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;

  const content = message.content.trim();
  const lower = content.toLowerCase();

  // ── !help ──
  if (lower === '!help') {
    const embed = new EmbedBuilder()
      .setColor('#5865f2')
      .setTitle('⚡ HostBot Commands')
      .setDescription('Your Discord hosting panel bot')
      .addFields(
        { name: '`!new user`', value: 'Register a new account and get verified', inline: false },
        { name: '`!user verify`', value: 'Start the email verification process', inline: false },
        { name: '`!user profile`', value: 'View your account profile and servers', inline: false },
        { name: '`!server create [name]`', value: 'Create a new hosting server', inline: false },
      )
      .setFooter({ text: 'HostBot Panel • Type a command to get started' })
      .setTimestamp();
    return message.reply({ embeds: [embed] });
  }

  // ── !new user ──
  if (lower === '!new user' || lower === '!newuser') {
    // Check if already registered
    const existing = db.get('users').find({ discordId: message.author.id }).value();
    if (existing) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#f59e0b')
          .setTitle('⚠️ Already Registered')
          .setDescription(`You already have an account! Use \`!user profile\` to view it.\nVerified: ${existing.verified ? '✅ Yes' : '❌ No'}`)
        ]
      });
    }

    const embed = new EmbedBuilder()
      .setColor('#5865f2')
      .setTitle('🚀 Create Your HostBot Account')
      .setDescription('Welcome! Click the button below to register your account.\nYou\'ll need to provide your Gmail address to receive your verification link.')
      .addFields(
        { name: '📋 Steps', value: '1. Click **Register Now**\n2. Enter your Gmail address\n3. Check your email for verification link\n4. Click the link to verify\n5. You\'re all set!', inline: false }
      )
      .setFooter({ text: 'HostBot Panel • Registration' });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`register_${message.author.id}`)
        .setLabel('📧 Register Now')
        .setStyle(ButtonStyle.Primary),
    );

    return message.reply({ embeds: [embed], components: [row] });
  }

  // ── !user verify ──
  if (lower === '!user verify') {
    const user = db.get('users').find({ discordId: message.author.id }).value();
    if (!user) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#ef4444')
          .setTitle('❌ Not Registered')
          .setDescription('You need to register first! Use `!new user` to create an account.')
        ]
      });
    }
    if (user.verified) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#10b981')
          .setTitle('✅ Already Verified')
          .setDescription('Your account is already verified! You can use all bot features.')
        ]
      });
    }

    // Resend verification
    const token = uuidv4();
    const verificationLink = `${BASE_URL}/verify/${token}`;

    db.get('verification_tokens')
      .remove({ discordId: message.author.id })
      .write();

    db.get('verification_tokens').push({
      token,
      discordId: message.author.id,
      email: user.email,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    }).write();

    try {
      await sendVerificationEmail(user.email, verificationLink, message.author.username);
      const dm = await message.author.createDM();
      await dm.send({
        embeds: [new EmbedBuilder()
          .setColor('#5865f2')
          .setTitle('📧 Verification Email Sent!')
          .setDescription(`A new verification link has been sent to **${user.email}**\n\nClick the link in the email to verify your account. It expires in **24 hours**.`)
          .addFields({ name: '🔗 Direct Link', value: `[Click here to verify](${verificationLink})` })
        ]
      });
      return message.reply({ embeds: [new EmbedBuilder().setColor('#10b981').setTitle('✅ Email Sent!').setDescription('Check your DMs for the verification link.')] });
    } catch (err) {
      console.error('Email error:', err);
      return message.reply({ embeds: [new EmbedBuilder().setColor('#ef4444').setTitle('❌ Error').setDescription('Failed to send email. Please check your Gmail address is correct.')] });
    }
  }

  // ── !user profile ──
  if (lower === '!user profile') {
    const user = db.get('users').find({ discordId: message.author.id }).value();
    if (!user) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#ef4444')
          .setTitle('❌ Not Registered')
          .setDescription('Use `!new user` to create an account first.')
        ]
      });
    }

    const userServers = db.get('servers').filter({ ownerId: message.author.id }).value();

    const embed = new EmbedBuilder()
      .setColor(user.verified ? '#10b981' : '#f59e0b')
      .setTitle(`👤 Profile: ${message.author.username}`)
      .setThumbnail(message.author.displayAvatarURL())
      .addFields(
        { name: '📧 Email', value: user.email, inline: true },
        { name: '✅ Verified', value: user.verified ? 'Yes ✅' : 'No ❌', inline: true },
        { name: '📅 Registered', value: new Date(user.createdAt).toLocaleDateString(), inline: true },
        { name: `🖥️ Servers (${userServers.length})`, value: userServers.length > 0 ? userServers.map(s => `• **${s.name}** — \`${s.serverId}\``).join('\n') : 'No servers yet. Use `!server create [name]`', inline: false },
        { name: '🔗 Panel URL', value: `[Open Dashboard](${BASE_URL}/panel)`, inline: false },
      )
      .setFooter({ text: 'HostBot Panel' })
      .setTimestamp();

    return message.reply({ embeds: [embed] });
  }

  // ── !server create [name] ──
  if (lower.startsWith('!server create')) {
    const user = db.get('users').find({ discordId: message.author.id }).value();

    if (!user) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#ef4444')
          .setTitle('❌ Not Registered')
          .setDescription('Use `!new user` to register first.')
        ]
      });
    }

    if (!user.verified) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#f59e0b')
          .setTitle('⚠️ Not Verified')
          .setDescription('You must verify your email before creating servers.\nUse `!user verify` to get a new verification link.')
        ]
      });
    }

    const parts = content.split(/\s+/);
    // parts: ["!server", "create", ...name parts]
    const serverName = parts.slice(2).join(' ').trim();

    if (!serverName) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#ef4444')
          .setTitle('❌ Missing Server Name')
          .setDescription('Please provide a name: `!server create MyServer`')
        ]
      });
    }

    if (serverName.length < 3 || serverName.length > 32) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#ef4444')
          .setTitle('❌ Invalid Name')
          .setDescription('Server name must be between 3 and 32 characters.')
        ]
      });
    }

    // Check server limit
    const existingServers = db.get('servers').filter({ ownerId: message.author.id }).value();
    if (existingServers.length >= 3) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#f59e0b')
          .setTitle('⚠️ Server Limit Reached')
          .setDescription('Free accounts can have up to 3 servers. Delete an existing server to create a new one.')
        ]
      });
    }

    // Create loading message
    const loadingMsg = await message.reply({
      embeds: [new EmbedBuilder()
        .setColor('#5865f2')
        .setTitle('⚙️ Creating Server...')
        .setDescription(`Setting up **${serverName}** — this takes just a moment...`)
      ]
    });

    // Simulate server creation delay
    await new Promise(r => setTimeout(r, 2000));

    const serverId = uuidv4().split('-')[0].toUpperCase();
    const slug = slugify(serverName);
    const password = generatePassword();
    const username = `${slug}-admin`;
    const panelUrl = `${BASE_URL}/panel/${serverId}`;

    const serverData = {
      id: uuidv4(),
      serverId,
      name: serverName,
      slug,
      ownerId: message.author.id,
      ownerEmail: user.email,
      username,
      passwordHash: bcrypt.hashSync(password, 10),
      panelUrl,
      status: 'running',
      createdAt: new Date().toISOString(),
      ram: '512MB',
      disk: '5GB',
      cpu: '10%',
    };

    db.get('servers').push(serverData).write();

    const credentials = {
      panelUrl,
      username,
      password,
      serverId,
      createdAt: new Date().toLocaleString(),
    };

    // Send credentials via email
    try {
      await sendServerCredentials(user.email, message.author.username, serverName, credentials);
    } catch (err) {
      console.error('Failed to send credentials email:', err);
    }

    // Update loading message
    await loadingMsg.edit({
      embeds: [new EmbedBuilder()
        .setColor('#10b981')
        .setTitle('✅ Server Created Successfully!')
        .setDescription(`**${serverName}** is now live and ready to use.`)
        .addFields(
          { name: '🆔 Server ID', value: `\`${serverId}\``, inline: true },
          { name: '📊 Status', value: '🟢 Running', inline: true },
          { name: '💾 RAM', value: '512MB', inline: true },
          { name: '🔗 Panel URL', value: `[Open Panel](${panelUrl})`, inline: false },
        )
        .setFooter({ text: 'Credentials sent to your email and DMs!' })
        .setTimestamp()
      ]
    });

    // Send DM with credentials
    try {
      const dm = await message.author.createDM();
      await dm.send({
        embeds: [new EmbedBuilder()
          .setColor('#10b981')
          .setTitle(`🖥️ Server Credentials: ${serverName}`)
          .setDescription('**KEEP THESE CREDENTIALS SAFE!** Do not share them.')
          .addFields(
            { name: '🔗 Panel URL', value: panelUrl, inline: false },
            { name: '👤 Username', value: `\`${username}\``, inline: true },
            { name: '🔑 Password', value: `\`${password}\``, inline: true },
            { name: '🆔 Server ID', value: `\`${serverId}\``, inline: true },
            { name: '📧 Also sent to', value: user.email, inline: false },
          )
          .setFooter({ text: 'HostBot Panel • Server Credentials' })
          .setTimestamp()
        ]
      });
    } catch (dmErr) {
      console.error('Could not DM user:', dmErr);
    }

    return;
  }
});

// ─── Button Interactions ───
client.on(Events.InteractionCreate, async (interaction) => {
  // Button: Register
  if (interaction.isButton() && interaction.customId.startsWith('register_')) {
    const targetUserId = interaction.customId.split('_')[1];
    if (interaction.user.id !== targetUserId) {
      return interaction.reply({ content: '❌ This button is not for you!', ephemeral: true });
    }

    // Show modal for email input
    const modal = new ModalBuilder()
      .setCustomId(`email_modal_${interaction.user.id}`)
      .setTitle('📧 Enter Your Gmail Address');

    const emailInput = new TextInputBuilder()
      .setCustomId('email_input')
      .setLabel('Gmail Address')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder('yourname@gmail.com')
      .setRequired(true)
      .setMinLength(6)
      .setMaxLength(100);

    modal.addComponents(new ActionRowBuilder().addComponents(emailInput));
    return interaction.showModal(modal);
  }

  // Modal submit: email registration
  if (interaction.isModalSubmit() && interaction.customId.startsWith('email_modal_')) {
    await interaction.deferReply({ ephemeral: true });

    const email = interaction.fields.getTextInputValue('email_input').trim().toLowerCase();

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return interaction.editReply({
        embeds: [new EmbedBuilder()
          .setColor('#ef4444')
          .setTitle('❌ Invalid Email')
          .setDescription('Please enter a valid email address (e.g. yourname@gmail.com)')
        ]
      });
    }

    // Check if email already used
    const emailExists = db.get('users').find({ email }).value();
    if (emailExists) {
      return interaction.editReply({
        embeds: [new EmbedBuilder()
          .setColor('#f59e0b')
          .setTitle('⚠️ Email Already In Use')
          .setDescription('That email is already registered to another account.')
        ]
      });
    }

    // Check if already registered
    const existingUser = db.get('users').find({ discordId: interaction.user.id }).value();
    if (existingUser) {
      return interaction.editReply({
        embeds: [new EmbedBuilder()
          .setColor('#f59e0b')
          .setTitle('⚠️ Already Registered')
          .setDescription('You already have an account! Use `!user verify` to verify your email.')
        ]
      });
    }

    // Create user
    const newUser = {
      id: uuidv4(),
      discordId: interaction.user.id,
      discordUsername: interaction.user.username,
      discordTag: interaction.user.tag,
      email,
      verified: false,
      createdAt: new Date().toISOString(),
    };
    db.get('users').push(newUser).write();

    // Create verification token
    const token = uuidv4();
    const verificationLink = `${BASE_URL}/verify/${token}`;

    db.get('verification_tokens').push({
      token,
      discordId: interaction.user.id,
      email,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    }).write();

    // Send verification email
    try {
      await sendVerificationEmail(email, verificationLink, interaction.user.username);

      // DM the user
      try {
        const dm = await interaction.user.createDM();
        await dm.send({
          embeds: [new EmbedBuilder()
            .setColor('#5865f2')
            .setTitle('📧 Verify Your Account!')
            .setDescription(`A verification email has been sent to **${email}**.\n\nClick the link in the email to activate your account!`)
            .addFields(
              { name: '🔗 Direct Link', value: `[Click here to verify](${verificationLink})` },
              { name: '⏰ Expires', value: 'In 24 hours' }
            )
            .setFooter({ text: 'HostBot Panel • Account Verification' })
          ]
        });
      } catch (dmErr) {
        console.error('Could not DM user:', dmErr);
      }

      return interaction.editReply({
        embeds: [new EmbedBuilder()
          .setColor('#10b981')
          .setTitle('✅ Account Created!')
          .setDescription(`Registration successful! Check **${email}** for your verification link.\n\nAlso check your DMs for the direct link!`)
          .addFields(
            { name: '📋 Next Steps', value: '1. Open the email from HostBot\n2. Click the verification link\n3. Start using all features!' }
          )
        ]
      });
    } catch (err) {
      console.error('Email error:', err);
      // Still create account, just note email failed
      return interaction.editReply({
        embeds: [new EmbedBuilder()
          .setColor('#f59e0b')
          .setTitle('⚠️ Account Created — Email Failed')
          .setDescription(`Account registered but we couldn't send the email to **${email}**.\nUse \`!user verify\` to try again, or check the email address is correct.`)
        ]
      });
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
