import type { Language } from '@krovex/shared';

export interface UiTranslations {
  common: {
    all: string;
    cancel: string;
    clear: string;
    apply: string;
    refresh: string;
    default: string;
    active: string;
    applied: string;
    selected: string;
    clickToSelect: string;
    reboot: string;
    rebootRequired: string;
    rebootBanner: string;
    backupSaved: string;
    recommended: string;
    safe: string;
    moderate: string;
    advanced: string;
    anyRisk: string;
    performance: string;
    network: string;
    privacy: string;
    close: string;
    save: string;
    confirmAndApply: string;
    antiCheatSafeNoDrivers: string;
  };
  tweaks: {
    helperElevated: string;
    helperStandard: string;
    helperOffline: string;
    elevateHelper: string;
    importPreset: string;
    exportPreset: string;
    revertLast: string;
    presetsTab: string;
    allTweaksTab: string;
    gamesFilter: string;
    gpuFilter: string;
    searchPlaceholder: string;
    inspectKeys: string;
    selectGamesPrompt: string;
    selectGamesHint: string;
    combinedProfile: string;
    fiveMSafeMode: string;
    fullPerfMode: string;
    uniqueTweaks: string;
    heldBackNote: string;
    reviewAndApply: string;
    pcCheckGuardTitle: string;
    pcCheckChecking: string;
    pcCheckReady: string;
    pcCheckNeedsAttention: string;
    defenderActive: string;
    defenderDisabled: string;
    pcCheckDesc: string;
    recheck: string;
    restoreServices: string;
    safeTweaksLabel: string;
    fullTweaksLabel: string;
  };
  tuning: {
    title: string;
    subtitle: string;
    refreshHardware: string;
    tabGpu: string;
    tabFan: string;
    tabInterrupts: string;
    powerAndTemp: string;
    powerLimit: string;
    powerLimitDesc: string;
    targetTemp: string;
    targetTempDesc: string;
    clocksTitle: string;
    coreOffset: string;
    coreOffsetDesc: string;
    memOffset: string;
    memOffsetDesc: string;
    voltageCurve: string;
    hideVoltageCurve: string;
    voltageCurveTitle: string;
    voltageCurveDesc: string;
    stockDefault: string;
    watchdogTitle: string;
    watchdogDesc: string;
    applyGpuTuning: string;
    fanCurveTitle: string;
    fanCurveDesc: string;
    driverDefault: string;
    always: string;
    inGame: string;
    fanPresets: string;
    applyFanCurve: string;
    pcieDevices: string;
    autoOptimize: string;
    applyPolicy: string;
    msiMode: string;
    msiLimit: string;
    devicePriority: string;
    interruptPolicy: string;
    processorAffinity: string;
    pCores: string;
    eCores: string;
    interruptsDesc: string;
    selectDeviceHint: string;
  };
  cleaner: {
    systemCleanerTab: string;
    startupManagerTab: string;
    repairSystem: string;
    selectedToClean: string;
    dryRun: string;
    simulateClean: string;
    cleanSelected: string;
    whitelistedNote: string;
    startupSubtitle: string;
    noStartupEntries: string;
    files: string;
  };
  games: {
    addExe: string;
    watcherActive: string;
    watcherIdle: string;
    noGamesTitle: string;
    noGamesDesc: string;
    addExeManual: string;
    configure: string;
    saveProfile: string;
    exeNotLinked: string;
  };
  boost: {
    presetsTitle: string;
    closableAppsTitle: string;
    closableAppsDesc: string;
    sessionLogTitle: string;
    noAppsRunning: string;
  };
  network: {
    regionsTab: string;
    dnsTab: string;
    tracerouteTab: string;
    connectionsTab: string;
    resetStack: string;
    applyDns: string;
  };
  route: {
    title: string;
    subtitle: string;
    connect: string;
    disconnect: string;
    connected: string;
    disconnected: string;
    selectGame: string;
    selectNode: string;
  };
  logs: {
    exportDiagnostics: string;
    noLogs: string;
  };
}

