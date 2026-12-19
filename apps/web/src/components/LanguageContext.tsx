'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type WebLang = 'en' | 'it' | 'es' | 'fr' | 'de' | 'pt';

export const WEB_LANGUAGES: Array<{ code: WebLang; label: string }> = [
  { code: 'it', label: 'IT' },
  { code: 'en', label: 'EN' },
  { code: 'es', label: 'ES' },
  { code: 'fr', label: 'FR' },
  { code: 'de', label: 'DE' },
  { code: 'pt', label: 'PT' },
];

export interface WebCopy {
  nav: {
    simulator: string;
    features: string;
    presets: string;
    pricing: string;
    download: string;
    account: string;
    admin: string;
    portal: string;
  };
  hero: {
    badge: string;
    title1: string;
    title2: string;
    subtitle: string;
    ctaSimulator: string;
    ctaDownload: string;
    ctaPlans: string;
    stat1: string;
    stat2: string;
    stat3: string;
    stat4: string;
  };
  pillars: {
    kicker: string;
    title: string;
    link: string;
    items: Array<{ title: string; desc: string }>;
  };
  faq: {
    title: string;
    subtitle: string;
    items: Array<{ q: string; a: string }>;
  };
  sim: {
    badgeLive: string;
    badgeBoost: string;
    tabs: {
      dashboard: string;
      autoconfig: string;
      presets: string;
      tweaks: string;
      tuning: string;
      games: string;
      cleaner: string;
    };
    startBoost: string;
    stopBoost: string;
    analyzeHw: string;
    scanningPc: string;
    applyAi: string;
    restoreAll: string;
    searchTweaks: string;
    runDns: string;
    testingDns: string;
    cleanCaches: string;
    removeGhosts: string;
  };
  footer: {
    tagline: string;
    simulator: string;
    pricing: string;
    download: string;
    account: string;
    terms: string;
    privacy: string;
    refunds: string;
  };
  pricing: {
    title: string;
    subtitle: string;
    couponPlaceholder: string;
    apply: string;
    couponApplied: string;
    couponInvalid: string;
    choosePlan: string;
    popular: string;
  };
  download: {
    title: string;
    subtitle: string;
    installerDesc: string;
    downloadBtn: string;
    checksumLabel: string;
    copyHash: string;
    copied: string;
    safeNote: string;
    releaseNotes: string;
    sysReq: string;
  };
  account: {
    title: string;
    subtitle: string;
    licensePlaceholder: string;
    connectPc: string;
    remoteTitle: string;
    supportTitle: string;
    supportDesc: string;
    generateCode: string;
    revokeCode: string;
    hwidTitle: string;
    hwidDesc: string;
    resetHwid: string;
    invoicesTitle: string;
    invoicesDesc: string;
    downloadLatest: string;
  };
}

