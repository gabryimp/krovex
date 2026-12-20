import { createHmac } from 'crypto';
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  PermissionFlagsBits,
  REST,
  Routes,
  type ButtonInteraction,
  type CategoryChannel,
  type ChatInputCommandInteraction,
  type Guild,
  type GuildMember,
  type Role,
  type TextChannel,
} from 'discord.js';
import { SLASH_COMMANDS } from './commands.js';

const BRAND_ACCENT = 0xff4b2b;
const BRAND_SUCCESS = 0x3ddc84;
const BRAND_INFO = 0x3b82f6;
const BRAND_WARNING = 0xf59e0b;

const BOT_TOKEN = process.env['DISCORD_BOT_TOKEN'] ?? '';
const CLIENT_ID = process.env['DISCORD_CLIENT_ID'] ?? '';
const GUILD_ID = process.env['DISCORD_GUILD_ID'] ?? '';
const CUSTOMER_ROLE_ID = process.env['DISCORD_CUSTOMER_ROLE_ID'] ?? '';
const TICKET_CATEGORY_ID = process.env['DISCORD_TICKET_CATEGORY_ID'] ?? '';
const API_URL = (process.env['KROVEX_API_URL'] ?? 'https://krovex-api.onrender.com').replace(/\/$/, '');
const WEB_URL = (process.env['KROVEX_WEB_URL'] ?? 'https://krovex-tau.vercel.app').replace(/\/$/, '');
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

function buildFaqEmbed(): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(BRAND_INFO)
    .setTitle('Krovex — Domande Frequenti (FAQ)')
    .addFields(
      {
        name: '🛡️ È sicuro per FiveM PC-Check e Anti-Cheat?',
        value:
          'Sì. Krovex ha il **FiveM PC-Check Guard** integrato, zero DLL injection e non tocca mai Windows Defender, Vanguard, EAC, BattlEye o i servizi richiesti dai PC-Check.',
      },
      {
        name: '↩️ Posso annullare le modifiche?',
        value:
          'Sì, al 100%. Ogni tweak crea un backup cifrato **Windows DPAPI** + punto di ripristino. Puoi fare rollback singolo o ripristinare tutto in 1 clic.',
      },
      {
        name: '🔑 Come attivo la mia chiave?',
        value: `Registrati su ${WEB_URL}/account, verifica l’email, riscatta la chiave \`KRVX-...\` e poi usa \`/redeem\` qui su Discord per ricevere il ruolo **Customer**.`,
      },
      {
        name: '💻 Cambio PC: come resetto l’HWID?',
        value: `Puoi fare il reset gratuito ogni 30 giorni da ${WEB_URL}/account oppure usando \`/resethwid\`.`,
      }
    )
    .setFooter({ text: 'Hai ancora dubbi? Apri un ticket nel canale dedicato!' });
}

function buildTicketPanelPayload() {
  const embed = new EmbedBuilder()
    .setColor(BRAND_ACCENT)
    .setTitle('🎫 Centro Assistenza Krovex')
    .setDescription(
      'Seleziona una categoria qui sotto per aprire un **ticket privato** con lo staff Krovex:\n\n' +
        '• **Acquisto / Licenza** — Info piani, pagamenti o consegna chiavi\n' +
        '• **Supporto Tecnico** — Installazione, errori o configurazione\n' +
        '• **FiveM PC-Check** — Verifica stato servizi e ottimizzazione RP\n' +
        '• **HWID / Account** — Reset dispositivo o problemi di accesso'
    )
    .setFooter({ text: 'Non condividere mai password o chiavi in chat pubblica.' });

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('krovex_tkt_buy').setLabel('Acquisto').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('krovex_tkt_tech').setLabel('Supporto Tecnico').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('krovex_tkt_fivem').setLabel('FiveM PC-Check').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('krovex_tkt_hwid').setLabel('HWID / Account').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('krovex_open_faq').setLabel('FAQ').setStyle(ButtonStyle.Secondary)
  );

  return { embeds: [embed], components: [row] };
}

