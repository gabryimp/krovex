export type BoardVendor = 'ASUS' | 'MSI' | 'Gigabyte' | 'ASRock';

export interface TweakDocEntry {
  id: string;
  title: string;
  category: 'performance' | 'network' | 'privacy';
  risk: 'safe' | 'moderate' | 'advanced';
  recommended: boolean;
  requiresReboot: boolean;
  minWindowsBuild: number | null;
  description: string;
  notes: string;
  stepCount: number;
  stepTypes: string[];
}

export interface GuideSection {
  id: string;
  chapter:
    | 'intro'
    | 'bios'
    | 'tuning'
    | 'network'
    | 'tutorials'
    | 'troubleshooting'
    | 'glossary';
  title: string;
  badge: string;
  readTime: string;
  summary: string;
  bullets: string[];
  warning?: string;
  codeBlock?: string;
  vendorPaths?: Record<BoardVendor, string>;
}

export const CHAPTER_META: Array<{
  id: GuideSection['chapter'] | 'tweaks';
  label: string;
  shortDesc: string;
}> = [
  {
    id: 'intro',
    label: '1. Inizio & Sicurezza',
    shortDesc: 'Backup, DPAPI, anti-cheat e metodologia di test.',
  },
  {
    id: 'bios',
    label: '2. Guida BIOS / UEFI',
    shortDesc: 'Percorsi ASUS, MSI, Gigabyte, ASRock e sicurezza CMOS.',
  },
  {
    id: 'tuning',
    label: '3. GPU, Ventole & MSI',
    shortDesc: 'Power Limit, curva ventole NVAPI e Interrupt Affinity.',
  },
  {
    id: 'network',
    label: '4. Rete & DNS Gaming',
    shortDesc: 'Benchmark DNS, TCP/IP, EEE, Flow Control e Nagle.',
  },
  {
    id: 'tutorials',
    label: '5. Tutorial Step-by-Step',
    shortDesc: 'Setup PC, FiveM, Valorant/CS2, Fortnite e anti-stutter.',
  },
  {
    id: 'tweaks',
    label: '6. Catalogo 100 Tweak',
    shortDesc: 'Tutte le 100 voci reali con rischio, note e filtri.',
  },
  {
    id: 'troubleshooting',
    label: '7. Troubleshooting & FAQ',
    shortDesc: 'Ripristino, FiveM PC-Check, errori API e HWID.',
  },
  {
    id: 'glossary',
    label: '8. Glossario Tecnico',
    shortDesc: 'Definizioni rapide di latenza, framing e firmware.',
  },
];