const COPY: Record<WebLang, WebCopy> = {
  it: {
    nav: {
      simulator: 'Simulatore',
      features: 'Sicurezza',
      presets: 'Preset',
      pricing: 'Prezzi',
      download: 'Download',
      account: 'Account',
      admin: 'Admin',
      portal: 'Portale',
    },
    hero: {
      badge: 'Windows 10 & 11 · 92 Tweak Reversibili · FiveM Safe',
      title1: 'Meno latenza.',
      title2: 'Più controllo.',
      subtitle:
        'Ottimizza Windows, riduci i processi in background e stabilizza i frametime senza mai toccare servizi monitorati dal PC-Check, Defender o memoria dei giochi. Prova il software direttamente qui sotto.',
      ctaSimulator: 'Prova il Simulatore Live',
      ctaDownload: 'Scarica per Windows',
      ctaPlans: 'Vedi i Piani',
      stat1: '92 Tweak Reversibili',
      stat2: 'Backup Cifrato DPAPI',
      stat3: '11/11 Servizi FiveM OK',
      stat4: '6 Lingue Native',
    },
    pillars: {
      kicker: 'Architettura Reale',
      title: 'Pensato per chi controlla davvero cosa gira sul proprio PC.',
      link: 'Windows 10 & 11 · Scarica ora →',
      items: [
        {
          title: 'FiveM PC-Check & Vanguard Safe',
          desc: 'Il nostro helper .NET 8 blocca a livello codice qualsiasi modifica a PcaSvc, DPS, DiagTrack, SysMain, EventLog, BAM, Windows Defender e HVCI.',
        },
        {
          title: 'Rollback Cifrato DPAPI',
          desc: 'Prima del primo tweak crea un Punto di Ripristino Windows e salva ogni valore originale di registro, piano energetico e IRQ PCIe.',
        },
        {
          title: 'Zero Driver Non Firmati',
          desc: 'Nessun driver kernel sconosciuto, nessuna iniezione DLL, nessuna lettura della memoria di gioco. Ogni modifica è nel log esportabile.',
        },
      ],
    },
    faq: {
      title: 'Domande Frequenti',
      subtitle: 'Risposte dirette su anti-cheat, ripristino e risultati misurati.',
      items: [
        {
          q: 'Krovex è sicuro con FiveM PC-Check, Riot Vanguard, EAC e BattlEye?',
          a: 'Sì. Non inietta DLL, non carica driver kernel non firmati, non spegne nessuno degli 11 servizi monitorati dal PC-Check FiveM (PcaSvc, DPS, DiagTrack, SysMain, EventLog, BAM, WinDefend) e lascia intatti Defender e HVCI.',
        },
        {
          q: 'Posso annullare ogni singola modifica applicata?',
          a: 'Sì. Krovex salva il valore esatto precedente di ogni chiave modificata con cifratura Windows DPAPI e crea un Punto di Ripristino. Puoi annullare un singolo tweak o ripristinare tutto in 1 clic.',
        },
        {
          q: 'Cosa fa esattamente AI Auto-Config?',
          a: 'Legge CPU (inclusi Intel Hybrid P-Core/E-Core e AMD Dual-CCD X3D), GPU, RAM (es. riduzione processi svchost.exe), build Windows, portatile/fisso, Ethernet/Wi-Fi e giochi installati, spiegando ogni singola scelta.',
        },
        {
          q: 'Promettete "+300 FPS garantiti"?',
          a: 'No. I guadagni reali dipendono dal tuo hardware e da quanto è sporco Windows. Krovex riduce carico background, DPC latency e micro-stutter, e integra uno snapshot Prima/Dopo esportabile in PNG per misurare i risultati reali sul tuo PC.',
        },
      ],
    },
    sim: {
      badgeLive: 'DEMO INTERATTIVA · CLICCA E PROVA',
      badgeBoost: 'SMART BOOST ATTIVO',
      tabs: {
        dashboard: 'Telemetria & Boost',
        autoconfig: 'AI Auto-Config',
        presets: 'Preset & FiveM Guard',
        tweaks: '92 Tweak & Rollback',
        tuning: 'Ventole & IRQ Core',
        games: 'Launcher Giochi',
        cleaner: 'DNS & Ghost Cleaner',
      },
      startBoost: 'Attiva Smart Boost',
      stopBoost: 'Disattiva Boost',
      analyzeHw: 'Analizza Hardware',
      scanningPc: 'Scansione PC...',
      applyAi: 'Applica Profilo AI (1-Click)',
      restoreAll: 'Ripristina Tutto',
      searchTweaks: 'Cerca tra i 92 tweak (es. svchost, nagle, audio, wpbt)...',
      runDns: 'Avvia Benchmark DNS',
      testingDns: 'Test in corso...',
      cleanCaches: 'Pulisci Cache Sicure',
      removeGhosts: 'Rimuovi Dispositivi Ghost',
    },
    footer: {
      tagline: 'Meno latenza. Più controllo. Progettato per Windows 10 e 11.',
      simulator: 'Simulatore',
      pricing: 'Prezzi',
      download: 'Download',
      account: 'Account',
      terms: 'Termini',
      privacy: 'Privacy',
      refunds: 'Rimborsi',
    },
    pricing: {
      title: 'Prezzi chiari e trasparenti',
      subtitle: 'Checkout e fatturazione IVA UE gestiti in sicurezza da Paddle.',
      couponPlaceholder: 'Codice sconto (es. BETA20)',
      apply: 'Applica',
      couponApplied: 'Coupon applicato: -{{pct}}% su tutti i piani',
      couponInvalid: 'Codice sconto non valido o scaduto.',
      choosePlan: 'Scegli {{name}}',
      popular: 'Più scelto',
    },
    download: {
      title: 'Scarica Krovex',
      subtitle: 'Windows 10 (19041+) e Windows 11 64-bit · Verifica SHA-256 trasparente e scansione VirusTotal.',
      installerDesc: 'Include App Desktop + Helper .NET 8 Elevato + Uninstaller NSIS multilingua.',
      downloadBtn: 'Scarica Installer',
      checksumLabel: 'Checksum SHA-256 (verificabile con PowerShell Get-FileHash)',
      copyHash: 'Copia SHA-256',
      copied: 'Copiato',
      safeNote: '100% FiveM PC-Check & Vanguard Safe: zero iniezione DLL, zero driver non firmati, rollback completo DPAPI.',
      releaseNotes: 'Note di Rilascio',
      sysReq: 'Requisiti di Sistema',
    },
    account: {
      title: 'Area Utente & Controllo Remoto Cloud',
      subtitle: 'Gestisci il tuo PC dal telefono o browser (zero porte aperte), genera un codice assistenza da 15 minuti o resetta il tuo HWID.',
      licensePlaceholder: 'Inserisci il tuo License ID (es. lic_...)',
      connectPc: 'Collega PC',
      remoteTitle: 'Controllo Remoto Cloud (Telefono / Browser)',
      supportTitle: 'Assistenza Remota Opt-In (15 min)',
      supportDesc: 'Ti serve aiuto? Genera un codice temporaneo da 6 cifre così lo staff Krovex può verificare FiveM Guard e applicare profili safe senza AnyDesk. Zero accesso ai tuoi file o schermo.',
      generateCode: 'Genera Codice Assistenza 15 Min',
      revokeCode: 'Revoca Accesso Subito',
      hwidTitle: 'Reset HWID Self-Service',
      hwidDesc: 'Hai cambiato PC o formattato Windows? Scollega il vecchio dispositivo (1 volta ogni 30 giorni).',
      resetHwid: 'Resetta HWID Collegato',
      invoicesTitle: 'Fatture e Abbonamento',
      invoicesDesc: 'Scarica fatture IVA UE, cambia piano o gestisci il rinnovo dal portale Paddle inviato via email.',
      downloadLatest: 'Scarica Ultima Versione Windows',
    },
  },
  en: {
    nav: {
      simulator: 'Simulator',
      features: 'Security',
      presets: 'Presets',
      pricing: 'Pricing',
      download: 'Download',
      account: 'Account',
      admin: 'Admin',
      portal: 'Portal',
    },
    hero: {
      badge: 'Windows 10 & 11 · 92 Reversible Tweaks · FiveM Safe',
      title1: 'Less latency.',
      title2: 'More control.',
      subtitle:
        'Tune Windows, trim background processes, and stabilize frametimes without ever touching PC-Check services, Defender, or game memory. Test the real interface live below.',
      ctaSimulator: 'Try Live Simulator',
      ctaDownload: 'Download for Windows',
      ctaPlans: 'View Plans',
      stat1: '92 Reversible Tweaks',
      stat2: 'DPAPI Encrypted Backup',
      stat3: '11/11 FiveM Services OK',
      stat4: '6 Native Languages',
    },
    pillars: {
      kicker: 'Real Architecture',
      title: 'Built for players who inspect what runs on their PC.',
      link: 'Windows 10 & 11 · Download now →',
      items: [
        {
          title: 'FiveM PC-Check & Vanguard Safe',
          desc: 'Hard-blocked inside our .NET 8 helper from ever touching PcaSvc, DPS, DiagTrack, SysMain, EventLog, BAM, Windows Defender, or HVCI.',
        },
        {
          title: 'DPAPI Encrypted Rollback',
          desc: 'Creates a Windows System Restore Point and encrypts every original registry key, power scheme, and PCIe interrupt mask before writing.',
        },
        {
          title: 'Zero Unsigned Drivers',
          desc: 'No kernel-mode cheats, no DLL injection, no game memory reads. Every single action is logged with old and new values.',
        },
      ],
    },
    faq: {
      title: 'Frequently Asked Questions',
      subtitle: 'Direct answers about anti-cheat safety, rollback, and measured results.',
      items: [
        {
          q: 'Is Krovex safe with FiveM PC-Check, Riot Vanguard, EAC, and BattlEye?',
          a: 'Yes. Krovex never injects DLLs, never loads unsigned kernel drivers, never stops FiveM PC-Check monitored services (PcaSvc, DPS, DiagTrack, SysMain, EventLog, BAM, WinDefend), and leaves Defender & HVCI untouched.',
        },
        {
          q: 'Can I undo every single change Krovex applies?',
          a: 'Yes. Before your first tweak, Krovex creates a Windows System Restore Point and encrypts every original value with DPAPI. Revert one tweak or restore all defaults in 1 click.',
        },
        {
          q: 'What does AI Auto-Config actually analyze?',
          a: 'It reads your CPU (including Intel Hybrid P-Core/E-Core and AMD Dual-CCD X3D), GPU vendor, RAM size, Windows build, Laptop vs Desktop battery, Ethernet vs Wi-Fi, and games — explaining every choice.',
        },
        {
          q: 'Do you promise "+300 FPS guaranteed"?',
          a: 'No. Real gains depend on your hardware and Windows state. Krovex focuses on lowering DPC latency, background load, and micro-stutters, with a built-in Before/After PNG benchmark.',
        },
      ],
    },
    sim: {
      badgeLive: 'LIVE DEMO · CLICK TO TEST',
      badgeBoost: 'SMART BOOST ACTIVE',
      tabs: {
        dashboard: 'Telemetry & Boost',
        autoconfig: 'AI Auto-Config',
        presets: 'Presets & FiveM Guard',
        tweaks: '92 Tweaks & Rollback',
        tuning: 'Fan Curve & IRQ',
        games: 'Games Hero Launcher',
        cleaner: 'DNS & Ghost Cleaner',
      },
      startBoost: 'Start Smart Boost',
      stopBoost: 'Stop Smart Boost',
      analyzeHw: 'Analyze Hardware',
      scanningPc: 'Scanning PC...',
      applyAi: 'Apply AI Profile (1-Click)',
      restoreAll: 'Restore All Defaults',
      searchTweaks: 'Search 92 tweaks (e.g. svchost, nagle, audio, wpbt)...',
      runDns: 'Run DNS Benchmark',
      testingDns: 'Testing...',
      cleanCaches: 'Clean Whitelisted Caches',
      removeGhosts: 'Remove Ghost Devices',
    },
    footer: {
      tagline: 'Less latency. More control. Built for Windows 10 & 11.',
      simulator: 'Simulator',
      pricing: 'Pricing',
      download: 'Download',
      account: 'Account',
      terms: 'Terms',
      privacy: 'Privacy',
      refunds: 'Refunds',
    },
    pricing: {
      title: 'Simple, transparent pricing',
      subtitle: 'Checkout and EU VAT invoicing handled securely by Paddle.',
      couponPlaceholder: 'Coupon (e.g. BETA20)',
      apply: 'Apply',
      couponApplied: 'Coupon applied: -{{pct}}% off all plans',
      couponInvalid: 'Invalid or expired coupon code.',
      choosePlan: 'Choose {{name}}',
      popular: 'Most Popular',
    },
    download: {
      title: 'Download Krovex',
      subtitle: 'Windows 10 (19041+) and Windows 11 64-bit · Transparent SHA-256 verification & VirusTotal scan.',
      installerDesc: 'Includes Desktop App + Elevated .NET 8 Helper + Multi-language NSIS Uninstaller.',
      downloadBtn: 'Download Installer',
      checksumLabel: 'SHA-256 Checksum (PowerShell Get-FileHash)',
      copyHash: 'Copy SHA-256',
      copied: 'Copied',
      safeNote: '100% FiveM PC-Check & Vanguard Safe: zero DLL injection, zero unsigned kernel drivers, full DPAPI rollback.',
      releaseNotes: 'Release Notes',
      sysReq: 'System Requirements',
    },
    account: {
      title: 'Account & Cloud Remote Control',
      subtitle: 'Control your PC from your phone or browser (zero open ports), generate a 15-minute staff support code, or reset your HWID.',
      licensePlaceholder: 'Enter your License ID (e.g. lic_...)',
      connectPc: 'Connect PC',
      remoteTitle: 'Cloud Remote Control (Phone / Browser)',
      supportTitle: 'Opt-In Remote Support (15 min)',
      supportDesc: 'Need help tuning your PC? Generate a temporary 6-digit code so Krovex staff can inspect FiveM Guard & apply safe profiles without AnyDesk. Zero file or screen access.',
      generateCode: 'Generate 15-Min Support Code',
      revokeCode: 'Revoke Access Now',
      hwidTitle: 'Self-Service HWID Reset',
      hwidDesc: 'Upgraded your PC or reinstalled Windows? Unbind your previous device (once every 30 days).',
      resetHwid: 'Reset Bound HWID',
      invoicesTitle: 'Invoices & Subscription',
      invoicesDesc: 'Download EU VAT invoices, switch plans, or manage renewal via your Paddle customer link.',
      downloadLatest: 'Download Latest Windows Build',
    },
  },
  es: {
    nav: { simulator: 'Simulador', features: 'Seguridad', presets: 'Presets', pricing: 'Precios', download: 'Descargar', account: 'Cuenta', admin: 'Admin', portal: 'Portal' },
    hero: {
      badge: 'Windows 10 & 11 · 92 Tweaks Reversibles · FiveM Safe',
      title1: 'Menos latencia.',
      title2: 'Más control.',
      subtitle: 'Optimiza Windows, reduce procesos en segundo plano y estabiliza los frametimes sin tocar los servicios de FiveM PC-Check, Defender ni la memoria de los juegos.',
      ctaSimulator: 'Probar Simulador Live',
      ctaDownload: 'Descargar para Windows',
      ctaPlans: 'Ver Planes',
      stat1: '92 Tweaks Reversibles',
      stat2: 'Backup Cifrado DPAPI',
      stat3: '11/11 Servicios FiveM OK',
      stat4: '6 Idiomas Nativos',
    },
    pillars: {
      kicker: 'Arquitectura Real',
      title: 'Creado para jugadores que revisan lo que corre en su PC.',
      link: 'Windows 10 & 11 · Descargar →',
      items: [
        { title: 'FiveM PC-Check & Vanguard Safe', desc: 'Bloquea a nivel de código cualquier cambio en PcaSvc, DPS, DiagTrack, SysMain, EventLog, BAM, Defender y HVCI.' },
        { title: 'Rollback Cifrado DPAPI', desc: 'Crea un Punto de Restauración y guarda cada valor original del registro, plan de energía e IRQ PCIe.' },
        { title: 'Cero Drivers Sin Firmar', desc: 'Sin inyección DLL ni acceso a la memoria del juego. Cada acción queda registrada en el log.' },
      ],
    },
    faq: {
      title: 'Preguntas Frecuentes',
      subtitle: 'Respuestas claras sobre anti-cheat, restauración y resultados reales.',
      items: [
        { q: '¿Es seguro con FiveM PC-Check, Vanguard, EAC y BattlEye?', a: 'Sí. Nunca inyecta DLLs, nunca detiene servicios monitorizados de FiveM y mantiene intactos Defender y HVCI.' },
        { q: '¿Puedo deshacer todos los cambios?', a: 'Sí. Cada cambio tiene respaldo cifrado DPAPI y Punto de Restauración con botón Restaurar Todo en 1 clic.' },
        { q: '¿Qué analiza AI Auto-Config?', a: 'Lee tu CPU, GPU, RAM, Windows, Ethernet/Wi-Fi y juegos para explicar cada ajuste recomendado.' },
        { q: '¿Prometéis "+300 FPS"?', a: 'No. Los resultados dependen de tu hardware; Krovex incluye benchmark Antes/Después en PNG para comprobarlo.' },
      ],
    },
    sim: {
      badgeLive: 'DEMO INTERACTIVA · PRUÉBALO',
      badgeBoost: 'SMART BOOST ACTIVO',
      tabs: { dashboard: 'Telemetría & Boost', autoconfig: 'AI Auto-Config', presets: 'Presets & FiveM', tweaks: '92 Tweaks & Rollback', tuning: 'Ventiladores & IRQ', games: 'Launcher Juegos', cleaner: 'DNS & Ghost Cleaner' },
      startBoost: 'Activar Smart Boost',
      stopBoost: 'Detener Boost',
      analyzeHw: 'Analizar Hardware',
      scanningPc: 'Analizando PC...',
      applyAi: 'Aplicar Perfil AI',
      restoreAll: 'Restaurar Todo',
      searchTweaks: 'Buscar entre 92 tweaks...',
      runDns: 'Benchmark DNS',
      testingDns: 'Probando...',
      cleanCaches: 'Limpiar Cachés Seguras',
      removeGhosts: 'Eliminar Ghosts',
    },
    footer: { tagline: 'Menos latencia. Más control. Para Windows 10 y 11.', simulator: 'Simulador', pricing: 'Precios', download: 'Descargar', account: 'Cuenta', terms: 'Términos', privacy: 'Privacidad', refunds: 'Reembolsos' },
    pricing: { title: 'Precios simples y transparentes', subtitle: 'Pagos e IVA UE gestionados de forma segura por Paddle.', couponPlaceholder: 'Cupón (ej. BETA20)', apply: 'Aplicar', couponApplied: 'Cupón aplicado: -{{pct}}% en todos los planes', couponInvalid: 'Código inválido o caducado.', choosePlan: 'Elegir {{name}}', popular: 'Más popular' },
    download: { title: 'Descargar Krovex', subtitle: 'Windows 10 (19041+) y Windows 11 64-bit · Verificación SHA-256 y VirusTotal.', installerDesc: 'Incluye App Desktop + Helper .NET 8 + Desinstalador NSIS.', downloadBtn: 'Descargar Instalador', checksumLabel: 'Checksum SHA-256 (PowerShell Get-FileHash)', copyHash: 'Copiar SHA-256', copied: 'Copiado', safeNote: '100% FiveM PC-Check & Vanguard Safe: cero inyección DLL, rollback DPAPI completo.', releaseNotes: 'Notas de la versión', sysReq: 'Requisitos del sistema' },
    account: { title: 'Cuenta y Control Remoto Cloud', subtitle: 'Controla tu PC desde el móvil o navegador sin abrir puertos, genera un código de soporte de 15 min o resetea tu HWID.', licensePlaceholder: 'Tu License ID (ej. lic_...)', connectPc: 'Conectar PC', remoteTitle: 'Control Remoto Cloud (Móvil / Web)', supportTitle: 'Soporte Remoto Opt-In (15 min)', supportDesc: 'Genera un código de 6 dígitos para que el staff revise FiveM Guard sin AnyDesk ni acceso a tus archivos.', generateCode: 'Generar Código 15 Min', revokeCode: 'Revocar Acceso', hwidTitle: 'Reset HWID Self-Service', hwidDesc: '¿Cambiaste de PC? Desvincula el equipo anterior (1 vez cada 30 días).', resetHwid: 'Resetear HWID', invoicesTitle: 'Facturas y Suscripción', invoicesDesc: 'Descarga facturas o gestiona tu suscripción desde tu enlace de Paddle.', downloadLatest: 'Descargar Última Versión' },
  },
  fr: {
    nav: { simulator: 'Simulateur', features: 'Sécurité', presets: 'Presets', pricing: 'Tarifs', download: 'Télécharger', account: 'Compte', admin: 'Admin', portal: 'Portail' },
    hero: {
      badge: 'Windows 10 & 11 · 92 Tweaks Réversibles · FiveM Safe',
      title1: 'Moins de latence.',
      title2: 'Plus de contrôle.',
      subtitle: 'Optimise Windows, réduis les processus en arrière-plan et stabilise tes frametimes sans toucher aux services FiveM PC-Check, Defender ni à la mémoire des jeux.',
      ctaSimulator: 'Essayer le Simulateur',
      ctaDownload: 'Télécharger pour Windows',
      ctaPlans: 'Voir les Tarifs',
      stat1: '92 Tweaks Réversibles',
      stat2: 'Sauvegarde DPAPI',
      stat3: '11/11 Services FiveM OK',
      stat4: '6 Langues Natives',
    },
    pillars: {
      kicker: 'Architecture Réelle',
      title: 'Conçu pour les joueurs qui vérifient ce qui tourne sur leur PC.',
      link: 'Windows 10 & 11 · Télécharger →',
      items: [
        { title: 'FiveM PC-Check & Vanguard Safe', desc: 'Bloque dans le code toute modification sur PcaSvc, DPS, DiagTrack, SysMain, EventLog, BAM, Defender et HVCI.' },
        { title: 'Rollback Chiffré DPAPI', desc: 'Crée un Point de Restauration Windows et sauvegarde chaque clé de registre et IRQ PCIe.' },
        { title: 'Zéro Driver Non Signé', desc: 'Aucune injection DLL, aucun accès mémoire jeu. Chaque action est tracée dans le journal.' },
      ],
    },
    faq: {
      title: 'Questions Fréquentes',
      subtitle: 'Réponses claires sur les anti-cheats, la restauration et les résultats.',
      items: [
        { q: 'Est-ce sûr avec FiveM PC-Check, Vanguard, EAC et BattlEye ?', a: 'Oui. Zéro injection DLL, zéro driver non signé, et tous les services FiveM + Defender/HVCI restent intacts.' },
        { q: 'Puis-je tout annuler ?', a: 'Oui. Chaque tweak est sauvegardé via DPAPI avec un bouton Tout Restaurer en 1 clic.' },
        { q: 'Que fait AI Auto-Config ?', a: 'Il analyse CPU, GPU, RAM, Windows, réseau et jeux puis explique chaque recommandation.' },
        { q: 'Promettez-vous "+300 FPS" ?', a: 'Non. Les gains réels dépendent de ton matériel ; Krovex inclut un benchmark Avant/Après en PNG.' },
      ],
    },
    sim: {
      badgeLive: 'DÉMO INTERACTIVE · TESTER',
      badgeBoost: 'SMART BOOST ACTIF',
      tabs: { dashboard: 'Télémétrie & Boost', autoconfig: 'AI Auto-Config', presets: 'Presets & FiveM', tweaks: '92 Tweaks & Rollback', tuning: 'Ventilos & IRQ', games: 'Launcher Jeux', cleaner: 'DNS & Ghost Cleaner' },
      startBoost: 'Activer Smart Boost',
      stopBoost: 'Arrêter Boost',
      analyzeHw: 'Analyser Matériel',
      scanningPc: 'Analyse...',
      applyAi: 'Appliquer Profil AI',
      restoreAll: 'Tout Restaurer',
      searchTweaks: 'Rechercher parmi 92 tweaks...',
      runDns: 'Benchmark DNS',
      testingDns: 'Test...',
      cleanCaches: 'Nettoyer Caches Sûrs',
      removeGhosts: 'Supprimer Ghosts',
    },
    footer: { tagline: 'Moins de latence. Plus de contrôle. Windows 10 & 11.', simulator: 'Simulateur', pricing: 'Tarifs', download: 'Télécharger', account: 'Compte', terms: 'Conditions', privacy: 'Confidentialité', refunds: 'Remboursements' },
    pricing: { title: 'Tarifs simples et transparents', subtitle: 'Paiement et facturation TVA UE sécurisés par Paddle.', couponPlaceholder: 'Code promo (ex. BETA20)', apply: 'Appliquer', couponApplied: 'Code appliqué : -{{pct}}% sur tous les plans', couponInvalid: 'Code invalide ou expiré.', choosePlan: 'Choisir {{name}}', popular: 'Populaire' },
    download: { title: 'Télécharger Krovex', subtitle: 'Windows 10 (19041+) et Windows 11 64-bit · Hash SHA-256 et VirusTotal.', installerDesc: 'Inclut App Desktop + Helper .NET 8 + Désinstalleur NSIS.', downloadBtn: 'Télécharger Installateur', checksumLabel: 'Empreinte SHA-256 (PowerShell Get-FileHash)', copyHash: 'Copier SHA-256', copied: 'Copié', safeNote: '100% FiveM PC-Check & Vanguard Safe : zéro injection DLL, rollback DPAPI complet.', releaseNotes: 'Notes de version', sysReq: 'Configuration requise' },
    account: { title: 'Compte & Contrôle à Distance Cloud', subtitle: 'Pilote ton PC depuis ton téléphone sans ouvrir de ports, génère un code support 15 min ou réinitialise ton HWID.', licensePlaceholder: 'Ton License ID (ex. lic_...)', connectPc: 'Connecter PC', remoteTitle: 'Contrôle Cloud (Téléphone / Web)', supportTitle: 'Support à Distance Opt-In (15 min)', supportDesc: 'Génère un code à 6 chiffres pour que le staff vérifie FiveM Guard sans AnyDesk ni accès à tes fichiers.', generateCode: 'Générer Code 15 Min', revokeCode: 'Révoquer Accès', hwidTitle: 'Reset HWID Self-Service', hwidDesc: 'Nouveau PC ? Délie ton ancien appareil (1 fois tous les 30 jours).', resetHwid: 'Réinitialiser HWID', invoicesTitle: 'Factures & Abonnement', invoicesDesc: 'Télécharge tes factures ou gère ton abonnement via ton lien Paddle.', downloadLatest: 'Télécharger Dernière Version' },
  },
  de: {
    nav: { simulator: 'Simulator', features: 'Sicherheit', presets: 'Presets', pricing: 'Preise', download: 'Download', account: 'Konto', admin: 'Admin', portal: 'Portal' },
    hero: {
      badge: 'Windows 10 & 11 · 92 Umkehrbare Tweaks · FiveM Safe',
      title1: 'Weniger Latenz.',
      title2: 'Mehr Kontrolle.',
      subtitle: 'Optimiere Windows, reduziere Hintergrundprozesse und stabilisiere Frametimes ohne FiveM PC-Check-Dienste, Defender oder Spielspeicher anzutasten.',
      ctaSimulator: 'Live-Simulator testen',
      ctaDownload: 'Für Windows laden',
      ctaPlans: 'Pläne ansehen',
      stat1: '92 Umkehrbare Tweaks',
      stat2: 'DPAPI-Backup',
      stat3: '11/11 FiveM-Dienste OK',
      stat4: '6 Sprachen nativ',
    },
    pillars: {
      kicker: 'Echte Architektur',
      title: 'Gebaut für Spieler, die wissen wollen, was auf ihrem PC läuft.',
      link: 'Windows 10 & 11 · Jetzt laden →',
      items: [
        { title: 'FiveM PC-Check & Vanguard Safe', desc: 'Blockiert im Code jede Änderung an PcaSvc, DPS, DiagTrack, SysMain, EventLog, BAM, Defender und HVCI.' },
        { title: 'DPAPI-verschlüsseltes Rollback', desc: 'Erstellt einen Wiederherstellungspunkt und sichert jeden Originalwert in Registry und PCIe-IRQ.' },
        { title: 'Keine unsignierten Treiber', desc: 'Keine DLL-Injektion, kein Speicherzugriff auf Spiele. Jede Änderung wird protokolliert.' },
      ],
    },
    faq: {
      title: 'Häufige Fragen',
      subtitle: 'Klare Antworten zu Anti-Cheat, Wiederherstellung und echten Messwerten.',
      items: [
        { q: 'Ist Krovex sicher mit FiveM PC-Check, Vanguard, EAC und BattlEye?', a: 'Ja. Keine DLL-Injektion, keine unsignierten Treiber, und alle FiveM-Dienste + Defender/HVCI bleiben unangetastet.' },
        { q: 'Kann ich alles rückgängig machen?', a: 'Ja. Jeder Tweak hat ein DPAPI-Backup und einen 1-Klick-Button zum Zurücksetzen.' },
        { q: 'Was prüft AI Auto-Config?', a: 'Erkennt CPU, GPU, RAM, Windows, Netzwerk und Spiele und begründet jede einzelne Empfehlung.' },
        { q: 'Garantiert ihr "+300 FPS"?', a: 'Nein. Echte Gewinne hängen von deiner Hardware ab; Krovex misst Vorher/Nachher direkt als PNG.' },
      ],
    },
    sim: {
      badgeLive: 'LIVE-DEMO · JETZT TESTEN',
      badgeBoost: 'SMART BOOST AKTIV',
      tabs: { dashboard: 'Telemetrie & Boost', autoconfig: 'AI Auto-Config', presets: 'Presets & FiveM', tweaks: '92 Tweaks & Rollback', tuning: 'Lüfter & IRQ', games: 'Spiele-Launcher', cleaner: 'DNS & Ghost Cleaner' },
      startBoost: 'Smart Boost starten',
      stopBoost: 'Boost stoppen',
      analyzeHw: 'Hardware prüfen',
      scanningPc: 'Scanne PC...',
      applyAi: 'AI-Profil anwenden',
      restoreAll: 'Alles zurücksetzen',
      searchTweaks: '92 Tweaks durchsuchen...',
      runDns: 'DNS-Benchmark',
      testingDns: 'Teste...',
      cleanCaches: 'Caches reinigen',
      removeGhosts: 'Ghosts entfernen',
    },
    footer: { tagline: 'Weniger Latenz. Mehr Kontrolle. Für Windows 10 & 11.', simulator: 'Simulator', pricing: 'Preise', download: 'Download', account: 'Konto', terms: 'AGB', privacy: 'Datenschutz', refunds: 'Rückerstattung' },
    pricing: { title: 'Klare, transparente Preise', subtitle: 'Checkout und EU-MwSt.-Rechnungen sicher über Paddle.', couponPlaceholder: 'Gutschein (z. B. BETA20)', apply: 'Einlösen', couponApplied: 'Gutschein aktiv: -{{pct}}% auf alle Pläne', couponInvalid: 'Ungültiger oder abgelaufener Code.', choosePlan: '{{name}} wählen', popular: 'Beliebt' },
    download: { title: 'Krovex herunterladen', subtitle: 'Windows 10 (19041+) & Windows 11 64-bit · SHA-256 & VirusTotal.', installerDesc: 'Enthält Desktop-App + .NET 8 Helper + NSIS-Deinstaller.', downloadBtn: 'Installer laden', checksumLabel: 'SHA-256-Prüfsumme (PowerShell Get-FileHash)', copyHash: 'SHA-256 kopieren', copied: 'Kopiert', safeNote: '100% FiveM PC-Check & Vanguard Safe: keine DLL-Injektion, volles DPAPI-Rollback.', releaseNotes: 'Versionshinweise', sysReq: 'Systemanforderungen' },
    account: { title: 'Konto & Cloud-Fernsteuerung', subtitle: 'Steuere deinen PC vom Smartphone ohne offene Ports, erstelle einen 15-Min-Support-Code oder setze deine HWID zurück.', licensePlaceholder: 'Deine License ID (z. B. lic_...)', connectPc: 'PC verbinden', remoteTitle: 'Cloud-Fernsteuerung (Handy / Web)', supportTitle: 'Opt-In Fernsupport (15 Min)', supportDesc: 'Erstelle einen 6-stelligen Code für sicheren Krovex-Support ohne AnyDesk oder Dateizugriff.', generateCode: '15-Min-Code erstellen', revokeCode: 'Zugriff widerrufen', hwidTitle: 'Self-Service HWID-Reset', hwidDesc: 'Neuer PC? Trenne dein altes Gerät (1x alle 30 Tage).', resetHwid: 'HWID zurücksetzen', invoicesTitle: 'Rechnungen & Abo', invoicesDesc: 'Rechnungen laden oder Abo über deinen Paddle-Link verwalten.', downloadLatest: 'Neueste Version laden' },
  },
  pt: {
    nav: { simulator: 'Simulador', features: 'Segurança', presets: 'Presets', pricing: 'Preços', download: 'Download', account: 'Conta', admin: 'Admin', portal: 'Portal' },
    hero: {
      badge: 'Windows 10 & 11 · 92 Tweaks Reversíveis · FiveM Safe',
      title1: 'Menos latência.',
      title2: 'Mais controlo.',
      subtitle: 'Otimiza o Windows, reduz processos em segundo plano e estabiliza frametimes sem tocar nos serviços FiveM PC-Check, Defender ou memória dos jogos.',
      ctaSimulator: 'Testar Simulador Live',
      ctaDownload: 'Transferir para Windows',
      ctaPlans: 'Ver Planos',
      stat1: '92 Tweaks Reversíveis',
      stat2: 'Backup Cifrado DPAPI',
      stat3: '11/11 Serviços FiveM OK',
      stat4: '6 Idiomas Nativos',
    },
    pillars: {
      kicker: 'Arquitetura Real',
      title: 'Feito para jogadores que verificam o que corre no seu PC.',
      link: 'Windows 10 & 11 · Transferir →',
      items: [
        { title: 'FiveM PC-Check & Vanguard Safe', desc: 'Bloqueia no código qualquer alteração a PcaSvc, DPS, DiagTrack, SysMain, EventLog, BAM, Defender e HVCI.' },
        { title: 'Rollback Cifrado DPAPI', desc: 'Cria um Ponto de Restauro e guarda todos os valores originais do registo e IRQ PCIe.' },
        { title: 'Zero Drivers Não Assinados', desc: 'Sem injeção DLL nem acesso à memória dos jogos. Todas as ações ficam registadas no log.' },
      ],
    },
    faq: {
      title: 'Perguntas Frequentes',
      subtitle: 'Respostas claras sobre anti-cheat, restauro e resultados reais.',
      items: [
        { q: 'É seguro com FiveM PC-Check, Vanguard, EAC e BattlEye?', a: 'Sim. Zero injeção DLL, zero drivers não assinados e todos os serviços FiveM + Defender/HVCI permanecem intactos.' },
        { q: 'Posso desfazer tudo?', a: 'Sim. Cada tweak tem backup cifrado DPAPI e botão Restaurar Tudo em 1 clique.' },
        { q: 'O que analisa o AI Auto-Config?', a: 'Lê CPU, GPU, RAM, Windows, rede e jogos explicando cada recomendação.' },
        { q: 'Prometem "+300 FPS"?', a: 'Não. Os ganhos dependem do teu hardware; o Krovex inclui benchmark Antes/Depois em PNG.' },
      ],
    },
    sim: {
      badgeLive: 'DEMO INTERATIVA · TESTAR',
      badgeBoost: 'SMART BOOST ATIVO',
      tabs: { dashboard: 'Telemetria & Boost', autoconfig: 'AI Auto-Config', presets: 'Presets & FiveM', tweaks: '92 Tweaks & Rollback', tuning: 'Ventoinhas & IRQ', games: 'Launcher Jogos', cleaner: 'DNS & Ghost Cleaner' },
      startBoost: 'Ativar Smart Boost',
      stopBoost: 'Parar Boost',
      analyzeHw: 'Analisar Hardware',
      scanningPc: 'A analisar...',
      applyAi: 'Aplicar Perfil AI',
      restoreAll: 'Restaurar Tudo',
      searchTweaks: 'Pesquisar nos 92 tweaks...',
      runDns: 'Benchmark DNS',
      testingDns: 'A testar...',
      cleanCaches: 'Limpar Caches Seguras',
      removeGhosts: 'Remover Ghosts',
    },
    footer: { tagline: 'Menos latência. Mais controlo. Windows 10 e 11.', simulator: 'Simulador', pricing: 'Preços', download: 'Download', account: 'Conta', terms: 'Termos', privacy: 'Privacidade', refunds: 'Reembolsos' },
    pricing: { title: 'Preços simples e transparentes', subtitle: 'Pagamentos e faturação IVA UE geridos com segurança pela Paddle.', couponPlaceholder: 'Cupão (ex. BETA20)', apply: 'Aplicar', couponApplied: 'Cupão aplicado: -{{pct}}% em todos os planos', couponInvalid: 'Código inválido ou expirado.', choosePlan: 'Escolher {{name}}', popular: 'Mais popular' },
    download: { title: 'Transferir Krovex', subtitle: 'Windows 10 (19041+) e Windows 11 64-bit · SHA-256 e VirusTotal.', installerDesc: 'Inclui App Desktop + Helper .NET 8 + Desinstalador NSIS.', downloadBtn: 'Transferir Instalador', checksumLabel: 'Checksum SHA-256 (PowerShell Get-FileHash)', copyHash: 'Copiar SHA-256', copied: 'Copiado', safeNote: '100% FiveM PC-Check & Vanguard Safe: zero injeção DLL, rollback DPAPI completo.', releaseNotes: 'Notas de Lançamento', sysReq: 'Requisitos do Sistema' },
    account: { title: 'Conta e Controlo Remoto Cloud', subtitle: 'Controla o teu PC a partir do telemóvel sem abrir portas, gera um código de suporte de 15 min ou faz reset ao HWID.', licensePlaceholder: 'O teu License ID (ex. lic_...)', connectPc: 'Ligar PC', remoteTitle: 'Controlo Cloud (Telemóvel / Web)', supportTitle: 'Suporte Remoto Opt-In (15 min)', supportDesc: 'Gera um código de 6 dígitos para o suporte verificar o FiveM Guard sem AnyDesk nem acesso a ficheiros.', generateCode: 'Gerar Código 15 Min', revokeCode: 'Revogar Acesso', hwidTitle: 'Reset HWID Self-Service', hwidDesc: 'Mudaste de PC? Desvincula o dispositivo anterior (1 vez a cada 30 dias).', resetHwid: 'Repor HWID', invoicesTitle: 'Faturas e Subscrição', invoicesDesc: 'Transfere faturas ou gere a subscrição através do teu link Paddle.', downloadLatest: 'Transferir Última Versão' },
  },
};

interface LanguageContextValue {
  lang: WebLang;
  setLang: (lang: WebLang) => void;
  copy: WebCopy;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'it',
  setLang: () => {},
  copy: COPY.it,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<WebLang>('it');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('krovex.web.lang') as WebLang | null;
      if (saved && saved in COPY) {
        setLangState(saved);
        document.documentElement.lang = saved;
        return;
      }
      const nav = navigator.language.slice(0, 2).toLowerCase() as WebLang;
      if (nav in COPY) {
        setLangState(nav);
        document.documentElement.lang = nav;
      }
    } catch {
      // ignore
    }
  }, []);

  const setLang = (next: WebLang) => {
    setLangState(next);
    try {
      localStorage.setItem('krovex.web.lang', next);
      document.documentElement.lang = next;
    } catch {
      // ignore
    }
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, copy: COPY[lang] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useWebLang() {
  return useContext(LanguageContext);
}