async function createTicketChannel(
  guild: Guild,
  user: { id: string; username: string },
  clientUserId: string | undefined,
  categoryLabel: string,
  reason: string
): Promise<TextChannel> {
  const staffRole = guild.roles.cache.find((r) => r.name.toLowerCase() === 'staff');
  const category =
    (TICKET_CATEGORY_ID ? guild.channels.cache.get(TICKET_CATEGORY_ID) : null) ??
    guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && c.name.toLowerCase().includes('supporto'));

  const safeUser = user.username.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'user';
  const channelName = `ticket-${safeUser}`;

  const overwrites = [
    { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
    {
      id: user.id,
      allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
    },
    ...(staffRole
      ? [
          {
            id: staffRole.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
          },
        ]
      : []),
    ...(clientUserId
      ? [
          {
            id: clientUserId,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ManageChannels,
              PermissionFlagsBits.ReadMessageHistory,
            ],
          },
        ]
      : []),
  ];

  const channel = await guild.channels.create({
    name: channelName,
    type: ChannelType.GuildText,
    parent: category?.id ?? undefined,
    permissionOverwrites: overwrites,
  });

  const controls = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('krovex_claim_ticket').setLabel('Prendi in carico').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('krovex_close_ticket').setLabel('Chiudi Ticket').setStyle(ButtonStyle.Danger)
  );

  await channel.send({
    content: `<@${user.id}>${staffRole ? ` · <@&${staffRole.id}>` : ''}`,
    embeds: [
      new EmbedBuilder()
        .setColor(BRAND_ACCENT)
        .setTitle(`Ticket Aperto — ${categoryLabel}`)
        .setDescription(
          `**Dettagli:** ${reason}\n\nUn membro dello staff ti risponderà al più presto. Nel frattempo descrivi il problema o il tuo PC.`
        )
        .setTimestamp(),
    ],
    components: [controls],
  });

  return channel;
}

async function ensureRole(guild: Guild, name: string, color: number, hoist = false): Promise<Role> {
  const existing = guild.roles.cache.find((r) => r.name.toLowerCase() === name.toLowerCase());
  if (existing) return existing;
  return guild.roles.create({ name, color, hoist, reason: 'Krovex /setup-server' });
}

async function ensureCategory(
  guild: Guild,
  name: string,
  staffOnly = false,
  staffRoleId?: string
): Promise<CategoryChannel> {
  const existing = guild.channels.cache.find(
    (c): c is CategoryChannel => c.type === ChannelType.GuildCategory && c.name.toLowerCase() === name.toLowerCase()
  );
  if (existing) return existing;
  return guild.channels.create({
    name,
    type: ChannelType.GuildCategory,
    permissionOverwrites: staffOnly
      ? [
          { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
          ...(staffRoleId ? [{ id: staffRoleId, allow: [PermissionFlagsBits.ViewChannel] }] : []),
          ...(guild.client.user ? [{ id: guild.client.user.id, allow: [PermissionFlagsBits.ViewChannel] }] : []),
        ]
      : undefined,
  });
}

async function ensureTextChannel(
  guild: Guild,
  name: string,
  parentId: string,
  opts?: { readOnly?: boolean; staffOnly?: boolean; staffRoleId?: string; topic?: string }
): Promise<{ channel: TextChannel; created: boolean }> {
  const existing = guild.channels.cache.find(
    (c): c is TextChannel => c.type === ChannelType.GuildText && c.name === name
  );
  if (existing) return { channel: existing, created: false };

  const overwrites = [];
  if (opts?.staffOnly) {
    overwrites.push({ id: guild.id, deny: [PermissionFlagsBits.ViewChannel] });
    if (opts.staffRoleId) {
      overwrites.push({
        id: opts.staffRoleId,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
      });
    }
  } else if (opts?.readOnly) {
    overwrites.push({ id: guild.id, deny: [PermissionFlagsBits.SendMessages] });
    if (opts.staffRoleId) {
      overwrites.push({ id: opts.staffRoleId, allow: [PermissionFlagsBits.SendMessages] });
    }
  }
  if (guild.client.user && overwrites.length > 0) {
    overwrites.push({
      id: guild.client.user.id,
      allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels],
    });
  }

  const ch = await guild.channels.create({
    name,
    type: ChannelType.GuildText,
    parent: parentId,
    topic: opts?.topic,
    permissionOverwrites: overwrites.length > 0 ? overwrites : undefined,
  });
  return { channel: ch, created: true };
}

