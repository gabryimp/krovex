import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

export const SLASH_COMMANDS = [
  new SlashCommandBuilder()
    .setName('buy')
    .setDescription('View Krovex plans and purchase a license key'),

  new SlashCommandBuilder()
    .setName('redeem')
    .setDescription('Link your Krovex license key to your Discord account and get the Customer role')
    .addStringOption((opt) =>
      opt.setName('key').setDescription('Your 16-char Krovex key (XXXX-XXXX-XXXX-XXXX)').setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('status')
    .setDescription('Check your linked Krovex license status, expiry, and bound devices'),

  new SlashCommandBuilder()
    .setName('resethwid')
    .setDescription('Reset your bound hardware ID (1 reset allowed every 30 days)'),

  new SlashCommandBuilder()
    .setName('ticket')
    .setDescription('Open a private support or manual purchase ticket')
    .setDMPermission(false)
    .addStringOption((opt) =>
      opt.setName('reason').setDescription('Support issue or plan you want to buy').setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('genkey')
    .setDescription('[Admin] Generate Krovex license keys directly from Discord')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addStringOption((opt) =>
      opt
        .setName('plan')
        .setDescription('License plan')
        .setRequired(true)
        .addChoices(
          { name: 'Monthly (30d)', value: 'MONTHLY' },
          { name: 'Quarterly (90d)', value: 'QUARTERLY' },
          { name: 'Yearly (365d)', value: 'YEARLY' },
          { name: 'Lifetime', value: 'LIFETIME' }
        )
    )
    .addIntegerOption((opt) =>
      opt.setName('quantity').setDescription('Number of keys (1-20)').setMinValue(1).setMaxValue(20)
    ),

  new SlashCommandBuilder()
    .setName('revoke')
    .setDescription('[Admin] Revoke a Krovex license by License ID')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addStringOption((opt) =>
      opt.setName('license_id').setDescription('License ID to revoke').setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('sales')
    .setDescription('[Admin] View live Krovex license and revenue statistics')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false),

  new SlashCommandBuilder()
    .setName('announce')
    .setDescription('[Admin] Post a branded Krovex announcement in this channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addStringOption((opt) => opt.setName('title').setDescription('Title').setRequired(true))
    .addStringOption((opt) => opt.setName('message').setDescription('Announcement body').setRequired(true)),
].map((c) => c.toJSON());