export const UI_TRANSLATIONS: Record<Language, UiTranslations> = {
  en: {
    common: {
      all: 'All',
      cancel: 'Cancel',
      clear: 'Clear',
      apply: 'Apply',
      refresh: 'Refresh',
      default: 'Default',
      active: 'Active',
      applied: 'Applied',
      selected: 'Selected',
      clickToSelect: 'Click to select',
      reboot: 'Reboot',
      rebootRequired: 'Reboot required',
      rebootBanner: 'One or more applied tweaks require a Windows restart to take full effect.',
      backupSaved: 'Backup saved',
      recommended: 'Recommended',
      safe: 'Safe',
      moderate: 'Moderate',
      advanced: 'Advanced',
      anyRisk: 'Any risk',
      performance: 'Performance',
      network: 'Network',
      privacy: 'Privacy',
      close: 'Close',
      save: 'Save',
      confirmAndApply: 'Confirm & Apply',
      antiCheatSafeNoDrivers: 'Anti-Cheat Safe (No Unsigned Drivers)',
    },
    tweaks: {
      helperElevated: 'Helper Elevated',
      helperStandard: 'Helper Connected (Standard)',
      helperOffline: 'Helper Offline',
      elevateHelper: 'Elevate Helper (UAC)',
      importPreset: 'Import Preset',
      exportPreset: 'Export Preset',
      revertLast: 'Revert Last',
      presetsTab: 'Presets',
      allTweaksTab: 'All Tweaks',
      gamesFilter: 'Games',
      gpuFilter: 'GPU',
      searchPlaceholder: 'Search tweaks...',
      inspectKeys: 'Inspect keys',
      selectGamesPrompt: 'Select one or more Games + your GPU below',
      selectGamesHint:
        'Selecting FiveM automatically locks to 100% safe tweaks and runs the live PC-Check Guard. Without FiveM, full competitive latency tweaks unlock.',
      combinedProfile: 'Combined Profile',
      fiveMSafeMode: 'FiveM Safe Mode — Safe Tweaks Only',
      fullPerfMode: 'Full Performance Mode',
      uniqueTweaks: 'unique tweaks',
      heldBackNote: 'advanced held back for FiveM safety',
      reviewAndApply: 'Review & Apply',
      pcCheckGuardTitle: 'FiveM PC-Check Guard (Live)',
      pcCheckChecking: 'Checking services...',
      pcCheckReady: 'PC-Check Ready',
      pcCheckNeedsAttention: 'service(s) need attention',
      defenderActive: 'Windows Defender Active',
      defenderDisabled: 'Windows Defender Disabled',
      pcCheckDesc:
        'Verifies all monitored Windows services (PcaSvc, DPS, DiagTrack, SysMain, EventLog, Appinfo, DusmSvc, Dnscache, BAM, WinDefend) remain active.',
      recheck: 'Re-check',
      restoreServices: 'Restore Services for FiveM',
      safeTweaksLabel: 'safe tweaks',
      fullTweaksLabel: 'full tweaks',
    },
    tuning: {
      title: 'Hardware Tuning',
      subtitle:
        'GPU power & clock tuning, interactive fan curve, and PCIe MSI Mode / CPU core interrupt affinity.',
      refreshHardware: 'Refresh Hardware',
      tabGpu: 'GPU Tuning & OC',
      tabFan: 'Fan Curve',
      tabInterrupts: 'Interrupt Policy & MSI',
      powerAndTemp: 'Power & Temperature',
      powerLimit: 'Power Limit',
      powerLimitDesc: 'Lower is cooler, higher allows sustained boost clocks.',
      targetTemp: 'Target Temperature',
      targetTempDesc: 'Thermal ceiling before GPU lowers boost clocks.',
      clocksTitle: 'Clocks (15 MHz Boost Steps)',
      coreOffset: 'GPU Clock Offset',
      coreOffsetDesc: 'Moves in safe 15 MHz steps across the boost curve.',
      memOffset: 'Memory Clock Offset',
      memOffsetDesc: 'Adjusts VRAM frequency offset in 25 MHz steps.',
      voltageCurve: 'Voltage Curve',
      hideVoltageCurve: 'Hide Voltage Curve',
      voltageCurveTitle: 'Voltage / Frequency Curve (Undervolt / OC)',
      voltageCurveDesc: 'Fine-tune target MHz at each millivolt point (15 MHz steps).',
      stockDefault: 'Stock Default',
      watchdogTitle: 'Safety Watchdog Enabled',
      watchdogDesc: 'Automatically restores stock power & clocks if Krovex closes or driver resets.',
      applyGpuTuning: 'Apply GPU Tuning',
      fanCurveTitle: 'GPU Fan Curve',
      fanCurveDesc: 'Drag any diamond node to adjust fan speed (%) by GPU temperature (°C).',
      driverDefault: 'Driver Default',
      always: 'Always',
      inGame: 'In Game',
      fanPresets: 'Fan Presets',
      applyFanCurve: 'Apply Fan Curve',
      pcieDevices: 'PCIe Devices',
      autoOptimize: 'Auto Optimize (GPU + NIC)',
      applyPolicy: 'Apply Policy',
      msiMode: 'MSI Mode',
      msiLimit: 'MSI Limit',
      devicePriority: 'Device Priority',
      interruptPolicy: 'Interrupt Policy',
      processorAffinity: 'Processor Affinity',
      pCores: 'Performance Cores',
      eCores: 'Efficiency Cores',
      interruptsDesc:
        'Move GPU & Network interrupts off Core 0 to reduce DPC latency spikes. Backed up via DPAPI.',
      selectDeviceHint: 'Select a PCIe device on the left to configure MSI Mode & CPU affinity.',
    },
    cleaner: {
      systemCleanerTab: 'System Cleaner',
      startupManagerTab: 'Startup Manager',
      repairSystem: 'Repair System (DISM + SFC)',
      selectedToClean: 'Selected to clean',
      dryRun: 'Dry-Run (simulate)',
      simulateClean: 'Simulate Clean',
      cleanSelected: 'Clean Selected',
      whitelistedNote:
        'Strictly whitelisted cache paths only. Locked files are safely skipped; passwords and cookies are never touched.',
      startupSubtitle:
        'Reversible Windows startup entries (HKCU items can be toggled safely without deleting)',
      noStartupEntries: 'No startup entries found.',
      files: 'files',
    },
    games: {
      addExe: 'Add .exe',
      watcherActive: 'Process Watcher Active',
      watcherIdle: 'Watcher Idle',
      noGamesTitle: 'No games scanned yet',
      noGamesDesc:
        'Scan Steam, Epic Games, and Riot libraries automatically or add any game executable manually.',
      addExeManual: 'Add .exe manually',
      configure: 'Configure',
      saveProfile: 'Save Profile',
      exeNotLinked: 'Executable not linked',
    },
    boost: {
      presetsTitle: 'Boost Presets',
      closableAppsTitle: 'Closable Background Apps',
      closableAppsDesc: 'Whitelisted non-essential apps that can be closed safely while gaming.',
      sessionLogTitle: 'Session Log',
      noAppsRunning: 'No closable background apps detected.',
    },
    network: {
      regionsTab: 'Game Regions',
      dnsTab: 'DNS Benchmark',
      tracerouteTab: 'Traceroute',
      connectionsTab: 'Connections',
      resetStack: 'Reset Network Stack',
      applyDns: 'Apply DNS',
    },
    route: {
      title: 'Krovex Route',
      subtitle: 'Low-latency WireGuard split-tunnel routing for supported competitive games.',
      connect: 'Connect Route',
      disconnect: 'Disconnect',
      connected: 'Connected',
      disconnected: 'Disconnected',
      selectGame: 'Select Game',
      selectNode: 'Select Edge Node',
    },
    logs: {
      exportDiagnostics: 'Export Diagnostic Report',
      noLogs: 'No system changes recorded yet.',
    },
  },

  it: {
    common: {
      all: 'Tutti',
      cancel: 'Annulla',
      clear: 'Pulisci',
      apply: 'Applica',
      refresh: 'Aggiorna',
      default: 'Predefinito',
      active: 'Attivo',
      applied: 'Applicato',
      selected: 'Selezionato',
      clickToSelect: 'Clicca per selezionare',
      reboot: 'Riavvio',
      rebootRequired: 'Riavvio richiesto',
      rebootBanner: 'Uno o più tweak applicati richiedono il riavvio di Windows per avere pieno effetto.',
      backupSaved: 'Backup salvato',
      recommended: 'Consigliato',
      safe: 'Sicuro',
      moderate: 'Moderato',
      advanced: 'Avanzato',
      anyRisk: 'Tutti i rischi',
      performance: 'Prestazioni',
      network: 'Rete',
      privacy: 'Privacy',
      close: 'Chiudi',
      save: 'Salva',
      confirmAndApply: 'Conferma e Applica',
      antiCheatSafeNoDrivers: 'Anti-Cheat Safe (Nessun Driver Non Firmato)',
    },
    tweaks: {
      helperElevated: 'Helper Elevato (Admin)',
      helperStandard: 'Helper Connesso (Standard)',
      helperOffline: 'Helper Offline',
      elevateHelper: 'Eleva Helper (UAC)',
      importPreset: 'Importa Preset',
      exportPreset: 'Esporta Preset',
      revertLast: 'Annulla Ultimo',
      presetsTab: 'Preset',
      allTweaksTab: 'Tutti i Tweak',
      gamesFilter: 'Giochi',
      gpuFilter: 'GPU',
      searchPlaceholder: 'Cerca tweak...',
      inspectKeys: 'Ispeziona chiavi',
      selectGamesPrompt: 'Seleziona uno o più Giochi + la tua GPU qui sotto',
      selectGamesHint:
        'Selezionando FiveM si attiva automaticamente la modalità 100% safe con PC-Check Guard live. Senza FiveM si sbloccano tutti i tweak competitivi.',
      combinedProfile: 'Profilo Combinato',
      fiveMSafeMode: 'Modalità FiveM Safe — Solo Tweak Sicuri',
      fullPerfMode: 'Modalità Prestazioni Complete',
      uniqueTweaks: 'tweak unici',
      heldBackNote: 'avanzati esclusi per sicurezza FiveM',
      reviewAndApply: 'Rivedi e Applica',
      pcCheckGuardTitle: 'FiveM PC-Check Guard (Live)',
      pcCheckChecking: 'Verifica servizi...',
      pcCheckReady: 'Pronto per PC-Check',
      pcCheckNeedsAttention: 'servizi richiedono attenzione',
      defenderActive: 'Windows Defender Attivo',
      defenderDisabled: 'Windows Defender Disattivato',
      pcCheckDesc:
        'Verifica che tutti i servizi monitorati (PcaSvc, DPS, DiagTrack, SysMain, EventLog, Appinfo, DusmSvc, Dnscache, BAM, WinDefend) siano attivi.',
      recheck: 'Ricontrolla',
      restoreServices: 'Ripristina Servizi per FiveM',
      safeTweaksLabel: 'tweak sicuri',
      fullTweaksLabel: 'tweak completi',
    },
    tuning: {
      title: 'Tuning Hardware',
      subtitle:
        'Controllo potenza e clock GPU, curva ventole interattiva e Interrupt Policy / MSI Mode con affinità core CPU.',
      refreshHardware: 'Aggiorna Hardware',
      tabGpu: 'GPU Tuning & OC',
      tabFan: 'Curva Ventole',
      tabInterrupts: 'Interrupt Policy & MSI',
      powerAndTemp: 'Potenza e Temperatura',
      powerLimit: 'Limite Potenza (Power Limit)',
      powerLimitDesc: 'Più basso = più fresco; più alto = boost clock più stabili.',
      targetTemp: 'Temperatura Target',
      targetTempDesc: 'Soglia termica oltre cui la GPU abbassa i clock.',
      clocksTitle: 'Frequenze (Step 15 MHz)',
      coreOffset: 'Offset Clock GPU',
      coreOffsetDesc: 'Sposta la curva boost a step sicuri di 15 MHz.',
      memOffset: 'Offset Clock Memoria (VRAM)',
      memOffsetDesc: 'Regola la frequenza VRAM a step di 25 MHz.',
      voltageCurve: 'Curva Voltaggio',
      hideVoltageCurve: 'Nascondi Curva Voltaggio',
      voltageCurveTitle: 'Curva Voltaggio / Frequenza (Undervolt / OC)',
      voltageCurveDesc: 'Regola i MHz target per ogni punto di voltaggio (step 15 MHz).',
      stockDefault: 'Ripristina Stock',
      watchdogTitle: 'Watchdog di Sicurezza Attivo',
      watchdogDesc: 'Ripristina automaticamente potenza e clock stock se Krovex si chiude o il driver si resetta.',
      applyGpuTuning: 'Applica Tuning GPU',
      fanCurveTitle: 'Curva Ventole GPU',
      fanCurveDesc: 'Trascina i nodi per impostare la velocità ventole (%) in base alla temperatura (°C).',
      driverDefault: 'Driver Predefinito',
      always: 'Sempre',
      inGame: 'In Gioco',
      fanPresets: 'Preset Ventole',
      applyFanCurve: 'Applica Curva Ventole',
      pcieDevices: 'Dispositivi PCIe',
      autoOptimize: 'Ottimizza Auto (GPU + Rete)',
      applyPolicy: 'Applica Policy',
      msiMode: 'Modalità MSI',
      msiLimit: 'Limite MSI',
      devicePriority: 'Priorità Dispositivo',
      interruptPolicy: 'Policy Interrupt',
      processorAffinity: 'Affinità Processore',
      pCores: 'Performance Core',
      eCores: 'Efficiency Core',
      interruptsDesc:
        'Sposta gli interrupt di GPU e Rete fuori da Core 0 per ridurre i picchi di latenza DPC. Backup DPAPI automatico.',
      selectDeviceHint: 'Seleziona un dispositivo PCIe a sinistra per configurare MSI Mode e affinità CPU.',
    },
    cleaner: {
      systemCleanerTab: 'Pulizia Sistema',
      startupManagerTab: 'Avvio Automatico',
      repairSystem: 'Ripara Sistema (DISM + SFC)',
      selectedToClean: 'Selezionato da pulire',
      dryRun: 'Simulazione (Dry-Run)',
      simulateClean: 'Simula Pulizia',
      cleanSelected: 'Pulisci Selezionati',
      whitelistedNote:
        'Solo percorsi cache sicuri in whitelist. I file in uso vengono saltati; password e cookie non vengono mai toccati.',
      startupSubtitle:
        'Voci di avvio Windows reversibili (gli elementi HKCU possono essere disattivati senza eliminarli)',
      noStartupEntries: 'Nessuna voce di avvio trovata.',
      files: 'file',
    },
    games: {
      addExe: 'Aggiungi .exe',
      watcherActive: 'Process Watcher Attivo',
      watcherIdle: 'Watcher in Attesa',
      noGamesTitle: 'Nessun gioco rilevato',
      noGamesDesc:
        'Scansiona automaticamente Steam, Epic Games, Riot, FiveM e Minecraft oppure aggiungi un eseguibile manualmente.',
      addExeManual: 'Aggiungi .exe manualmente',
      configure: 'Configura',
      saveProfile: 'Salva Profilo',
      exeNotLinked: 'Eseguibile non collegato',
    },
    boost: {
      presetsTitle: 'Preset Boost',
      closableAppsTitle: 'App chiudibili in background',
      closableAppsDesc: 'App sicure in whitelist che possono essere chiuse temporaneamente mentre giochi.',
      sessionLogTitle: 'Log Sessione',
      noAppsRunning: 'Nessuna app chiudibile rilevata.',
    },
    network: {
      regionsTab: 'Regioni di Gioco',
      dnsTab: 'Benchmark DNS',
      tracerouteTab: 'Traceroute',
      connectionsTab: 'Connessioni',
      resetStack: 'Ripristina Stack Rete',
      applyDns: 'Applica DNS',
    },
    route: {
      title: 'Krovex Route',
      subtitle: 'Instradamento WireGuard split-tunnel a bassa latenza per i giochi competitivi.',
      connect: 'Connetti Route',
      disconnect: 'Disconnetti',
      connected: 'Connesso',
      disconnected: 'Disconnesso',
      selectGame: 'Seleziona Gioco',
      selectNode: 'Seleziona Nodo Edge',
    },
    logs: {
      exportDiagnostics: 'Esporta Report Diagnostico',
      noLogs: 'Nessuna modifica di sistema registrata.',
    },
  },

  es: {
    common: {
      all: 'Todos',
      cancel: 'Cancelar',
      clear: 'Limpiar',
      apply: 'Aplicar',
      refresh: 'Actualizar',
      default: 'Predeterminado',
      active: 'Activo',
      applied: 'Aplicado',
      selected: 'Seleccionado',
      clickToSelect: 'Clic para seleccionar',
      reboot: 'Reinicio',
      rebootRequired: 'Reinicio requerido',
      rebootBanner: 'Uno o más ajustes aplicados requieren reiniciar Windows para surtir efecto.',
      backupSaved: 'Copia guardada',
      recommended: 'Recomendado',
      safe: 'Seguro',
      moderate: 'Moderado',
      advanced: 'Avanzado',
      anyRisk: 'Cualquier riesgo',
      performance: 'Rendimiento',
      network: 'Red',
      privacy: 'Privacidad',
      close: 'Cerrar',
      save: 'Guardar',
      confirmAndApply: 'Confirmar y Aplicar',
      antiCheatSafeNoDrivers: 'Seguro para Anti-Cheat (Sin Drivers No Firmados)',
    },
    tweaks: {
      helperElevated: 'Helper Elevado (Admin)',
      helperStandard: 'Helper Conectado (Estándar)',
      helperOffline: 'Helper Desconectado',
      elevateHelper: 'Elevar Helper (UAC)',
      importPreset: 'Importar Preset',
      exportPreset: 'Exportar Preset',
      revertLast: 'Revertir Último',
      presetsTab: 'Preajustes',
      allTweaksTab: 'Todos los Ajustes',
      gamesFilter: 'Juegos',
      gpuFilter: 'GPU',
      searchPlaceholder: 'Buscar ajustes...',
      inspectKeys: 'Ver claves',
      selectGamesPrompt: 'Selecciona uno o más Juegos + tu GPU abajo',
      selectGamesHint:
        'Al seleccionar FiveM se activa el modo 100% seguro con PC-Check Guard en vivo. Sin FiveM se desbloquean los ajustes competitivos completos.',
      combinedProfile: 'Perfil Combinado',
      fiveMSafeMode: 'Modo Seguro FiveM — Solo Ajustes Seguros',
      fullPerfMode: 'Modo Rendimiento Completo',
      uniqueTweaks: 'ajustes únicos',
      heldBackNote: 'avanzados excluidos por seguridad FiveM',
      reviewAndApply: 'Revisar y Aplicar',
      pcCheckGuardTitle: 'FiveM PC-Check Guard (En vivo)',
      pcCheckChecking: 'Verificando servicios...',
      pcCheckReady: 'Listo para PC-Check',
      pcCheckNeedsAttention: 'servicios requieren atención',
      defenderActive: 'Windows Defender Activo',
      defenderDisabled: 'Windows Defender Desactivado',
      pcCheckDesc:
        'Verifica que todos los servicios monitorizados (PcaSvc, DPS, DiagTrack, SysMain, EventLog, Appinfo, DusmSvc, Dnscache, BAM, WinDefend) estén activos.',
      recheck: 'Reverificar',
      restoreServices: 'Restaurar Servicios para FiveM',
      safeTweaksLabel: 'ajustes seguros',
      fullTweaksLabel: 'ajustes completos',
    },
    tuning: {
      title: 'Ajuste de Hardware',
      subtitle:
        'Potencia y frecuencias de GPU, curva de ventiladores interactiva y política MSI / afinidad de núcleos CPU.',
      refreshHardware: 'Actualizar Hardware',
      tabGpu: 'GPU Tuning y OC',
      tabFan: 'Curva de Ventiladores',
      tabInterrupts: 'Política de Interrupciones y MSI',
      powerAndTemp: 'Potencia y Temperatura',
      powerLimit: 'Límite de Potencia',
      powerLimitDesc: 'Menor = más fresco; mayor = frecuencias boost sostenidas.',
      targetTemp: 'Temperatura Objetivo',
      targetTempDesc: 'Límite térmico antes de reducir las frecuencias.',
      clocksTitle: 'Frecuencias (Pasos de 15 MHz)',
      coreOffset: 'Offset de Reloj GPU',
      coreOffsetDesc: 'Ajusta la curva boost en pasos seguros de 15 MHz.',
      memOffset: 'Offset de Memoria VRAM',
      memOffsetDesc: 'Ajusta la frecuencia VRAM en pasos de 25 MHz.',
      voltageCurve: 'Curva de Voltaje',
      hideVoltageCurve: 'Ocultar Curva de Voltaje',
      voltageCurveTitle: 'Curva Voltaje / Frecuencia (Undervolt / OC)',
      voltageCurveDesc: 'Ajusta los MHz objetivo en cada punto de milivoltios.',
      stockDefault: 'Valores de Fábrica',
      watchdogTitle: 'Watchdog de Seguridad Activo',
      watchdogDesc: 'Restaura los valores de fábrica automáticamente si Krovex se cierra o falla el driver.',
      applyGpuTuning: 'Aplicar Ajuste GPU',
      fanCurveTitle: 'Curva de Ventiladores GPU',
      fanCurveDesc: 'Arrastra cualquier nodo para ajustar la velocidad (%) según la temperatura (°C).',
      driverDefault: 'Predeterminado Driver',
      always: 'Siempre',
      inGame: 'En Juego',
      fanPresets: 'Preajustes de Ventilador',
      applyFanCurve: 'Aplicar Curva',
      pcieDevices: 'Dispositivos PCIe',
      autoOptimize: 'Auto Optimizar (GPU + Red)',
      applyPolicy: 'Aplicar Política',
      msiMode: 'Modo MSI',
      msiLimit: 'Límite MSI',
      devicePriority: 'Prioridad',
      interruptPolicy: 'Política',
      processorAffinity: 'Afinidad del Procesador',
      pCores: 'Núcleos de Rendimiento',
      eCores: 'Núcleos de Eficiencia',
      interruptsDesc:
        'Mueve las interrupciones de GPU y Red fuera del Núcleo 0 para reducir la latencia DPC. Copia cifrada DPAPI.',
      selectDeviceHint: 'Selecciona un dispositivo PCIe a la izquierda para configurar MSI y afinidad CPU.',
    },
    cleaner: {
      systemCleanerTab: 'Limpiador del Sistema',
      startupManagerTab: 'Inicio de Windows',
      repairSystem: 'Reparar Sistema (DISM + SFC)',
      selectedToClean: 'Seleccionado para limpiar',
      dryRun: 'Simulación (Dry-Run)',
      simulateClean: 'Simular Limpieza',
      cleanSelected: 'Limpiar Seleccionados',
      whitelistedNote:
        'Solo rutas de caché seguras. Los archivos bloqueados se omiten; contraseñas y cookies nunca se tocan.',
      startupSubtitle: 'Entradas de inicio reversibles (los elementos HKCU se pueden desactivar sin borrar)',
      noStartupEntries: 'No se encontraron entradas de inicio.',
      files: 'archivos',
    },
    games: {
      addExe: 'Añadir .exe',
      watcherActive: 'Monitor de Procesos Activo',
      watcherIdle: 'Monitor en Espera',
      noGamesTitle: 'Aún no hay juegos escaneados',
      noGamesDesc: 'Escanea bibliotecas de Steam, Epic, Riot, FiveM y Minecraft o añade un .exe manualmente.',
      addExeManual: 'Añadir .exe manualmente',
      configure: 'Configurar',
      saveProfile: 'Guardar Perfil',
      exeNotLinked: 'Ejecutable no vinculado',
    },
    boost: {
      presetsTitle: 'Preajustes de Boost',
      closableAppsTitle: 'Apps cerrables en segundo plano',
      closableAppsDesc: 'Apps seguras que se pueden cerrar temporalmente al jugar.',
      sessionLogTitle: 'Registro de Sesión',
      noAppsRunning: 'No se detectaron apps cerrables.',
    },
    network: {
      regionsTab: 'Regiones de Juego',
      dnsTab: 'Benchmark DNS',
      tracerouteTab: 'Traceroute',
      connectionsTab: 'Conexiones',
      resetStack: 'Restablecer Red',
      applyDns: 'Aplicar DNS',
    },
    route: {
      title: 'Krovex Route',
      subtitle: 'Enrutamiento WireGuard split-tunnel de baja latencia para juegos competitivos.',
      connect: 'Conectar Ruta',
      disconnect: 'Desconectar',
      connected: 'Conectado',
      disconnected: 'Desconectado',
      selectGame: 'Seleccionar Juego',
      selectNode: 'Seleccionar Nodo Edge',
    },
    logs: {
      exportDiagnostics: 'Exportar Informe Diagnóstico',
      noLogs: 'Aún no hay cambios registrados.',
    },
  },

  fr: {
    common: {
      all: 'Tous',
      cancel: 'Annuler',
      clear: 'Effacer',
      apply: 'Appliquer',
      refresh: 'Actualiser',
      default: 'Par défaut',
      active: 'Actif',
      applied: 'Appliqué',
      selected: 'Sélectionné',
      clickToSelect: 'Cliquer pour sélectionner',
      reboot: 'Redémarrage',
      rebootRequired: 'Redémarrage requis',
      rebootBanner: 'Une ou plusieurs optimisations nécessitent un redémarrage de Windows.',
      backupSaved: 'Sauvegarde prête',
      recommended: 'Recommandé',
      safe: 'Sûr',
      moderate: 'Modéré',
      advanced: 'Avancé',
      anyRisk: 'Tous risques',
      performance: 'Performance',
      network: 'Réseau',
      privacy: 'Confidentialité',
      close: 'Fermer',
      save: 'Enregistrer',
      confirmAndApply: 'Confirmer et Appliquer',
      antiCheatSafeNoDrivers: 'Compatible Anti-Cheat (Aucun Pilote Non Signé)',
    },
    tweaks: {
      helperElevated: 'Helper Élevé (Admin)',
      helperStandard: 'Helper Connecté (Standard)',
      helperOffline: 'Helper Hors Ligne',
      elevateHelper: 'Élever Helper (UAC)',
      importPreset: 'Importer Préréglage',
      exportPreset: 'Exporter Préréglage',
      revertLast: 'Annuler Dernier',
      presetsTab: 'Préréglages',
      allTweaksTab: 'Toutes les Optimisations',
      gamesFilter: 'Jeux',
      gpuFilter: 'GPU',
      searchPlaceholder: 'Rechercher...',
      inspectKeys: 'Voir les clés',
      selectGamesPrompt: 'Sélectionnez un ou plusieurs Jeux + votre GPU ci-dessous',
      selectGamesHint:
        'Sélectionner FiveM active le mode 100% sûr avec PC-Check Guard en direct. Sans FiveM, toutes les optimisations compétitives sont débloquées.',
      combinedProfile: 'Profil Combiné',
      fiveMSafeMode: 'Mode Sûr FiveM — Optimisations Sûres Uniquement',
      fullPerfMode: 'Mode Performance Complète',
      uniqueTweaks: 'optimisations uniques',
      heldBackNote: 'avancées exclues pour la sécurité FiveM',
      reviewAndApply: 'Vérifier et Appliquer',
      pcCheckGuardTitle: 'FiveM PC-Check Guard (En direct)',
      pcCheckChecking: 'Vérification des services...',
      pcCheckReady: 'Prêt pour PC-Check',
      pcCheckNeedsAttention: 'service(s) nécessitent attention',
      defenderActive: 'Windows Defender Actif',
      defenderDisabled: 'Windows Defender Désactivé',
      pcCheckDesc:
        'Vérifie que tous les services surveillés (PcaSvc, DPS, DiagTrack, SysMain, EventLog, Appinfo, DusmSvc, Dnscache, BAM, WinDefend) restent actifs.',
      recheck: 'Revérifier',
      restoreServices: 'Restaurer Services pour FiveM',
      safeTweaksLabel: 'optimisations sûres',
      fullTweaksLabel: 'optimisations complètes',
    },
    tuning: {
      title: 'Tuning Matériel',
      subtitle:
        'Réglage puissance/fréquences GPU, courbe ventilateurs interactive et politique MSI / affinité CPU.',
      refreshHardware: 'Actualiser Matériel',
      tabGpu: 'GPU Tuning & OC',
      tabFan: 'Courbe Ventilateurs',
      tabInterrupts: 'Politique MSI & Interruptions',
      powerAndTemp: 'Puissance et Température',
      powerLimit: 'Limite de Puissance',
      powerLimitDesc: 'Plus bas = plus frais ; plus haut = boost plus stable.',
      targetTemp: 'Température Cible',
      targetTempDesc: 'Seuil thermique avant réduction des fréquences.',
      clocksTitle: 'Fréquences (Pas de 15 MHz)',
      coreOffset: 'Décalage Horloge GPU',
      coreOffsetDesc: 'Ajuste la courbe boost par pas sûrs de 15 MHz.',
      memOffset: 'Décalage Mémoire VRAM',
      memOffsetDesc: 'Ajuste la fréquence VRAM par pas de 25 MHz.',
      voltageCurve: 'Courbe Tension',
      hideVoltageCurve: 'Masquer Courbe Tension',
      voltageCurveTitle: 'Courbe Tension / Fréquence (Undervolt / OC)',
      voltageCurveDesc: 'Ajustez les MHz cibles pour chaque point de tension.',
      stockDefault: 'Valeurs d’Usine',
      watchdogTitle: 'Watchdog de Sécurité Actif',
      watchdogDesc: 'Restaure automatiquement les valeurs d’usine à la fermeture ou en cas de reset pilote.',
      applyGpuTuning: 'Appliquer Tuning GPU',
      fanCurveTitle: 'Courbe Ventilateurs GPU',
      fanCurveDesc: 'Faites glisser un point pour ajuster la vitesse (%) selon la température (°C).',
      driverDefault: 'Pilote par Défaut',
      always: 'Toujours',
      inGame: 'En Jeu',
      fanPresets: 'Préréglages Ventilateurs',
      applyFanCurve: 'Appliquer la Courbe',
      pcieDevices: 'Périphériques PCIe',
      autoOptimize: 'Auto Optimiser (GPU + Réseau)',
      applyPolicy: 'Appliquer Politique',
      msiMode: 'Mode MSI',
      msiLimit: 'Limite MSI',
      devicePriority: 'Priorité',
      interruptPolicy: 'Politique',
      processorAffinity: 'Affinité Processeur',
      pCores: 'Cœurs Performance',
      eCores: 'Cœurs Efficacité',
      interruptsDesc:
        'Déplace les interruptions GPU et Réseau hors du Cœur 0 pour réduire la latence DPC. Sauvegarde DPAPI.',
      selectDeviceHint: 'Sélectionnez un périphérique PCIe à gauche pour configurer MSI et affinité CPU.',
    },
    cleaner: {
      systemCleanerTab: 'Nettoyeur Système',
      startupManagerTab: 'Démarrage',
      repairSystem: 'Réparer Système (DISM + SFC)',
      selectedToClean: 'Sélectionné à nettoyer',
      dryRun: 'Simulation (Dry-Run)',
      simulateClean: 'Simuler Nettoyage',
      cleanSelected: 'Nettoyer la Sélection',
      whitelistedNote:
        'Chemins de cache sûrs uniquement. Les fichiers verrouillés sont ignorés ; mots de passe et cookies intacts.',
      startupSubtitle: 'Entrées de démarrage réversibles (HKCU désactivables sans suppression)',
      noStartupEntries: 'Aucune entrée de démarrage trouvée.',
      files: 'fichiers',
    },
    games: {
      addExe: 'Ajouter .exe',
      watcherActive: 'Moniteur de Processus Actif',
      watcherIdle: 'Moniteur en Attente',
      noGamesTitle: 'Aucun jeu détecté',
      noGamesDesc: 'Scannez Steam, Epic, Riot, FiveM et Minecraft ou ajoutez un exécutable manuellement.',
      addExeManual: 'Ajouter .exe manuellement',
      configure: 'Configurer',
      saveProfile: 'Enregistrer Profil',
      exeNotLinked: 'Exécutable non lié',
    },
    boost: {
      presetsTitle: 'Préréglages Boost',
      closableAppsTitle: 'Apps fermables en arrière-plan',
      closableAppsDesc: 'Applications sûres pouvant être fermées temporairement en jeu.',
      sessionLogTitle: 'Journal de Session',
      noAppsRunning: 'Aucune application fermable détectée.',
    },
    network: {
      regionsTab: 'Régions de Jeu',
      dnsTab: 'Benchmark DNS',
      tracerouteTab: 'Traceroute',
      connectionsTab: 'Connexions',
      resetStack: 'Réinitialiser Réseau',
      applyDns: 'Appliquer DNS',
    },
    route: {
      title: 'Krovex Route',
      subtitle: 'Routage WireGuard split-tunnel basse latence pour jeux compétitifs.',
      connect: 'Connecter Route',
      disconnect: 'Déconnecter',
      connected: 'Connecté',
      disconnected: 'Déconnecté',
      selectGame: 'Sélectionner Jeu',
      selectNode: 'Sélectionner Nœud Edge',
    },
    logs: {
      exportDiagnostics: 'Exporter Rapport Diagnostic',
      noLogs: 'Aucune modification enregistrée.',
    },
  },

  de: {
    common: {
      all: 'Alle',
      cancel: 'Abbrechen',
      clear: 'Leeren',
      apply: 'Anwenden',
      refresh: 'Aktualisieren',
      default: 'Standard',
      active: 'Aktiv',
      applied: 'Angewendet',
      selected: 'Ausgewählt',
      clickToSelect: 'Klicken zum Auswählen',
      reboot: 'Neustart',
      rebootRequired: 'Neustart erforderlich',
      rebootBanner: 'Ein oder mehrere Tweaks erfordern einen Windows-Neustart.',
      backupSaved: 'Backup gespeichert',
      recommended: 'Empfohlen',
      safe: 'Sicher',
      moderate: 'Moderat',
      advanced: 'Erweitert',
      anyRisk: 'Jedes Risiko',
      performance: 'Leistung',
      network: 'Netzwerk',
      privacy: 'Datenschutz',
      close: 'Schließen',
      save: 'Speichern',
      confirmAndApply: 'Bestätigen & Anwenden',
      antiCheatSafeNoDrivers: 'Anti-Cheat-Sicher (Keine Unsignierten Treiber)',
    },
    tweaks: {
      helperElevated: 'Helper Erhöht (Admin)',
      helperStandard: 'Helper Verbunden (Standard)',
      helperOffline: 'Helper Offline',
      elevateHelper: 'Helper Erhöhen (UAC)',
      importPreset: 'Preset Importieren',
      exportPreset: 'Preset Exportieren',
      revertLast: 'Letzten Rückgängig',
      presetsTab: 'Presets',
      allTweaksTab: 'Alle Tweaks',
      gamesFilter: 'Spiele',
      gpuFilter: 'GPU',
      searchPlaceholder: 'Tweaks suchen...',
      inspectKeys: 'Schlüssel prüfen',
      selectGamesPrompt: 'Wähle ein oder mehrere Spiele + deine GPU aus',
      selectGamesHint:
        'Mit FiveM wird automatisch der 100% sichere Modus + PC-Check Guard aktiviert. Ohne FiveM sind alle kompetitiven Tweaks verfügbar.',
      combinedProfile: 'Kombiniertes Profil',
      fiveMSafeMode: 'FiveM Safe Mode — Nur Sichere Tweaks',
      fullPerfMode: 'Voller Leistungsmodus',
      uniqueTweaks: 'eindeutige Tweaks',
      heldBackNote: 'erweiterte für FiveM-Sicherheit zurückgehalten',
      reviewAndApply: 'Prüfen & Anwenden',
      pcCheckGuardTitle: 'FiveM PC-Check Guard (Live)',
      pcCheckChecking: 'Dienste werden geprüft...',
      pcCheckReady: 'PC-Check Bereit',
      pcCheckNeedsAttention: 'Dienst(e) benötigen Aufmerksamkeit',
      defenderActive: 'Windows Defender Aktiv',
      defenderDisabled: 'Windows Defender Deaktiviert',
      pcCheckDesc:
        'Prüft, ob alle überwachten Windows-Dienste (PcaSvc, DPS, DiagTrack, SysMain, EventLog, Appinfo, DusmSvc, Dnscache, BAM, WinDefend) aktiv sind.',
      recheck: 'Erneut prüfen',
      restoreServices: 'Dienste für FiveM wiederherstellen',
      safeTweaksLabel: 'sichere Tweaks',
      fullTweaksLabel: 'volle Tweaks',
    },
    tuning: {
      title: 'Hardware-Tuning',
      subtitle:
        'GPU-Leistung & Taktraten, interaktive Lüfterkurve und PCIe MSI-Modus / CPU-Kern-Affinität.',
      refreshHardware: 'Hardware Aktualisieren',
      tabGpu: 'GPU Tuning & OC',
      tabFan: 'Lüfterkurve',
      tabInterrupts: 'Interrupt-Richtlinie & MSI',
      powerAndTemp: 'Leistung & Temperatur',
      powerLimit: 'Power Limit',
      powerLimitDesc: 'Niedriger = kühler; höher = stabilere Boost-Taktraten.',
      targetTemp: 'Zieltemperatur',
      targetTempDesc: 'Temperaturlimit bevor die GPU heruntertaktet.',
      clocksTitle: 'Taktraten (15-MHz-Schritte)',
      coreOffset: 'GPU-Takt-Offset',
      coreOffsetDesc: 'Verschiebt die Boost-Kurve in sicheren 15-MHz-Schritten.',
      memOffset: 'Speichertakt-Offset (VRAM)',
      memOffsetDesc: 'Passt den VRAM-Takt in 25-MHz-Schritten an.',
      voltageCurve: 'Spannungskurve',
      hideVoltageCurve: 'Spannungskurve ausblenden',
      voltageCurveTitle: 'Spannungs-/Frequenzkurve (Undervolt / OC)',
      voltageCurveDesc: 'Feinabstimmung der Ziel-MHz pro Millivolt-Punkt.',
      stockDefault: 'Werkseinstellung',
      watchdogTitle: 'Sicherheits-Watchdog Aktiv',
      watchdogDesc: 'Stellt Werkswerte automatisch wieder her, wenn Krovex beendet wird.',
      applyGpuTuning: 'GPU-Tuning Anwenden',
      fanCurveTitle: 'GPU-Lüfterkurve',
      fanCurveDesc: 'Ziehe einen Punkt, um die Lüftergeschwindigkeit (%) nach Temperatur (°C) anzupassen.',
      driverDefault: 'Treiber-Standard',
      always: 'Immer',
      inGame: 'Im Spiel',
      fanPresets: 'Lüfter-Presets',
      applyFanCurve: 'Lüfterkurve Anwenden',
      pcieDevices: 'PCIe-Geräte',
      autoOptimize: 'Auto-Optimieren (GPU + NIC)',
      applyPolicy: 'Richtlinie Anwenden',
      msiMode: 'MSI-Modus',
      msiLimit: 'MSI-Limit',
      devicePriority: 'Gerätepriorität',
      interruptPolicy: 'Interrupt-Richtlinie',
      processorAffinity: 'Prozessor-Affinität',
      pCores: 'Performance-Kerne',
      eCores: 'Effizienz-Kerne',
      interruptsDesc:
        'Verschiebt GPU- & Netzwerk-Interrupts von Kern 0 weg für niedrigere DPC-Latenz. DPAPI-Backup.',
      selectDeviceHint: 'Wähle links ein PCIe-Gerät für MSI-Modus und CPU-Affinität.',
    },
    cleaner: {
      systemCleanerTab: 'System-Cleaner',
      startupManagerTab: 'Autostart-Manager',
      repairSystem: 'System Reparieren (DISM + SFC)',
      selectedToClean: 'Zur Bereinigung gewählt',
      dryRun: 'Simulation (Dry-Run)',
      simulateClean: 'Reinigung Simulieren',
      cleanSelected: 'Auswahl Bereinigen',
      whitelistedNote:
        'Nur sichere Cache-Pfade. Gesperrte Dateien werden übersprungen; Passwörter und Cookies bleiben unberührt.',
      startupSubtitle: 'Reversible Windows-Autostart-Einträge (HKCU sicher umschaltbar)',
      noStartupEntries: 'Keine Autostart-Einträge gefunden.',
      files: 'Dateien',
    },
    games: {
      addExe: '.exe hinzufügen',
      watcherActive: 'Prozess-Watcher Aktiv',
      watcherIdle: 'Watcher Bereit',
      noGamesTitle: 'Noch keine Spiele gescannt',
      noGamesDesc: 'Scanne Steam, Epic, Riot, FiveM und Minecraft oder füge eine .exe manuell hinzu.',
      addExeManual: '.exe manuell hinzufügen',
      configure: 'Konfigurieren',
      saveProfile: 'Profil Speichern',
      exeNotLinked: 'Keine .exe verknüpft',
    },
    boost: {
      presetsTitle: 'Boost-Presets',
      closableAppsTitle: 'Schließbare Hintergrund-Apps',
      closableAppsDesc: 'Sichere Apps, die beim Spielen vorübergehend geschlossen werden können.',
      sessionLogTitle: 'Sitzungsprotokoll',
      noAppsRunning: 'Keine schließbaren Apps gefunden.',
    },
    network: {
      regionsTab: 'Spielregionen',
      dnsTab: 'DNS-Benchmark',
      tracerouteTab: 'Traceroute',
      connectionsTab: 'Verbindungen',
      resetStack: 'Netzwerk Zurücksetzen',
      applyDns: 'DNS Anwenden',
    },
    route: {
      title: 'Krovex Route',
      subtitle: 'WireGuard Split-Tunnel Routing mit niedriger Latenz für kompetitive Spiele.',
      connect: 'Route Verbinden',
      disconnect: 'Trennen',
      connected: 'Verbunden',
      disconnected: 'Getrennt',
      selectGame: 'Spiel wählen',
      selectNode: 'Edge-Knoten wählen',
    },
    logs: {
      exportDiagnostics: 'Diagnosebericht Exportieren',
      noLogs: 'Noch keine Systemänderungen aufgezeichnet.',
    },
  },

  pt: {
    common: {
      all: 'Todos',
      cancel: 'Cancelar',
      clear: 'Limpar',
      apply: 'Aplicar',
      refresh: 'Atualizar',
      default: 'Padrão',
      active: 'Ativo',
      applied: 'Aplicado',
      selected: 'Selecionado',
      clickToSelect: 'Clique para selecionar',
      reboot: 'Reiniciar',
      rebootRequired: 'Reinicialização necessária',
      rebootBanner: 'Um ou mais ajustes aplicados exigem reiniciar o Windows para ter efeito completo.',
      backupSaved: 'Backup salvo',
      recommended: 'Recomendado',
      safe: 'Seguro',
      moderate: 'Moderado',
      advanced: 'Avançado',
      anyRisk: 'Qualquer risco',
      performance: 'Desempenho',
      network: 'Rede',
      privacy: 'Privacidade',
      close: 'Fechar',
      save: 'Salvar',
      confirmAndApply: 'Confirmar e Aplicar',
      antiCheatSafeNoDrivers: 'Seguro para Anti-Cheat (Sem Drivers Não Assinados)',
    },
    tweaks: {
      helperElevated: 'Helper Elevado (Admin)',
      helperStandard: 'Helper Conectado (Padrão)',
      helperOffline: 'Helper Offline',
      elevateHelper: 'Elevar Helper (UAC)',
      importPreset: 'Importar Preset',
      exportPreset: 'Exportar Preset',
      revertLast: 'Reverter Último',
      presetsTab: 'Predefinições',
      allTweaksTab: 'Todos os Ajustes',
      gamesFilter: 'Jogos',
      gpuFilter: 'GPU',
      searchPlaceholder: 'Pesquisar ajustes...',
      inspectKeys: 'Ver chaves',
      selectGamesPrompt: 'Selecione um ou mais Jogos + sua GPU abaixo',
      selectGamesHint:
        'Selecionar FiveM ativa o modo 100% seguro com PC-Check Guard ao vivo. Sem FiveM, todos os ajustes competitivos são liberados.',
      combinedProfile: 'Perfil Combinado',
      fiveMSafeMode: 'Modo Seguro FiveM — Apenas Ajustes Seguros',
      fullPerfMode: 'Modo Desempenho Completo',
      uniqueTweaks: 'ajustes únicos',
      heldBackNote: 'avançados excluídos por segurança FiveM',
      reviewAndApply: 'Revisar e Aplicar',
      pcCheckGuardTitle: 'FiveM PC-Check Guard (Ao vivo)',
      pcCheckChecking: 'Verificando serviços...',
      pcCheckReady: 'Pronto para PC-Check',
      pcCheckNeedsAttention: 'serviço(s) precisam de atenção',
      defenderActive: 'Windows Defender Ativo',
      defenderDisabled: 'Windows Defender Desativado',
      pcCheckDesc:
        'Verifica se todos os serviços monitorados (PcaSvc, DPS, DiagTrack, SysMain, EventLog, Appinfo, DusmSvc, Dnscache, BAM, WinDefend) estão ativos.',
      recheck: 'Reverificar',
      restoreServices: 'Restaurar Serviços para FiveM',
      safeTweaksLabel: 'ajustes seguros',
      fullTweaksLabel: 'ajustes completos',
    },
    tuning: {
      title: 'Tuning de Hardware',
      subtitle:
        'Potência e clocks da GPU, curva de ventoinhas interativa e política MSI / afinidade de núcleos CPU.',
      refreshHardware: 'Atualizar Hardware',
      tabGpu: 'GPU Tuning & OC',
      tabFan: 'Curva de Ventoinhas',
      tabInterrupts: 'Política de Interrupções e MSI',
      powerAndTemp: 'Potência e Temperatura',
      powerLimit: 'Limite de Potência',
      powerLimitDesc: 'Menor = mais frio; maior = clocks boost sustentados.',
      targetTemp: 'Temperatura Alvo',
      targetTempDesc: 'Limite térmico antes de a GPU reduzir os clocks.',
      clocksTitle: 'Clocks (Passos de 15 MHz)',
      coreOffset: 'Offset de Clock GPU',
      coreOffsetDesc: 'Ajusta a curva boost em passos seguros de 15 MHz.',
      memOffset: 'Offset de Memória VRAM',
      memOffsetDesc: 'Ajusta a frequência VRAM em passos de 25 MHz.',
      voltageCurve: 'Curva de Tensão',
      hideVoltageCurve: 'Ocultar Curva de Tensão',
      voltageCurveTitle: 'Curva Tensão / Frequência (Undervolt / OC)',
      voltageCurveDesc: 'Ajuste os MHz alvo em cada ponto de milivolts.',
      stockDefault: 'Padrão de Fábrica',
      watchdogTitle: 'Watchdog de Segurança Ativo',
      watchdogDesc: 'Restaura automaticamente os valores de fábrica se o Krovex fechar ou o driver resetar.',
      applyGpuTuning: 'Aplicar Tuning GPU',
      fanCurveTitle: 'Curva de Ventoinhas GPU',
      fanCurveDesc: 'Arraste qualquer nó para ajustar a velocidade (%) pela temperatura (°C).',
      driverDefault: 'Padrão do Driver',
      always: 'Sempre',
      inGame: 'Em Jogo',
      fanPresets: 'Predefinições de Ventoinha',
      applyFanCurve: 'Aplicar Curva',
      pcieDevices: 'Dispositivos PCIe',
      autoOptimize: 'Auto Otimizar (GPU + Rede)',
      applyPolicy: 'Aplicar Política',
      msiMode: 'Modo MSI',
      msiLimit: 'Limite MSI',
      devicePriority: 'Prioridade',
      interruptPolicy: 'Política',
      processorAffinity: 'Afinidade do Processador',
      pCores: 'Núcleos de Desempenho',
      eCores: 'Núcleos de Eficiência',
      interruptsDesc:
        'Move interrupções de GPU e Rede para fora do Núcleo 0 para reduzir latência DPC. Backup DPAPI.',
      selectDeviceHint: 'Selecione um dispositivo PCIe à esquerda para configurar MSI e afinidade CPU.',
    },
    cleaner: {
      systemCleanerTab: 'Limpeza do Sistema',
      startupManagerTab: 'Inicialização',
      repairSystem: 'Reparar Sistema (DISM + SFC)',
      selectedToClean: 'Selecionado para limpar',
      dryRun: 'Simulação (Dry-Run)',
      simulateClean: 'Simular Limpeza',
      cleanSelected: 'Limpar Selecionados',
      whitelistedNote:
        'Apenas caminhos de cache seguros. Arquivos em uso são ignorados; senhas e cookies nunca são tocados.',
      startupSubtitle: 'Entradas de inicialização reversíveis (itens HKCU alternáveis sem excluir)',
      noStartupEntries: 'Nenhuma entrada de inicialização encontrada.',
      files: 'arquivos',
    },
    games: {
      addExe: 'Adicionar .exe',
      watcherActive: 'Monitor de Processos Ativo',
      watcherIdle: 'Monitor em Espera',
      noGamesTitle: 'Nenhum jogo escaneado',
      noGamesDesc: 'Escaneie Steam, Epic, Riot, FiveM e Minecraft ou adicione um executável manualmente.',
      addExeManual: 'Adicionar .exe manualmente',
      configure: 'Configurar',
      saveProfile: 'Salvar Perfil',
      exeNotLinked: 'Executável não vinculado',
    },
    boost: {
      presetsTitle: 'Predefinições Boost',
      closableAppsTitle: 'Apps fecháveis em segundo plano',
      closableAppsDesc: 'Apps seguros que podem ser fechados temporariamente ao jogar.',
      sessionLogTitle: 'Log da Sessão',
      noAppsRunning: 'Nenhum app fechável detectado.',
    },
    network: {
      regionsTab: 'Regiões de Jogo',
      dnsTab: 'Benchmark DNS',
      tracerouteTab: 'Traceroute',
      connectionsTab: 'Conexões',
      resetStack: 'Redefinir Rede',
      applyDns: 'Aplicar DNS',
    },
    route: {
      title: 'Krovex Route',
      subtitle: 'Roteamento WireGuard split-tunnel de baixa latência para jogos competitivos.',
      connect: 'Conectar Rota',
      disconnect: 'Desconectar',
      connected: 'Conectado',
      disconnected: 'Desconectado',
      selectGame: 'Selecionar Jogo',
      selectNode: 'Selecionar Nó Edge',
    },
    logs: {
      exportDiagnostics: 'Exportar Relatório Diagnóstico',
      noLogs: 'Nenhuma alteração registrada ainda.',
    },
  },
};
