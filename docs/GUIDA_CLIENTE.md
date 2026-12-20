# Guida Cliente — Krovex

Benvenuto in **Krovex** (*Less latency. More control.*). Questa guida spiega in modo semplice come installare, attivare e usare Krovex in totale sicurezza.

---

## 1. Attivazione Licenza e Download

1. Dopo aver ricevuto la tua chiave licenza (`KRVX-XXXX-XXXX-XXXX`) nel ticket Discord, vai sull'**Area Clienti** del sito (`/account`) e crea il tuo account (o accedi).
2. Inserisci la chiave nel box **Riscatta Chiave Licenza** e conferma.
3. Scarica `Krovex-Setup-0.1.0.exe` dalla pagina **Download** (`/download`).
4. *(Consigliato)* Verifica l'integrità del file confrontando lo **SHA-256** mostrato sul sito con PowerShell:
   ```powershell
   Get-FileHash .\Krovex-Setup-0.1.0.exe -Algorithm SHA256
   ```
5. Avvia l'installer ed esegui **Krovex come Amministratore**.
6. Effettua il login con il tuo account: la licenza si collegherà automaticamente al tuo PC.

---

## 2. Cosa Fare al Primo Avvio (5 Minuti)

1. **Crea un Punto di Ripristino Windows:** vai in **Guide & Check → Guida BIOS / UEFI** e clicca **Punto di ripristino** (1-click).
2. **Controlla la Diagnostica Reale:** in **Guide & Check → Manutenzione & Diagnostica** clicca **Avvia Diagnostica** per verificare errori hardware WHEA, salute/temperature SSD e velocità cavo Ethernet (1 Gbps vs 100 Mbps).
3. **Controlla XMP/EXPO nel BIOS:** nella tab **Guida BIOS / UEFI** verifica se Krovex segnala la RAM bloccata a frequenza base (2133/2400 DDR4 o 4800 DDR5). Se vuoi entrare nel BIOS senza premere tasti all'avvio, usa il pulsante **Riavvia nel BIOS (UEFI)**.
4. **Applica i Tweak Consigliati:** nella pagina **Tweaks**, inizia applicando solo i tweak contrassegnati come **Consigliati / Sicuri**. Evita di attivare molti tweak avanzati tutti insieme senza testarli uno alla volta.
5. **Misura il Benchmark:** nella **Dashboard** usa **Benchmark prima e dopo** e gli snapshot reali (Ping, CPU, RAM, Processi) per confrontare il risultato.

---

## 3. Funzioni Principali e Scorciatoie

| Scorciatoia | Azione |
| :--- | :--- |
| `Ctrl + Shift + K` | Mostra o nasconde la finestra principale di Krovex |
| `Ctrl + Shift + B` | Attiva / Disattiva **Smart Boost** (preset Competitive) |
| `Ctrl + Shift + O` | Attiva / Disattiva la **Mini HUD animata** (CPU, RAM, Ping, stato Boost) |

- **System Tray Popover:** clicca (destro o sinistro) sull'icona Krovex vicino all'orologio di Windows per aprire il pannello rapido dark-glass (Boost, preset, FiveM PC-Check, pulizia RAM Standby, Ghost Devices).
- **Hardware Tuning:**
  - Su GPU NVIDIA supporta Power Limit reale (`nvidia-smi`) e **curva ventole live** (`nvapi64.dll`) con ripristino automatico alla chiusura.
  - Gestione **Modalità MSI** e **Interrupt Affinity** (riavvio richiesto).
- **Cleaner, Auto-Start & Processi Attivi:**
  - Pulizia sicura file temporanei e cache shader/launcher.
  - Gestione programmi all'avvio (inclusa cartella Startup con disattivazione reversibile).
  - Visualizzazione e chiusura sicura dei processi attivi (i processi critici di Windows sono protetti).
- **Mega Guida Online (`/docs`):** 145 schede complete consultabili anche dal telefono (con checklist BIOS salvabile e tasto **Stampa / PDF**).

---

## 4. Controllo Remoto da Telefono

1. Tieni Krovex aperto (anche ridotto nella System Tray) sul tuo PC.
2. Dal telefono apri il browser, accedi all'**Area Clienti** (`/account`) e seleziona **Controllo Remoto**.
3. Puoi monitorare CPU, temperatura GPU e ping, e inviare comandi al PC (Smart Boost ON/OFF, curva ventole, pulizia RAM/Temp, FiveM PC-Check, Ripristino default).

---

## 5. Sicurezza, Ripristino e Assistenza

- **100% Reversibile:** ogni modifica viene salvata prima in backup cifrato Windows DPAPI. Puoi disattivare un singolo tweak con il toggle ON/OFF, usare **Ripristina categoria** (Performance/Network/Privacy) oppure **Ripristina tutto** e riavviare il PC.
- **Anti-Cheat Safe:** Krovex non inietta DLL nei giochi e non modifica file o memoria di processo dei titoli competitivi. Per FiveM usa il check integrato **FiveM PC-Check Guard**.
- **Cambio PC / Reset HWID:** gestibile dall'Area Clienti (`/account`) oppure tramite comando `/resethwid` su Discord (oppure aprendo un ticket).
- **Supporto:** se hai bisogno di aiuto, esporta il file diagnostico da **Logs → Export Diagnostics** e allegalo in un ticket sul nostro server Discord ufficiale.