async function setupServer(guild: Guild): Promise<string> {
  // 1. Ruoli
  await ensureRole(guild, 'Founder', 0xff4b2b, true);
  const staffRole = await ensureRole(guild, 'Staff', 0x3b82f6, true);
  await ensureRole(guild, 'Customer', 0x3ddc84, true);
  await ensureRole(guild, 'Beta Tester', 0xf59e0b, true);

  // 2. Categorie
  const infoCat = await ensureCategory(guild, '📌 INFORMAZIONI');
  const supportCat = await ensureCategory(guild, '🎫 SUPPORTO');
  const communityCat = await ensureCategory(guild, '💬 COMMUNITY');
  const staffCat = await ensureCategory(guild, '🛡️ STAFF', true, staffRole.id);

  // 3. Canali Informazioni
  const rules = await ensureTextChannel(guild, 'regole', infoCat.id, {
    readOnly: true,
    staffRoleId: staffRole.id,
    topic: 'Regole ufficiali del server Krovex',
  });
  if (rules.created) {
    await rules.channel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(BRAND_ACCENT)
          .setTitle('Regolamento Ufficiale Krovex')
          .setDescription(
            '1. Rispetta tutti i membri e lo staff.\n' +
              '2. Vietato spam, scam, link sospetti o pubblicità non autorizzata.\n' +
              '3. **Non condividere mai** chiavi licenza, password o codici 2FA in pubblico.\n' +
              '4. Per assistenza, acquisti o FiveM PC-Check apri un ticket nel canale `#apri-ticket`.\n' +
              '5. Krovex è un software legittimo di ottimizzazione PC — vietato discutere cheat o exploit.'
          )
          .setFooter({ text: 'Permanendo nel server accetti automaticamente queste regole.' }),
      ],
    });
  }

  await ensureTextChannel(guild, 'annunci', infoCat.id, {
    readOnly: true,
    staffRoleId: staffRole.id,
    topic: 'Aggiornamenti e annunci ufficiali Krovex',
  });

  const pricing = await ensureTextChannel(guild, 'prezzi-e-piani', infoCat.id, {
    readOnly: true,
    staffRoleId: staffRole.id,
    topic: 'Piani ufficiali e acquisto Krovex',
  });
  if (pricing.created) {
    await pricing.channel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(BRAND_ACCENT)
          .setTitle('Piani Krovex & Consegna Immediata')
          .setDescription('Scegli il piano adatto a te. Tutti i tweak sono reversibili e 100% Anti-Cheat Safe.')
          .addFields(
            { name: 'Monthly', value: '`€4.99 / mese`\nApp completa + 92 tweak + AI Auto-Config', inline: true },
            { name: 'Quarterly', value: '`€12.99 / 3 mesi`\nTutto incluso + priorità supporto', inline: true },
            { name: 'Yearly', value: '`€39.99 / anno`\nRisparmi il 33% + priorità update', inline: true },
            { name: 'Lifetime', value: '`€79.99 una tantum`\nNessun abbonamento', inline: true }
          ),
      ],
      components: [
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder().setLabel('Acquista ora').setStyle(ButtonStyle.Link).setURL(`${WEB_URL}/pricing`),
          new ButtonBuilder().setLabel('Area Clienti').setStyle(ButtonStyle.Link).setURL(`${WEB_URL}/account`)
        ),
      ],
    });
  }

  const download = await ensureTextChannel(guild, 'download', infoCat.id, {
    readOnly: true,
    staffRoleId: staffRole.id,
    topic: 'Download ufficiale Krovex Desktop & verifica SHA-256',
  });
  if (download.created) {
    await download.channel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(BRAND_SUCCESS)
          .setTitle('Download Ufficiale Krovex Desktop')
          .setDescription(
            'Scarica **solo** dal link ufficiale qui sotto e verifica sempre l’hash **SHA-256** nella pagina download.\n\n' +
              '• Windows 10 / 11 (x64)\n• Helper `.NET 8` + Backup DPAPI inclusi\n• FiveM PC-Check Guard attivo di default'
          ),
      ],
      components: [
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder().setLabel('Scarica Krovex').setStyle(ButtonStyle.Link).setURL(`${WEB_URL}/download`),
          new ButtonBuilder().setCustomId('krovex_open_faq').setLabel('Leggi FAQ').setStyle(ButtonStyle.Secondary)
        ),
      ],
    });
  }

  await ensureTextChannel(guild, 'changelog', infoCat.id, {
    readOnly: true,
    staffRoleId: staffRole.id,
    topic: 'Note di rilascio Krovex',
  });

  // 4. Canali Supporto
  const ticketCh = await ensureTextChannel(guild, 'apri-ticket', supportCat.id, {
    readOnly: true,
    staffRoleId: staffRole.id,
    topic: 'Apri un ticket privato per acquisti o supporto',
  });
  if (ticketCh.created) {
    await ticketCh.channel.send(buildTicketPanelPayload());
  }

  const verifyCh = await ensureTextChannel(guild, 'verifica-licenza', supportCat.id, {
    topic: 'Usa /redeem <chiave> per ricevere il ruolo Customer',
  });
  if (verifyCh.created) {
    await verifyCh.channel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(BRAND_SUCCESS)
          .setTitle('Verifica la tua Licenza Krovex')
          .setDescription(
            'Hai già acquistato una chiave?\n' +
              '1. Scrivi `/redeem <LA-TUA-CHIAVE>` qui (risposta privata visibile solo a te!)\n' +
              '2. Ricevi automaticamente il ruolo **Customer**\n' +
              '3. Usa `/status` o `/resethwid` in qualsiasi momento.'
          ),
      ],
    });
  }

  // 5. Community
  await ensureTextChannel(guild, 'general', communityCat.id, { topic: 'Chat generale community Krovex' });
  await ensureTextChannel(guild, 'risultati-fps', communityCat.id, { topic: 'Condividi i tuoi risultati before/after' });
  await ensureTextChannel(guild, 'config-pc', communityCat.id, { topic: 'Parliamo di GPU, CPU, RAM e ottimizzazioni' });

  // 6. Staff
  await ensureTextChannel(guild, 'staff-chat', staffCat.id, {
    staffOnly: true,
    staffRoleId: staffRole.id,
    topic: 'Chat interna riservata allo staff',
  });
  await ensureTextChannel(guild, 'staff-logs', staffCat.id, {
    staffOnly: true,
    staffRoleId: staffRole.id,
    topic: 'Log operativi Krovex',
  });

  return 'Server Krovex popolato con successo: **4 ruoli**, **4 categorie**, **12 canali** e pannelli interattivi (Regole, Prezzi, Download, Verifica, Ticket)!';
}

