import { createHmac } from 'crypto';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  PermissionFlagsBits,
  REST,
  Routes,
  type ChatInputCommandInteraction,
  type GuildMember,
} from 'discord.js';
import { SLASH_COMMANDS } from './commands.js';

const BRAND_ACCENT = 0xff4b2b;
const BRAND_SUCCESS = 0x3ddc84;

const BOT_TOKEN = process.env['DISCORD_BOT_TOKEN'] ?? '';
const CLIENT_ID = process.env['DISCORD_CLIENT_ID'] ?? '';
const GUILD_ID = process.env['DISCORD_GUILD_ID'] ?? '';
const CUSTOMER_ROLE_ID = process.env['DISCORD_CUSTOMER_ROLE_ID'] ?? '';
const TICKET_CATEGORY_ID = process.env['DISCORD_TICKET_CATEGORY_ID'] ?? '';
const API_URL = (process.env['KROVEX_API_URL'] ?? 'http://localhost:4000').replace(/\/$/, '');
const WEB_URL = (process.env['KROVEX_WEB_URL'] ?? 'https://krovex.gg').replace(/\/$/, '');
const BOT_SERVICE_TOKEN = process.env['BOT_SERVICE_TOKEN'] ?? 'dev-bot-service-token';
const ADMIN_SECRET = process.env['ADMIN_API_SECRET'] ?? 'dev-admin-secret';
const ADMIN_TOTP_SECRET = process.env['ADMIN_TOTP_SECRET'] ?? 'JBSWY3DPEHPK3PXP';

function generateTotp(secretBase32: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = secretBase32.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = '';
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx >= 0) bits += idx.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(Number.parseInt(bits.slice(i, i + 8), 2));
  }
  const counter = BigInt(Math.floor(Date.now() / 1000 / 30));
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(counter);
  const hmac = createHmac('sha1', Buffer.from(bytes)).update(buf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const bin =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  return (bin % 1_000_000).toString().padStart(6, '0');
}

function adminHeaders() {
  return {
    'content-type': 'application/json',
    'x-admin-secret': ADMIN_SECRET,
    'x-admin-totp': generateTotp(ADMIN_TOTP_SECRET),
  };
}

