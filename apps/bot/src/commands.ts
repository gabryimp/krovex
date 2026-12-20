import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

export const SLASH_COMMANDS = [
  new SlashCommandBuilder()
    .setName('buy')
    .setDescription('Visualizza i piani Krovex e acquista una licenza'),

  new SlashCommandBuilder()
    .setName('redeem')
    .setDescription('Collega la tua chiave Krovex a Discord e ottieni il ruolo Customer')
    .addStringOption((opt) =>
      opt.setName('key').setDescription('La tua chiave Krovex (KRVX-XXXX-XXXX-XXXX)').setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('status')
    .setDescription('Controlla stato, scadenza e dispositivi della tua licenza Krovex'),

  new SlashCommandBuilder()
    .setName('resethwid')
    .setDescription('Resetta il tuo HWID (1 reset ogni 30 giorni)'),

  new SlashCommandBuilder()
    .setName('faq')
    .setDescription('Domande frequenti su Krovex, FiveM PC-Check, sicurezza e licenze'),

  new SlashCommandBuilder()
    .setName('docs')
    .setDescription('Apri la Mega Guida Krovex (145 schede: 100 tweak, BIOS/UEFI e tutorial)'),

  new SlashCommandBuilder()
    .setName('vouch')
    .setDescription('Lascia una recensione verificata su Krovex')
    .setDMPermission(false)
    .addIntegerOption((opt) =>
      opt
        .setName('stelle')
        .setDescription('Valutazione da 1 a 5 stelle')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(5)
    )
    .addStringOption((opt) =>
      opt
        .setName('recensione')
        .setDescription('Racconta come ti trovi con Krovex (FPS, latenza, supporto)')
        .setRequired(true)
        .setMaxLength(500)
    ),

  new SlashCommandBuilder()
    .setName('ticket')
    .setDescription('Apri un ticket privato di assistenza o acquisto')
    .setDMPermission(false)
    .addStringOption((opt) =>
      opt.setName('reason').setDescription('Motivo o piano che vuoi acquistare').setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('setup-server')
    .setDescription('[Admin] Popola automaticamente ruoli, categorie, canali e pannelli Krovex')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false),

  new SlashCommandBuilder()
    .setName('ticket-panel')
    .setDescription('[Admin] Invia il pannello interattivo assistenza/ticket nel canale corrente')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false),

  new SlashCommandBuilder()
    .setName('genkey')
    .setDescription('[Admin] Genera chiavi licenza Krovex direttamente da Discord')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addStringOption((opt) =>
      opt
        .setName('plan')
        .setDescription('Piano licenza')
        .setRequired(true)
        .addChoices(
          { name: 'Monthly (30g)', value: 'MONTHLY' },
          { name: 'Quarterly (90g)', value: 'QUARTERLY' },
          { name: 'Yearly (365g)', value: 'YEARLY' },
          { name: 'Lifetime', value: 'LIFETIME' }
        )
    )
    .addIntegerOption((opt) =>
      opt.setName('quantity').setDescription('Numero di chiavi (1-20)').setMinValue(1).setMaxValue(20)
    ),

  new SlashCommandBuilder()
    .setName('revoke')
    .setDescription('[Admin] Revoca una licenza Krovex tramite License ID')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addStringOption((opt) =>
      opt.setName('license_id').setDescription('ID della licenza da revocare').setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('sales')
    .setDescription('[Admin] Visualizza statistiche live di licenze e vendite')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false),

  new SlashCommandBuilder()
    .setName('announce')
    .setDescription('[Admin] Pubblica un annuncio ufficiale Krovex nel canale corrente')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addStringOption((opt) => opt.setName('title').setDescription('Titolo').setRequired(true))
    .addStringOption((opt) => opt.setName('message').setDescription('Testo annuncio').setRequired(true)),

  new SlashCommandBuilder()
    .setName('clear')
    .setDescription('[Admin] Elimina messaggi recenti dal canale corrente (1-100)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setDMPermission(false)
    .addIntegerOption((opt) =>
      opt.setName('amount').setDescription('Quantità di messaggi').setRequired(true).setMinValue(1).setMaxValue(100)
    ),
].map((c) => c.toJSON());