export const GUIDE_SECTIONS: GuideSection[] = [
  // ── 1. INTRO & SICUREZZA ──
  {
    id: 'intro-welcome',
    chapter: 'intro',
    title: 'Come usare la Mega Guida Krovex',
    badge: 'Fondamentali',
    readTime: '2 min',
    summary:
      'Questo manuale raccoglie l’intera documentazione operativa di Krovex: BIOS/UEFI, i 100 tweak Windows reversibili, tuning GPU/ventole, rete gaming e tutorial dedicati ai titoli competitivi.',
    bullets: [
      'Segui le sezioni in ordine: prima BIOS/UEFI, poi driver GPU puliti, quindi tweak Windows consigliati e infine tuning di rete.',
      'Misura sempre un benchmark "Prima" e "Dopo" usando gli 1% Low FPS e il frame pacing, non solo la media FPS.',
      'Evita di attivare 30 modifiche avanzate tutte insieme: se compare micro-stuttering non saprai quale voce lo ha causato.',
      'Usa il pulsante "Stampa / Salva PDF" in alto per conservare una copia offline della guida.',
    ],
  },
  {
    id: 'intro-backup',
    chapter: 'intro',
    title: 'Backup Reversibile & Protezione DPAPI',
    badge: 'Sicurezza',
    readTime: '2 min',
    summary:
      'Ogni modifica applicata da Krovex Desktop viene salvata localmente in modo cifrato con Windows DPAPI prima di scrivere sul registro o sui servizi.',
    bullets: [
      'Puoi annullare un singolo tweak con il toggle ON/OFF oppure usare "Ripristina tutto" dalla pagina Tweaks.',
      'Prima di interventi su BIOS, driver GPU o aggiornamenti Windows importanti, crea sempre un Punto di Ripristino Windows.',
      'Le impostazioni di Auto-Start disattivate nella cartella Startup vengono rinominate con suffisso .krovex_disabled, così restano sempre reversibili.',
    ],
  },
  {
    id: 'intro-anticheat',
    chapter: 'intro',
    title: 'Compatibilità Anti-Cheat (Vanguard, FACEIT, FiveM)',
    badge: 'Anti-Cheat',
    readTime: '3 min',
    summary:
      'Krovex non inietta DLL nei giochi, non legge/scrive la memoria di processi di gioco e non modifica driver kernel protetti.',
    bullets: [
      'Vanguard (Valorant / LoL) e FACEIT AC richiedono TPM 2.0 + Secure Boot attivi nel BIOS.',
      'Per FiveM utilizza la funzione integrata "FiveM PC-Check Guard" in Krovex Desktop per verificare integrità e impostazioni di sicurezza.',
      'Non disabilitare mai servizi essenziali di sicurezza o integrity check se giochi in tornei classificati.',
    ],
  },
  {
    id: 'intro-benchmark',
    chapter: 'intro',
    title: 'Come misurare FPS, 1% Low e Frame Pacing',
    badge: 'Metodologia',
    readTime: '3 min',
    summary:
      'Un PC veramente fluido si riconosce dai 1% Low e dalla regolarità dei frame time (ms), non solo dal picco massimo di FPS.',
    bullets: [
      'Esegui almeno 2 run da 60 secondi nello stesso punto della mappa (offline o firing range) prima e dopo ogni modifica.',
      'Se i frame time mostrano picchi sopra i 15–20 ms durante combattimenti o streaming di texture, indaga su RAM XMP, driver GPU e MMCSS.',
      'Attiva l’overlay HUD minimale di Krovex (Ctrl+Shift+O) per monitorare carico CPU, RAM, ping e stato Boost senza appesantire il sistema.',
    ],
  },

  // ── 2. GUIDA BIOS / UEFI ──
  {
    id: 'bios-safety',
    chapter: 'bios',
    title: 'Regole d’oro & Reset CMOS prima di iniziare',
    badge: 'Obbligatorio',
    readTime: '2 min',
    summary:
      'Krovex non modifica mai automaticamente il BIOS da Windows: ogni voce va cambiata manualmente e con criterio.',
    warning:
      'Modifica una sola voce alla volta, salva il profilo originale nel BIOS (Save Profile) e non toccare voltaggi (Vcore, SoC, VCCSA) senza esperienza.',
    bullets: [
      'Puoi entrare nel BIOS con 1 click dalla pagina "Guida BIOS" di Krovex Desktop (pulsante "Riavvia nel BIOS (UEFI)").',
      'Se dopo una modifica il PC non mostra immagine (no-POST): spegni l’alimentatore, scollega il cavo e premi Clear CMOS per 10 secondi.',
      'Sulle schede madri senza tasto Clear CMOS, rimuovi la batteria piatta CR2032 per 2 minuti con alimentazione scollegata.',
      'Dopo un Reset CMOS ricorda di riattivare XMP/EXPO e Secure Boot se richiesti dai tuoi giochi.',
    ],
  },
  {
    id: 'bios-xmp',
    chapter: 'bios',
    title: 'XMP / EXPO / DOCP (RAM alla frequenza reale)',
    badge: 'Impatto Alto',
    readTime: '3 min',
    summary:
      'La maggior parte dei PC nuovi esce di fabbrica con la RAM bloccata al profilo base JEDEC (2133/2400 MT/s DDR4 o 4800 MT/s DDR5). Attivare XMP/EXPO sblocca le prestazioni reali del kit.',
    bullets: [
      'Controlla in Krovex → Guida BIOS se la RAM appare bloccata a 2133/2400/4800 MT/s.',
      'Dopo aver attivato Profile 1, salva e riavvia: verifica che in Task Manager → Memoria compaia la frequenza nominale (es. 3200/3600/6000 MT/s).',
      'Se il sistema risulta instabile con 4 banchi di RAM, prova a scendere di uno step di frequenza (es. da 6000 a 5600 MT/s).',
    ],
    vendorPaths: {
      ASUS: 'Ai Tweaker → Ai Overclock Tuner → XMP I / EXPO I / DOCP',
      MSI: 'OC → A-XMP (Intel) / EXPO (AMD) → Profile 1',
      Gigabyte: 'Tweaker → Extreme Memory Profile (X.M.P.) / EXPO → Profile 1',
      ASRock: 'OC Tweaker → DRAM Configuration → Load XMP / EXPO Setting',
    },
  },
  {
    id: 'bios-rebar',
    chapter: 'bios',
    title: 'Above 4G Decoding + Resizable BAR (SAM)',
    badge: 'Impatto Alto',
    readTime: '2 min',
    summary:
      'Permette alla CPU di accedere direttamente all’intera VRAM della GPU anziché a finestre da 256 MB, migliorando i tempi di risposta in diversi titoli moderni.',
    warning: 'Richiede CSM Disabled (modalità UEFI pura).',
    bullets: [
      'Abilita prima "Above 4G Decoding", poi imposta "Re-Size BAR Support" su Auto o Enabled.',
      'Verifica la compatibilità: GPU NVIDIA RTX 30/40/50, AMD RX 6000/7000/9000, Intel Arc.',
      'Controlla in NVIDIA Control Panel → Informazioni di sistema che "BAR ridimensionabile" risulti "Sì".',
    ],
    vendorPaths: {
      ASUS: 'Advanced → PCI Subsystem Settings → Above 4G Decoding + Re-Size BAR Support',
      MSI: 'Settings → Advanced → PCIe/PCI Sub-system → Above 4G Decoding + Re-Size BAR',
      Gigabyte: 'Settings → IO Ports → Above 4G Decoding + Re-Size BAR Support',
      ASRock: 'Advanced → PCI Configuration → Above 4G Decoding + Re-Size BAR Support',
    },
  },
  {
    id: 'bios-csm',
    chapter: 'bios',
    title: 'CSM Disabled (Modalità UEFI pura)',
    badge: 'Obbligatorio UEFI',
    readTime: '2 min',
    summary:
      'Disabilita la compatibilità Legacy MBR, abilitando tempi di boot inferiori, Resizable BAR e Secure Boot.',
    warning:
      'Se Windows è stato installato su un vecchio disco MBR, disattivare CSM impedirà il boot finché non converti il disco in GPT con mbr2gpt o non riattivi CSM.',
    bullets: [
      'Prima di modificare CSM, controlla in Krovex → Guida BIOS che il pill "Modalità UEFI" sia su ON.',
      'Una volta su UEFI puro puoi abilitare senza errori Secure Boot e Resizable BAR.',
    ],
    vendorPaths: {
      ASUS: 'Boot → CSM (Compatibility Support Module) → Launch CSM → Disabled',
      MSI: 'Settings → Advanced → Windows OS Configuration → BIOS UEFI/CSM Mode → UEFI',
      Gigabyte: 'Boot → CSM Support → Disabled',
      ASRock: 'Boot → CSM → Launch CSM → Disabled',
    },
  },
  {
    id: 'bios-tpm',
    chapter: 'bios',
    title: 'TPM 2.0 + Secure Boot',
    badge: 'Anti-Cheat',
    readTime: '2 min',
    summary:
      'Indispensabili per Windows 11 e per gli anti-cheat kernel moderni come Riot Vanguard e FACEIT AC.',
    warning:
      'Se Secure Boot risulta in "Setup Mode", seleziona "Restore Factory Keys" (Install Default Secure Boot Keys) prima di attivarlo.',
    bullets: [
      'Su AMD Ryzen si chiama fTPM; su Intel si chiama PTT (Platform Trust Technology).',
      'Verifica lo stato in Windows premendo Win+R → tpm.msc e msinfo32 ("Stato avvio protetto: Attivo").',
    ],
    vendorPaths: {
      ASUS: 'Advanced → AMD fTPM / Intel PTT → Enabled | Boot → Secure Boot → Windows UEFI Mode',
      MSI: 'Settings → Security → Trusted Computing → TPM 2.0 | Secure Boot → Enabled',
      Gigabyte: 'Settings → Miscellaneous → AMD fTPM / Intel PTT | Boot → Secure Boot → Enabled',
      ASRock: 'Advanced → CPU/Security → fTPM / PTT | Security → Secure Boot → Enabled',
    },
  },
  {
    id: 'bios-cstates',
    chapter: 'bios',
    title: 'Global C-State Control & Power Management',
    badge: 'Latenza CPU',
    readTime: '2 min',
    summary:
      'Gli stati C-State mandano i core della CPU in risparmio energetico profondo. Disattivarli riduce i micro-ritardi di risveglio in alcuni setup competitivi.',
    warning:
      'Aumenta leggermente i consumi e le temperature a riposo. Su laptop o PC con dissipazione modesta lascia su Auto/Enabled.',
    bullets: [
      'Testa prima con Auto e poi con Disabled verificando gli 1% Low FPS e le temperature in idle.',
      'Su desktop gaming ben raffreddati è una delle prove preferite dai giocatori competitivi.',
    ],
    vendorPaths: {
      ASUS: 'Advanced → AMD CBS / CPU Configuration → Global C-State Control',
      MSI: 'OC → Advanced CPU Configuration → Global C-State Control / CPU C-States',
      Gigabyte: 'Settings → AMD CBS / Advanced CPU Settings → Global C-State Control',
      ASRock: 'Advanced → AMD CBS / CPU Configuration → Global C-State Control',
    },
  },
  {
    id: 'bios-pbo',
    chapter: 'bios',
    title: 'PBO (AMD) / Power Limits PL1-PL2 (Intel)',
    badge: 'Termico',
    readTime: '3 min',
    summary:
      'Gestiscono i limiti di potenza e boost automatico della CPU. Mantenere valori stock o profili produttore bilanciati evita surriscaldamento e throttling.',
    warning:
      'Non aumentare voltaggi manuali o disattivare limiti termici su dissipatori ad aria stock o compatti.',
    bullets: [
      'Su Intel 13ª/14ª generazione è buona pratica usare il profilo "Intel Default Settings" per stabilità a lungo termine.',
      'Su AMD Ryzen 5000/7000/9000 lascia PBO su Auto finché non hai verificato temperature sotto carico < 80°C.',
    ],
    vendorPaths: {
      ASUS: 'Ai Tweaker → Precision Boost Overdrive / MultiCore Enhancement (Auto/Disabled)',
      MSI: 'OC → Advanced CPU Configuration → PBO / CPU Cooler Tuning',
      Gigabyte: 'Tweaker → Advanced CPU Settings → PBO / Turbo Power Limits',
      ASRock: 'OC Tweaker → PBO / Base Frequency Boost',
    },
  },
  {
    id: 'bios-virt',
    chapter: 'bios',
    title: 'Virtualization (Intel VT-x / AMD SVM)',
    badge: 'Pro / Contro',
    readTime: '2 min',
    summary:
      'Abilita la virtualizzazione hardware per Docker, WSL2, macchine virtuali, emulatori Android e funzioni di sicurezza Windows.',
    bullets: [
      'Lasciala ATTIVA se sviluppi, usi VM/Docker/WSL2 o vuoi Memory Integrity/Isolamento Core attivo.',
      'Se usi il PC esclusivamente per gaming puro e non usi VM, puoi testarla su Disabled per ridurre lieve overhead su alcuni sistemi.',
    ],
    vendorPaths: {
      ASUS: 'Advanced → CPU Configuration → Intel Virtualization Tech / SVM Mode',
      MSI: 'OC → CPU Features → Intel Virtualization Tech / SVM Mode',
      Gigabyte: 'Tweaker → Advanced CPU Settings → VT-x / SVM Mode',
      ASRock: 'Advanced → CPU Configuration → Intel Virtualization Tech / SVM Mode',
    },
  },
  {
    id: 'bios-fan',
    chapter: 'bios',
    title: 'Fast Boot & Curva Ventole Hardware',
    badge: 'Raffreddamento',
    readTime: '2 min',
    summary:
      'Una curva ventole progressiva nel BIOS mantiene CPU e GPU fresche evitando cali di clock durante sessioni lunghe.',
    bullets: [
      'Usa modalità PWM per ventole a 4 pin e imposta una curva fluida (es. 30% a 40°C, 55% a 60°C, 80% a 75°C, 100% a 85°C).',
      'Disattiva Fast Boot / Ultra Fast Boot se ti capita spesso di entrare nel BIOS o usare periferiche USB particolari all’avvio.',
    ],
    vendorPaths: {
      ASUS: 'Q-Fan Control (F6) | Boot → Fast Boot',
      MSI: 'Hardware Monitor | Settings → Boot → Fast Boot',
      Gigabyte: 'Smart Fan 6 (F6) | Boot → Fast Boot',
      ASRock: 'H/W Monitor → Fan-Tastic Tuning | Boot → Fast Boot',
    },
  },

  // ── 3. GPU, VENTOLE & MSI ──
  {
    id: 'tuning-nvidia-power',
    chapter: 'tuning',
    title: 'Power Limit NVIDIA via nvidia-smi',
    badge: 'Live Hardware',
    readTime: '2 min',
    summary:
      'Su GPU NVIDIA, Krovex applica realmente il limite di potenza (Watt) tramite nvidia-smi -pl, con reset automatico ai valori stock quando richiesto.',
    bullets: [
      'Un leggero aumento del Power Limit mantiene frequenze boost più stabili se le temperature restano sotto i 78°C.',
      'Su laptop o alimentatori al limite, riduci o mantieni il valore di fabbrica.',
    ],
  },
  {
    id: 'tuning-nvapi-fan',
    chapter: 'tuning',
    title: 'Curva Ventole GPU Live (nvapi64.dll)',
    badge: 'Live NVIDIA',
    readTime: '3 min',
    summary:
      'Krovex Helper collega la DLL ufficiale NVIDIA nvapi64.dll per leggere RPM/temperatura reali e applicare una curva ventole custom con isteresi del 2%.',
    bullets: [
      'Supporta le GPU NVIDIA RTX moderne tramite ClientFanCoolersSetControl e fallback legacy SetCoolerLevels.',
      'Quando resetti o chiudi l’helper, il controllo delle ventole viene automaticamente restituito al firmware GPU.',
      'Per GPU AMD il collegamento amdadlx64.dll non è ancora attivo: usa AMD Adrenalin per le curve ventole.',
    ],
  },
  {
    id: 'tuning-offsets-note',
    chapter: 'tuning',
    title: 'Nota su Core/Memory Offset & Curva Tensione',
    badge: 'Trasparenza',
    readTime: '2 min',
    summary:
      'I valori di Core Offset, Memory Offset e Voltage Curve nell’interfaccia vengono salvati come profilo, ma non vengono scritti sui registri driver non documentati.',
    warning:
      'Evitiamo volontariamente scritture NvAPI_GPU_SetPstates20 non documentate per non esporre il sistema a crash del driver video o BSOD.',
    bullets: [
      'Per overclock manuale GPU o undervolt consigliamo strumenti dedicati come MSI Afterburner o AMD Adrenalin.',
    ],
  },
  {
    id: 'tuning-msi-mode',
    chapter: 'tuning',
    title: 'Modalità MSI (Message Signaled Interrupts)',
    badge: 'Bassa Latenza',
    readTime: '3 min',
    summary:
      'Sostituisce i vecchi interrupt condivisi basati su linea (IRQ) con interrupt diretti MSI, riducendo latenza DPC e contesa tra GPU, rete e controller USB.',
    bullets: [
      'Su GPU moderne (RTX/RX) e schede di rete PCIe, la modalità MSI è quasi sempre sicura ed efficace.',
      'Non cambiare mai dispositivi di sistema di cui non riconosci la funzione; usa il pulsante "Reset" per tornare al valore originale.',
      'Dopo la modifica è necessario un riavvio di Windows per rendere effettiva la policy.',
    ],
  },
  {
    id: 'tuning-affinity',
    chapter: 'tuning',
    title: 'Interrupt Affinity (Assegnazione Core CPU)',
    badge: 'Avanzato',
    readTime: '3 min',
    summary:
      'Distribuisce gli interrupt di GPU, scheda di rete e controller USB su core CPU dedicati evitando che si accumulino tutti sul Core 0.',
    bullets: [
      'Evita di fissare GPU e scheda di rete sullo stesso core fisico.',
      'Su CPU ibride Intel (P-core + E-core), testa i risultati su P-core dedicati e verifica sempre con LatencyMon o frame time in gioco.',
    ],
  },

  // ── 4. RETE & DNS ──
  {
    id: 'net-dns',
    chapter: 'network',
    title: 'Benchmark DNS & Scelta del Provider',
    badge: 'Ping & Risoluzione',
    readTime: '2 min',
    summary:
      'Usa il tool integrato in Krovex → Network per misurare in tempo reale quale DNS risponde più velocemente dalla tua linea.',
    bullets: [
      'Cloudflare (1.1.1.1 / 1.0.0.1): ottima latenza in gran parte d’Europa.',
      'Google (8.8.8.8 / 8.8.4.4): molto stabile e affidabile.',
      'Quad9 (9.9.9.9): orientato a privacy e blocco domini malevoli.',
      'Il DNS velocizza la risoluzione iniziale dei nomi, non riduce il routing fisico verso il server di gioco già connesso.',
    ],
  },
  {
    id: 'net-eee-flow',
    chapter: 'network',
    title: 'EEE (Energy Efficient Ethernet) & Flow Control',
    badge: 'Anti-Jitter',
    readTime: '2 min',
    summary:
      'Le funzioni di risparmio energetico della scheda Ethernet possono introdurre micro-picchi di ping o packet loss quando il traffico riparte da idle.',
    bullets: [
      'Disabilita EEE e Flow Control dai tweak di rete Krovex se usi una connessione cablata Ethernet per gaming competitivo.',
      'Collega sempre il PC via cavo Cat6 direttamente al router anziché usare Wi-Fi o Powerline.',
    ],
  },
  {
    id: 'net-nagle',
    chapter: 'network',
    title: 'Algoritmo di Nagle (Pro & Contro)',
    badge: 'Avanzato',
    readTime: '2 min',
    summary:
      'Raggruppa piccoli pacchetti TCP prima di inviarli. Disabilitarlo (TcpAckFrequency / TCPNoDelay) riduce il ritardo su giochi TCP (es. alcuni MMO), ma non influenza i giochi puramente UDP.',
    bullets: [
      'In Krovex è impostato come non raccomandato di default per evitare effetti indesiderati su download o micro-stutter.',
      'Attivalo solo se giochi titoli sensibili ai pacchetti TCP e confronta sempre ping e jitter prima/dopo.',
    ],
  },
  {
    id: 'net-reset',
    chapter: 'network',
    title: 'Reset Stack TCP/IP & Pulizia DNS',
    badge: 'Ripristino',
    readTime: '2 min',
    summary:
      'Utile quando la connessione diventa instabile dopo VPN, cambi DNS o programmi di routing.',
    bullets: [
      'Esegue netsh winsock reset, netsh int ip reset e flush della cache DNS.',
      'Richiede sempre un riavvio di Windows per completare la ricostruzione dello stack.',
    ],
    codeBlock: 'ipconfig /flushdns\nnetsh winsock reset\nnetsh int ip reset',
  },

  // ── 5. TUTORIAL STEP-BY-STEP ──
  {
    id: 'tut-clean-setup',
    chapter: 'tutorials',
    title: 'Tutorial: Setup PC Gaming da Zero (Checklist)',
    badge: 'Tutorial',
    readTime: '5 min',
    summary:
      'Procedura completa consigliata dopo un’installazione pulita di Windows 10/11 per ottenere il miglior rapporto FPS/stabilità.',
    bullets: [
      'Step 1: Aggiorna BIOS scheda madre (solo versione stabile, mai beta se non necessario) e imposta XMP/EXPO + Resizable BAR + CSM Off + TPM/Secure Boot.',
      'Step 2: Installa Windows Update fino al completamento, poi installa chipset driver (AMD o Intel) direttamente dal sito ufficiale.',
      'Step 3: Installa driver GPU puliti (es. NVIDIA senza telemetria superflua) e imposta frequenza massima del monitor in Windows.',
      'Step 4: Apri Krovex Desktop, esegui "Auto-Config" o applica solo i tweak "Consigliati".',
      'Step 5: Pulisci i programmi inutili in Cleaner → Auto-Start e verifica Processi Attivi prima di giocare.',
    ],
  },
  {
    id: 'tut-fivem',
    chapter: 'tutorials',
    title: 'Tutorial: Ottimizzazione FiveM (RP & Competitive)',
    badge: 'FiveM',
    readTime: '4 min',
    summary:
      'FiveM è fortemente dipendente da prestazioni single-core CPU, banda RAM e cache shader/server.',
    bullets: [
      'Pulisci periodicamente la cache FiveM da Krovex → Cleaner (senza cancellare impostazioni account).',
      'Assicurati che XMP/EXPO sia attivo nel BIOS: FiveM soffre molto con RAM a frequenza JEDEC.',
      'Usa "FiveM PC-Check Guard" in Krovex prima di accedere a server con controlli di integrità.',
      'Imposta il piano energetico su High/Ultimate Performance (da Krovex o Smart Boost) e chiudi overlay pesanti non usati.',
    ],
  },
  {
    id: 'tut-val-cs2',
    chapter: 'tutorials',
    title: 'Tutorial: Valorant & CS2 (Input Lag Minimo)',
    badge: 'FPS Competitivi',
    readTime: '4 min',
    summary:
      'Configurazione mirata alla risposta mouse/tastiera e stabilità dei frame time nei titoli esports ad alto refresh rate.',
    bullets: [
      'Usa modalità Schermo Intero Esclusivo, disattiva V-Sync e attiva NVIDIA Reflex (On + Boost) o AMD Anti-Lag.',
      'Verifica nel BIOS che TPM 2.0 + Secure Boot siano attivi (obbligatori per Valorant / FACEIT).',
      'Attiva i tweak Krovex per Mouse/Keyboard Data Queue solo se sai testarne la stabilità, poi controlla che non compaiano micro-scatti.',
      'Avvia Smart Boost (Ctrl+Shift+B) prima del match per ridurre i processi in background.',
    ],
  },
  {
    id: 'tut-fn-wz',
    chapter: 'tutorials',
    title: 'Tutorial: Fortnite & Warzone (Stabilità 1% Low)',
    badge: 'Battle Royale',
    readTime: '4 min',
    summary:
      'Nei Battle Royale lo stuttering è spesso causato da compilazione shader, VRAM satura e programmi in background.',
    bullets: [
      'Dopo ogni aggiornamento driver GPU, fai una partita di riscaldamento per far completare la cache shader.',
      'Usa DirectX 12 o Performance Mode (Fortnite) verificando gli 1% Low FPS in zone dense.',
      'Disattiva registrazione continua / clip in background se la CPU supera l’80% di carico.',
    ],
  },
  {
    id: 'tut-antistutter',
    chapter: 'tutorials',
    title: 'Tutorial: Risolvere Micro-Stuttering in 5 Step',
    badge: 'Troubleshooting',
    readTime: '4 min',
    summary:
      'Se il gioco fa tanti FPS ma "scatta" ogni pochi secondi, segui questa sequenza diagnostica.',
    bullets: [
      '1. Verifica XMP/EXPO nella Guida BIOS di Krovex (RAM lenta = frame pacing irregolare).',
      '2. Controlla Processi Attivi in Krovex → Cleaner e chiudi app energivore (browser con molte tab, launcher secondari, wallpaper animati).',
      '3. Disattiva tweak avanzati non raccomandati uno per volta (es. MMCSS audio aggressivo, svchost split, Nagle).',
      '4. Controlla temperature CPU/GPU: sopra i 90°C su CPU o 85°C su GPU inizia il thermal throttling.',
      '5. Se persiste, esegui "Ripristina tutto" in Krovex, riavvia e riapplica solo i tweak sicuri.',
    ],
  },
  {
    id: 'tut-overlay-boost',
    chapter: 'tutorials',
    title: 'Tutorial: Smart Boost & Overlay HUD Animata',
    badge: 'Krovex Feature',
    readTime: '2 min',
    summary:
      'Scorciatoie globali di Krovex Desktop per ottimizzare al volo senza uscire dal gioco.',
    bullets: [
      'Ctrl + Shift + K: Mostra o nasconde la finestra principale di Krovex.',
      'Ctrl + Shift + B: Attiva / Disattiva Smart Boost (preset Competitive).',
      'Ctrl + Shift + O: Attiva / Disattiva la mini HUD animata click-through con metriche in tempo reale e barra Boost.',
    ],
  },

  // ── 7. TROUBLESHOOTING & FAQ ──
  {
    id: 'faq-restore',
    chapter: 'troubleshooting',
    title: 'Come ripristinare Windows ai valori originali',
    badge: 'Ripristino',
    readTime: '2 min',
    summary:
      'Tutte le modifiche di Krovex sono reversibili tramite backup DPAPI locale.',
    bullets: [
      'Apri Krovex → Tweaks e clicca "Ripristina tutto".',
      'Riavvia il PC per ripristinare completamente servizi e chiavi di registro.',
      'In caso di problemi di sistema esterni a Krovex, esegui "Ripara file di sistema" (SFC/DISM) da Krovex → Cleaner.',
    ],
  },
  {
    id: 'faq-server-unreachable',
    chapter: 'troubleshooting',
    title: 'Errore "Unable to reach Krovex licensing server"',
    badge: 'Rete / API',
    readTime: '2 min',
    summary:
      'Compare quando l’app desktop non riceve risposta dal server API entro il timeout.',
    bullets: [
      'Su hosting gratuito (Render Free), il server può impiegare 20–50 secondi a risvegliarsi dopo inattività: attendi un attimo e riprova.',
      'Verifica connessione internet, firewall Windows e che nessuna VPN blocchi https://krovex-api.onrender.com.',
      'Se sei uno sviluppatore in locale, usa lo script dedicato pnpm dev:bypass (attivo solo in sorgente non pacchettizzato).',
    ],
  },
  {
    id: 'faq-hwid',
    chapter: 'troubleshooting',
    title: 'Cambio PC o Reset HWID',
    badge: 'Licenza',
    readTime: '2 min',
    summary:
      'Ogni licenza Krovex è legata al tuo hardware tramite HWID per prevenire condivisioni non autorizzate.',
    bullets: [
      'Se cambi scheda madre o formatti/sostituisci il PC, accedi all’Area Clienti (/account) → Dispositivi per gestire lo slot.',
      'In caso di limite reset raggiunto, apri un ticket nel server Discord ufficiale Krovex.',
    ],
  },
  {
    id: 'faq-bios-boot',
    chapter: 'troubleshooting',
    title: 'Il PC non entra nel BIOS con il pulsante 1-click',
    badge: 'BIOS / UEFI',
    readTime: '2 min',
    summary:
      'Alcuni sistemi Legacy o senza permessi Admin non supportano shutdown /r /fw.',
    bullets: [
      'Assicurati di aver avviato Krovex come Amministratore.',
      'Verifica che il sistema sia installato in modalità UEFI (non Legacy MBR).',
      'In alternativa: Tieni premuto Shift mentre clicchi Riavvia da Start → Risoluzione dei problemi → Opzioni avanzate → Impostazioni firmware UEFI.',
    ],
  },
  {
    id: 'faq-support',
    chapter: 'troubleshooting',
    title: 'Supporto & Ticket Discord',
    badge: 'Assistenza',
    readTime: '1 min',
    summary:
      'La vendita delle licenze e l’assistenza tecnica prioritaria avvengono tramite ticket sul nostro server Discord ufficiale o dall’Area Clienti.',
    bullets: [
      'Quando apri un ticket, allega il report diagnostico esportabile da Krovex → Logs ("Export Diagnostics").',
      'Indica sempre modello CPU, GPU, scheda madre, versione Windows e gioco in cui riscontri il problema.',
    ],
  },

  // ── 8. GLOSSARIO ──
  {
    id: 'gl-dpc',
    chapter: 'glossary',
    title: 'DPC Latency (Deferred Procedure Call)',
    badge: 'Glossario',
    readTime: '1 min',
    summary:
      'Tempo di attesa richiesto da driver kernel (rete, GPU, audio, USB) per completare attività ad alta priorità. DPC alti causano crackling audio e micro-stuttering.',
    bullets: ['Valori ideali in idle/gaming leggero: sotto i 500 µs.'],
  },
  {
    id: 'gl-1low',
    chapter: 'glossary',
    title: '1% Low FPS & Frame Pacing',
    badge: 'Glossario',
    readTime: '1 min',
    summary:
      'Gli 1% Low indicano la fluidità del peggior 1% dei frame prodotti: più sono vicini agli FPS medi, più il gioco risulta liscio e reattivo.',
    bullets: ['120 FPS medi con 110 1% Low si sentono molto meglio di 180 FPS medi con 50 1% Low.'],
  },
  {
    id: 'gl-xmp',
    chapter: 'glossary',
    title: 'XMP / EXPO / DOCP / JEDEC',
    badge: 'Glossario',
    readTime: '1 min',
    summary:
      'JEDEC è lo standard di sicurezza base della RAM (es. 2133/4800 MT/s). XMP (Intel), EXPO (AMD) e DOCP (ASUS AMD) caricano i profili di fabbrica ad alte prestazioni.',
    bullets: ['Si attivano esclusivamente nel BIOS/UEFI.'],
  },
  {
    id: 'gl-rebar',
    chapter: 'glossary',
    title: 'Resizable BAR / Smart Access Memory (SAM)',
    badge: 'Glossario',
    readTime: '1 min',
    summary:
      'Tecnologia PCI Express che consente alla CPU di leggere e scrivere l’intera memoria VRAM della GPU in un solo blocco anziché in blocchi da 256 MB.',
    bullets: ['Richiede UEFI puro (CSM Disabled) e Above 4G Decoding attivo.'],
  },
  {
    id: 'gl-mmcss',
    chapter: 'glossary',
    title: 'MMCSS (Multimedia Class Scheduler Service)',
    badge: 'Glossario',
    readTime: '1 min',
    summary:
      'Servizio Windows che assegna priorità CPU ai thread multimediali e ai giochi. Valori troppo estremi su SystemResponsiveness o Audio Priority possono causare stuttering.',
    bullets: ['Krovex usa valori bilanciati (SystemResponsiveness=10) per stabilità.'],
  },
  {
    id: 'gl-hags',
    chapter: 'glossary',
    title: 'HAGS (Hardware-Accelerated GPU Scheduling)',
    badge: 'Glossario',
    readTime: '1 min',
    summary:
      'Permette alla GPU di gestire direttamente parte della propria coda di scheduling, riducendo l’overhead CPU e abilitando Frame Generation su RTX 40/50.',
    bullets: ['Raccomandato ON con GPU moderne, ma va testato su schede più datate.'],
  },
  {
    id: 'gl-msi',
    chapter: 'glossary',
    title: 'MSI Mode (Message Signaled Interrupts)',
    badge: 'Glossario',
    readTime: '1 min',
    summary:
      'Meccanismo PCIe moderno che sostituisce gli IRQ condivisi con messaggi dedicati in memoria, abbassando la latenza e i conflitti tra periferiche.',
    bullets: ['Configurabile nella sezione Hardware Tuning di Krovex Desktop.'],
  },
  {
    id: 'gl-jitter',
    chapter: 'glossary',
    title: 'Jitter (Variazione del Ping)',
    badge: 'Glossario',
    readTime: '1 min',
    summary:
      'Differenza di latenza tra un pacchetto di rete e il successivo. Un ping basso ma con jitter alto provoca teletrasporti e hitreg incoerente.',
    bullets: ['Il cavo Ethernet e la disattivazione di EEE aiutano a mantenere jitter < 2 ms.'],
  },
  {
    id: 'gl-dpapi',
    chapter: 'glossary',
    title: 'DPAPI (Data Protection API)',
    badge: 'Glossario',
    readTime: '1 min',
    summary:
      'Sistema crittografico nativo di Windows usato da Krovex per proteggere token di sessione e backup di registro legati al singolo account utente e macchina.',
    bullets: ['I file cifrati non possono essere riutilizzati su un altro PC.'],
  },
  {
    id: 'gl-cmos',
    chapter: 'glossary',
    title: 'Clear CMOS',
    badge: 'Glossario',
    readTime: '1 min',
    summary:
      'Procedura fisica per azzerare tutte le impostazioni salvate nel BIOS/UEFI riportando la scheda madre ai parametri sicuri di fabbrica.',
    bullets: ['Si esegue tramite tasto dedicato, jumper JBAT1 o rimozione batteria CR2032.'],
  },
  {
    id: 'gl-timer',
    chapter: 'glossary',
    title: 'Timer Resolution',
    badge: 'Glossario',
    readTime: '1 min',
    summary:
      'Precisione temporale con cui Windows gestisce attese e scheduling dei thread (default ~15.6 ms, riducibile a 0.5–1.0 ms in sessione gaming).',
    bullets: ['Su Windows 11 24H2 è gestita in modo più granulare per processo.'],
  },
  {
    id: 'gl-throttling',
    chapter: 'glossary',
    title: 'Thermal / Power Throttling',
    badge: 'Glossario',
    readTime: '1 min',
    summary:
      'Riduzione automatica delle frequenze CPU o GPU quando si raggiungono limiti di temperatura o potenza per proteggere l’hardware.',
    bullets: ['Si previene con una buona curva ventole BIOS/NVAPI e pulizia polvere.'],
  },
];