async function handleCommand(interaction: ChatInputCommandInteraction): Promise<void> {
  const { commandName } = interaction;

  if (commandName === 'buy') {
    const embed = new EmbedBuilder()
      .setColor(BRAND_ACCENT)
      .setTitle('Krovex — Plans & Instant Delivery')
      .setDescription(
        'Purchase directly via our website (instant key delivery + EU VAT invoice) or open a `/ticket` for manual support.'
      )
      .addFields(
        { name: 'Monthly', value: '`€4.99 / mo`\nCore optimizer + cleaner + profiles', inline: true },
        { name: 'Quarterly', value: '`€12.99 / 3 mo`\nIncludes Krovex Route', inline: true },
        { name: 'Yearly (Best Value)', value: '`€39.99 / yr`\nSave 33% + Krovex Route', inline: true },
        { name: 'Lifetime', value: '`€79.99 one-time`\nNo recurring payments', inline: true }
      )
      .setFooter({ text: 'After checkout, run /redeem <key> to unlock the Customer role.' });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setLabel('Buy on Krovex.gg')
        .setStyle(ButtonStyle.Link)
        .setURL(`${WEB_URL}/pricing`),
      new ButtonBuilder()
        .setLabel('Download App')
        .setStyle(ButtonStyle.Link)
        .setURL(`${WEB_URL}/download`)
    );

    await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
    return;
  }

  if (commandName === 'redeem') {
    const key = interaction.options.getString('key', true);
    await interaction.deferReply({ ephemeral: true });

    const res = await fetch(`${API_URL}/v1/discord/redeem`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-bot-token': BOT_SERVICE_TOKEN,
      },
      body: JSON.stringify({
        key,
        discordId: interaction.user.id,
        discordTag: interaction.user.tag,
      }),
    });

    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      license?: { plan: string; maskedKey: string; expiresAt: string | null };
    };

    if (!res.ok || !data.ok || !data.license) {
      await interaction.editReply(`Redeem failed: \`${data.error ?? 'UNKNOWN_ERROR'}\``);
      return;
    }

    if (CUSTOMER_ROLE_ID && interaction.member) {
      try {
        await (interaction.member as GuildMember).roles.add(CUSTOMER_ROLE_ID);
      } catch {
        // Role hierarchy or permission warning ignored gracefully
      }
    }

    const embed = new EmbedBuilder()
      .setColor(BRAND_SUCCESS)
      .setTitle('License Linked')
      .addFields(
        { name: 'Plan', value: data.license.plan, inline: true },
        { name: 'Key', value: `\`${data.license.maskedKey}\``, inline: true },
        {
          name: 'Expires',
          value: data.license.expiresAt
            ? new Date(data.license.expiresAt).toLocaleDateString()
            : 'Lifetime',
          inline: true,
        }
      );

    await interaction.editReply({ embeds: [embed] });
    return;
  }

  if (commandName === 'status') {
    await interaction.deferReply({ ephemeral: true });
    const res = await fetch(`${API_URL}/v1/discord/status/${interaction.user.id}`, {
      headers: { 'x-bot-token': BOT_SERVICE_TOKEN },
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      license?: {
        id: string;
        plan: string;
        status: string;
        maskedKey: string;
        expiresAt: string | null;
        devicesCount: number;
        maxDevices: number;
      };
    };

    if (!res.ok || !data.license) {
      await interaction.editReply(
        'No Krovex license linked to your Discord account. Run `/redeem <key>` first.'
      );
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(data.license.status === 'ACTIVE' ? BRAND_SUCCESS : BRAND_ACCENT)
      .setTitle('Krovex License Status')
      .addFields(
        { name: 'Status', value: data.license.status, inline: true },
        { name: 'Plan', value: data.license.plan, inline: true },
        {
          name: 'Devices',
          value: `${data.license.devicesCount} / ${data.license.maxDevices}`,
          inline: true,
        },
        { name: 'Key', value: `\`${data.license.maskedKey}\``, inline: true },
        { name: 'License ID', value: `\`${data.license.id}\``, inline: true }
      );

    await interaction.editReply({ embeds: [embed] });
    return;
  }

  if (commandName === 'resethwid') {
    await interaction.deferReply({ ephemeral: true });
    const stRes = await fetch(`${API_URL}/v1/discord/status/${interaction.user.id}`, {
      headers: { 'x-bot-token': BOT_SERVICE_TOKEN },
    });
    const st = (await stRes.json()) as { license?: { id: string } };
    if (!stRes.ok || !st.license) {
      await interaction.editReply('No linked license found. Run `/redeem <key>` first.');
      return;
    }

    const resetRes = await fetch(`${API_URL}/v1/license/reset-hwid`, {
      method: 'POST',
      headers: adminHeaders(),
      body: JSON.stringify({ licenseId: st.license.id }),
    });
    const body = (await resetRes.json()) as { ok?: boolean; error?: string };
    if (!resetRes.ok) {
      await interaction.editReply(`HWID reset denied: \`${body.error ?? resetRes.statusText}\``);
      return;
    }

    await interaction.editReply('HWID reset complete. You can now activate Krovex on your new PC.');
    return;
  }

  if (commandName === 'ticket') {
    if (!interaction.guild) {
      await interaction.reply({ content: 'Tickets can only be opened inside the server.', ephemeral: true });
      return;
    }
    await interaction.deferReply({ ephemeral: true });
    const reason = interaction.options.getString('reason') ?? 'Support / Purchase';
    const channelName = `ticket-${interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)}`;

    const channel = await interaction.guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: TICKET_CATEGORY_ID || undefined,
      permissionOverwrites: [
        { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
          id: interaction.user.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
        },
        ...(interaction.client.user
          ? [
              {
                id: interaction.client.user.id,
                allow: [
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.SendMessages,
                  PermissionFlagsBits.ManageChannels,
                ],
              },
            ]
          : []),
      ],
    });

    const closeBtn = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId('krovex_close_ticket')
        .setLabel('Close Ticket')
        .setStyle(ButtonStyle.Danger)
    );

    await channel.send({
      content: `<@${interaction.user.id}>`,
      embeds: [
        new EmbedBuilder()
          .setColor(BRAND_ACCENT)
          .setTitle('Krovex Ticket Opened')
          .setDescription(`**Topic:** ${reason}\nA staff member will assist you shortly.`),
      ],
      components: [closeBtn],
    });

    await interaction.editReply(`Ticket created: <#${channel.id}>`);
    return;
  }

  const isAdmin = Boolean(interaction.memberPermissions?.has(PermissionFlagsBits.Administrator));
  if (commandName === 'genkey' || commandName === 'revoke' || commandName === 'sales' || commandName === 'announce') {
    if (!isAdmin) {
      await interaction.reply({ content: 'Administrator permission required.', ephemeral: true });
      return;
    }
  }

  if (commandName === 'genkey') {
    const plan = interaction.options.getString('plan', true);
    const quantity = interaction.options.getInteger('quantity') ?? 1;
    await interaction.deferReply({ ephemeral: true });

    const res = await fetch(`${API_URL}/v1/admin/licenses/generate`, {
      method: 'POST',
      headers: adminHeaders(),
      body: JSON.stringify({ plan, quantity }),
    });
    const data = (await res.json()) as { keys?: Array<{ key: string; plan: string }>; error?: string };
    if (!res.ok || !data.keys) {
      await interaction.editReply(`Failed: \`${data.error ?? res.statusText}\``);
      return;
    }

    const lines = data.keys.map((k) => `\`${k.key}\` (${k.plan})`).join('\n');
    await interaction.editReply(`Generated ${data.keys.length} key(s):\n${lines}`);
    return;
  }

  if (commandName === 'revoke') {
    const id = interaction.options.getString('license_id', true);
    await interaction.deferReply({ ephemeral: true });
    const res = await fetch(`${API_URL}/v1/admin/licenses/${encodeURIComponent(id)}/revoke`, {
      method: 'POST',
      headers: adminHeaders(),
      body: '{}',
    });
    await interaction.editReply(res.ok ? `License \`${id}\` revoked.` : `Revoke failed (${res.status}).`);
    return;
  }

  if (commandName === 'sales') {
    await interaction.deferReply({ ephemeral: true });
    const res = await fetch(`${API_URL}/v1/admin/stats`, { headers: adminHeaders() });
    if (!res.ok) {
      await interaction.editReply(`Failed to fetch stats (${res.status}).`);
      return;
    }
    const stats = (await res.json()) as {
      totalLicenses: number;
      activeLicenses: number;
      revokedLicenses: number;
      totalDevices: number;
      revenueCents: number;
    };

    const embed = new EmbedBuilder()
      .setColor(BRAND_ACCENT)
      .setTitle('Krovex Live Sales & License Stats')
      .addFields(
        { name: 'Active Licenses', value: String(stats.activeLicenses), inline: true },
        { name: 'Total Licenses', value: String(stats.totalLicenses), inline: true },
        { name: 'Revoked', value: String(stats.revokedLicenses), inline: true },
        { name: 'Bound Devices', value: String(stats.totalDevices), inline: true },
        { name: 'Revenue', value: `€${(stats.revenueCents / 100).toFixed(2)}`, inline: true }
      );
    await interaction.editReply({ embeds: [embed] });
    return;
  }

  if (commandName === 'announce') {
    const title = interaction.options.getString('title', true);
    const message = interaction.options.getString('message', true);
    const embed = new EmbedBuilder()
      .setColor(BRAND_ACCENT)
      .setTitle(title)
      .setDescription(message)
      .setFooter({ text: 'Krovex Official' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
}

async function main(): Promise<void> {
  if (!BOT_TOKEN || !CLIENT_ID || !GUILD_ID) {
    console.error('Missing DISCORD_BOT_TOKEN, DISCORD_CLIENT_ID, or DISCORD_GUILD_ID in environment.');
    process.exit(1);
  }

  const rest = new REST({ version: '10' }).setToken(BOT_TOKEN);
  await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: SLASH_COMMANDS });
  console.log(`Registered ${SLASH_COMMANDS.length} slash commands for guild ${GUILD_ID}.`);

  const client = new Client({ intents: [GatewayIntentBits.Guilds] });

  client.once('ready', () => {
    console.log(`Krovex Discord Bot online as ${client.user?.tag}`);
  });

  client.on('interactionCreate', async (interaction) => {
    if (interaction.isChatInputCommand()) {
      await handleCommand(interaction).catch(async (err) => {
        console.error(err);
        const msg = 'An unexpected error occurred while processing this command.';
        if (interaction.deferred || interaction.replied) {
          await interaction.editReply(msg).catch(() => {});
        } else {
          await interaction.reply({ content: msg, ephemeral: true }).catch(() => {});
        }
      });
    } else if (interaction.isButton() && interaction.customId === 'krovex_close_ticket') {
      const ch = interaction.channel;
      if (!ch || !('name' in ch) || !ch.name?.startsWith('ticket-')) {
        await interaction.reply({ content: 'This button only works in ticket channels.', ephemeral: true }).catch(() => {});
        return;
      }
      await interaction.reply({ content: 'Closing ticket in 3 seconds...', ephemeral: true }).catch(() => {});
      setTimeout(() => {
        void ch.delete().catch(() => {});
      }, 3000);
    }
  });

  await client.login(BOT_TOKEN);
}

void main();