async function handleCommand(interaction: ChatInputCommandInteraction): Promise<void> {
  const { commandName } = interaction;

  if (commandName === 'docs') {
    const docsEmbed = new EmbedBuilder()
      .setColor(BRAND_ACCENT)
      .setTitle('Krovex Mega Guida & Docs (145 Schede)')
      .setDescription(
        `Consulta il manuale completo con tutti i **100 tweak Windows**, guida **BIOS/UEFI** (ASUS / MSI / Gigabyte / ASRock), tutorial **FiveM / Valorant / CS2 / Fortnite** e salvataggio PDF:\n\n**${WEB_URL}/docs**`
      )
      .setFooter({ text: 'Krovex · Ottimizzazione PC Gaming' });
    await interaction.reply({ embeds: [docsEmbed], ephemeral: true });
    return;
  }

  if (commandName === 'vouch') {
    const stars = interaction.options.getInteger('stelle', true);
    const review = interaction.options.getString('recensione', true).trim();
    const starText = '⭐'.repeat(stars) + '☆'.repeat(5 - stars);
    const vouchEmbed = new EmbedBuilder()
      .setColor(stars >= 4 ? BRAND_SUCCESS : BRAND_WARNING)
      .setTitle(`Nuova Recensione · ${starText}`)
      .setDescription(`"${review}"`)
      .addFields({ name: 'Utente', value: `<@${interaction.user.id}>`, inline: true })
      .setTimestamp();

    const feedbackChannel = interaction.guild?.channels.cache.find(
      (c) =>
        c.type === ChannelType.GuildText &&
        (c.name.includes('feedback') || c.name.includes('recensioni') || c.name.includes('vouch'))
    ) as TextChannel | undefined;

    if (feedbackChannel) {
      await feedbackChannel.send({ embeds: [vouchEmbed] });
      await interaction.reply({
        content: `Grazie per la tua recensione! Pubblicata in <#${feedbackChannel.id}>.`,
        ephemeral: true,
      });
    } else {
      await interaction.reply({ embeds: [vouchEmbed] });
    }
    return;
  }

  if (commandName === 'faq') {
    await interaction.reply({ embeds: [buildFaqEmbed()], ephemeral: true });
    return;
  }

  if (commandName === 'buy') {
    const embed = new EmbedBuilder()
      .setColor(BRAND_ACCENT)
      .setTitle('Krovex — Piani & Consegna Immediata')
      .setDescription(
        'Acquista direttamente dal sito ufficiale oppure apri un ticket in `#apri-ticket` per supporto manuale.'
      )
      .addFields(
        { name: 'Monthly', value: '`€4.99 / mese`\nApp completa + 92 tweak + cleaner', inline: true },
        { name: 'Quarterly', value: '`€12.99 / 3 mesi`\nInclude Krovex Route', inline: true },
        { name: 'Yearly (Best Value)', value: '`€39.99 / anno`\nRisparmi il 33%', inline: true },
        { name: 'Lifetime', value: '`€79.99 una tantum`\nNessun rinnovo', inline: true }
      )
      .setFooter({ text: 'Dopo l’acquisto usa /redeem <chiave> per ottenere il ruolo Customer.' });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setLabel('Acquista sul sito').setStyle(ButtonStyle.Link).setURL(`${WEB_URL}/pricing`),
      new ButtonBuilder().setLabel('Scarica App').setStyle(ButtonStyle.Link).setURL(`${WEB_URL}/download`)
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
      await interaction.editReply(`Riscatto fallito: \`${data.error ?? 'UNKNOWN_ERROR'}\``);
      return;
    }

    const roleId =
      CUSTOMER_ROLE_ID ||
      interaction.guild?.roles.cache.find((r) => r.name.toLowerCase() === 'customer')?.id ||
      '';
    if (roleId && interaction.member) {
      try {
        await (interaction.member as GuildMember).roles.add(roleId);
      } catch {
        // Ignored gracefully if role hierarchy is below the role
      }
    }

    const embed = new EmbedBuilder()
      .setColor(BRAND_SUCCESS)
      .setTitle('Licenza Collegata!')
      .addFields(
        { name: 'Piano', value: data.license.plan, inline: true },
        { name: 'Chiave', value: `\`${data.license.maskedKey}\``, inline: true },
        {
          name: 'Scadenza',
          value: data.license.expiresAt ? new Date(data.license.expiresAt).toLocaleDateString('it-IT') : 'Lifetime',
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
      await interaction.editReply('Nessuna licenza Krovex collegata al tuo Discord. Usa prima `/redeem <chiave>`.');
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(data.license.status === 'ACTIVE' ? BRAND_SUCCESS : BRAND_ACCENT)
      .setTitle('Stato Licenza Krovex')
      .addFields(
        { name: 'Stato', value: data.license.status, inline: true },
        { name: 'Piano', value: data.license.plan, inline: true },
        { name: 'Dispositivi', value: `${data.license.devicesCount} / ${data.license.maxDevices}`, inline: true },
        { name: 'Chiave', value: `\`${data.license.maskedKey}\``, inline: true },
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
      await interaction.editReply('Nessuna licenza collegata. Usa prima `/redeem <chiave>`.');
      return;
    }

    const resetRes = await fetch(`${API_URL}/v1/license/reset-hwid`, {
      method: 'POST',
      headers: adminHeaders(),
      body: JSON.stringify({ licenseId: st.license.id }),
    });
    const body = (await resetRes.json()) as { ok?: boolean; error?: string };
    if (!resetRes.ok) {
      await interaction.editReply(`Reset HWID negato: \`${body.error ?? resetRes.statusText}\``);
      return;
    }

    await interaction.editReply('Reset HWID completato! Ora puoi attivare Krovex sul tuo nuovo PC.');
    return;
  }

  if (commandName === 'ticket') {
    if (!interaction.guild) {
      await interaction.reply({ content: 'I ticket possono essere aperti solo nel server.', ephemeral: true });
      return;
    }
    await interaction.deferReply({ ephemeral: true });
    const reason = interaction.options.getString('reason') ?? 'Supporto / Acquisto';
    const channel = await createTicketChannel(
      interaction.guild,
      interaction.user,
      interaction.client.user?.id,
      'Assistenza',
      reason
    );
    await interaction.editReply(`Ticket creato: <#${channel.id}>`);
    return;
  }

  // Admin / Staff checks
  const isAdmin = Boolean(interaction.memberPermissions?.has(PermissionFlagsBits.Administrator));
  const canClear = Boolean(interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages));

  if (commandName === 'clear') {
    if (!canClear) {
      await interaction.reply({ content: 'Permesso Gestisci Messaggi richiesto.', ephemeral: true });
      return;
    }
    const amount = interaction.options.getInteger('amount', true);
    const ch = interaction.channel;
    if (!ch || !('bulkDelete' in ch)) {
      await interaction.reply({ content: 'Impossibile eliminare messaggi in questo canale.', ephemeral: true });
      return;
    }
    await interaction.deferReply({ ephemeral: true });
    const deleted = await (ch as TextChannel).bulkDelete(amount, true);
    await interaction.editReply(`Eliminati **${deleted.size}** messaggi.`);
    return;
  }

  if (
    commandName === 'setup-server' ||
    commandName === 'ticket-panel' ||
    commandName === 'genkey' ||
    commandName === 'revoke' ||
    commandName === 'sales' ||
    commandName === 'announce'
  ) {
    if (!isAdmin) {
      await interaction.reply({ content: 'Permesso Amministratore richiesto.', ephemeral: true });
      return;
    }
  }

  if (commandName === 'setup-server') {
    if (!interaction.guild) return;
    await interaction.deferReply({ ephemeral: true });
    const summary = await setupServer(interaction.guild);
    await interaction.editReply(summary);
    return;
  }

  if (commandName === 'ticket-panel') {
    const ch = interaction.channel;
    if (!ch || !('send' in ch)) {
      await interaction.reply({ content: 'Canale non valido.', ephemeral: true });
      return;
    }
    await (ch as TextChannel).send(buildTicketPanelPayload());
    await interaction.reply({ content: 'Pannello assistenza pubblicato!', ephemeral: true });
    return;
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
      await interaction.editReply(`Errore: \`${data.error ?? res.statusText}\``);
      return;
    }

    const lines = data.keys.map((k) => `\`${k.key}\` (${k.plan})`).join('\n');
    await interaction.editReply(`Generate **${data.keys.length}** chiavi:\n${lines}`);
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
    await interaction.editReply(res.ok ? `Licenza \`${id}\` revocata.` : `Revoca fallita (${res.status}).`);
    return;
  }

  if (commandName === 'sales') {
    await interaction.deferReply({ ephemeral: true });
    const res = await fetch(`${API_URL}/v1/admin/stats`, { headers: adminHeaders() });
    if (!res.ok) {
      await interaction.editReply(`Impossibile leggere statistiche (${res.status}).`);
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
      .setTitle('Krovex — Statistiche Live')
      .addFields(
        { name: 'Licenze Attive', value: String(stats.activeLicenses), inline: true },
        { name: 'Totali', value: String(stats.totalLicenses), inline: true },
        { name: 'Revocate', value: String(stats.revokedLicenses), inline: true },
        { name: 'Dispositivi', value: String(stats.totalDevices), inline: true },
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

async function handleButton(interaction: ButtonInteraction): Promise<void> {
  const { customId } = interaction;

  if (customId === 'krovex_open_faq') {
    await interaction.reply({ embeds: [buildFaqEmbed()], ephemeral: true });
    return;
  }

  const ticketCategories: Record<string, { label: string; reason: string }> = {
    krovex_tkt_buy: { label: 'Acquisto / Licenza', reason: 'Richiesta acquisto o info sui piani Krovex.' },
    krovex_tkt_tech: { label: 'Supporto Tecnico', reason: 'Richiesta assistenza tecnica o installazione.' },
    krovex_tkt_fivem: { label: 'FiveM PC-Check', reason: 'Verifica servizi FiveM PC-Check e ottimizzazione RP.' },
    krovex_tkt_hwid: { label: 'HWID / Account', reason: 'Reset dispositivo HWID o accesso account.' },
  };

  if (ticketCategories[customId]) {
    if (!interaction.guild) {
      await interaction.reply({ content: 'Disponibile solo nel server.', ephemeral: true });
      return;
    }
    await interaction.deferReply({ ephemeral: true });
    const info = ticketCategories[customId]!;
    const channel = await createTicketChannel(
      interaction.guild,
      interaction.user,
      interaction.client.user?.id,
      info.label,
      info.reason
    );
    await interaction.editReply(`Ticket aperto: <#${channel.id}>`);
    return;
  }

  if (customId === 'krovex_claim_ticket') {
    const isStaff =
      Boolean(interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) ||
      Boolean(
        interaction.guild?.roles.cache.some(
          (r) =>
            r.name.toLowerCase() === 'staff' &&
            (interaction.member as GuildMember | null)?.roles?.cache?.has(r.id)
        )
      );
    if (!isStaff) {
      await interaction.reply({ content: 'Solo lo Staff può prendere in carico i ticket.', ephemeral: true });
      return;
    }
    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(BRAND_WARNING)
          .setDescription(`Ticket preso in carico da <@${interaction.user.id}>.`),
      ],
    });
    return;
  }

  if (customId === 'krovex_close_ticket') {
    const ch = interaction.channel;
    if (!ch || !('name' in ch) || !ch.name?.startsWith('ticket-')) {
      await interaction.reply({ content: 'Questo pulsante funziona solo nei canali ticket.', ephemeral: true });
      return;
    }
    await interaction.reply({ content: 'Salvataggio trascrizione e chiusura ticket tra 3 secondi...', ephemeral: true });
    try {
      const textCh = ch as TextChannel;
      const messages = await textCh.messages.fetch({ limit: 100 });
      const lines = [...messages.values()]
        .reverse()
        .map(
          (m) =>
            `[${m.createdAt.toISOString()}] ${m.author.tag}: ${m.content || '(embed/allegato)'}`
        );
      const buffer = Buffer.from(lines.join('\n') || 'Ticket vuoto.', 'utf8');
      const attachment = new AttachmentBuilder(buffer, { name: `${textCh.name}-transcript.txt` });

      const logChannel = interaction.guild?.channels.cache.find(
        (c) =>
          c.type === ChannelType.GuildText &&
          (c.name.includes('log-ticket') || c.name.includes('staff-log') || c.name.includes('audit'))
      ) as TextChannel | undefined;

      if (logChannel) {
        await logChannel.send({
          content: `Trascrizione ticket **#${textCh.name}** chiuso da <@${interaction.user.id}> (${lines.length} messaggi).`,
          files: [attachment],
        });
      }
    } catch {
      // non bloccare la chiusura se non riesce a leggere la cronologia
    }
    setTimeout(() => {
      void ch.delete().catch(() => {});
    }, 3000);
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
        const msg = 'Si è verificato un errore durante l’esecuzione del comando.';
        if (interaction.deferred || interaction.replied) {
          await interaction.editReply(msg).catch(() => {});
        } else {
          await interaction.reply({ content: msg, ephemeral: true }).catch(() => {});
        }
      });
    } else if (interaction.isButton()) {
      await handleButton(interaction).catch(async (err) => {
        console.error(err);
        if (interaction.deferred || interaction.replied) {
          await interaction.editReply('Errore nella gestione del pulsante.').catch(() => {});
        } else {
          await interaction.reply({ content: 'Errore nella gestione del pulsante.', ephemeral: true }).catch(() => {});
        }
      });
    }
  });

  await client.login(BOT_TOKEN);
}

void main();
