import GUI from 'lil-gui';

export const tuning = {
  allyDrone: { shotFlashS: 0.12 },
  speedrunModel: {
    routeFactor: 1.25,
    // Kontrola M12: automat 39,6 s wobec 30,4 s modelu (+30%); człowiek ścina zakręty lepiej, bierzemy połowę.
    liveRouteFactor: 1.15,
    gold: 1.1,
    silver: 1.35,
    bronze: 1.8,
    roundS: 5,
  },
  bot: {
    tactics: {
      convoy: { combatRangeM: 85, retreatRangeM: 8, evadeS: 0.8, stuckS: 150 },
      distant: { combatRangeM: 40, retreatRangeM: 25, evadeS: 1.6, stuckS: 35 },
      advance: { combatRangeM: 14, retreatRangeM: 6, evadeS: 0.55, stuckS: 40 },
      suppress: {
        combatRangeM: 60,
        retreatRangeM: 12,
        evadeS: 0.42,
        stuckS: 48,
      },
      flank: { combatRangeM: 32, retreatRangeM: 8, evadeS: 1.1, stuckS: 55 },
    },
    fallLimitM: 25,
    floorProbeM: 2,
    floorDropM: 2.8,
    combatRangeM: 26,
    retreatRangeM: 16,
    turnRadS: 6,
    waypointM: 0.6,
    goalM: 0.7,
    jumpAfterS: 1,
    sidestepAfterS: 1.25,
    sidestepS: 1,
    stuckS: 18,
    progressM: 0.3,
    missionLimitS: 900,
    lowHpFraction: 0.4,
    aimTolerance: 0.12,
    evadeS: 0.8,
    turnBeforeMoving: 0.45,
    waitS: 100,
  },
  replay: { checksumEveryS: 1 },
  photo: {
    moveSpeedMps: 3,
    fastMultiplier: 3,
    moveSmoothing: 10,
    rangeM: 12,
    radiusM: 0.3,
    lookSmoothing: 18,
    mouseRadPerPx: 0.0025,
    padLookRadPerS: 2,
    maxPitchDeg: 89,
    minFovDeg: 20,
    maxFovDeg: 100,
    wheelFovDeg: 4,
    padFovDegPerS: 35,
    fovSmoothing: 12,
    maxRollDeg: 45,
    rollDegPerS: 30,
    maxFrameS: 0.1,
    levelMinPct: 50,
    levelMaxPct: 150,
    saturationMaxPct: 200,
    flashMs: 260,
    toastMs: 2600,
  },
  range: {
    windowS: 5,
    minSpanS: 0.5,
    peakMinSpanS: 2,
    hitFlashS: 0.14,
    regenDelayS: 3,
  },
  civilians: {
    bodyHeightM: 1.75,
    crouchHeightM: 1,
    radiusM: 0.35,
    eyeHeightM: 1.55,
    /** Run20: pijany bezdomny — budzenie przez bliskość, wstawanie, gapienie się i chwiejny chód. */
    drunkWakeNearM: 2.2,
    drunkStandS: 1.4,
    drunkStareM: 4,
    drunkCalmS: 14,
    drunkCycleS: 5,
    drunkWalkMps: 0.75,
    drunkWeaveRad: 1.6,
    drunkStrideRate: 0.45,
    drunkSwayRad: 0.09,
    /** Run21: panika mieszkancow i podparcie nieruchomych cial. */
    residentThreatM: 7,
    residentCalmS: 18,
    residentBodyClearanceM: 0.025,
    crouchEyeHeightM: 0.8,
    arrivalM: 0.15,
    hideInsetM: 1.2,
    hideSeparationM: 1.4,
    controllerOffsetM: 0.02,
    fallDurationS: 0.7,
    /** Martwi od startu mapy: poza po upadku wybierana z Rng, kierunek względem yaw z niewielkim rozrzutem. */
    deadPose: { headingJitterDeg: 35 },
    /** Plama krwi pod ciałem: ciemny, zgaszony bordo (czerwień jaskrawa należy do wrogów). */
    blood: {
      maxPools: 32,
      sizeMinM: 1.7,
      sizeMaxM: 2.5,
      stretchMin: 0.8,
      stretchMax: 1.2,
      /** Opóźnienie po śmierci (ciało musi upaść) i czas wzrostu do pełnego rozmiaru. */
      startDelayS: 0.35,
      growS: 3.5,
      color: '#5a1014',
      /** Słaba własna poświata trzyma plamę czytelną w ciemnych pokojach, bez jaskrawej czerwieni. */
      emissive: '#3a0a0c',
      emissiveIntensity: 0.5,
      opacity: 0.96,
      roughness: 0.62,
      metalness: 0.18,
      liftM: 0.012,
      textureSize: 256,
      /** Liczba plam składowych i ich rozrzut (ułamek promienia) w teksturze. */
      blobs: 46,
      blobSpread: 0.72,
    },
    ragdoll: {
      maxActive: 6,
      maxBodies: 90,
      torsoKg: 29,
      headKg: 5,
      armKg: 2,
      forearmKg: 1.5,
      thighKg: 8,
      shinKg: 4,
      torsoRadiusM: 0.17,
      headRadiusM: 0.105,
      armRadiusM: 0.065,
      forearmRadiusM: 0.055,
      thighRadiusM: 0.09,
      shinRadiusM: 0.065,
      kneeFlexDeg: 155,
      elbowFlexDeg: 150,
      linearDamping: 0.22,
      angularDamping: 1.6,
      friction: 0.8,
      impactScale: 3,
      baseImpulseNs: 16,
      localImpulseFraction: 0.4,
      maxImpulseNs: 180,
      debugImpulseNs: 18,
      settleSpeedMps: 0.09,
      settleSpinRadS: 0.18,
      settleS: 0.4,
      maxSimS: 6,
      solverIterations: 8,
    },
    animFadeS: 0.18,
    /** Padanie na ziemię i wstawanie. */
    proneFadeS: 0.45,
    proneLengthM: 1.75,
    proneRadiusM: 0.2,
    /** Słyszalność: pełny zasięg przy wolnej linii, mnożnik za ścianą, „blisko” = od razu na ziemię. */
    hearShotM: 38,
    hearExplosionM: 60,
    hearMuffle: 0.55,
    closeShotM: 9,
    /** Zasięg, w którym świadek reaguje na trafienie innej osoby. */
    witnessM: 16,
    /** Zwłoka po hałasie: osoba odwraca się do źródła; mnożnik osobisty 0,5–1,5. */
    startleS: 0.45,
    turnRadS: 9,
    /** Ręce w górze, gdy gracz jest widoczny bliżej niż tyle; po zniknięciu gracza ucieczka. */
    surrenderRangeM: 13,
    surrenderCalmS: 2.5,
    /** Cisza potrzebna, by wstać, i odległość gracza, przy której osoba nadal leży. */
    proneCalmS: 6,
    proneThreatM: 7,
    /** Brak postępu ucieczki przez tyle sekund kończy ją na miejscu. */
    fleeStuckS: 1,
    /** Kara kryjówki, do której droga mija zagrożenie bliżej niż tyle. */
    fleePassM: 5,
    debugSpawnDistanceM: 3,
  },
  gamepad: {
    innerDeadzone: 0.16,
    outerDeadzone: 0.04,
    moveExponent: 1,
    lookExponent: 1.7,
    lookSpeedX: 3.2,
    lookSpeedY: 2.5,
    lookAcceleration: 1.5,
    lookAccelerationS: 0.3,
    lookFullThreshold: 0.98,
    axisActivityDelta: 0.06,
    mouseActivityPx: 3,
    holdS: 0.35,
    navigationThreshold: 0.45,
    navigationDelayS: 0.32,
    navigationRepeatS: 0.12,
    aim: {
      rangeM: 32,
      frictionRadiusDeg: 4,
      friction: 0.36,
      magnetismRadiusDeg: 2.5,
      magnetism: 1.8,
    },
    rumble: {
      heavyDamage: 30,
      damage: { duration: 130, strongMagnitude: 0.6, weakMagnitude: 0.28 },
      heavy: { duration: 95, strongMagnitude: 0.28, weakMagnitude: 0.55 },
      parry: { duration: 115, strongMagnitude: 0.2, weakMagnitude: 0.75 },
      explosion: { duration: 220, strongMagnitude: 0.68, weakMagnitude: 0.35 },
      death: { duration: 400, strongMagnitude: 0.85, weakMagnitude: 0.55 },
      explosionRangeM: 16,
    },
  },
  /** Telefon i tablet: gałka i kamera pod kciukami, rozmiar bufora obrazu. */
  touch: {
    /** Promień pełnego wychylenia gałki (px CSS), martwa strefa i dalsze wychylenie = sprint. */
    stickRadiusPx: 52,
    stickDeadzone: 0.14,
    sprintAt: 1.3,
    /** Powyżej tego wychylenia środek gałki idzie za kciukiem. */
    stickFollowAt: 1.7,
    /** Obrót kamery: radiany na piksel przesunięcia palca. */
    lookRadPerPx: 0.0065,
    /** Krótsze dotknięcie „celuj” z bronią palną zatrzaskuje celowanie (s). */
    aimTapS: 0.22,
    /** Mysz udawana przez przeglądarkę po dotknięciu jest pomijana przez tyle ms. */
    emulatedMouseMs: 1000,
    /** Co ile sekund sprawdzać, które przyciski mają teraz sens. */
    contextS: 0.15,
    /** Minimapa względem rozmiaru na monitorze. */
    minimapScale: 0.52,
    /** Powyżej tej wysokości okna (tablet) minimapa rośnie razem z ekranem. */
    phoneHeightPx: 520,
    /** Największy bufor obrazu (piksele) dla jakości: ekran telefonu ma ich 3–4 mln. */
    maxPixels: { low: 800_000, medium: 1_200_000, high: 2_000_000 },
  },
  horizon: {
    legacyNearM: 0.1,
    legacyFarM: 220,
    legacyRadiusM: 50,
    firstRingM: 66,
    secondRingM: 92,
    thirdRingM: 124,
    fourthRingM: 162,
    firstLandmarkM: 108,
    secondLandmarkM: 132,
    thirdLandmarkM: 118,
    trafficMinM: 74,
    trafficMaxM: 140,
    freestandingAdM: 90,
    legacyDomeM: 100,
    ringClearanceM: 20,
    domeClearanceM: 40,
    clipClearanceM: 32,
    nearRatio: 2200,
    groundOffsetM: 0.12,
    groundColor: '#151923',
    flySpeedMps: 55,
    elevated: {
      minDropM: 100,
      /** Miasto w dole: od jakiej części zasięgu gaśnie we mgle, odstęp ulic i siła świateł. */
      groundFadeStart: 0.42,
      groundStreetPitchM: 26,
      groundLightStrength: 0.85,
      towerCount: 8,
      towerNearM: 56,
      towerFarM: 115,
      towerClearanceM: 18,
      towerMinWidthM: 18,
      towerMaxWidthM: 26,
      crownMinY: 25,
      crownMaxY: 90,
      setbackHeightM: 10,
      setbackScale: 0.66,
      mastHeightM: 8,
      mastWidthM: 1,
      beaconPeriodS: 2.2,
      beaconSizeM: 1.1,
      adCount: 6,
      adMinY: -15,
      adMaxY: 24,
      adOffsetM: 0.6,
      canyonTrafficMinY: 25,
      canyonTrafficMaxY: 95,
      windowTrafficMax: 14,
      windowTrafficNearM: 62,
      windowTrafficFarM: 135,
      windowTrafficMinY: -12,
      windowTrafficMaxY: 26,
      flybyClearanceM: 12,
      flybyNorthY: 3.2,
      flybyWestY: 9,
    },
  },
  missions: {
    /** Najdłuższe czekanie na radio przed podsumowaniem misji (`waitForExitRadio`). */
    exitRadioMaxWaitS: 12,
    /** Wróg misji nie pojawia się bliżej gracza (m), nawet poza kadrem; fala może podać większą odległość. */
    spawnMinM: 8,
    /** Czas otwierania bramy z modelem (s); kolizja znika od razu. */
    gateOpenS: 1.4,
    cisza: {
      exitRadioMaxWaitS: 60,
      consoleHeightM: 1,
      coreRadiusM: 0.9,
      portRadiusM: 0.6,
      flashS: 0.3,
      serviceHeal: 50,
      portRangeM: 2,
      openHeightM: 2,
      coreHp: 480,
      portHp: 100,
      hackerRadiusM: 3,
      turretIntervalS: 0.4,
      redIntensity: 9,
      serviceIntensity: 1.2,
      serviceRangeM: 9,
      rotationRadS: 0.22,
    },
    pion: {
      fallRecoverM: 6,
      pushCreditS: 3,
      shaftDepthM: 12,
      fallDamage: 25,
      consoleHp: 100,
      restartS: 2,
      restartFraction: 0.5,
      bonusFraction: 0.75,
      dropM: 4,
      dropS: 0.6,
      pauseS: 1.5,
      heldSpeed: 0.6,
      snapProgress: 0.5,
      descentSpawnM: 2.5,
      spawnSpacingM: 1.6,
      edgeOffsetM: 3.5,
      droneOffsetM: 6,
      consoleX: 3,
      consoleZ: -3,
      restartRadiusM: 2.5,
      restartHeightM: 2,
      floorToleranceM: 0.35,
      shake: 0.65,
      wind: { strength: 9, gustPeriodS: 4, groundFraction: 0.08 },
    },
    chorus: {
      periodS: 2.4,
      windowS: 0.35,
      relayWindowS: 12,
      relayHp: 45,
      reviveHpFraction: 0.3,
    },
    blackout: {
      durationS: 1.2,
      bandDelayS: 0.3,
      flashes: 2,
      ambientScale: 0.72,
    },
    salaMonitorow: {
      escortRecallM: 3,
      escortRecoveryS: 3,
      escortStationM: 1.5,
      escortExitM: 4,
    },
    flood: { riseS: 4 },
    kamienna: { terminalHp: 14, terminalDamageScale: 1 },
    tablet: { blinkBelowS: 5, pulseHz: 1, urgentPulseHz: 4 },
    shutdown: { suppressDamageMult: 1.5 },
    countdown: { blinkS: 30 },
    uplink: {
      nodeHp: 16,
      enemyDamageScale: 0.015,
      repairRadiusM: 2,
      saboteurRangeM: 40,
      rates: [0, 0.4, 0.7, 1],
    },
    saboteurRangeM: 28,
    saboteurPlayerAggroM: 5,
    saboteurAggroS: 4,
    /** Mnożnik obrażeń od wrogów dla wagonu eskorty: sabotażyści mają dawać presję, nie natychmiastową porażkę. */
    payloadEnemyDamageScale: 0.7,
    payloadHitFlashS: 0.18,
  },
  level: {
    maxAlive: 12,
    staticCellSizeM: 24,
    killPlaneY: -16,
    respawnDelayS: 1.2,
  },
  modes: {
    conquest: {
      maxAlive: 12,
      minRingSpawns: 16,
      spawnSightHeightM: 1.5,
      minPointDistanceM: 12,
      minSpawnDistanceM: 15,
      detectRangeM: 10,
      zoneHeightM: 2,
      spawnClearanceM: 0.8,
      edgeInsetM: 2,
      goalStopM: 0.5,
    },
    /** Szturm na dużej arenie (pierścień posiłków jak w Przejęciu). */
    assault: {
      minRingSpawns: 16,
      spawnSightHeightM: 1.5,
    },
    /** Kradzież rdzenia na dużej arenie; zoneHeightM dotyczy też małych pokoi (płaska podłoga, bez zmian). */
    heist: {
      minRingSpawns: 16,
      spawnSightHeightM: 1.5,
      zoneHeightM: 2,
      /** Środek kapsuły gracza nad podłogą; upuszczony rdzeń leży na poziomie podłogi areny. */
      carryFootOffsetM: 0.9,
    },
  },
  mission: {
    zoneRadiusM: 1.6,
    pickupRadiusM: 1,
    radioMinS: 3,
    mastPulseHz: 0.5,
    mastFusePulseHz: 2,
    mastEmissionMin: 1.5,
    mastEmissionMax: 4,
    radioCharsPerS: 16,
    radioPageChars: 90,
    /** Kwestie `story` ruszają dopiero po tylu sekundach bez aktywnego spotkania. */
    radioCalmDelayS: 1.5,
    /** Najdłuższe czekanie kwestii `story` na spokój; potem jedna gra mimo walki. */
    radioStoryMaxWaitS: 20,
    /** Karta `story` przerwana ostrzeżeniem po tej części swojego czasu nie wraca do kolejki. */
    radioStoryReadFraction: 0.6,
    dialoguePageChars: 150,
    dialogueCharsPerS: 60,
    dialogueAutoMinS: 2,
  },
  ui: {
    loadingTipS: 7,
    missionBoard: { swipePx: 36, wheelPauseMs: 180 },
    /** Splasharty bez spoilerów: zwycięstwa (meta) potrzebne do aktu 1..4 (`unlockedSplashAct`). */
    splashActVictories: [0, 1, 3, 5],
    /** Nakładka startowa czeka na odczyt meta-zapisu najwyżej tyle (ms), potem zostaje przy akcie 1. */
    splashMetaTimeoutMs: 400,
    /** Rozgrzewka renderu (kompilacja shaderów za ekranem ładowania) trwa najwyżej tyle (ms); potem gra startuje bez niej. */
    renderWarmUpTimeoutMs: 10000,
    minimap: {
      /** Średnica tarczy (px) i mnożnik dla niskiego okna (wysokość poniżej `lowWindowPx`). */
      sizePx: { small: 160, medium: 200, large: 250 },
      lowWindowPx: 860,
      lowWindowScale: 0.88,
      /** Powyżej tej wysokości okna tarcza rośnie razem z resztą HUD (rem). */
      baseWindowPx: 1080,
      /** Promień widoku (m): zwykły pokój i duża arena (dłuższy bok rzutu od `largeM`). */
      radiusM: 20,
      largeRadiusM: 38,
      largeM: 130,
      /** Krawędź znaków jako ułamek promienia; różnica wysokości uznana za inne piętro (m). */
      edge: 0.86,
      storeyM: 2.1,
      /** Raster piętra: gęstość (px/m) i najdłuższy bok (px). */
      rasterPxPerM: 9,
      rasterMaxPx: 2048,
      plan: {
        /** Wykrywanie pięter: kubełek wysokości, odstęp (m), najmniejsza powierzchnia (m²), histereza (m). */
        binM: 0.2,
        levelGapM: 2.3,
        levelAreaM2: 14,
        levelHoldM: 0.7,
        /** Różnica wysokości podłogi: ten sam poziom, najwyższy podest, najgłębsze obniżenie (m). */
        sameM: 0.5,
        raiseM: 2.6,
        lowerM: 2.6,
        /** Cięcie ścian i próg osłon nad podłogą (m). */
        cutM: 1.3,
        coverM: 0.4,
        /** Pomijane drobiazgi: cieńsze niż `thinM` i krótsze niż `shortM` (m). */
        thinM: 0.12,
        shortM: 0.6,
        /** Podłoga w poziomie bez `walkable`: najgrubsza płyta i najkrótszy bok (m). */
        slabM: 1,
        slabSideM: 1.5,
        marginM: 4,
      },
    },
  },
  /** Ograniczenia oprawy nakładane na motyw; pixelRatio=0 zachowuje DPR urządzenia. */
  quality: {
    low: {
      pixelRatio: 0.75,
      outline: 0,
      /** Próbki cienia otoczenia na piksel bufora 1/2 (0 = wyłączony). */
      aoSamples: 0,
      bloom: 0,
      bloomResolution: 0.5,
      reflections: 0,
      maxLights: 2,
      rainDensity: 0.25,
      particleDensity: 0.25,
      heightFog: 0,
      shadows: 0,
      /** Bok mapy cieni światła kluczowego w tekselach (0 = bez cieni). */
      keyShadowSize: 0,
      /** Filtrowanie tekstur pod kątem (posadzki, długie ściany); czytane raz, przed wczytaniem tekstur. */
      textureAnisotropy: 2,
    },
    medium: {
      pixelRatio: 1,
      outline: 1,
      aoSamples: 8,
      bloom: 1,
      bloomResolution: 0.5,
      reflections: 0,
      maxLights: 4,
      rainDensity: 0.5,
      particleDensity: 0.5,
      heightFog: 1,
      shadows: 0,
      keyShadowSize: 1024,
      textureAnisotropy: 4,
    },
    high: {
      pixelRatio: 0,
      outline: 1,
      aoSamples: 16,
      bloom: 1,
      bloomResolution: 1,
      reflections: 1,
      maxLights: 8,
      rainDensity: 1,
      particleDensity: 1,
      heightFog: 1,
      shadows: 0,
      keyShadowSize: 2048,
      textureAnisotropy: 8,
    },
  },
  /**
   * Automatyczna rozdzielczość obrazu 3D (ustawienie gracza). Skala schodzi, gdy średnia klatka z okna
   * przekracza `slowFactor` budżetu `targetFps`; wraca po `raiseAfterS` sekund płynnej gry, a po nieudanej
   * próbie czeka dwa razy dłużej (do `raiseMaxS`). `minGain` = część spodziewanego zysku, bez której
   * `blindDrops` kolejnych obniżeń jest cofane na `blockS` sekund (ogranicza procesor, nie karta).
   */
  autoResolution: {
    targetFps: 60,
    slowFactor: 1.12,
    minScale: 0.5,
    step: 0.1,
    maxDrop: 0.2,
    windowS: 1,
    minSamples: 10,
    startDelayS: 2,
    settleS: 0.4,
    raiseAfterS: 8,
    raiseMaxS: 120,
    minGain: 0.25,
    blindDrops: 2,
    blockS: 45,
  },
  /**
   * Cień otoczenia w przestrzeni ekranu (render/ambientOcclusion.ts), poza `render`, bo ten blok
   * nadpisują motywy. Działa w motywach z `citySurfaceDetail` > 0 i `quality.aoSamples` > 0.
   */
  ao: {
    enabled: 1,
    strength: 0.6,
    /** Wykładnik okluzji: poniżej 1 cień schodzi z kąta szerzej, przy tej samej sile w styku. */
    curve: 0.65,
    /** Chłodny granat cienia (mnożony przez jasność powierzchni). */
    color: '#3a4a7a',
    /** Zasięg i wzmocnienie skali styku (pod meblem, przy stopach) oraz kąta pomieszczenia. */
    contactRadiusM: 0.5,
    contactGain: 2.2,
    roomRadiusM: 1.2,
    roomGain: 2.8,
    /** Najmniejszy cosinus nad płaszczyzną, który daje cień (gładkie normalne niskich siatek). */
    bias: 0.08,
    /** Największy promień na ekranie (część wysokości) i zanik z odległością (m). */
    maxScreenRadius: 0.25,
    fadeNearM: 24,
    fadeFarM: 42,
    /** Jasność najsilniejszego kanału, przy której piksel świeci i nie dostaje cienia. */
    emissiveStart: 0.84,
    emissiveEnd: 0.97,
    /** Udział cienia na czerwieni wrogów (0..1). */
    enemyShare: 0.4,
  },
  /**
   * Cienie rzucane od światła kluczowego (render/keyShadows.ts): postacie, meble i ściany w zasięgu mapy
   * wokół gracza. Poza `render`, jak `ao`; działa przy `citySurfaceDetail` > 0 i `quality.keyShadowSize` > 0.
   */
  keyShadow: {
    enabled: 1,
    strength: 1,
    /** Barwa pełnego cienia (mnożnik koloru): chłodny granat zamiast czerni. */
    color: '#7880a8',
    /** Pół boku mapy i jej przesunięcie przed gracza (m). */
    halfSizeM: 24,
    aheadM: 15,
    /** Nic powyżej oka + tyle metrów nie rzuca cienia (sufity); zmiana wysokości oka, która to przesuwa. */
    aboveEyeM: 1.3,
    stepM: 1.5,
    followPerS: 3,
    /** Promień rozmycia brzegu (teksele) i zapasy przeciw samozacienianiu. */
    softnessTexels: 1.6,
    normalBiasM: 0.05,
    depthBias: 0.0004,
  },
  /** Światło na powierzchniach (render/lightShaping.ts); w motywie `white` bez wpływu. */
  surfaceLight: {
    /** Najmniejsza odległość tłumienia: lampa przy suficie nie wypala białej plamy. */
    minDistanceM: 0.35,
    /** Miękkie kolano jasności odbitej (0..1, liniowo) i jej granica; emisja go omija. */
    kneeStart: 0.4,
    kneeLimit: 0.7,
    /** Granica połysku lampy w posadzce i ścianie. */
    specularLimit: 0.25,
  },
  /**
   * Kompozycja komiksowego Neon Noir (`render/outline.ts`, `render/colorGrading.ts`, `render/fxaa.ts`).
   * Poza `render`, bo ten blok nadpisują motywy; tonemapping, split-toning, karmazynowy tusz i chłodny
   * błysk mgły działają tylko w motywach z `citySurfaceDetail > 0` (`white` zostaje bez zmian).
   */
  grading: {
    /** 0 = wyłączony, 1 = AgX (Filament Rec.2020), 2 = ACES Filmic. */
    tonemapMode: 1,
    /** Siła przejścia od liniowego do filmowego tonemappingu (0..1). */
    tonemapStrength: 0.9,
    /** Ekspozycja przed tonemappingiem (utrzymuje jasność nocnych ulic po krzywej AgX). */
    tonemapExposure: 1.24,
    /** Nasycenie po tonemappingu (AgX miękczy światła, lekkie podbicie zachowuje komiksowy kontrast). */
    saturation: 1.1,
    /** Udział dawnej barwy w jasnych, nasyconych pikselach: AgX zamienia czerwień wroga w łosoś, a neony w beż. */
    saturatedKeep: 0.8,
    /** Subtelny split-toning: chłodne granatowe cienie, ciepłe światła (ADR 0006). */
    splitShadowColor: '#1b3159',
    splitShadowStrength: 0.14,
    splitHighlightColor: '#ffe4bc',
    splitHighlightStrength: 0.08,
    splitBalance: 0.24,
    /** Wygładzenie progów krawędzi tuszu (`smoothstep` zamiast `step`, 0 = dawny ostry krok). */
    inkEdgeSoftness: 0.25,
    /** Miękkość brzegu dylatacji tuszu (px). */
    inkDilationSoftPx: 0.45,
    /** Osłabienie `normalEdge` na gęstych żebrowaniach (rolety, kraty, schody), bez ruszania sylwetek. */
    normalRibSuppress: 0.75,
    normalRibThreshold: 0.35,
    /** Opcjonalny przebieg FXAA (0 = według ustawień gracza, 1 = wymuszone w debug/lil-gui). */
    fxaa: 0,
    fxaaContrastThreshold: 0.04,
    fxaaRelativeThreshold: 0.125,
    fxaaSubpixelQuality: 0.75,
    /** Chłodny błysk burzy i jego ograniczony udział w dalekiej mgle (bliska mgła nie szarzeje). */
    skyFlashColor: '#7ca8ff',
    skyFlashFogScale: 0.3,
    skyFlashFogNearM: 24,
    skyFlashFogFarM: 90,
    /** Karmazynowy tusz sylwetek wrogów na ciemnych tłach (wykrywany z zarezerwowanej czerwieni wroga). */
    enemyInkColor: '#5c0714',
    enemyInkDarkBgColor: '#a81024',
    enemyInkStrength: 0.9,
    /** Od tej do tej odległości (m) tusz wroga przechodzi z ciemnego w karmazyn czytelny na tle. */
    enemyInkNearM: 5,
    enemyInkFarM: 16,
  },
  /**
   * Kontrast kałuż na mokrym asfalcie i proceduralne kręgi od deszczu (`render/outline.ts`,
   * `render/urbanMaterials.ts`). Działa tylko w motywach z powierzchniami miasta.
   */
  puddles: {
    /** Progi `smoothstep` wyostrzające brzegi kałuż z `asphalt_puddles`. */
    edgeLow: 0.32,
    edgeHigh: 0.62,
    /** Udział odbicia poza kałużą (wilgotny asfalt) i wzmocnienie odbicia neonów w kałuży. */
    dryReflect: 0.08,
    reflectBoost: 1.95,
    /** Subtelne przyciemnienie mokrej nawierzchni wewnątrz kałuży (bez efektu czarnych plam). */
    darken: 0.12,
    /** Zniekształcenie odbicia i subtelny błysk kręgów od kropel deszczu w kałużach. */
    rippleDistortion: 0.011,
    rippleHighlight: 0.1,
    rippleScale: 1.45,
    rippleSpeed: 1.35,
    /** Odbicie nocnego nieba w mokrej ziemi podczas deszczu: siła w kałuży, udział poza nią i kolor. */
    skySheen: 0.5,
    skySheenDry: 0.4,
    skySheenColor: '#5a74ad',
    /** Kontrast szorstkości: matowy wilgotny asfalt wokół (0,78) vs gładka tafla kałuży (0,14). */
    roughnessContrast: 0.85,
  },
  /** Oprawa miasta: wyłącznie render, metry i sekundy. Limity pul ustalane przy tworzeniu. */
  weather: {
    flakeNearM: 1.5,
    flakeSoftEdge: 0.24,
    ashEdgeRoughness: 0.16,
    ashEdgeFrequency: 11,
    snowPatchFrequency: 0.55,
    snowWearFrequency: 1.8,
    snowWearStretch: 0.28,
    snowMaskLow: 0.32,
    snowMaskHigh: 0.62,
    dustMax: 240,
    /** Próby losowania kropli przecinającej podłogę na jeden rozbryzg (ruch kropli liczy shader). */
    splashProbes: 256,
    wetRoughnessScale: 0.45,
    skyFlashColor: '#9eadef',
  },
  forest: {
    clearanceM: 3,
    conifersMax: 480,
    deciduousMax: 200,
    undergrowthMax: 240,
    hillsMax: 28,
    mistMax: 24,
    postsMax: 64,
    dronesMax: 6,
    faunaMax: 8,
    drawCallsMax: 20,
    nearM: 34,
    middleM: 54,
    farM: 110,
    edgeM: 195,
    nearHeightMinM: 14,
    nearHeightMaxM: 24,
    middleHeightMinM: 16,
    middleHeightMaxM: 30,
    farHeightMinM: 22,
    farHeightMaxM: 38,
    crownMinM: 4.5,
    crownMaxM: 7.5,
    crownLayers: 7,
    crownHeightShare: 0.23,
    crownBaseShare: 0.3,
    trunkRadiusShare: 0.022,
    branchesPerTree: 5,
    branchStartShare: 0.35,
    branchRiseShare: 0.12,
    leafLobes: 7,
    leafMinHeightM: 5,
    leafMaxHeightM: 14,
    shrubMinHeightM: 0.4,
    shrubMaxHeightM: 2.5,
    fernFronds: 5,
    hillMinRadiusM: 14,
    hillMaxRadiusM: 28,
    hillMinHeightM: 5,
    hillMaxHeightM: 28,
    hillBaseM: -6,
    terrainReliefM: 0.8,
    terrainWaveM: 8,
    terrainSegments: 96,
    fenceOffsetM: 13,
    fenceHeightM: 2.6,
    fenceWidthM: 0.18,
    fenceRails: 3,
    pathLightsMax: 10,
    padX: -46,
    padZ: -58,
    padYM: 1.5,
    padRadiusM: 6,
    padLightsMax: 12,
    towerX: 72,
    towerZ: -84,
    towerHeightM: 22,
    droneMinYM: 4,
    droneMaxYM: 18,
    droneSizeM: 1.6,
    droneSpeedMps: 7,
    flybyOffsetM: 11,
    flybyNorthYM: 3.8,
    flybyEastYM: 2.6,
    flybyPeriodS: 18,
    eyeSeparationM: 0.22,
    eyeSizeM: 0.055,
    eyeMinYM: 0.9,
    eyeMaxYM: 1.3,
    blinkPeriodS: 6,
    lightSizeM: 0.17,
    swayM: 0.35,
    swayHz: 1.7,
    mistWidthM: 18,
    mistHeightM: 4,
    mistOpacity: 0.025,
    mistSpeed: 0.08,
    hazeNearM: 65,
    hazeFarM: 240,
    hazeHeightM: 7.5,
    moonAzimuth: 2.55,
    moonElevation: 0.42,
    moonSize: 0.018,
    moonHalo: 0.12,
    skyRadiusM: 480,
    bark: '#26251f',
    needles: '#10271f',
    leaves: '#1a3023',
    ground: '#101a15',
    mist: '#243044',
    moon: '#c9dcff',
    amber: '#ffae1a',
    warm: '#fff1d6',
  },
  /** Panorama górska (`panoramaKind: 'mountain'`, boss5): tylko tło, bez kolizji. Wysokości względem podłogi. */
  mountain: {
    /**
     * Kopuła nieba z panoramą `summit/sky` (4096×2048, equirectangular 360°×180°, miasto wpieczone przy u≈0,29): v linii horyzontu na obrazie, kąt (°), na którym
     * ją pokazać (powyżej krawędzi szczytu, żeby granie z obrazu wystawały z chmur), pionowy zakres obrazu (°).
     */
    skyRadiusM: 9000,
    skyHorizonV: 0.51,
    skyHorizonDeg: 0,
    skySpanDeg: 180,
    skyYawDeg: 72.4,
    skyBrightness: 1.1,
    /** Gwiazdy (gęstość 0–1, jasność) i ostra tarcza księżyca (promień kątowy w °, siła halo). */
    starDensity: 0.006,
    starBrightness: 1.6,
    moonRadiusDeg: 0.75,
    moonHalo: 0.35,
    /** Położenie księżyca na obrazie nieba (u, v): z niego kierunek światła księżyca. */
    skyMoonU: 0.707,
    skyMoonV: 0.331,
    /** Kierunek księżyca dla światła kluczowego sceny: minimalne wzniesienie (°), żeby murawa nie była czarna. */
    moonKeyMinDeg: 26,
    /**
     * Kopuła szczytu (siatka wizualna, kolizja płaska): ściana areny, początek spadku, spadek przy ścianie,
     * krawędź siatki murawy i spadek na niej, wysokość kęp i zagłębień murawy.
     */
    wallApothemM: 25.5,
    domeStartM: 18,
    domeWallDropM: 0.2,
    rimApothemM: 30,
    domeRimDropM: 2.2,
    /** Poszarpany skraj: wysokość garbów i skalnych zębów na krawędzi oraz ich zanik na zboczu. */
    rimCragM: 1.9,
    rimCragFadeM: 7,
    microReliefM: 0.13,
    groundRings: 90,
    groundSegments: 320,
    /** Kępy trawy (instancje z wiatrem): liczba, wysokość, siła kołysania. */
    grassTufts: 5200,
    grassHeightM: 0.3,
    grassWind: 0.06,
    /** Zbocze za krawędzią kopuły. */
    shoulderM: 6,
    shoulderDropM: 3,
    slopeGrade: 0.78,
    slopeNoiseM: 9,
    ridgeGrade: 0.42,
    ridgeWidthRad: 0.32,
    ridgeYawsDeg: '60,175',
    terrainRadiusM: 1500,
    terrainRings: 72,
    terrainSegments: 220,
    /** Morze chmur: wysokość, zasięg, prędkość dryfu, krycie dalekiego brzegu. */
    cloudSeaY: -55,
    cloudSeaRadiusM: 7500,
    cloudSeaScaleM: 420,
    cloudSeaSpeed: 0.0045,
    cloudSeaFadeStartM: 4600,
    cloudSeaBandM: 18,
    /** Zamglony horyzont: szerokość pasa (°) i krycie, które chowa prostą krawędź morza chmur w obrazie nieba. */
    horizonHazeDeg: 2.4,
    horizonHaze: 0.94,
    /** Pasma mgły (billboardy `summit/cloud`). */
    clouds: 70,
    cloudMinM: 30,
    cloudMaxM: 320,
    cloudMinY: -45,
    cloudMaxY: 8,
    cloudSizeM: 70,
    cloudOpacity: 0.5,
    cloudDriftMps: 1.6,
    mistBands: 18,
    mistOpacity: 0.2,
    /** Pasma mgły przelewające się przez krawędź na arenę. */
    spillBands: 26,
    spillOpacity: 0.32,
    /** Niskie smugi mgły nad polem walki (znikają z bliska, nie zasłaniają walki). */
    mistInnerBands: 9,
    mistInnerOpacity: 0.12,
    /**
     * Megamiasto na horyzoncie (jeden kierunek, za morzem chmur): azymut środka (° od −Z ku +X), rozpiętość
     * kątowa pasa z tekstury `summit/city` (proporcje obrazu 4:1 zachowane), odległość bliższego pasa i dalszego,
     * wiersz obrazu (0–1 od góry) leżący na morzu chmur, jasność świateł i łuny.
     */
    cityYawDeg: 32,
    citySpreadDeg: 62,
    cityDistM: 4300,
    cityFarDistM: 5600,
    cityBaseRow: 0.68,
    cityGlow: 1.0,
    /** Haze i światło księżyca. */
    hazeNearM: 15,
    hazeFarM: 900,
    moon: '#c7d6f2',
    mist: '#3b4658',
    cloudTop: '#8e9bb0',
    cloudShadow: '#1d2533',
    rock: '#55606e',
    grass: '#6c7b66',
    snow: '#c9d3e2',
    townGlow: '#ffae1a',
    townGlowStrength: 0.55,
  },
  city: {
    /**
     * Panorama i niebo motywów z `panoramaEnabled` (tylko tło, bez świateł punktowych).
     * Ruch pojazdów 0..1, jasność okien wieżowców i świateł ostrzegawczych, kolor ścian.
     */
    panoramaTraffic: 0.6,
    panoramaWindowEmission: 0.5,
    panoramaBeaconBrightness: 1,
    panoramaWall: '#1e2638',
    elevated: {
      windowCycleHz: 0.18,
      windowAnimatedShare: 0.28,
      windowFadeShare: 0.22,
      hazeNearM: 90,
      hazeFarM: 220,
      canyonGlowDepthM: 40,
      canyonGlowStrength: 0.045,
      flybyPeriodS: 11,
      flybySpeedMps: 40,
      flybyLengthM: 9,
      flybyHeightM: 1.4,
    },
    /** Łuna miasta przy horyzoncie i chmury podświetlone od dołu (addytywnie do gradientu nieba). */
    skyGlowStrength: 1,
    skyCloudStrength: 1,
    skyCloudSpeed: 0.004,
    maxLights: 8,
    lightFadeRate: 6,
    lightSwitchThreshold: 0.01,
    lightSpotOpacity: 0.12,
    lightSpotScale: 0.6,
    /** Mnożnik intensywności świateł punktowych i wykładnik ich spadku (mniejszy = łagodniejszy). */
    lightIntensityScale: 2.5,
    lightDecay: 1.8,
    /** Wybór świateł do puli: ważność jasnych źródeł (0..1) i premia histerezy dla przydzielonych. */
    lightImportance: 0.6,
    lightKeepBonus: 0.5,
    lightKeepFrustumM: 1,
    /** Światła `frontOnly` gasną, gdy są dalej niż tyle za kamerą (m). */
    lightBehindM: 2,
    /** Profil plamy pod światłem: wyższy wykładnik = węższa, miększa poświata. */
    lightSpotPower: 2,
    /** Poświata neonów i hologramów na ścianie: siła, rozmiar względem napisu, mnożnik dla hologramów, profil. */
    signGlowOpacity: 0.45,
    signGlowScale: 1.6,
    signGlowMaxScale: 1.6,
    /** Pas UV, w którym poświata wygasa do zera przy każdej krawędzi quada. */
    signGlowEdgeFade: 0.2,
    /** Kolejność przezroczystych efektów po geometrii nieprzezroczystej. */
    glowRenderOrder: 1,
    signGlowHoloFactor: 0.5,
    signGlowPower: 2.2,
    /** Odległość (m) do światła, którego kolor przejmuje poświata napisu bez własnego tintu. */
    signGlowLightRangeM: 3,
    /** Latarnie (model city_street_lamp): punkt lampy w układzie modelu [m], stożek (kąt połowy, siła, profil), światło dynamiczne i plama. */
    lampHeadHeightM: 4.31,
    lampHeadForwardM: 0.34,
    lampConeAngleDeg: 32,
    lampConeOpacity: 0.2,
    lampConePower: 1.6,
    lampConeEdgePower: 1.4,
    lampConeNearFadeM: 1.8,
    lampLightIntensity: 4,
    lampLightRange: 7,
    lampColor: '#fff1d6',
    /** Tanie addytywne stożki mgiełki pod wiszącymi lampami pokoju i neonami (jedna siatka InstancedMesh). */
    autoLightConeMinHeightM: 2.3,
    autoLightConeMinIntensity: 6,
    autoLightConeOpacity: 0.036,
    autoLightConeMaxLengthM: 6.5,
    signConeOpacity: 0.05,
    signConeMinHeightM: 1.7,
    signConeMaxLengthM: 4.5,
    signConeForwardTilt: 0.22,
    /** Okna fasad (atlasy windows_lit/dark): udział oświetlonych, rozstaw (m), zakres wymiarów okna (m), emisja oświetlonych i ciemnych, siła w bloomie. */
    windowLitFraction: 0.4,
    windowPitchXM: 2.4,
    windowPitchYM: 3.2,
    windowMinWidthM: 1.2,
    windowMaxWidthM: 1.6,
    windowMinHeightM: 1.6,
    windowMaxHeightM: 2.2,
    windowLitEmission: 0.5,
    windowDarkEmission: 0.02,
    windowBloom: 0.35,
    surfaceOffsetM: 0.012,
    signBrightness: 3.2,
    signFrameM: 0.09,
    /** Wspólne wzory migotania lamp i neonów (czas renderu). */
    flickerStrength: 0.8,
    flickerBuzzPeriodS: 1 / 37,
    flickerBuzzDepth: 0.12,
    flickerPulsePeriodS: 4,
    flickerFirePeriodS: 0.72,
    flickerFireDepth: 0.44,
    flickerFireFlutterRatio: 2.37,
    flickerFireFlutterWeight: 0.18,
    flickerFireNoiseWeight: 0.46,
    flickerFailPeriodS: 8,
    flickerFailJitter: 0.25,
    flickerFailMinDips: 2,
    flickerFailMaxDips: 5,
    flickerFailDipS: 0.055,
    flickerFailGapS: 0.065,
    flickerFailDarkChance: 0.3,
    flickerFailDarkS: 0.3,
    signBuzzHz: 37,
    signBuzzAmount: 0.08,
    signOutageRate: 1.4,
    signOutageS: 0.09,
    signOutageBrightness: 0.04,
    signPartialRate: 0.7,
    signPartialS: 0.18,
    holoScanLines: 110,
    holoScanHz: 2,
    holoGlitchIntervalS: 3.7,
    holoGlitchS: 0.16,
    holoGlitchUv: 0.035,
    holoOpacity: 0.72,
    holoProjectorOpacity: 0.3,
    rainMax: 4000,
    rainWidthM: 28,
    rainHeightM: 14,
    rainDepthM: 28,
    rainSpeed: 18,
    rainDensity: 0.5,
    rainWindX: -2.2,
    rainColor: '#a6a4c4',
    rainOpacity: 0.26,
    rainStreakWidthM: 0.013,
    rainExposureS: 0.025,
    rainSplashMax: 300,
    rainSplashLifeS: 0.28,
    rainSplashRadiusM: 0.22,
    rainSplashRate: 100,
    rainSplashRiseMS: 1.5,
    rainSplashDriftMS: 1,
    splashGrowth: 2,
    /** Średnio jeden błysk na ok. 40 s (1/0.025). */
    stormRate: 0.025,
    stormFlashS: 0.35,
    /** Siła rozbłysku nieba i mgły przy błysku burzy (0..1). */
    stormFlash: 0.35,
    steamMax: 100,
    sparkMax: 180,
    dripMax: 100,
    dripSplashMax: 80,
    steamRate: 5,
    steamLifeS: 3.8,
    steamRiseMS: 0.65,
    steamSizeM: 0.55,
    steamSpreadM: 0.2,
    steamDriftMS: 0.15,
    steamGrowth: 2.8,
    steamOpacity: 0.17,
    steamColor: '#8b91ae',
    sparkBurstRate: 0.45,
    sparkBurstCount: 12,
    sparkSpeedMS: 3.5,
    sparkLifeS: 1.1,
    sparkGravity: -9,
    sparkBounce: 0.35,
    sparkSizeM: 0.035,
    dripRate: 2,
    dripSpeedMS: 3,
    dripLifeS: 8,
    dripSizeM: 0.025,
    ambientFire: {
      flame: {
        max: 640,
        rate: 24,
        lifeS: 0.7,
        sizeM: 0.46,
        spreadM: 0.16,
        offsetY: 0.26,
        riseMS: 0.84,
        driftMS: 0.2,
        growth: -0.5,
        opacity: 0.93,
        color: '#ff9a2a',
        coreColor: '#ffe39a',
        coreShare: 0.45,
        nearFade: 3.2,
        minAngle: 0.05,
      },
      ember: {
        max: 320,
        rate: 10,
        lifeS: 1.6,
        sizeM: 0.026,
        spreadM: 0.26,
        offsetY: 0.18,
        riseMS: 1.25,
        driftMS: 0.37,
        growth: -0.48,
        opacity: 0.92,
        color: '#ffcb59',
        nearFade: 0,
        minAngle: 0,
      },
      smoke: {
        max: 768,
        rate: 8,
        lifeS: 5.2,
        sizeM: 0.6,
        spreadM: 0.17,
        offsetY: 0.5,
        riseMS: 1.0,
        driftMS: 0.34,
        growth: 3.2,
        opacity: 0.46,
        color: '#2a2d36',
        nearFade: 1.4,
        minAngle: 0,
      },
    },
  },
  hands: {
    inspect: {
      durationS: 3.2,
      cancelS: 0.18,
      pivot: [0.2, -0.2, -0.42],
      gun: [
        { t: 0, pos: [0, 0, 0], rot: [0, 0, 0] },
        { t: 0.16, pos: [-0.05, 0.05, 0.03], rot: [0.15, 0.6, 0.55] },
        { t: 0.44, pos: [-0.05, 0.055, 0.03], rot: [0.18, 0.7, 0.6] },
        { t: 0.6, pos: [-0.02, 0.04, 0.03], rot: [0.4, -0.2, -0.55] },
        { t: 0.82, pos: [-0.02, 0.045, 0.03], rot: [0.45, -0.25, -0.6] },
        { t: 1, pos: [0, 0, 0], rot: [0, 0, 0] },
      ],
      blade: [
        { t: 0, pos: [0, 0, 0], rot: [0, 0, 0] },
        { t: 0.18, pos: [-0.03, 0.04, 0.02], rot: [0.1, 0.4, 0.5] },
        { t: 0.45, pos: [-0.03, 0.05, 0.02], rot: [0.12, 0.5, 0.6] },
        { t: 0.62, pos: [0.02, 0.05, 0.02], rot: [0.2, -0.4, -0.5] },
        { t: 0.82, pos: [0.02, 0.055, 0.02], rot: [0.22, -0.5, -0.6] },
        { t: 1, pos: [0, 0, 0], rot: [0, 0, 0] },
      ],
    } satisfies import('../render/fppInspect').InspectTuning,
    /** Ramię w kadrze (tylko render): bark i kierunek łokcia prawej ręki w układzie kamery, granica zgięcia nadgarstka. */
    arm: {
      shoulder: [0.24, -0.34, 0.12] as [number, number, number],
      elbowPole: [0.75, -1, 0.15] as [number, number, number],
      forearmM: 0.27,
      upperarmM: 0.3,
      wristMaxRad: 1.1,
      gripWristMaxRad: 0.68,
    },
    /** Ruch ostrza na ekranie (tylko render): przejścia między pozami, rozpęd, odrzuty po parowaniu i na gardzie. */
    swing: {
      windupBlendS: 0.06,
      activeBlendS: 0.04,
      guardBlendS: 0.075,
      idleBlendS: 0.16,
      followT: 0.32,
      followThroughFrac: 0.18,
      chargeShakeM: 0.0022,
      chargeShakeRadS: 62,
      throwS: 0.28,
      parryKickS: 0.3,
      parryKickM: 0.075,
      parryKickRad: 0.5,
      guardKickS: 0.22,
      guardKickM: 0.06,
      guardKickRad: 0.16,
    },
    swapS: 0.24,
    equip: {
      introS: 0.78,
      holsterS: 0.105,
      // Czas uniesienia i hamowania zależy od bezwładności kategorii.
      lightS: 0.175,
      heavyS: 0.315,
      liftEnd: 0.495,
      lockStart: 0.41,
      lockPeak: 0.63,
      lockEnd: 0.78,
      gripOpen: 0.34,
      gripStart: 0.25,
      gripEnd: 0.52,
      igniteAt: 0.51,
      extinguishAt: 0.7,
      twinDelay: 0.08,
      angleRad: 0.32,
      sweepM: 0.055,
      catchM: 0.033,
      catchRad: 0.074,
      strokeM: 0.033,
      bowFoldRad: 0.94,
      bowCheck: 0.13,
      reduced: 0.32,
      bladeLevel: 0.58,
      gunLevel: 0.75,
    },
    /** Render dłoni: metry, radiany i sekundy czasu klatki; bez wpływu na symulację. */
    swapDropM: 0.8,
    swapAngle: -0.8,
    castS: 0.35,
    castGlow: 3,
    swayAmount: 0.35,
    swayMax: 0.055,
    swayReturn: 90,
    bobAmount: 0.008,
    bobFrequency: 1.8,
    bobSpeed: 7,
    bobReturn: 10,
  },
  time: {
    hitstopLightMs: 40,
    hitstopHeavyMs: 80,
    lastKillSlowmoS: 0.3,
    lastKillTimeScale: 0.2,
    /** Płynny powrót do normalnej prędkości po spowolnieniu (s, czas rzeczywisty). */
    slowmoRecoverS: 0.15,
  },
  /** Nogi gracza w FPP (render): spodnie i buty z modelu cywila, napędzane prędkością. */
  fppLegs: {
    /** Widoczność dolnej części ciała w świecie. */
    enabled: true,
    /** Cofnięcie bioder względem osi oczu w staniu i przy obniżonej kapsule [m]. */
    backOffsetM: 0.64,
    lowBackOffsetM: 0.43,
    /** Przedłużenie górnego brzegu spodni poza kadr przy szerokim FOV [m]. */
    waistLiftM: 0.57,
    /** Prędkość osiągnięcia pełnej wagi chodu po ruszeniu [m/s]. */
    idleBlendSpeed: 0.65,
    /** Stała czasowa przenikania póz i obrotu bioder [s]. */
    fadeS: 0.08,
    /** Droga na cykl z ruchu obu przodostopi przy kontakcie podeszwy z ziemią [m]. */
    walkStrideM: 1.46,
    jogStrideM: 5.56,
    /** Udział chodu w ruchomym przysiadzie. */
    crouchWalkWeight: 0.33,
    /** Fazy klipu biegu próbkowane na wznoszeniu i przy opadaniu (0–1). */
    risePhase: 0.33,
    fallPhase: 0.1,
  },
  /** Kamera FPP (#03). Wstrząs: trauma 0..1, amplituda = trauma² × shakeMax. Czasy w s. */
  camera: {
    keyboardLookPxPerSecond: 850,
    fov: 90,
    /** Bliska płaszczyzna rąk i broni (m), również przy rozszerzonym horyzoncie. */
    viewmodelNearM: 0.03,
    /** Pionowy FOV rąk i broni (stopnie); 0 = bieżący FOV świata (sprint, doskok i celowanie zachowują kadr). */
    viewmodelFov: 0,
    shakeMax: 0.4,
    shakeMaxAngleDeg: 5,
    shakeMaxOffset: 0.06,
    shakeFrequency: 22,
    shakeDamageRef: 40,
    shakeOnHitScale: 0.3,
    sprintFovKick: 6,
    dashFovKick: 12,
    fovLerpRate: 9,
    bobEnabled: 1,
    bobAmount: 0.03,
    bobStride: 2.4,
    landingDipPerSpeed: 0.012,
    landingDipMax: 0.16,
    /** Upadek kamery i wygaszenie obrazu po śmierci. */
    deathFallS: 0.72,
    deathClearanceM: 0.18,
    deathRollDeg: 68,
    deathPitchDeg: -8,
    deathFadeStartS: 0.42,
    deathFadeS: 0.53,
    /** Przewrócenie gracza: wysokość oczu, przechył i tempo upadku oraz wstawania. */
    knockedEyeScale: 0.24,
    knockedRollDeg: 24,
    knockedFallRate: 11,
    knockedRiseRate: 6,
    knockedRiseS: 0.35,
    landingRecoverRate: 9,
    /** Szybkość uginania kamery przy lądowaniu (1/s): dip goni cel zamiast skoku w jednej klatce. */
    landingAttackRate: 45,
    /** Wstrząs przy ciężkim lądowaniu: od prędkości pionowej (m/s), skala traumy i czas (s). */
    landingShakeMinSpeed: 11,
    landingShakeScale: 0.22,
    landingShakeS: 0.25,
    eyeLerpRate: 16,
    /** Wygładzanie skoków wysokości stóp na schodach (1/s) i margines ponad nachylenie rampy (m/krok). */
    stepSmoothRate: 22,
    stepSmoothMinM: 0.05,
    /** Dodatkowe FOV w ślizgu (stopnie) i przechył boczny (stopnie, przy prędkości sprintu / w ślizgu). */
    slideFovKick: 8,
    strafeRollDeg: 1.6,
    slideRollDeg: 2.8,
    rollLerpRate: 14,
  },
  render: {
    /** Skóra Chimery: okaz w kokonie (`skin`) i uwolniony wróg (`feral`). */
    chimera: {
      plainColor: '#c3bdb6',
      roughness: 0.55,
      /** Siła mapy normalnych: żebra, ścięgna, żyły. */
      relief: 1.15,
      /** Stałe doświetlenie mapą koloru (0..1). */
      skinFloor: 0.34,
      feralFloor: 0.2,
      /** Mnożnik czerwonej krawędzi wroga (z daleka przechodzi w czerwoną sylwetkę). */
      rim: 0.5,
    },
    /** Czas rozsuwania drzwi wyjścia po oczyszczeniu pokoju (s). */
    doorSlideS: 0.7,
    stealthCone: {
      opacity: 0.22,
      suspiciousOpacity: 0.44,
      floorOffsetM: 0.035,
    },
    fusionReactor: {
      majorRadiusM: 6,
      plasmaRadiusM: 1.32,
      chamberRadiusM: 1.62,
      chamberHeightM: 4.9,
      foundationRadiusM: 9.2,
      foundationHeightM: 0.8,
      solenoidHeightM: 9.8,
      coilCount: 12,
      coilRadiusM: 2.45,
      coilHeightM: 3.7,
      coilThicknessM: 0.36,
      ringCount: 3,
      ringSpeed: 0.14,
      pulsePeriodS: 2.6,
      pulseDepth: 0.32,
      brightness: 2.1,
      flowSpeed: 0.75,
      tremorHz: 17,
      tremorDepth: 0.035,
      vibrationM: 0.012,
      arcFrequencyHz: 6,
      arcCount: 16,
      arcSegments: 18,
      arcJitterM: 0.45,
      arcDuty: 0.85,
      steamCount: 180,
      steamLifetimeS: 3.6,
      steamRiseM: 2.6,
      steamSizeM: 2.8,
      steamOpacity: 0.34,
      warningHz: 1.2,
      lightIntensity: 85,
      lightRangeM: 24,
      humHz: 48,
      humGain: 0.11,
      humRangeM: 38,
      humFilterHz: 210,
      metalColor: '#1d2432',
      coilColor: '#232b3a',
      amberColor: '#ffae1a',
      whiteColor: '#fff1d6',
      violetColor: '#8a5cff',
      blueColor: '#3d7bff',
      testHallWidthM: 44,
      testHallHeightM: 19,
      testOrbitRadiusM: 20,
      testOrbitHeightM: 12,
      testOrbitSpeed: 0.08,
    },
    /** Wygląd Wzorca, bossa „Wnętrza symulacji” (`src/render/paragonView.ts`). */
    paragon: {
      bodyColor: '#141824',
      rimColor: '#ff3040',
      gridColor: '#e0262b',
      scanColor: '#fff1d6',
      shardOrbitM: 1.3,
      shardSpeed: 0.9,
      hitGlitch: 0.35,
      glitchDecay: 2.5,
      /** Odległość aureoli od nasady głowy, wzdłuż osi głowy. */
      haloAboveHeadM: 0.62,
      /** Tempo (1/s), z jakim aureola dogania głowę, a odłamki biodra. */
      haloFollowRate: 28,
      shardFollowRate: 10,
    },
    /** Wygląd Złomiarza, mecha bossa „Złomowiska” (`src/render/scrapMechView.ts`). */
    scrapMech: {
      armorColor: '#dfe3ea',
      frameColor: '#4a4f59',
      accentColor: '#b8862a',
      eyeColor: '#ffb347',
      hotColor: '#ff9a2e',
      sparkColor: '#ffd89a',
      hipHeightM: 2.05,
      strideM: 2.4,
      /** Serwo obrotu: częstotliwość szarpnięć i prędkość obrotu bryły. */
      servoHz: 2.2,
      servoTurnRadS: 1.4,
      recoilS: 0.35,
      sparkCount: 160,
      /** Losowe zacięcia (iskry + zamrożenie ruchu) co [min, max] s. */
      glitchEveryS: [5, 11] as [number, number],
      freezeS: 0.45,
      /** Snop reflektora na głowie (addytywny stożek). */
      beamOpacity: 0.035,
      hitGlitch: 0.25,
      glitchDecay: 1.6,
    },

    /** Wygląd GOLIATA, mutanta z laboratorium (`src/render/mutantView.ts`). */
    /** Boss5 (Kane): ostrze plazmowe, smugi, teleport, błyskawica, kolce, wyparowanie. */
    kane: {
      bladeColor: '#ff1a1a',
      bladeCoreColor: '#fff0ea',
      bladeLengthM: 1.15,
      bladeRadiusM: 0.022,
      bladeGlowRadiusM: 0.075,
      bladeIgniteS: 0.45,
      bladeLightIntensity: 1.6,
      bladeLightRangeM: 3.5,
      trailSamples: 14,
      trailMinSpeedMps: 5,
      ghostIntervalS: 0.045,
      ghostLifeS: 0.32,
      ghostOpacity: 0.42,
      lightningSegments: 22,
      lightningJitterM: 0.32,
      lightningRefreshS: 0.045,
      sparkCount: 260,
      emberColor: '#ff3a2a',
      vanishDissolveFromS: 1.5,
      animFadeS: 0.12,
      guardRangeM: 9,
    },
    /** Boss6 (Twin): dwie krótkie klingi, smugi, duchy, wir, rozszczepienie i rzucone ostrze. */
    twin: {
      bladeColor: '#ff1a1a',
      bladeCoreColor: '#fff0ea',
      bladeLengthM: 0.75,
      bladeRadiusM: 0.02,
      bladeGlowRadiusM: 0.065,
      bladeIgniteS: 0.4,
      bladeLightIntensity: 0.9,
      bladeLightRangeM: 3,
      trailSamples: 12,
      trailMinSpeedMps: 5,
      ghostIntervalS: 0.04,
      ghostLifeS: 0.3,
      ghostOpacity: 0.4,
      sparkCount: 260,
      emberColor: '#ff3a2a',
      animFadeS: 0.1,
      /** Wyparowanie: ułamek czasu śmierci, od którego sylwetka blednie. */
      vanishDissolveFrac: 0.4,
      /** Wir: dodatkowy obrót modelu (obr/s), pierścień wokół i jego krycie. */
      spinTurnsPerS: 1.6,
      spinRingOpacity: 0.55,
      spinRingHeightM: 0.9,
      /** Połowa po rozszczepieniu: czas materializacji (s), iskry strumienia i błysk. */
      materializeS: 0.4,
      splitStreamSparks: 46,
      splitFlashSize: 0.5,
      /** Rzucone ostrze: długość i grubość klingi dysku, obrót (obr/s) i poświata. */
      thrownBladeLengthM: 0.7,
      thrownBladeWidthM: 0.07,
      thrownBladeTurnsPerS: 9,
      thrownBladeGlowOpacity: 0.35,
    },
    mutant: {
      skinColor: '#b9c79a',
      burntColor: '#8d8078',
      clothColor: '#39405a',
      metalColor: '#78849a',
      rubberColor: '#262b36',
      plateColor: '#9aa4b4',
      toothColor: '#e6dfc4',
      emberColor: '#ff8a1c',
      fireCoreColor: '#ffe2a0',
      serumColor: '#6dff4a',
      dustColor: '#9aa0aa',
      strideM: 4.4,
      /** Tempo dochodzenia do pozy (1/s): cios, bieg, zapowiedź i powrót. */
      strikeRate: 26,
      runRate: 18,
      easeRate: 9,
      heatBase: 0.45,
      heatPerPhase: 0.45,
      emberCount: 90,
      emberPerS: 9,
      dustCount: 120,
    },

    /** Wygląd Infernexa, ognistego wirusa (`src/render/infernexView.ts`). */
    infernex: {
      shellColor: '#b9aed6',
      limbColor: '#3a3050',
      veinColor: '#ff7a1a',
      emberColor: '#ffae1a',
      strikeRate: 24,
      easeRate: 9,
      heatBase: 0.8,
      heatPerPhase: 0.45,
      /** Kroki: próg odsunięcia stopy, czas i wysokość przestawienia. */
      stepM: 1.15,
      stepS: 0.17,
      stepLiftM: 0.7,
      /** Najszybszy obrót kuli w miejscu przed szarżą. */
      revRadS: 26,
      emberCount: 220,
      emberPerS: 40,
    },
    simulation: {
      voidColor: '#03030a',
      glassColor: '#070a18',
      lineColor: '#fff1d6',
      violetColor: '#8a5cff',
      blueColor: '#3d7bff',
      amberColor: '#ffae1a',
      greenColor: '#6dff4a',
      tileHeightM: 0.6,
      tileGapM: 0.05,
      edgeGlow: 1.6,
      ambientWavePeriodS: 5.5,
      ambientWaveSpeedMS: 9,
      rippleSpeedMS: 16,
      rippleLifeS: 1.6,
      rimRingCount: 4,
      rimDropM: 5,
      abyssDepthM: 18,
      ceilingHeightM: 70,
      gridCellM: 4,
      gridFadeM: 320,
      gridBrightness: 0.55,
      skyRotationSpeed: 0.004,
      megastructureCount: 5,
      megastructureDistanceM: 150,
      ringCount: 3,
      ringSpeed: 0.05,
      streamCount: 70,
      streamMinRadiusM: 32,
      streamMaxRadiusM: 120,
      streamSpeed: 0.6,
      monolithCount: 8,
      monolithRadiusM: 31,
      monolithMoveS: 2.6,
      voxelCount: 260,
      voxelRiseMS: 0.7,
      coreHeightM: 24,
      coreRadiusM: 3.2,
      scanSpeedMS: 45,
      scanWidthM: 7,
      scanLifeS: 3.2,
      boundaryRevealM: 6,
      boundaryHeightM: 9,
      glitchDecayS: 0.5,
      phaseBlendS: 2.2,
      derezS: 4,
      /** Boss4: zainfekowana symulacja (wariant `infected`) nadpisuje paletę i otchłań. */
      infected: {
        voidColor: '#0a0306',
        glassColor: '#120709',
        lineColor: '#fff1d6',
        violetColor: '#ff7a1a',
        blueColor: '#8a5cff',
        amberColor: '#ffae1a',
        greenColor: '#fff1d6',
        edgeGlow: 1.25,
        abyssDepthM: 11,
        gridBrightness: 0.25,
        streamCount: 40,
        voxelCount: 420,
        voxelRiseMS: 1.6,
      },
    },
    concrete: '#ffffff',
    asphalt: '#ffffff',
    metal: '#ffffff',
    facade: '#ffffff',
    trim: '#ffffff',
    glass: '#ffffff',
    cable: '#080808',
    paint: '#ffffff',
    lacquer: '#ffffff',
    rust: '#ffffff',
    corrugated: '#ffffff',
    plastic: '#ffffff',
    hivis: '#ffffff',
    rubber: '#080808',
    wood: '#ffffff',
    fabric: '#ffffff',
    machine: '#ffffff',
    paving: '#ffffff',
    plaster: '#ffffff',
    hazard: '#ffffff',
    neon_amber: '#ffae1a',
    neon_green: '#6dff4a',
    neon_violet: '#8a5cff',
    neon_blue: '#3d7bff',
    neon_white: '#fff1d6',
    light_white: '#fff1d6',
    hemiSky: '#ffffff',
    hemiGround: '#ffffff',
    keyColor: '#ffffff',
    citySurfaceDetail: 0,
    /** Motyw: udział cienia otoczenia (`ao`), 0..1, i kształtowanie światła (`surfaceLight`), 0 = wyłączone. */
    aoScale: 1,
    surfaceShaping: 1,
    /** Relief z jasności tekstur miejskich (0 = płasko) i okres pasów ostrzegawczych [m]. */
    cityBumpStrength: 0,
    cityHazardPeriod: 0.3,
    enemyRimStrength: 0,
    enemyRimPower: 2.5,
    reflectionStrength: 0,
    reflectionDistortion: 0.008,
    reflectionPuddles: 1,
    reflectionFloorTolerance: 0.08,
    skyFlash: 0,
    heightFogDensity: 0,
    heightFogFalloff: 0.6,
    panoramaKind: 'city',
    panoramaEnabled: 0,
    panoramaDensity: 0.65,
    panoramaHeight: 32,
    panoramaWindowWarm: '#fff1d6',
    panoramaWindowCool: '#3d7bff',
    world: '#ffffff',
    enemy: '#e0262b',
    enemyGlow: '#ff5050',
    interactive: '#080808',
    /** Płyty pancerza Helixy Dynamics (sterylna, brudna biel). */
    helixShell: '#e2dfd8',
    player: '#00e5ff',
    power: '#ff2bd6',
    outline: 1,
    outlineThickness: 1,
    outlineDepthThreshold: 0.025,
    outlineNormalThreshold: 0.2,
    outlineColor: '#30343b',
    /**
     * Kontur z odległością (m od kamery): od outlineFadeNear do outlineFadeFar linie wewnątrz
     * bryły (krawędzie normalnych) słabną do outlineFarNormal (0 = znikają, 1 = bez zmian),
     * a obrys sylwetki (krawędź głębi) w ułamku outlineFarOuter rysuje się tylko po stronie tła.
     * Dzięki temu dalecy wrogowie zostają czerwonymi bryłami z cienkim obrysem.
     */
    outlineFadeNear: 6,
    outlineFadeFar: 16,
    outlineFarNormal: 0,
    outlineFarOuter: 1,
    /**
     * Górna granica poprawki głębi na płaszczyznę (ułamek głębi środka): posadzka widziana pod
     * małym kątem nie dostaje konturu od samego nachylenia. Przewidywany skok większy niż ta
     * wartość jest ucinany, więc prawdziwe krawędzie dalej wychodzą z pełną siłą.
     */
    outlinePlaneDeltaLimit: 0.5,
    /**
     * Styl komiksowy (próbki kierunku „Borderlands”, 0 = wyłączone, wygląd bez zmian):
     * inkNearScale ogranicza perspektywiczne pogrubienie konturu blisko kamery,
     * celBands > 0 dzieli jasność na pasma (celStrength = siła), hatchStrength przyciemnia
     * kreskowaniem w cieniach (poniżej hatchThreshold, odstęp linii hatchSpacing px),
     * paintStrength dokłada plamistą fakturę farby. Mocno nasycone piksele (wrogowie, neony,
     * efekty) są pomijane przez cel/kreski: czytelność walki ponad styl.
     */
    inkNearScale: 1,
    /** Promień dylatacji w px przy inkRefDistanceM (0 = zwykły kontur). */
    inkWidth: 0,
    inkRefDistanceM: 4,
    inkMinScale: 0.25,
    /** Poniżej tego promienia zostaje tylko maska 1 px. */
    inkDilationMinPx: 0.5,
    inkFadeNearM: 45,
    inkFadeFarM: 80,
    /** Detale normalnych: cieńsze i wygaszane wcześniej niż sylwetka. */
    inkNormalScale: 0.55,
    inkNormalFadeNearM: 8,
    inkNormalFadeFarM: 24,
    /** Dotychczasowy tusz FPP, niezależny od perspektywicznego tuszu świata. */
    inkViewmodelWidth: 2.2,
    inkViewmodelMaxRadiusPx: 1.2,
    celBands: 0,
    celStrength: 0,
    /**
     * 1 = cień przechodzi w światło płynnie między jasnością celSoftLow i celSoftHigh (plamy lamp na ścianach
     * bez twardego, poszarpanego brzegu), 0 = dawny skok pasma (kryjówka).
     */
    celSoftness: 0,
    celSoftLow: 0.16,
    celSoftHigh: 0.46,
    hatchStrength: 0,
    hatchThreshold: 0.22,
    hatchSpacing: 5,
    paintStrength: 0,
    hemiIntensity: 0.6,
    keyIntensity: 2.4,
    /** Przełączniki jakości: 0 pomija pass (słaby sprzęt). */
    bloom: 1,
    postFx: 1,
    /** Bloom selektywny: tylko materiały emisyjne (neony). Promień mnoży odstęp próbek rozmycia. */
    bloomStrength: 0.6,
    bloomRadius: 1.2,
    /** Tło i mgła (liczone w kompozycji). skyGradient/fogStrength = 0 wyłączają efekt. */
    skyGradient: 1,
    skyTop: '#ffffff',
    skyHorizon: '#e3e7ea',
    skyGradientHeight: 0.5,
    fogStrength: 0.85,
    fogColor: '#eef1f3',
    fogNear: 14,
    fogFar: 80,
    /** Siatka płytek podłogi w shaderze materiału świata (m, kontrast 0..1, grubość w px). */
    gridSize: 2,
    gridContrast: 0.1,
    gridLineWidth: 1,
    /** Kompozycja końcowa (postFx). Czasy w s czasu rzeczywistego. */
    vignetteStrength: 0.2,
    vignetteRadius: 0.55,
    vignetteSoftness: 0.6,
    damagePulseS: 0.4,
    damagePulseMin: 0.35,
    damagePulseHpGain: 2,
    damageAberration: 0.018,
    damageTint: 0.5,
    damageTintColor: '#ff1a2a',
    focusTint: 0.14,
    focusTintColor: '#ff2bd6',
    focusDesaturate: 0.3,
    focusFadeInS: 0.15,
    focusFadeOutS: 0.35,
  },
  /** Kontroler FPP (#02). Prędkości m/s, przyspieszenia m/s², czasy ms. */
  player: {
    /** Najcięższy przedmiot (kg), który gracz przesuwa, wchodząc w niego. */
    pushMassKg: 75,
    staminaRegenDelayS: 0.8,
    sprintStaminaPerS: 20,
    dashStaminaCost: 30,
    doubleJumpStaminaCost: 25,
    sprintMinStamina: 15,
    /** Powrót gracza, który spadł pod mapę: głębokość, próbkowanie i pamięć miejsc (`src/world/footing.ts`). */
    footing: {
      voidM: 4,
      checkS: 0.25,
      apartM: 1,
      toleranceM: 0.15,
      remembered: 40,
      /** Drugi upadek w tym czasie po powrocie cofa o `stepBack` miejsc. */
      againS: 5,
      stepBack: 8,
    },
    /** Pomija mikrokorekty kontaktu Rapiera przy rozliczaniu sprintu (metry/krok). */
    sprintMovementEpsilonM: 0.001,
    walkSpeed: 7,
    sprintSpeed: 11,
    groundAccel: 90,
    airAccel: 30,
    groundFriction: 12,
    jumpVelocity: 8,
    doubleJumpVelocity: 7.5,
    coyoteTimeMs: 100,
    jumpBufferMs: 120,
    /** Bufor wciśnięcia ślizgu w powietrzu tuż przed lądowaniem (ms). */
    slideBufferMs: 140,
    /** Bufor wciśnięcia dashu tuż przed końcem odnowienia (ms). */
    dashBufferMs: 100,
    /** 1 = pęd ponad prędkość docelową w powietrzu nie jest hamowany przy trzymaniu kierunku lotu. */
    airPreserveMomentum: 1,
    /** Łagodne tłumienie nadmiarowego pędu w locie (1/s). */
    airDrag: 0.4,
    capsuleHeight: 1.8,
    capsuleRadius: 0.35,
    eyeHeight: 1.65,
    /** Przewrócenie: tarcie na ziemi i w locie (1/s), najwcześniejszy zryw, odporność po wstaniu. */
    knockedDrag: 4.5,
    knockedAirDrag: 0.6,
    knockedDashAfterS: 0.55,
    knockedImmuneS: 1.2,
    stepHeight: 0.35,
    maxSlopeDeg: 45,
    /** Kontakt ucina skok dopiero, gdy normalna patrzy w dół mocniej niż tyle (0,5 = 30° od pionu). */
    ceilingNormalMinY: 0.5,
    lookSensitivity: 0.0022,
    maxPitchDeg: 89,
    controllerOffset: 0.02,
    stepMinWidth: 0.2,
    snapToGroundDistance: 0.3,
    groundStickSpeed: 2,
    /** Dash (#04): dystans w m w czasie dashDurationS, odnowienie przez stat dashCooldown. */
    dashDistance: 6,
    dashDurationS: 0.18,
    dashCooldownS: 1.2,
    dashExitSpeed: 9,
    dashInvulnerable: 0,
    /** Slide (#04): crouch przy prędkości ≥ slideMinSpeed na ziemi. */
    slideMinSpeed: 9,
    slideBoost: 2.5,
    slideMaxSpeed: 15,
    slideFriction: 1.4,
    slideSteer: 6,
    slideEndSpeed: 4,
    slideMaxS: 1.1,
    slideCapsuleHeight: 1.0,
    /** Napęd ślizgu przez nachylenie (mnożnik |g|·nachylenie; 0 = wyłączony), minimalne nachylenie (sin) i maks. czas zjazdu (s). */
    slideSlopeAccelScale: 0.85,
    slideDownhillMinSlope: 0.12,
    /** Wysokość startu promienia sondującego nachylenie podłoża nad stopami (m). */
    groundProbeUpM: 0.2,
    slideDownhillMaxS: 3,
    /** 1 = po zderzeniu ze ścianą obcinamy składową prędkości poziomej skierowaną w ścianę. */
    wallVelocityProjection: 1,
    /** Ruch poziomy poniżej tego ułamka zamierzonego uznajemy za zablokowany; ściana = |normal.y| poniżej wallNormalMaxY. */
    wallBlockedFrac: 0.9,
    wallNormalMaxY: 0.3,
    /**
     * Krzywa grawitacji skoku (1 = bez zmian). Zalecane z audytu: apex 0.8, fall 1.18, jumpCut 1.5;
     * domyślnie tylko apex, bo reszta skraca zasięg skoków i zmienia projekt poziomów.
     */
    apexSpeedThreshold: 1.8,
    apexGravityMult: 0.8,
    fallGravityMult: 1,
    jumpCutGravityMult: 1,
    crouchSpeed: 3.5,
    /**
     * Celowanie (ADS, PPM z bronią palną): czas wejścia i wyjścia (s), FOV jako ułamek bazowego
     * (90° → ~65°; broń może mieć własne `aimFovScale`), mnożniki czułości myszy, prędkości ruchu,
     * rozrzutu i odrzutu broni w widoku. Sprint w celowaniu niedostępny.
     */
    aim: {
      inS: 0.18,
      outS: 0.15,
      fovScale: 0.72,
      /** Czułość myszy w ADS z `aimMagnification`: 1 / powiększenie^wykładnik (gdy moduł nie ustawia własnej). */
      magnificationSensitivityExp: 0.8,
      /** Winieta wokół okularu lunety: od tego powiększenia, siła (0–1) i próg wejścia (`aim`). */
      scopeVignette: {
        minMagnification: 4,
        opacity: 0.94,
        innerRadius: 0.62,
        softness: 0.3,
        fadeFrom: 0.45,
      },
      sensitivity: 0.7,
      moveSpeed: 0.6,
      spread: 0.4,
      recoil: 0.7,
      swayScale: 0,
      bobScale: 0,
      ironEyeReliefM: 0.35,
      opticMinEyeZ: 0.24,
      ironGeometry: {
        widthScale: 0.24,
        notchScale: 0.38,
        postScale: 0.2,
        depthScale: 0.29,
        postClearanceM: 0.0005,
        color: '#313d50',
      },
    },
  },
  /** Ostrze plazmowe (#07). Fazy ciosu w s; obrażenia i zasięg w src/data/blades/plasmaBlade.json. */
  melee: {
    executeStyles: {
      pierce: { contactS: 0.07, holdS: 0.14, durationS: 0.46 },
      cleave: { contactS: 0.06, holdS: 0.05, durationS: 0.36 },
      behead: { contactS: 0.07, holdS: 0.05, durationS: 0.38 },
      plunge: { contactS: 0.11, holdS: 0.16, durationS: 0.54 },
      rip: { contactS: 0.07, holdS: 0.06, durationS: 0.38 },
      scissors: { contactS: 0.08, holdS: 0.1, durationS: 0.42 },
      whirl: { contactS: 0.08, holdS: 0.18, durationS: 0.52 },
    },
    executePushM: 0.1,
    executePitchDeg: 2.5,
    executeRollDeg: 1.7,
    executeTurnDeg: 25,
    executeReplayS: 1.6,
    executeHpFrac: 0.25,
    executeHpFracElite: 0.15,
    executeRangeM: 2.8,
    executeArcDeg: 50,
    executeKnockback: 10,
    executeActiveS: 0.1,
    executeRecoveryS: 0.16,
    executeHitstopMs: 110,
    executeSlowmoScale: 0.35,
    executeSlowmoS: 0.3,
    executeShake: 0.6,
    executeInvulnS: 0.4,
    executeMarkerPulseHz: 3,
    attackSpeedMin: 0.5,
    attackSpeedMax: 2,
    lightWindupS: 0.05,
    lightActiveS: 0.1,
    lightRecoveryS: 0.16,
    comboWindowS: 0.3,
    attackBufferMs: 120,
    heavyHoldS: 0.22,
    heavyChargeS: 0.6,
    heavyWindupS: 0.04,
    heavyActiveS: 0.12,
    heavyRecoveryS: 0.38,
    guardBreakLockS: 0.8,
    /** Wstrząs kamery przy rozbiciu gardy: siła i czas [s]. */
    guardBreakShake: 0.5,
    guardBreakShakeS: 0.3,
    dashCutGraceS: 0.1,
    dashCutHeightM: 1.2,
    throwSpinRadS: 28,
    throwLengthM: 1.1,
    throwThicknessM: 0.04,
    /** Parowanie (#10): blok rozpoczęty najwyżej tyle ms przed trafieniem pocisku odbija go. */
    parryWindowMs: 150,
    parryArcDeg: 160,
    parryHitstopMs: 60,
    parryShake: 0.3,
    parryShakeS: 0.2,
    /** Parowanie ciosów wręcz: blok rozpoczęty najwyżej tyle ms przed trafieniem neguje cios (nie dotyczy #heavy). */
    meleeParryWindowMs: 200,
    /** Ogłuszenie i odrzut wroga, którego cios został sparowany. */
    meleeParryStunS: 0.9,
    meleeParryKnockback: 4,
    /** Iskra parowania wręcz: odległość od oczu w stronę atakującego i przesunięcie w pionie względem oczu [m] (ujemne = niżej). */
    meleeParrySparkM: 0.8,
    meleeParrySparkOffsetYM: -0.35,
    /** Idealne parowanie: blok wciśnięty najwyżej tyle ms przed trafieniem; mocniejsze ogłuszenie, odbicie i zwolnienie czasu. */
    perfectParryMs: 75,
    perfectParryStunMult: 1.4,
    perfectParryDamageMult: 1.5,
    perfectParrySlowmoScale: 0.35,
    perfectParrySlowmoS: 0.14,
    /** Po udanym parowaniu garda odbija jeszcze przez tyle ms, więc jedna reakcja wystarcza na serię. */
    parryChainMs: 140,
    /** Klepanie gardy: blok podniesiony tyle s po krótkim, pustym bloku ma węższe okno. */
    parrySpamS: 0.35,
    parrySpamWindowScale: 0.5,
    /** Kontra: pierwszy lekki cios w tym czasie po sparowaniu ciosu wręcz; mocniejszy, dłuższy i przebija blok. */
    riposteWindowS: 0.9,
    riposteDamageMult: 1.6,
    riposteReachM: 0.5,
    /** Od tej części odnowienia ciężkiego ciosu można już podnieść gardę (0–1). */
    heavyBlockCancel: 0.4,
    parrySpeedMult: 1.8,
    parryDamageMult: 2,
    /** Samonaprowadzany odbity pocisk celuje w tors: ułamek wysokości stopy–środek ciała dodany nad środek. */
    returnAimLift: 0.35,
  },
  /** Rezonans i energia (#11). Dane mocy w src/data/powers/*.json. */
  powers: {
    grabClearanceM: 0.02,
    energyRegenDelayS: 2,
    meleeKillEnergy: 15,
    parryEnergy: 10,
    energyEventIntervalS: 0.1,
    pushHitstopMs: 40,
    pushShake: 0.35,
    barrierFlashS: 0.12,
    /** Luz między kapsułą a ścianą przy teleportach (m). */
    teleportSkinM: 0.05,
    /** Wstrząs przy wybuchach spelli i krótki przy rzuceniu. */
    burstShake: 0.4,
    burstShakeS: 0.3,
    castShake: 0.12,
    castShakeS: 0.14,
    burstHitstopMs: 35,
    /** Wybuch spella słabnie do tego ułamka na brzegu promienia. */
    burstEdgeScale: 0.6,
    /** Prąd czasowy: próbkowanie śladu, czas przelotu i skok uznany za obcy teleport. */
    rewindSampleS: 0.1,
    rewindTravelS: 0.34,
    rewindBreakM: 12,
    /** Skok fazowy: krok sprawdzania, wysokość przeszkody do przeskoczenia, spadek i minimum. */
    phaseSweepM: 0.2,
    phaseHopM: 1.2,
    phaseHopStepM: 0.3,
    phaseMaxDropM: 6,
    phaseMinM: 1,
    /** Przywołańcy: wejście i wyjście przez szczelinę, wysokość piersi, stopień, utknięcie. */
    summonEnterS: 0.4,
    summonExitS: 0.45,
    summonChestM: 0.7,
    summonStepM: 0.6,
    summonDropM: 8,
    summonFallMps: 14,
    summonStuckS: 0.8,
    summonStuckM: 0.35,
    summonTurnRadS: 14,
    summonFollowM: 2.6,
    summonRetargetS: 0.2,
    summonHitReachM: 2.4,
    /** Ułamek obrażeń przywołańców zadawany bossom: seria szarż nie kasuje walki. */
    summonBossScale: 0.5,
    /** Najdłuższe oczekiwanie wilka przed skokiem (napięcie mięśni). */
    wolfCrouchS: 0.12,
    wolfRecoverS: 0.22,
    wolfLeapHeightM: 0.55,
    /** Kwantowi pomocnicy: rozstaw szczelin i czas ciosu. */
    quantumSpreadM: 1.5,
    quantumStrikeS: 0.16,
    /** Udział bossa w Więzi i studni. */
    bossShareScale: 0.4,
  },
  /** Nieskończona strefa. Skład fal w src/data/modes/endless.json. */
  endless: {
    firstBreakS: 2,
    breakS: 3,
    spawnIntervalS: 0.7,
  },
  /** Metro (run16): rozkład wspólny dla torów, drzwi i potrącenia. */
  metro: {
    /** Odstęp między zatrzymaniami na jednym torze. */
    cycleS: 60,
    /** Postój od zatrzymania do ruszenia, razem z ruchem drzwi. */
    dwellS: 15,
    /** Czas hamowania od wyjazdu z ukrycia oraz rozpędzania do ukrycia. */
    travelS: 8,
    doorDelayS: 0.5,
    doorMoveS: 1.1,
    doorPassFraction: 0.7,
    /** Sygnał zamykania drzwi przed odjazdem. */
    closeWarnS: 3.5,
    /** Wolniejszy skład nie rani. */
    hitSpeedMps: 1.2,
    playerDamage: 60,
    enemyDamage: 9999,
    enemyMarginM: 1.75,
    playerGrazeFraction: 0.3,
    /** Stopy niżej o tyle od peronu oznaczają torowisko. */
    trackLevelM: 0.4,
    /** Odsunięcie od boku wagonu po wyrzuceniu na peron. */
    platformReturnM: 1.1,
    shakeRangeM: 16,
    shakeIntensity: 0.1,
    shakeS: 1.6,
  },
  /** Elementy interaktywne pokoju (docs/systems/mechanisms.md). */
  mechanisms: {
    /** Zasięg ręki i bryła celowania przełącznika. */
    reachM: 2.6,
    focusSizeM: 0.55,
    focusPaddingM: 0.12,
    /** Tyle przed płytką kończy się sprawdzanie, czy ściana nie zasłania przełącznika. */
    switchClearM: 0.05,
    /** Zapowiedź groźnego skutku i domyślne odnowienie. */
    warnS: 0.9,
    cooldownS: 12,
    targetHealth: 20,
    /** Drzwi i platformy: prędkość, zapas na stopy pasażera i odstęp, w którym bryła staje przed postacią. */
    moveSpeedMps: 1.8,
    moverSlackM: 0.12,
    moverClearM: 0.1,
    /** Spadający ładunek. */
    dropDamage: 220,
    dropMarginM: 1.2,
    dropEdgeFraction: 0.35,
    dropShockHeightM: 1.5,
    dropKnockback: 14,
    dropShake: 0.35,
    dropShakeS: 0.45,
    ejectGapM: 0.15,
    /** Obrażenia gracza od własnych mechanizmów względem wrogów. */
    playerDamageFraction: 0.25,
    blastRadiusM: 4.5,
    blastDamage: 90,
    blastMinFraction: 0.35,
    blastKnockback: 13,
    /** Zgaszone światła: tyle wrogowie w środku stoją zdezorientowani. */
    darkStunS: 2.5,
    darkStunCooldownS: 25,
    zoneS: 5,
    zoneTickS: 0.5,
    zones: {
      steam: { damage: 9, status: 'slowed', statusS: 1.2 },
      electric: { damage: 10, status: 'overload', statusS: 2 },
      fire: { damage: 8, status: 'burning', statusS: 2 },
      frost: { damage: 4, status: 'slowed', statusS: 2.5 },
    },
    supplyHeal: 30,
    supplyEnergy: 40,
    /** Powtórzenie dźwięku z `loop` (szafa grająca). */
    cueLoopS: 2.4,
    /** Tylko wygląd: pule cząstek, emisja, gaszenie lamp. */
    view: {
      steamMax: 320,
      steamOpacity: 0.22,
      steamLifeS: 1.5,
      sparkMax: 140,
      sparkLifeS: 0.45,
      flameMax: 90,
      flameLifeS: 0.7,
      dustMax: 24,
      dustOpacity: 0.5,
      dustLifeS: 1.4,
      emitPerM2S: 4,
      emitMaxPerS: 190,
      vapourScale: 1.35,
      /** Łuki wyładowania w strefie prądu. */
      arcPerM2: 0.12,
      arcMax: 26,
      arcPeriodS: 0.08,
      arcLengthM: 2.6,
      arcRiseM: 1.1,
      arcWidthM: 0.028,
      impactPuffs: 14,
      lightFadePerS: 5,
      /** Własny blask płyt przełączników: elementy interaktywne są jasne także w cieniu. */
      plateGlow: 0.07,
    },
  },
  /** Arena z falami (#16). Skład fal w src/data/waves/arena.json. */
  elevator: {
    elevatorSpeedMps: 2.5,
    elevatorAccelMps2: 3.5,
    elevatorDoorOpenS: 0.55,
    elevatorDoorDwellS: 2.5,
    /** Od tego rozsunięcia (0..1) drzwi przestają blokować przejście. */
    elevatorDoorPassFraction: 0.7,
    elevatorPanelReachM: 1.6,
    maxEnemies: 2,
    waitTimeoutS: 12,
    landingOffsetM: 0.85,
    boardingToleranceM: 0.24,
    navCellM: 0.5,
    navWalkMps: 3,
  },
  arena: {
    maxEnemies: 30,
    /**
     * Statyka i instancje areny dzielone są przestrzennie dopiero, gdy suma trójkątów jednego materiału/modelu
     * przekracza ten budżet na wywołanie rysowania (0 = stała siatka batchCellM). Mniejsza wartość to lepszy
     * culling, większa to mniej wywołań rysowania.
     */
    batchTriangleBudget: 60000,
    /**
     * Grupa instancji modelu (jeden węzeł × materiał) o łącznej liczbie trójkątów nie większej niż ta wartość
     * jest scalana ze statyką zamiast rysowana jako InstancedMesh (mniej wywołań kosztem kopii wierzchołków).
     */
    instanceMergeTriangles: 30000,
    /** Promień (komórki siatki), w którym nawigacja szuka najbliższej przejezdnej komórki dla startu/celu poza siatką. */
    navFallbackCells: 2,
    /** Promień (komórki siatki), w którym latający szuka podłogi pod sobą: nad meblem albo szybem nie ma komórki. */
    flierCells: 5,
    /** Latający bliżej niż tyle od środka własnej komórki leci już do następnej. */
    flierPassM: 0.9,
    /** Krawędź siatki z progiem wyższym niż to (bok schodów) znika, gdy łagodny objazd ma najwyżej `navSteepDetour` komórek. */
    navWheelStepM: 0.27,
    navSteepDetour: 24,
    /** Odsunięcie próbnego punktu od środka zablokowanej komórki nawigacji (ułamek boku). */
    navNudgeCells: 0.4,
    /** Największy bok komórki wnętrza (map runu); większe siatki wielkich aren działają po staremu. */
    navFineCellM: 0.5,
    /** Najwyższa krawędź (dywan, blacha, próg), której nawigacja nie uznaje za przeszkodę; poniżej `enemies.stepHeight`. */
    navIgnoredLedgeM: 0.2,
    waveSpawnMaxDistanceM: 22,
    waveSpawnSightHeightM: 1.5,
  },
  /** Dźwięki (#14). Przepisy i reguły w src/data/audio/sfx.json. */
  audio: {
    maxVoices: 24,
    /** Mnożnik głośności nagranych próbek względem `volume` z sfx.json (synteza ma 1). */
    sampleGain: 0.6,
    /** Ile plików efektów pobiera się naraz (reszta czeka, żeby nie blokować wczytywania mapy). */
    sampleParallel: 6,
    /** Nagrane pętle: margines pliku z obu stron, najdłuższe czekanie przy wczytywaniu, przejście z syntezy (s). */
    loopMarginS: 0.1,
    loopWaitS: 1.5,
    loopFadeS: 1.2,
    /** Ile zdekodowanych utworów muzyki trzymać w pamięci (90 s ≈ 33 MB). */
    musicKeep: 3,
    /** Po tylu sekundach w jednym stanie wchodzi następny wariant utworu, przenikając się tak długo (s). */
    musicRotateS: 170,
    musicRotateFadeS: 5,
    /** Muzyka zza ściany: filtr dolnoprzepustowy od openHz do closedHz. */
    musicMuffle: { openHz: 18000, closedHz: 260, smoothS: 0.25 },
    /** Kroki gracza: odstęp (m) = strideBaseM + strideSpeedS × prędkość; głośność = prędkość / refSpeed, od minLevel do maxLevel. */
    footstep: {
      minSpeed: 1.2,
      strideBaseM: 1.05,
      strideSpeedS: 0.18,
      refSpeed: 7,
      minLevel: 0.35,
      maxLevel: 1.2,
    },
    /** Buczenie ostrza w ręku: głośność, przejścia (s) i zryw przy cięciu. */
    bladeHum: {
      gain: 1,
      fadeS: 0.12,
      swingGain: 2,
      swingRate: 1.35,
      swingS: 0.28,
    },
    /** Silniki najbliższych dronów: zasięg, głośność, ile naraz. */
    droneHum: { gain: 1, radiusM: 26, max: 3 },
    masterGain: 0.7,
    deathCutoffHz: 580,
    deathFilterS: 0.16,
    refDistance: 4,
    maxPan: 0.8,
    ambienceMaxActive: 10,
    ambienceGain: 0.32,
    /** Poziom muzyki względem efektów (S7-02); mnoży masterGain × masterVolume × musicVolume. */
    musicGain: 0.35,
    radioDuck: 0.55,
    radioDuckAttackS: 0.25,
    radioDuckReleaseS: 0.6,
    ambienceScreenClusterM: 4,
    ambienceLoopS: 12,
    ambienceLfoHz: 0.18,
    ambienceLfoDepth: 0.25,
    ambienceLfoRateMin: 0.7,
    ambienceLfoRateMax: 1.3,
    ambienceFilterQ: 0.7,
    ambiencePulseDecay: 6,
    ambienceNoiseFloorGain: 0.16,
    ambienceFireBodyHz: 250,
    ambienceFireBodyGain: 0.45,
    ambienceFireNoiseFloorGain: 0.02,
    ambienceFireCrackleRate: 9,
    ambienceFireCrackleS: 0.018,
    ambienceFireCrackleGain: 0.8,
    ambienceDripMinS: 0.7,
    ambienceDripMaxS: 2.8,
    ambienceDripHz: 1600,
    ambienceDripDecayS: 0.045,
    ambienceRadioToneHz: 720,
    ambienceRadioToneRate: 1.3,
    ambienceRadioToneS: 0.16,
    ambienceRadioToneGain: 0.18,
    ambiencePurrPulseHz: 25,
    ambiencePurrDepth: 0.85,
    /** Stukot klawiatur: serie uderzeń, przerwy (s), barwa klawisza i spacji. */
    ambienceKeys: {
      burstMin: 4,
      burstMax: 15,
      gapMinS: 0.07,
      gapMaxS: 0.17,
      pauseMinS: 0.25,
      pauseMaxS: 1.3,
      clickS: 0.022,
      softest: 0.45,
      spaceChance: 0.16,
      keyHz: 1900,
      spaceHz: 620,
      noiseGain: 0.5,
      toneGain: 0.25,
    },
    /** Chrapanie: wdech, przerwa, wydech, odpoczynek (s) i terkot (Hz); czasem dłuższe wstrzymanie. */
    ambienceSnore: {
      inhaleS: 1.15,
      gapS: 0.3,
      exhaleS: 1.3,
      restS: 0.55,
      holdS: 1.9,
      holdChance: 0.18,
      rattleHz: 27,
      drift: 0.12,
      softest: 0.65,
      exhaleGain: 0.22,
    },
    /** Dźwięki Kamiennej Dolnej (`stationSounds.ts`): głosy, druk, młotek i pogłos sklepienia. */
    ambienceStation: {
      peak: 0.85,
      softest: 0.35,
      pitchDrift: 0.12,
      voices: 11,
      pitchMinHz: 92,
      pitchMaxHz: 235,
      partials: 9,
      partialFloor: 0.05,
      formant1MinHz: 320,
      formant1MaxHz: 780,
      formant2MinHz: 950,
      formant2MaxHz: 1900,
      formantWidthHz: 170,
      formant2Gain: 0.7,
      syllablesMin: 3,
      syllablesMax: 11,
      syllableMinS: 0.08,
      syllableMaxS: 0.23,
      syllableStep: 0.88,
      pauseMinS: 0.35,
      pauseMaxS: 1.9,
      pressTurnS: 0.48,
      pressLowHz: 150,
      pressHighHz: 410,
      pressSecondAt: 0.42,
      pressSecondGain: 0.55,
      pressKnockS: 0.09,
      pressDecayS: 0.018,
      pressRattle: 0.5,
      pressPaperShare: 0.5,
      pressPaperGain: 0.12,
      hammerHz: 640,
      hammerMin: 2,
      hammerMax: 6,
      hammerGapS: 0.42,
      hammerRingS: 0.9,
      hammerDecayS: 0.22,
      hammerPauseMinS: 1.6,
      hammerPauseMaxS: 4.2,
      /** [stosunek częstotliwości, głośność] składowych blachy. */
      hammerPartials: [
        [1, 1],
        [2.76, 0.6],
        [5.4, 0.28],
      ],
      /** [opóźnienie s, siła] kolejnych odbić od sklepienia. */
      echoes: [
        [0.083, 0.34],
        [0.149, 0.28],
        [0.263, 0.2],
      ],
      /** Ułamek głośności gwaru i musztry przy najmniejszym stanie osobowym. */
      quietShare: 0.4,
      fullAtPeople: 400,
    },
    ambienceBeepPeriodS: 1.1,
    ambienceBeepJitterS: 0.06,
    ambienceBeepDurationS: 0.08,
    ambienceResonanceCents: 14,
    /** Globalny mnożnik głośności deszczu (wszystkie pogody i kryjówka); 0,3 ≈ −10 dB. */
    ambienceRainScale: 0.3,
    ambienceProfiles: {
      hum: { radiusM: 15, gain: 0.21, filterHz: 220, toneHz: 100 },
      beep: { radiusM: 14, gain: 0.45, filterHz: 2200, toneHz: 960 },
      resonance: { radiusM: 24, gain: 0.35, filterHz: 600, toneHz: 110 },
      rain: { radiusM: 100, gain: 0.6, filterHz: 2400, toneHz: 0 },
      wind: { radiusM: 100, gain: 0.45, filterHz: 380, toneHz: 0 },
      purr: { radiusM: 3, gain: 0.2, filterHz: 160, toneHz: 0 },
      fire: { radiusM: 10, gain: 0.65, filterHz: 550, toneHz: 0 },
      generator: { radiusM: 13, gain: 0.32, filterHz: 190, toneHz: 52 },
      drip: { radiusM: 9, gain: 0.8, filterHz: 3000, toneHz: 0 },
      steam: { radiusM: 9, gain: 0.22, filterHz: 1600, toneHz: 0 },
      screens: { radiusM: 7, gain: 0.1, filterHz: 550, toneHz: 110 },
      crowd: { radiusM: 24, gain: 0.7, filterHz: 550, toneHz: 0 },
      radio: { radiusM: 8, gain: 0.3, filterHz: 1100, toneHz: 0 },
      cooking: { radiusM: 9, gain: 0.25, filterHz: 2400, toneHz: 0 },
      water: { radiusM: 14, gain: 0.3, filterHz: 700, toneHz: 0 },
      rumble: { radiusM: 22, gain: 0.5, filterHz: 140, toneHz: 36 },
      concert: { radiusM: 20, gain: 1.6, filterHz: 5200, toneHz: 0 },
      keys: { radiusM: 9, gain: 0.3, filterHz: 4200, toneHz: 0 },
      snore: { radiusM: 6, gain: 0.32, filterHz: 420, toneHz: 0 },
      murmur: { radiusM: 26, gain: 0.9, filterHz: 1900, toneHz: 0 },
      press: { radiusM: 12, gain: 0.5, filterHz: 2600, toneHz: 0 },
      hammer: { radiusM: 20, gain: 0.28, filterHz: 3600, toneHz: 0 },
    },
    /** Przejazd pociągu w portalu E: szczytowa głośność źródła `rumble` (obwiednia sin², czas z zdarzenia). */
    portalTrainGain: 0.9,
    /** Czas przejazdu, gdy zdarzenie nie podaje długości (s). */
    portalTrainDefaultS: 7,
    ambienceCrowdBands: {
      lowHz: 350,
      midHz: 850,
      highHz: 1700,
      q: 2,
      gain: 0.45,
    },
  },
  physics: {
    bulletBlockerMinThicknessM: 0.03,
    gravity: -20,
    maxDynamicBodies: 300,
    /** Twardy limit jednoczesnych ciał dynamicznych rekwizytów (poza maxDynamicBodies, który liczy wszystkie ciała świata). */
    maxPropBodies: 24,
    /** Rekwizyt wolniejszy niż to (m/s) przez propSleepDelayS jest usypiany. */
    propSleepLinvel: 0.15,
    propSleepDelayS: 0.6,
  },
  /** Zniszczalne skrzynie `crate` / `crate_small` (src/world/propPhysics.ts). */
  props: {
    crateHealth: 35,
    smallCrateHealth: 15,
    smallCrateMassKg: 15,
    propDamping: 2.5,
    propFriction: 0.8,
    propRestitution: 0.05,
    crateDebrisCount: 20,
    smallCrateDebrisCount: 12,
    debrisStrength: 5,
    debrisSize: 0.14,
    /** Impuls (N·s) = (knockback + hitMinKnockback) · hitImpulseScale, w stronę trafienia, z lekkim wzniesieniem. */
    hitImpulseScale: 12,
    hitMinKnockback: 4,
    hitLift: 0.3,
    /** Dynamiczna jest tylko mała skrzynia dalej niż doorClearM + maxDriftM od drzwi; reszta zostaje nieruchoma (zniszczalna). */
    doorClearM: 4,
    /** Maks. odległość od miejsca startu; dalej ciało jest zamrażane, żeby nie zablokować przejścia. */
    maxDriftM: 2.5,
    /** Skrzynia/dekoracja spadająca głębiej niż to pod miejsce startu jest zamrażana/zwalniana (m). */
    fallLimitM: 20,
    /** Wywracalne dekoracje (pachołki, worki): kształt i masa, zasięg dashu/wybuchu, impuls (m/s), wzniesienie. */
    scatter: {
      city_traffic_cone: { radiusM: 0.18, heightM: 0.7, massKg: 2 },
      city_trash_bags: { radiusM: 0.35, heightM: 0.5, massKg: 5 },
    },
    scatterRadiusM: 2.2,
    scatterImpulse: 5.5,
    scatterPushImpulseScale: 0.4,
    scatterLift: 0.6,
    /** Minimalna prędkość gracza (sprint, ślizg, dash), by zahaczyć o dekorację w promieniu scatterTouchM. */
    scatterMinSpeed: 8,
    scatterTouchM: 0.9,
    scatterMaxBodies: 12,
    /** Dekoracja wolniejsza niż scatterSleepSpeed przez scatterSleepS traci ciało i zostaje w pozie. */
    scatterSleepSpeed: 0.2,
    scatterSleepS: 0.8,
    /** Maks. liczba wywracalnych dekoracji na pokój (najbliższe miejsca startu gracza). */
    scatterMaxItems: 16,
    /** Mnożnik impulsu wybuchu, moment obrotowy (ułamek impulsu), restytucja i ułamek prędkości gracza przy potrąceniu. */
    scatterExplosionMult: 1.6,
    scatterTorque: 0.3,
    scatterRestitution: 0.2,
    scatterTouchSpeedMult: 0.5,
  },
  damage: {
    limbMultiplier: 0.8,
    /**
     * Strzał wchodzący przez klatkę liczy się jako głowa, gdy mija jej środek o najwyżej ten ułamek promienia:
     * 1 zalicza też muśnięcie szyi, 0 wyłącza trafienia w głowę przez klatkę.
     */
    headThroughChest: 0.7,
    playerInvulnMs: 250,
    respawnS: 1.5,
  },
  /** Raport po śmierci (`src/combat/damage/damageLog.ts`). */
  damageLog: {
    /** Ile sekund czasu symulacji przed śmiercią obejmuje raport. */
    windowS: 8,
    /** Pojemność bufora wpisów; odczytywana przy tworzeniu dziennika. */
    capacity: 256,
    /** Kolejne tiki z tego samego źródła w tym odstępie łączą się w jeden wpis. */
    mergeS: 0.1,
    /** Jak długo po odrodzeniu w misji zostaje panel raportu. */
    respawnPanelS: 7,
  },
  hazards: {
    flood: { warnS: 3, riseS: 0.6, damagePerS: 12 },
    electricTickS: 0.5,
    electricDamage: 8,
    electricOverloadS: 2,
    warnS: 0.6,
    barrelHealth: 20,
    barrelRadiusM: 4.5,
    barrelDamage: 60,
    barrelMinDamageFrac: 0.3,
    barrelKnockback: 12,
    barrelChainDelayS: 0.15,
    laserDamage: 25,
    laserInvulnS: 0.6,
    laserRadiusM: 0.15,
  },
  weapons: {
    hitKnockbackPerDamage: 0.08,
    hitKnockbackMax: 2.5,
    overheatLockS: 1.5,
    activeCooling: {
      windowStartS: 0.5,
      windowDurationS: 0.3,
      bonusS: 0.55,
      penaltyS: 0.35,
    },
    coolDelayS: 0.25,
    headshotMultiplier: 2,
    sprintSpreadScale: 1.5,
    airSpreadScale: 2,
    crosshairPxPerDeg: 3,
    movingThresholdMps: 0.01,
    headshotTone: { fromHz: 1480, toHz: 2050, durationS: 0.075, gain: 0.7 },
    hitPriorityS: 0.12,
    /** Bufor pojedynczego kliknięcia w końcówce odnowienia. */
    triggerBufferS: 0.15,
    autoTriggerBufferS: 0.06,
    autoBufferMinHz: 10,
    clusterDelayMinS: 0.3,
    clusterDelayMaxS: 0.6,
    maxProjectiles: 256,
    /** Odrzut modelu FPP po strzale: cofnięcie, podrzut i tłumiony powrót. */
    maxTripwires: 3,
    wireView: {
      radiusM: 0.012,
      anchorM: 0.09,
      rippleS: 0.28,
      fadeS: 0.55,
      shuttleM: 0.033,
      shuttleS: 0.24,
      spindleRad: 1.05,
    },
    cycleMotion: {
      pumpDelayS: 0.065,
      pumpBackS: 0.14,
      pumpReturnS: 0.19,
      strokeM: 0.05,
      dipM: 0.019,
      rollRad: 0.125,
      gateStrokeM: 0.023,
      gateOpenM: 0.008,
      echoReturnS: 0.16,
      echoKick: 0.64,
    },
    bowMotion: {
      pullM: 0.235,
      flexRad: 0.34,
      returnS: 0.37,
      snapS: 0.054,
      oscillationRadS: 91,
      damping: 23,
      follow: 32,
    },
    viewRecoil: {
      backM: 0.06,
      pitchRad: 0.12,
      damping: 14,
      frequencyRadS: 18,
    },
    /** Błysk wylotu w widoku FPP (render, czas rzeczywisty): czas trwania w s i promień w m. */
    muzzleFlashS: 0.06,
    muzzleFlashSize: 0.14,
  },
  /**
   * Gadżety (slot 4): efekty kosmetyczne paralizatora PZ-10 i pistoletu ER-7 oraz HUD odnowienia.
   * Liczby rozgrywki (zasięg, paraliż, odnowienie, promień) są w src/data/weapons/*.json.
   * Kolory: błyskawica cyan + biel, fala EMP ciepła biel + cyan (nigdy czerwień ani magenta).
   */
  gadgets: {
    stunArc: {
      lifeS: 0.28,
      segments: 14,
      jitterM: 0.22,
      coreWidthM: 0.05,
      glowWidthM: 0.16,
      impactSizeM: 0.9,
      coreColor: '#f2feff',
      glowColor: '#00e5ff',
      maxSegments: 8,
    },
    empWave: {
      lifeS: 0.55,
      startRadiusScale: 0.12,
      domeColor: '#fff1d6',
      domeOpacity: 0.28,
      ringColor: '#00e5ff',
      ringOpacity: 0.9,
      ringThicknessM: 0.14,
      sphereSegments: 40,
    },
  },
  /**
   * Legendarne bronie z Klasera (kosmetyka; liczby rozgrywki są w src/data/weapons/*.json):
   * wiązki Halnego (ciepła biel + bursztyn) i osobliwość Grawitona (czarna kula, ciepło-biały
   * pierścień akrecji, bursztynowy pierścień pomocniczy). Bez czerwieni i magenty.
   */
  legendary: {
    headBeam: {
      lifeS: 0.22,
      widthM: 0.05,
      coreColor: '#fff1d6',
      glowColor: '#ffb547',
      glowScale: 3,
      maxBeams: 12,
    },
    singularity: {
      sphereRadiusM: 0.5,
      lensRadiusScale: 2.6,
      lensOpacity: 0.22,
      ringRadiusScale: 2.1,
      ringTubeM: 0.07,
      ringTiltRad: 1.25,
      ringSpinRadPerS: 2.4,
      ringColor: '#fff1d6',
      outerRingColor: '#ffb547',
      particleCount: 90,
      particleSizeM: 0.16,
      particleColor: '#ffe2a0',
      particleSwirlRadPerS: 1.6,
      particleCycleS: 1.4,
      closeS: 0.35,
      maxActive: 3,
    },
  },
  weaponModuleVisuals: {
    bow: {
      cellDiameterM: 0.038,
      gripWidthM: 0.026,
      gripHeightM: 0.043,
      gripDepthM: 0.022,
    },
    mount: {
      seatDepthM: 0.001,
      padWidth: 0.7,
      padLength: 0.75,
      searchStep: 0.05,
      searchSteps: 8,
    },
    muzzle: {
      rimToleranceM: 0.0001,
      /** Nos lufy broni krótkiej: o ile (m) gniazdo wystaje przed ramę i jak głęboko mierzymy przekrój. */
      noseMinM: 0.004,
      noseDepthM: 0.004,
      /** Najmniejszy stosunek boków przekroju wylotu (bez płaskich wylotów). */
      minAspect: 0.6,
      /** Broń krótka: największa średnica obudowy wylotu jako ułamek wysokości zamku. */
      shortSlideRatio: 0.8,
      rearToleranceM: 0.002,
      collarDepth: 0.3,
      maxSleeveDepth: 0.55,
      collarWidth: 1.08,
      collarOpening: 0.72,
      brake: { width: 1.55, height: 1.55, length: 2.2 },
      rail: { width: 1.48, height: 1.05, length: 3.1 },
      compensator: { width: 1.6, height: 1.6, length: 2.7 },
      minLength: 0.14,
      maxLength: 0.23,
      accentIntensity: 1.2,
    },
    optic: {
      fromFront: 0.52,
      sightClearanceM: 0.004,
      railHeightM: 0.0005,
      reticleIntensity: 1.6,
      /** Luneta: rozszerzenie obiektywu na oktawę powiększenia, udział w szerokości całości i wydłużenie na oktawę ponad 4×. */
      objectiveFlarePerOctave: 0.15,
      objectiveWidthGain: 0.5,
      lengthPerOctave: 0.18,
      scopeReticleRadius: 0.09,
      scopeReticleStroke: 0.018,
      reddot: { width: 0.75, height: 0.38, length: 0.1 },
      scope: { width: 0.7, height: 0.44, length: 0.3 },
      holo: { width: 0.8, height: 0.44, length: 0.14 },
    },
    grip: {
      foregrip: { fromFront: 0.32, width: 0.42, height: 0.8, length: 0.1 },
      laser: { fromFront: 0.27, width: 0.36, height: 0.3, length: 0.17 },
      supportClearanceM: 0.2,
      bracketDropM: 0.024,
      barrelSpanWidth: 0.95,
      saddleSpacing: 0.32,
      centerToleranceM: 0.001,
      laserBeamLength: 2.6,
      laserBeamWidth: 0.007,
    },
    sideView: {
      fovDeg: 32,
      widthFraction: 0.6,
      heightFraction: 0.92,
      direction: { x: -1, y: 0.82, z: -0.25 },
    },
    cell: {
      diameter: 0.36,
      length: 0.22,
      extendedLength: 0.28,
      padSpacing: 0.28,
      padLength: 0.18,
      padHeight: 0.52,
      padEngagement: 0.14,
    },
  },
  enemies: {
    traits: {
      pulseHz: 0.6,
      riseS: 0.5,
      lineWidthM: 0.025,
      rimBoost: 0.7,
      pulseAmount: 0.3,
    },
    /**
     * Podwozia wieżyczek jezdnych (src/enemies/wheelDrive.ts); prędkości, dystanse i progi terenu są w danych
     * wroga (`drive`). `reverseM`/`reverseRad` kiedy cofa zamiast zawracać, `pivotRad` od tej odchyłki skręca
     * w miejscu, `slipFrac`/`slipS` poślizg przed ścianą, `probeM` rozstaw prób terenu, `wallM` od tej wysokości przeszkoda to ściana, `barredS`
     * przerwa przed kolejną próbą nieprzejezdnej trasy, `passageM` wolne przejście obok zaparkowanego
     * podwozia, `narrowPenalty` kara za stanowisko w wąskim gardle, `yieldS` po tylu sekundach ustępuje
     * napierającemu wrogowi, `contactS` jak długo musi widzieć cel, zanim stanie, `jamS`/`jamScale` przeciskanie się w zatorze,
     * `stuckS`/`stuckLimit` wykrywanie zaklinowania, `pitchRad` przechył przy pełnym
     * hamowaniu, `soundM` droga między odgłosami jazdy.
     */
    wheels: {
      arriveM: 0.2,
      restMps: 0.05,
      slipFrac: 0.35,
      slipS: 0.08,
      crawlMps: 1,
      reverseM: 3.2,
      reverseRad: 2,
      pivotRad: 0.95,
      probeM: 0.5,
      probes: 3,
      probeUpM: 1.4,
      stepSlackM: 0.04,
      nudgeM: 0.3,
      wallM: 0.5,
      slopeDropM: 0.9,
      flatRad: 0.08,
      slopeScale: 0.62,
      steepS: 0.35,
      barredS: 5,
      climbS: 2.5,
      roamS: 3,
      retreatRetryS: 5,
      lookAheadM: 1.5,
      detourS: 0.35,
      levelM: 1.2,
      levelStepM: 0.12,
      bumperM: 0.12,
      trafficM: 0.7,
      separateMps: 0.9,
      yieldS: 0.6,
      contactS: 0.3,
      jamS: 1.2,
      jamScale: 0.45,
      progressM: 0.3,
      progressRad: 0.35,
      stuckS: 1,
      stuckLimit: 3,
      backOffS: 0.55,
      backOffScale: 0.6,
      backOffTurnRad: 1.4,
      postSamples: 14,
      postChecks: 4,
      postTimeScale: 1.6,
      postGraceS: 1.2,
      spacingM: 2.4,
      passageM: 0.95,
      passageHeightM: 0.5,
      narrowPenalty: 6,
      pitchRad: 0.085,
      springHz: 1.9,
      springDamping: 0.45,
      gradeS: 0.12,
      soundM: 0.9,
    },
    /**
     * Uczciwość ataków spoza kadru: naraz atakuje najwyżej `attackers` wrogów stojących poza stożkiem
     * `viewHalfDeg` od kierunku patrzenia gracza (wręcz i strzał razem).
     */
    rear: { viewHalfDeg: 55, attackers: 1 },
    /**
     * Wypad ciosu wręcz (dane wroga: `lunge`): `stopFrac` część zasięgu ciosu, na której wróg staje przed
     * graczem, `levelM` największa różnica wysokości, przy której wolno zacząć. Gracz biegnący na wroga
     * wydłuża zasięg o drogę z `anticipateS`, najwyżej o `anticipateM`.
     */
    lunge: { stopFrac: 0.7, levelM: 0.9, anticipateS: 0.35, anticipateM: 3 },
    /**
     * Dobieg: wróg pokoju prowadzony trasą do gracza przyspiesza (`scale`, w danych wroga `hurryScale`), gdy
     * jest dalej niż `fromM`, a wraca do zwykłego kroku poniżej `untilM`.
     */
    hurry: { fromM: 18, untilM: 13, scale: 1.4 },
    /** Najdalsze przewidywanie ruchu gracza przy strzale (s); siła wyprzedzenia: `lead` w difficulty.json. */
    leadMaxS: 0.8,
    medic: { maxZones: 4, arcSegments: 12, fogHeightM: 0.65 },
    /**
     * Pociski wrogów z kontrolą gracza (B-Z14: granat, moździerz, rakieta, mina; src/enemies/ordnance.ts).
     * `maxActive` limituje naraz żyjące ładunki (pula ciał fizycznych), `arcSegments` to liczba odcinków
     * sprawdzanych promieniem na torze rzutu, `minFlightS` najkrótszy lot granatu, `groundProbeM` zasięg
     * szukania podłoża pod punktem lądowania, `muzzleClearM` wolna przestrzeń przed wylotem rakiety.
     */
    ordnance: {
      maxActive: 24,
      arcSegments: 10,
      minFlightS: 0.35,
      groundProbeM: 40,
      groundLiftM: 0.05,
      muzzleClearM: 0.8,
    },
    /**
     * Ukrycie wrogów (B-Z17: Cień, Mignięcie, Iluzjonista; src/enemies/cloak.ts, blink.ts, decoys.ts).
     * `decoyDissolveS` czas rozpadu kopii w szum, `spawnGlitchS` zakłócenie przy rozstawieniu formacji, `blinkFadeInS` pojawianie się Mignięcia po teleporcie, `blinkWindupFade` o ile gaśnie w zapowiedzi, `blinkRetryS` przerwa po nieudanej próbie wyboru punktu, `glitchHz` i `flickerHz` częstotliwość migotania modelu
     * (render), `flickerDepth` głębokość migotania ukrytego Cienia (ułamek jego widoczności),
     * `landingAnglesDeg` kolejne kąty od kierunku „za plecami” próbowane przy teleporcie (`landingShrink`
     * skraca promień w drugim przebiegu), `landingProbeM` zasięg szukania podłoża pod punktem lądowania, `landingRiseM` największy uskok w górę
     * na drodze od gracza do tego punktu,
     * `blobRadiusM` i `blobOpacity` plama cienia pod prawdziwym Iluzjonistą.
     */
    concealment: {
      decoyDissolveS: 0.4,
      spawnGlitchS: 0.35,
      blinkFadeInS: 0.15,
      blinkWindupFade: 0.4,
      blinkRetryS: 0.6,
      glitchHz: 16,
      flickerHz: 9,
      flickerDepth: 0.4,
      landingAnglesDeg: [0, 35, -35, 70, -70, 110, -110],
      landingShrink: 0.7,
      landingProbeM: 0.7,
      landingRiseM: 0.45,
      blobRadiusM: 0.62,
      blobOpacity: 0.75,
    },
    /**
     * Mechaniki partii 6 (B-Z19). `hatchSamples` kierunków i `hatchRings` pierścieni do wyboru włazu Szczura;
     * `hookOriginM` wysokość wylotu haka nad stopami; `dodgeProbeM` zapas przed ścianą przy uniku Mnicha;
     * `pullArriveM` tolerancja końca przyciągania; `sparkCount` i `sparkRiseM` iskry nad włazem;
     * `link*` ogniwa łańcucha w locie (promień, odstęp, zapas ponad zasięg), `chainSag` zwis na metr, `chainWaveM` fala;
     * `flameParticles` pula cząstek stożka ognia;
     */
    reach: {
      hatchSamples: 16,
      hatchRings: 3,
      hookOriginM: 1.35,
      dodgeProbeM: 0.6,
      pullArriveM: 0.05,
      linkRadiusM: 0.034,
      linkPitchM: 0.092,
      linkSpareM: 3,
      chainSag: 0.018,
      chainWaveM: 0.05,
      sparkCount: 8,
      sparkRiseM: 0.7,
      flameParticles: 36,
    },
    /**
     * Mechaniki partii 7 (B-Z20), tylko wygląd: `barrierSegments` podział łuku bariery Bastionu; `laserCoreM` i
     * `laserLockM` grubość lasera Znacznika na początku i przy zablokowanym celu; `domeSegments` podział kopuły
     * Zagłuszacza; `haloBaseM` i `haloGrowM` promień poświaty zbiornika Pochłaniacza pustego i pełnego;
     * `haloY` wysokość poświaty nad stopami. Skrzynia obraca się wokół krawędzi podpartej rękami.
     */
    zone: {
      barrierSegments: 32,
      laserCoreM: 0.02,
      laserLockM: 0.06,
      domeSegments: 28,
      haloBaseM: 0.16,
      haloGrowM: 0.3,
      haloY: 1.3,
      propGripM: 0.68,
      propOverheadFromM: 0.38,
      propOverheadToM: 0.1,
      propLiftRad: 0.74,
      propOverheadRad: 0.88,
      propReleaseMinRad: 0.68,
      propReleaseS: 0.1,
      propShakeM: 0.03,
    },
    /**
     * Polowanie (src/enemies/hunt.ts): oddział dzieli wiedzę o graczu. Po `loseS` bez kontaktu
     * idzie w przewidziane miejsce ucieczki (`predictS`, `predictMaxM`), po `chaseS` przeszukuje
     * okolicę rosnącymi kręgami, po `giveUpS` znów namierza gracza. Słyszy kroki do `hearM`
     * i strzały do `hearShotM`.
     */
    hunt: {
      enabled: true,
      loseS: 1.2,
      chaseS: 5,
      giveUpS: 24,
      checkIntervalS: 0.1,
      raysPerCheck: 4,
      visionM: 45,
      hearM: 4,
      hearShotM: 30,
      predictS: 1.2,
      predictMaxM: 6,
      searchPointS: 4,
      searchRadiusM: 4,
      searchGrowth: 0.5,
      searchMaxRadiusM: 12,
      arriveM: 2.2,
    },
    /** Ruch modelu GLB w chodzie (render): wygładzenie skrętu i prędkości, przechył i bujanie. */
    gaitMotion: {
      yawSmoothS: 0.09,
      speedSmoothS: 0.12,
      forwardLeanRad: 0.09,
      accelLeanRad: 0.06,
      accelRefMps2: 12,
      swayRad: 0.035,
      bobM: 0.035,
    },
    /** Pasek zdrowia i poziom nad wrogiem (render). Poziom = 1 + zagrożenie × levelPerThreat + (threatCost − 1). */
    overheadBar: {
      levelPerThreat: 2,
      offsetM: 0.18,
      widthM: 1,
      showRangeM: 14,
      fadeRangeM: 26,
      ghostHoldS: 0.35,
      ghostRatePerS: 0.9,
      flashS: 0.12,
      executeMarkerLiftM: 0.3,
    },
    perception: {
      visionRangeM: 18,
      visionAngleDeg: 90,
      nearDetectS: 0.9,
      farDetectS: 2.6,
      sentryDetectS: 1.5,
      crouchFactor: 0.5,
      movingFactor: 1.35,
      movementThresholdMps: 0.15,
      suspicion: 0.32,
      decayPerS: 0.12,
      investigateS: 3,
      loseSightS: 1,
      searchS: 6,
      searchRadiusM: 1.8,
      scanDegS: 48,
      arrivalM: 0.65,
      rearAngleDeg: 100,
      shotRadiusM: 22,
      explosionRadiusM: 38,
      bladeRadiusM: 2.5,
    },
    alarm: { alarmDelayS: 0.65 },
    tactics: {
      minGroup: 3,
      doubleFlankGroup: 6,
      roleMinS: 6,
      roleMaxS: 9,
      suppressBreak: 0.75,
      suppressSpread: 1.4,
      /** Najdalszy punkt trasy flankującego, liczony kątem wokół gracza. */
      flankLeadDeg: 45,
      /** Strzelec w obejściu idzie co najmniej tyle między seriami i najdłużej tyle stoi, czekając na strzał. */
      flankMarchS: 1.6,
      flankHaltS: 1.2,
      campRadiusM: 3,
      flushS: 6,
      flushRestS: 10,
      easyProtectedWaves: 2,
      allyRadiusM: 10,
      lossWindowS: 8,
      lossFraction: 0.5,
      regroupS: 2.5,
      /** Ten sam strzelec cofa się po stratach najwyżej raz na tyle sekund. */
      regroupRestS: 12,
      hesitateS: 0.8,
      rushS: 4,
      rushSpeed: 1.15,
      fleeHp: 0.3,
      fleeS: 4,
    },
    flankMinDeg: 60,
    flankMaxDeg: 120,
    flankArcStepDeg: 15,
    flankTimeoutS: 3,
    tacticRetryS: 1.5,
    tacticArrivalM: 0.25,
    coverRadiusM: 6,
    coverSamples: 16,
    coverHoldS: 1.2,
    /** Odstęp sprawdzania widoczności z osłony (raycast z cache). */
    coverCheckS: 0.25,
    coverTravelS: 3,
    coverGroundProbeM: 0.5,
    coverLowHp: 0.35,
    /** Mapa osłon i taktyka Strzelca przy osłonie (docs/systems/enemies.md). */
    cover: {
      /** Kształt mapy: zmiana działa od następnego wczytania pokoju. */
      map: {
        lowMinM: 0.85,
        /** Poniżej lufy (1,44 m), żeby strzał z wychylenia górą szedł nad osłoną. */
        lowMaxM: 1.3,
        highMinM: 1.7,
        capsuleRadiusM: 0.35,
        capsuleHeightM: 1.8,
        wallGapM: 0.1,
        spacingM: 1.2,
        cornerInsetM: 0.35,
        floorToleranceM: 0.08,
        peekStepM: 0.8,
      },
      /** Ocena punktów przy wyborze osłony. */
      weights: {
        travel: 1,
        angle: 1,
        range: 0.8,
        spacing: 1.2,
        spacingM: 3,
        approach: 1.5,
        minFacing: 0.35,
        maxRayCandidates: 6,
      },
      searchRadiusM: 10,
      arrivalM: 0.1,
      crouchS: 0.2,
      /** Ułamek wysokości hurtboxów w pełnym przysiadzie. */
      crouchHeight: 0.62,
      crouchEyeM: 0.8,
      /** Poza modelu w przysiadzie; głowa ma zejść do `crouchHeight`. */
      poseDrop: 0.645,
      poseLeanDeg: 36,
      /** Uniesienie ramion: lufa w górę przy ciele, nie w osłonę. */
      poseArmsDeg: 34,
      poseStanceM: 0.34,
      poseKneeM: 0.095,
      poseHeelDeg: 32,
      poseToeM: 0.2643,
      travelTimeoutS: 4,
      settleS: 0.2,
      hideMinS: 0.6,
      hideMaxS: 1.4,
      peekOutS: 0.25,
      minTelegraphS: 0.45,
      /** Najkrótsze wychylenie; na poziomie łatwym mnożone przez `burstBreak`. */
      peekHoldS: 0.9,
      hitHoldS: 0.15,
      peekInS: 0.25,
      reloadS: 1.5,
      leaveS: 0.2,
      flankReactionS: 0.35,
      maxPeeks: 3,
      maxStayS: 12,
    },
    /** Promień szukania miejsca z linią strzału, gdy strzelec nie widzi celu (wychylenie zamiast pościgu). */
    peekRadiusM: 6,
    /** Co tyle sekund strzelec czekający na strzał zmienia stronę kroku w bok (bez krążenia wokół gracza). */
    strafeFlipS: 1.4,
    /** Strzelec bliżej niż pasmo dystansu strzela, gdy odwrót trwa już tyle sekund. */
    closeShotAfterS: 2.5,
    /** Latający bez widoku gracza: po `lostS` leci trasą nawigacji, `hoverM` nad podłogą, także na inne piętro. */
    flierRoute: {
      lostS: 0.6,
      hoverM: 1.5,
      floorProbeS: 0.15,
      floorProbeM: 6,
      /** Zaklinowany na trasie co `stuckS` próbuje kolejnej wysokości nad podłogą. */
      stuckS: 0.7,
      liftsM: [1.5, 0.9, 2.3],
    },
    /** Marsz trasą (`RouteNudge`): wolniej niż `slowFrac` prędkości przez `afterS` daje krok w bok na `sideS`. */
    nudge: { afterS: 0.25, sideS: 0.3, slowFrac: 0.3 },
    /** Cios wręcz sięga gracza stojącego na meblu: zapas ponad połowę wysokości ciosu, liczony od środka ciała gracza. */
    reachUpM: 0.7,
    /**
     * Siatka bezpieczeństwa (`src/enemies/stranded.ts`): wróg z trasą do gracza, który przez `afterS` nie
     * oddalił się o `radiusM` i jest poza wzrokiem gracza, wchodzi od nowa z ukrytego punktu spawnu.
     * Tkwiący w bryle przez `buriedS` wchodzi od nowa zawsze.
     */
    /** `fallenM`: tyle pod najniższą bryłą pokoju wróg uchodzi za wypadniętego z mapy. */
    stranded: {
      checkS: 0.5,
      afterS: 9,
      radiusM: 0.8,
      climbM: 2,
      buriedS: 1.5,
      fallenM: 5,
    },
    groupWindowS: 0.35,
    groupMinAngleDeg: 60,
    blockPressureS: 1.2,
    evadeS: 0.35,
    evadeRangeM: 5,
    dashThreatRangeM: 10,
    threatFacingDot: 0.5,
    /** Odstęp tarczy od hełmu podczas animacji UAL (metry). */
    shieldHeadClearanceM: 0.03,
    /** Odstęp tylnej ściany tarczy od płyt pancerza i dłoni Tarczownika (metry). */
    shieldBodyClearanceM: 0.02,
    /** Promień dłoni trzymającej tarczę przy sprawdzaniu przenikania (metry). */
    shieldHandRadiusM: 0.07,
    animationFadeS: 0.12,
    animationActionFadeS: 0.04,
    enemyMotions: {
      guardFadeS: 0.25,
      alertWatchS: 0.6,
      alertReadyStartS: 0.09,
      /** Z gotowości młot jest już nad barkiem, więc gest zaczyna się od zrzutu w chwyt. */
      alertHammerStartS: 0.24,
      alertReadyFadeS: 0.08,
      launcherReloadScale: 1.65,
      reload: {
        magOutS: 0.3,
        magStowS: 0.46,
        magDrawS: 0.52,
        magSeatS: 0.8,
        rocketDrawS: 0.72,
        rocketReachS: 0.49,
        rocketInsertS: 1.4,
        rocketSeatS: 1.62,
      },
      healTaper: 0.26,
      healWidth: 0.38,
      healOpacity: 0.58,
      pistolsFadeS: 0.2,
      trail: { lifeS: 0.11, opacity: 0.8, innerFrac: 0.3 },
      trailTeleportM: 1.5,
      trailWindupFrac: 0.25,
      readyFadeS: 0.15,
      buildFadeS: 0.25,
      shakenFadeS: 0.2,
      shakenDropM: 0.1,
      alertIntervalS: 6,
      tauntRangeM: 5,
      chargeCadence: 1.6,
      chargeLaunchS: 0.105,
      flinchSettleS: 0.4,
      flinchHz: 3.1,
      flinchDamping: 0.58,
      headDelayS: 0.03,
      flinchFloor: 0.42,
      hipDropM: 0.08,
      hipShiftM: 0.09,
      hipTiltDeg: 10,
      heavyFlinch: 0.55,
      bossFlinch: 0.66,
      bossFlinchHz: 3.3,
      bossFlinchFloor: 0.88,
      bossHeadMult: 1.4,
      bossShoulderMult: 1.25,
      headshot: {
        peakS: 0.042,
        headDeg: 36,
        reboundDeg: 7,
        bodyDelayS: 0.042,
        bodyPeakS: 0.06,
        torsoDeg: 26,
        dipM: 0.055,
        shiftM: 0.095,
        armDeg: 1.6,
      },
      /** Krok łapiący równowagę po mocnym trafieniu lub serii (tylko widok). */
      catchStep: {
        triggerM: 0.06,
        /** Świeże obrażenia względem `enemyFlinchReferenceDamage`; drobne trafienie nie ruszy bossa. */
        minLoad: 0.5,
        reachM: 0.27,
        liftM: 0.055,
        /** Stopa ląduje szybko i stoi pod ciężarem; dłuższy lot wyglądał jak zawieszenie. */
        outS: 0.09,
        holdS: 0.26,
        backS: 0.17,
        restS: 0.35,
        /** Część kroku, o którą za stopą idą biodra. */
        hipShare: 0.6,
        heavyScale: 0.6,
        bossScale: 0.7,
        /** Półkrok w tył po strzale z ciężkiej broni. */
        recoilScale: 0.6,
      },
      /** Zgarbienie po serii: od jakiego obciążenia narasta (względem `enemyFlinchReferenceDamage`), kiedy rusza po ostatnim trafieniu, jak długo trzyma i wraca. */
      slump: {
        fromLoad: 1.6,
        fullLoad: 4,
        delayS: 0.1,
        inS: 0.22,
        holdS: 0.16,
        outS: 0.55,
        /** Atak albo celowanie prostuje sylwetkę szybciej, ale bez skoku. */
        breakS: 0.12,
        torsoDeg: 17,
        headDeg: 14,
        armDeg: 12,
        /** Część pochylenia, którą ręce z karabinem oddają, żeby lufa nie wchodziła w nogi. */
        gunHold: 0.9,
        dropM: 0.055,
      },
      reducedFlinch: 0.45,
      torsoLimitDeg: 38,
      headLimitDeg: 38,
      shoulderLimitDeg: 32,
      swingFlinch: 0.35,
      telegraphFlinch: 0.6,
      legFlinch: 0.5,
      burstSpacingS: 0.09,
      raiseFraction: 0.6,
      fireFadeS: 0.02,
      aimHoldS: 0.15,
      reloadMarginS: 0.1,
      deathFadeS: 0.03,
      gripToleranceDeg: 1,
      reactionFadeS: 0.12,
      armInertiaS: 0.12,
      swingEase: 0.09,
    },
    /** Warstwy widoku humanoidów. Wymiary w metrach manekina UAL. */
    directionalGait: {
      legLengthM: 0.82979, // DEF-shin + DEF-foot w szkielecie UAL
      reverseDeg: 100,
      hysteresisDeg: 15,
      hipsDeg: 65,
      turnDeg: 35,
      turnStepS: 0.16,
      turnLiftM: 0.065,
      pivotDegS: 320,
      blendS: 0.16,
      sideStride: 0.72,
      leanDeg: 8,
      leanFrequency: 18,
      pitchDeg: 40,
      spinePitchShare: 0.55,
      elbowPoseShare: 0.5,
      walkContact: 0.51,
      chargeContact: 0.08,
      chargeLiftM: 0.36,
      chargeArc: 0.065,
      chargeHeelDeg: 46,
      chargeHipsM: 0.73,
      chargeBobM: 0.068,
      chargeSoleM: 0.00044,
      runCadenceHz: 1.54,
      jogContact: 0.28,
      runHipsM: 0.82,
      runBobM: 0.056,
      runYawDeg: 9.5,
      runCounterDeg: 10,
      runLandingM: 0.34,
      runArcM: 0.478,
      runSoleM: 0.0019,
      runPushFraction: 0.2,
      runStartLiftM: 0.12,
      runArcFraction: 0.15,
      runMinArcM: 0.38,
      runLeanM: 0.014,
      runHeelDeg: 44,
      /** Przy długim kroku pięta odrywa się przed palcami, zamiast ściągać miednicę w dół. */
      runHeelOffDeg: 58,
      /** Część uniesienia kostki oddana obrotem stopy; reszta odrywa palce, żeby podeszwa nie weszła w ziemię. */
      runHeelOffShare: 0.5,
      /** Ile brakującego zasięgu przy lądowaniu bierze miednica, a ile późniejszy kontakt stopy. */
      runLandingPull: 0.35,
      /** Od tej części przeniesienia nogi miednica opada do lądowania. */
      runDescentFrom: 0.7,
      runLiftPower: 7,
      runRecovery: 0.37,
      runSideArc: 0.94,
      runBackArc: 0.95,
      walkMidstance: 0.21,
      jogMidstance: 0.09,
      walkLiftM: 0.14,
      jogLiftM: 0.32,
      ankleHeightM: 0.1033,
      stanceM: 0.105,
      toeDownDeg: 19,
      reachFraction: 0.998,
    },
    phaseShiftS: 1,
    reflectCounterS: 2,
    reflectCounterMult: 1.5,
    /** Złamanie tarczy bossa: hitstop (ms) i wstrząs kamery (siła, czas w s). */
    shieldBreakHitstopMs: 80,
    shieldBreakShake: 0.5,
    shieldBreakShakeS: 0.3,
    stunKnockback: 6,
    knockdownStunS: 1.1,
    /** Boss3: wstrząs przy uderzeniu w ścianę, lądowaniu i fali; zasięg omijania przeszkód w biegu. */
    bossImpactShake: 0.65,
    bossImpactShakeS: 0.5,
    bossLookAheadM: 3.2,
    /** Boss zaklinowany w pościgu (nie przesunął się o tyle metrów przez tyle sekund) atakuje z miejsca. */
    bossStuckM: 1,
    bossStuckS: 3,
    /** Boss4: ogień na podłodze (limit, uzbrojenie, wysokość skoku nad nim, takt) i wysokość strumienia. */
    bossPoolLimit: 26,
    bossPoolArmS: 0.35,
    bossPoolClearM: 0.5,
    bossPoolTickS: 0.6,
    bossPoolBurnS: 2,
    bossJetHeightM: 1.1,
    /** Boss5 (Kane): sparowane cięcie ogłusza i otwiera okno obrażeń; czas wyparowania po śmierci. */
    kane: {
      parryStunS: 0.85,
      parryVulnerableMult: 1.4,
      vanishS: 3.6,
      /** Odskok w bok tylko przy celu w tym pasie odległości (m). */
      evadeMinM: 3,
      evadeMaxM: 16,
      /** Pierwsza kwestia po pojawieniu się. */
      introLineS: 1.2,
      /** Odstęp ponownego pojawienia się od ściany przy teleporcie za cel (m). */
      blinkWallM: 0.8,
      /** Jak długo widać uderzenie kolca Rezonansu po trafieniu (s). */
      rainFadeS: 0.35,
    },
    /** Boss6 (Twin): rozszczepienie i powrót połowy. */
    twin: {
      /** Czas rozpadu połowy po śmierci albo powrocie (s). */
      echoVanishS: 1.1,
      /** Odstęp połowy od ściany przy rozszczepieniu i zamianie (m). */
      splitWallM: 0.7,
      /** Bumerang: kiedy ostrze zawraca, jako ułamek lotu, i ile szybciej wraca. */
      throwReturnSpeedMult: 1.15,
    },
    knockbackLiftRatio: 0.22,
    knockbackMaxLiftSpeed: 4.5,
    wallSlamMinSpeed: 4,
    wallSlamDamage: 25,
    wallSlamExtraStunS: 0.35,
    wallSlamBounce: 0.2,
    wallSlamHitstopMs: 45,
    wallSlamMaxNormalY: 0.5,
    wallSlamShake: 0.35,
    wallSlamShakeS: 0.25,
    corpseS: 0.5,
    deathCollapseS: 0.34,
    deathCollapseClipS: 0.52,
    /** Chimera łamie się, pada na kolana i zwija w kłębek. */
    chimeraDeathClipS: 0.95,
    /** Boss klęka, zastyga i pada; mieści się w `vfx.bossDeathFxS`. */
    bossDeathClipS: 1.6,
    deathCollapseTiltDeg: 65,
    deathCollapseSlideM: 0.45,
    deathCollapseDroneDropM: 0.35,
    deathCollapseFoldRatio: 0.25,
    separationRadius: 1,
    pathLookaheadCells: 8,
    accelerationMps2: 48,
    brakingMps2: 32,
    turnLeanRad: 0.12,
    torsoAimLimitRad: 0.5,
    wallProbe: 1.5,
    /** Autostep kapsuły wroga (m): schody aren, które nawigacja uznaje za chodzone (≤ 0,35 m). */
    stepHeight: 0.35,
    stepMinWidth: 0.2,
    /** Przyciąganie do podłoża przy schodzeniu (m); 0 = wyłączone (snap gubił trasę przy barierze wykopu Budowy). */
    snapToGroundDistance: 0,
  },
  vfx: {
    deathCollapseChipFraction: 0.25,
    enemyFlinchAngleDeg: 32,
    enemyFlinchHeadMult: 1.1875,
    enemyFlinchDurationS: 0.16,
    enemyFlinchReferenceDamage: 25,
    enemyFlinchDecay: 3,
    droneFlinchTiltRad: 0.38,
    /**
     * Czytelność wrogów z daleka (render/enemyRim.ts): jasność kombinezonu `mat_enemy_dark`
     * względem czerwieni wroga; poświata krawędzi rośnie od enemyRimNearM do enemyRimFarM [m]
     * (mnożnik siły motywu, szerszy wykładnik, płaskie wypełnienie bryły czerwienią) i jest
     * kompensowana o mgłę kompozycji (0 = bez kompensacji, 1 = pełna).
     */
    enemyDarkShade: 0.3,
    enemyRimNearM: 4,
    enemyRimFarM: 20,
    /** Część poświaty motywu z bliska (0..1): przed graczem widać pancerz, a nie czerwony neon. */
    enemyRimNearGain: 0.3,
    enemyRimFarGain: 2.8,
    enemyRimFarPower: 1.2,
    enemyRimFarFill: 0.22,
    enemyRimFogCompensation: 1,
    /**
     * Powierzchnia wrogów (render/enemyRim.ts), 0..1: przyciemnienie ścian odwróconych od nieba,
     * cień szczelin, przetarte krawędzie i różnice odcienia części (trzy ostatnie z atrybutu `_SURF`).
     */
    enemyFormShade: 0.62,
    enemySurfShade: 0.7,
    enemySurfEdge: 0.6,
    enemySurfTint: 0.16,
    /** Kombinezon z bliska: ile grafitu zamiast czerwieni (0..1) i jego kolor; z daleka wraca czerwień. */
    enemySuitInk: 0.85,
    enemySuitColor: '#34313d',
    /** Nasycenie i głębia czerwieni płyt z bliska: 0 = jasna czerwień motywu, 1 = ciemny lakier. */
    enemyPlateDepth: 0.65,
    heavyTelegraphColor: '#ffd27a',
    heavyTelegraphEndColor: '#fff4dc',
    heavyTelegraphEndFraction: 0.3,
    heavyTelegraphPulseMultiplier: 2,
    /** Obejmuje strzelców z daleka (snajper, moździerz), żeby każdy strzał spoza kadru miał znacznik. */
    threatRadiusM: 40,
    threatHalfAngleDeg: 40,
    threatMaxIndicators: 6,
    /** Siatka heksów Rezonansu na Barierze: kolor, krycie, gęstość (komórki na metr). */
    barrierLatticeOpacity: 0.75,
    barrierLatticeCells: 7,
    grabBeamColor: '#00e5ff',
    grabBeamOpacity: 0.85,
    grabHandSideM: -0.23,
    grabHandDownM: 0.17,
    grabHandForwardM: 0.5,
    /** Poświata Chwytu (magenta Rezonansu wokół cyan rdzenia): kolor, promień rurki (m), krycie, kula przy celu (m). */
    grabGlowColor: '#ff2bd6',
    grabGlowRadiusM: 0.055,
    grabGlowOpacity: 1.1,
    grabOrbM: 0.2,
    arcLifeS: 0.1,
    arcCoreWidthM: 0.03,
    arcSideWidthM: 0.015,
    arcFlashSizeM: 0.25,
    arcSegments: 5,
    arcJitterM: 0.09,
    beamRadiusM: 0.018,
    /**
     * Klinga ostrza FPP (render/fppBladeFx.ts), komiksowa plazma: płaskie strefy w poprzek poświaty
     * (granice jako ułamek półszerokości quada poświaty: biały rdzeń, jasny cyjan, ciemniejsza otoczka
     * i jej krycie)
     * oraz płaskie pasma energii płynące od emitera do czubka (liczba na klingę, ułamek okresu,
     * poszerzenie rdzenia w paśmie, prędkość w pasmach/s; spokojna prędkość przy wyłączonych
     * „Błyskach ekranu”, mnożnik prędkości w trakcie cięcia).
     */
    bladeCoreFrac: 0.07,
    bladeInnerFrac: 0.3,
    bladeOuterFrac: 0.44,
    bladeOuterOpacity: 0.85,
    bladeBands: 4,
    bladeBandWidth: 0.35,
    bladeBandSwell: 0.02,
    bladeBandSpeed: 1.4,
    bladeBandSpeedCalm: 0.15,
    bladeBandSlashBoost: 2.5,
    /** Delikatna cyjanowa poświata ostrza plazmowego na dłoni/rękojeści i pobliskich ścianach (bez PointLight). */
    bladeHandGlowStrength: 0.42,
    bladeHandGlowRim: 0.55,
    bladeWallGlowStrength: 0.38,
    bladeWallGlowRangeM: 3.4,
    /**
     * Błyskawica (render): szerokość wstęgi rdzenia i poświaty (m), krycie poświaty, kolor rdzenia,
     * ułamek życia łuku na uderzenie, migotanie (Hz, głębokość 0..1), odnogi (szansa na wierzchołek,
     * długość w m), rozmiar błysku trafienia (m), limit łuków, punkt dłoni względem kamery (m)
     * oraz zwężanie bliżej niż lightningNearTaperM od kamery (do ułamka lightningNearMinScale).
     */
    lightningCoreWidthM: 0.035,
    lightningGlowWidthM: 0.16,
    lightningGlowOpacity: 0.55,
    lightningCoreColor: '#ffe3ff',
    lightningStrikeFrac: 0.3,
    lightningFlickerHz: 30,
    lightningFlickerAmount: 0.35,
    lightningBranchChance: 0.3,
    lightningBranchLengthM: 0.6,
    lightningImpactSizeM: 0.35,
    lightningMaxArcs: 8,
    lightningHandSideM: -0.22,
    lightningHandDownM: 0.2,
    lightningHandForwardM: 0.4,
    lightningNearTaperM: 2,
    lightningNearMinScale: 0.2,
    /**
     * Zagęszczenie efektów spelli i perków: suma pokrycia ekranu powłokami (1 = cały ekran przy pełnym
     * kryciu), powyżej której wszystkie bledną, oraz krycie powłoki, w której środku stoi gracz.
     */
    spellScreenBudget: 0.35,
    spellInsideOpacity: 0.1,
    explosionDurationS: 0.3,
    explosionOpacity: 0.4,
    explosionFlashS: 0.1,
    explosionFlashRadiusScale: 0.22,
    explosionFlashBrightness: 2.5,
    explosionFireOpacity: 0.8,
    explosionFireStartRadiusScale: 0.15,
    explosionRingS: 0.28,
    explosionRingRadiusScale: 1.2,
    explosionRingInnerFrac: 0.9,
    explosionRingOpacity: 0.65,
    explosionRingFloorOffsetM: 0.025,
    explosionSparkCount: 32,
    explosionShakeIntensity: 0.7,
    explosionShakeS: 0.22,
    explosionShakeRadiusScale: 2,
    explosionHitstopMs: 45,
    maxExplosions: 16,
    maxDebris: 600,
    debrisMin: 12,
    debrisMax: 30,
    debrisPerDamage: 0.25,
    debrisStrength: 6,
    debrisLifetimeS: 2.2,
    debrisGravity: -18,
    /** Odbicie odłamka od ściany: restytucja normalna i tłumienie stycznej (z normalną trafienia). */
    debrisWallRestitution: 0.3,
    debrisWallFriction: 0.8,
    /** Odłamki wybuchu beczki (blacha) i okruchy z trafień pocisków w świat (beton). */
    barrelDebrisCount: 18,
    barrelDebrisStrength: 11,
    barrelDebrisSize: 0.16,
    worldChipCount: 3,
    worldChipStrength: 4.5,
    worldChipSize: 0.065,
    worldChipLifetimeS: 0.9,
    debrisSize: 0.18,
    /**
     * Największy odłamek na ekranie (promień do odległości od oka): bryła lecąca prosto w gracza
     * maleje, zamiast zasłonić widok. Błysk rozpadu bliższy niż killFlashNearM blednie z tego samego powodu.
     */
    debrisMaxAngle: 0.12,
    killFlashNearM: 3,
    /** Odłamki drona: mniejsze i rozpryśnięte ze środka bryły (mnożniki względem humanoida). */
    droneDebrisCountMult: 0.5,
    droneDebrisSizeMult: 0.55,
    droneDebrisSpreadMult: 1.4,
    /** Efekty statusów na wrogach (pule instancji i parametry). */
    maxStatusFlames: 160,
    maxStatusSparks: 96,
    maxStatusStars: 40,
    statusFlameRate: 26,
    statusFlameLifeS: 0.7,
    statusFlameRiseMS: 1.4,
    statusFlameSizeM: 0.14,
    statusSparkRate: 18,
    statusSparkLifeS: 0.18,
    statusSparkLengthM: 0.45,
    statusSparkWidthM: 0.04,
    statusStarCount: 5,
    statusStarRadiusM: 0.32,
    statusStarSpinRadS: 4,
    statusStarSizeM: 0.1,
    /** Iskry trafień: cyan od gracza, czerwone od wrogów. */
    maxHitSparks: 128,
    hitSparkCount: 6,
    /** Iskry sparowanego ciosu wręcz (vfx/hitSparks.ts, zdarzenie melee_parried). */
    parrySparkCount: 18,
    hitSparkSpeedMS: 7,
    hitSparkSpreadMS: 3.5,
    hitSparkLifeS: 0.28,
    hitSparkLengthM: 0.24,
    hitSparkWidthM: 0.025,
    hitSparkGravity: -12,
    /** Iskry trafienia gracza bliżej kamery niż tyle metrów nie są rysowane. */
    hitSparkCameraMinM: 0.6,
    /**
     * Błyski walki (kosmetyka, DebrisRenderer): błysk sylwetki trafionego wroga i rozbłysk
     * zabicia (czas w s), czas stygnięcia żaru krawędzi cięcia odłamków (s, stała zaniku),
     * jasność żaru, rozmiar iskry trafienia (m) i zasięg pierścienia rozpadu (m).
     */
    hitFlashS: 0.13,
    hitFlashBrightness: 1.4,
    hitFlashStarSizeM: 0.55,
    /** Gwiazda trafienia bliżej kamery niż tyle metrów nie jest rysowana (zasłaniałaby ekran). */
    hitFlashCameraMinM: 1,
    executeSplitMin: 2.2,
    executeSplitMax: 3.4,
    executeForward: 0.85,
    executeTraceS: 0.12,
    killFlashS: 0.34,
    killFlashCoreM: 0.55,
    killFlashRingM: 1.7,
    debrisEdgeCoolS: 0.35,
    debrisEdgeBrightness: 1.6,
    /** Fala Pchnięcia (czasza w kierunku celowania) i Fali uderzeniowej (pierścień przy podłodze), s / m pod okiem. */
    resonanceWaveS: 0.34,
    resonanceRingS: 0.42,
    resonanceRingDropM: 1.45,
    /** Prezentacja bossa (kosmetyka). Zapowiedź: czas (s), jasność areny na starcie, chwila „przebudzenia” (s). */
    bossIntroS: 1.7,
    bossIntroDim: 0.3,
    bossWakeAtS: 0.55,
    /** Fala po podłodze (przebudzenie, zmiana fazy, rozpad): zasięg (m) i czas (s). */
    bossWaveRadiusM: 16,
    bossWaveS: 0.9,
    /**
     * Zabarwienie dolnej barwy światła półsferycznego (odbicie od podłogi) w ostatniej fazie (0–1);
     * niebo i światło kluczowe bez zmian, bo czerwone otoczenie myliłoby się z wrogami (ADR 0006).
     * Dalej: błysk przy zmianie fazy (mnożnik).
     */
    bossPhaseTint: 0.2,
    bossPhaseFlash: 1.7,
    bossPhaseShake: 0.35,
    bossPhaseShakeS: 0.35,
    /** Poświata pod bossem i powłoka nietykalności (m). */
    bossGlowRadiusM: 3.4,
    bossAuraRadiusM: 1.25,
    /** Telegraf wachlarza: długość promieni na podłodze (m). */
    bossFanLengthM: 14,
    /** Rozpad: czas efektu (s), wstrząs, spowolnienie i cisza przed podsumowaniem (s symulacji). */
    bossDeathFxS: 1.7,
    /** Boss5: czas napisu kwestii bossa: podstawa + na znak, nie krócej niż minimum (s). */
    bossLineBaseS: 1.6,
    bossLinePerCharS: 0.055,
    bossLineMinS: 2.6,
    bossDeathShake: 0.7,
    bossDeathShakeS: 0.5,
    bossDeathSlowmo: 0.3,
    bossDeathSlowmoS: 0.6,
    /** Cisza po zwycięstwie przed podsumowaniem (s symulacji); 0 = od razu. W fx=lite pomijana. */
    bossVictoryHoldS: 1.8,
    /**
     * Barwy oprawy bossa (ADR 0006: czerwień = wróg). Szkarłat przesunięty ku pomarańczy i ciepła
     * biel gorących krawędzi (nie bursztyn: ten należy do neonów otoczenia); daleko od magenty
     * Rezonansu (#ff2bd6) i cyanu gracza. `bossShadeColor`
     * mnoży podłogę pod polem rażenia (tłumi fiolet ulicy, żeby czerwień nie różowiała).
     */
    bossColor: '#ff4a1c',
    bossHotColor: '#ffd2c4',
    bossShadeColor: '#ff4a00',
    /**
     * Krawędź pierścieni fal (zmiana fazy, rozpad): nasycony pomarańcz zamiast bladej `bossHotColor`,
     * bo dodana do fioletowej podłogi blada barwa dawała róż zbliżony do magenty Rezonansu.
     */
    bossWaveEdgeColor: '#ff8a3c',
    /**
     * Telegraf z bliska: od `NearM` do `FarM` (m od kamery) wypełnienie gaśnie do `NearFill`,
     * a krawędzie do `NearEdge`, więc pole pod nogami gracza nie zalewa ekranu.
     */
    bossTelegraphNearM: 1.8,
    bossTelegraphFarM: 6.5,
    bossTelegraphNearFill: 0.2,
    bossTelegraphNearEdge: 0.55,
    /** Przy wyłączonych błyskach (ustawienia): rozbłysk wizjera tylko w tej części, bez błysku świateł. */
    bossNoFlashFlare: 0.3,
    /** Szczegóły oprawy bossa (BossArenaFx): promienie pól, fale, słupy światła, iskry rozpadu. */
    /**
     * Przewrócenie wroga humanoidalnego przy mocnym odrzucie (proceduralnie na korzeniu modelu):
     * upadek na plecy (`fallS`), leżenie (reszta ogłuszenia), kip-up (`kipS`); całość mieści się
     * w `enemies.knockdownStunS`. Kąty w stopniach, odległości w m, ułamki kip-upu: koniec podciągnięcia
     * nóg (`tuckAt`) i lądowanie (`landAt`). Iskry przy lądowaniu w czerwieni wroga.
     */
    enemyKnockdown: {
      clipImpactS: 0.34,
      clipTurnBackS: 0.72,
      clipFlinch: 0.4,
      clipFadeS: 0.05,
      clipGuardHipM: 0.805,
      fallS: 0.22,
      kipS: 0.62,
      lieTiltDeg: 86,
      lieRestM: 0.24,
      bounceM: 0.07,
      bounceS: 0.09,
      fallHipDeg: 20,
      fallKneeDeg: 18,
      fallArmSpreadDeg: 65,
      tuckTiltDeg: 120,
      tuckHipDeg: 125,
      tuckKneeDeg: 35,
      tuckShoulderDeg: 150,
      tuckElbowDeg: 100,
      tuckLiftM: 0.22,
      holdAt: 0.32,
      tuckAt: 0.36,
      kickAt: 0.6,
      kickTiltDeg: 25,
      kickHipDeg: -20,
      kickArchDeg: 35,
      kickShoulderDeg: -30,
      jumpM: 0.75,
      landAt: 0.8,
      landTiltDeg: -14,
      landHipDeg: 75,
      landKneeDeg: 95,
      landShoulderDeg: 65,
      landElbowDeg: 15,
      landSquash: 0.08,
      landDropM: 0.18,
      standOvershoot: 0.04,
      sparks: 16,
      sparkSpeed: 2.6,
      sparkS: 0.35,
      sparkSize: 0.07,
      sparkColor: '#ff5050',
    },
    bossArena: {
      /** Promień pola telegrafu wezwania i tarczy (m). */
      summonRadiusM: 3.2,
      shieldRadiusM: 2.8,
      /** Druga fala zmiany fazy: ułamek zasięgu, ułamek czasu, opóźnienie (s), siła. */
      phaseEchoRadius: 0.6,
      phaseEchoTime: 0.8,
      phaseEchoDelayS: 0.14,
      phaseEchoStrength: 0.6,
      /** Fale rozpadu: ułamek zasięgu bossWaveRadiusM, czas (s rdzenia; dla reszty ułamek bossWaveS), opóźnienie (s), siła. */
      deathCoreWave: { radius: 0.35, time: 0.3, delayS: 0, strength: 1.2 },
      deathWave: { radius: 1.15, time: 1.25, delayS: 0.18, strength: 1 },
      deathEchoWave: { radius: 1.15, time: 1.7, delayS: 0.5, strength: 0.5 },
      /** Słup światła rozpadu (promień, wysokość w m) i słup przy wezwanym słudze (promień, wysokość, czas). */
      deathColumnRadiusM: 1.5,
      deathColumnHeightM: 34,
      minionColumnRadiusM: 0.9,
      minionColumnHeightM: 9,
      minionColumnS: 0.7,
      /** Rzuty iskier rozpadu (chwila w s, liczba): wybuch w barwie gorącej, żar i dogasanie w czerwieni. */
      deathSparks: {
        burstS: 0,
        burst: 46,
        emberS: 0.16,
        ember: 34,
        fadeS: 0.42,
        fade: 22,
      },
      /** Poświata pod bossem po śmierci: czas wygasania (s). */
      deathGlowS: 0.9,
      /** Fala uderzenia w chwili trafienia: czas (s) i siła. */
      slamWaveS: 0.28,
      slamWaveStrength: 1.3,
      /**
       * Przyciemnienie podłogi pod pierścieniem fali (mnożenie barwą `bossShadeColor`, 0–1):
       * na fioletowej podłodze samo dodawanie czerwieni dawało róż bliski magencie Rezonansu.
       */
      waveShadeStrength: 1,
      /** Zapas krycia cienia pod falą względem krycia samej fali (mnożnik). */
      waveShadeCover: 2.5,
      /**
       * Cień pod polem rażenia i poświatą bossa: mnożnik krycia (1 = jak dawniej) oraz zapas
       * promienia poza brzeg efektu (ułamek promienia), który gasi róż z bloomu na fioletowej
       * podłodze. `waveShadeMargin` to ten sam zapas dla fal.
       */
      zoneShadeCover: 2.5,
      glowShadeCover: 2.5,
      shadeMargin: 0.25,
      waveShadeMargin: 0.3,
      /**
       * Efekty w powietrzu (rozbłysk wizjera, powłoka fazy, słup rozpadu): udział pomarańczu
       * `bossWaveEdgeColor` w bazowej czerwieni (0–1). Dodane do niebieskich i fioletowych
       * neonów tła różowiały; tło pod nimi przyciemnia też cień mnożący (`airShadeCover`).
       */
      airWarmth: 0.8,
      /** To samo dla poświaty pod bossem (leży na podłodze, ale jej pierścień łapie odbicia neonów). */
      glowWarmth: 0.8,
      /** Krycie cienia mnożącego pod efektami w powietrzu względem ich krycia (mnożnik). */
      airShadeCover: 2,
    },
  },
  /** Pętla runu (F3): czasy przejść między ekranami i pokojami (s). */
  run: {
    traitCredits: 12,
    emptyBreakCapS: 1.5,
    transitionS: 0.6,
    fadeS: 0.35,
    rewardDelayS: 1,
    implantDice: 2,
    deathLockS: 1,
    /** Mapa z runu nie wraca przez tyle kolejnych losowań (kolejka w zapisie gracza). */
    mapRepeatWindow: 15,
    /** Po tylu sekundach wiszące rozliczenie nagrody pokazuje błąd i pozwala ponowić (kolejka zapisów). */
    rewardSaveTimeoutS: 10,
  },
  /** Oprawa kosmetyczna: tablica odjazdów, snopy światła, tafla wody (tylko render). */
  setPieces: {
    boardIntervalS: 4,
    boardFlipS: 0.65,
    boardChangesPerS: 14,
    shaftOpacity: 0.075,
    shaftSwayRad: 0.045,
    shaftSwayHz: 0.12,
    rainDrops: 40,
    rainSpeedMS: 5,
    splashRadiusM: 0.16,
    splashDurationS: 0.32,
    waterRoughness: 0.16,
    waveStrength: 0.09,
    waveSpeed: 1.2,
    /** Jasność odbić tafli z `reflectBox` (hala kryjówki). */
    waterReflectStrength: 0.9,
    /** Podświetlenie wody w niecce z barwą `tint`. */
    waterTintGlow: 0.3,
    /** Krzywe zwierciadła (`mirror`): jasność odbicia, wygięcie tafli, zasięg i zwłoka jednorazowej sondy. */
    mirrorStrength: 0.85,
    mirrorWarp: 0.05,
    mirrorProbeRangeM: 9,
    mirrorProbeDelayFrames: 40,
    dripPeriodS: 1.8,
  },
  /** Ruchome elementy scenografii: hamowanie linii, luz na bok i odstęp przed czołem pełnych brył, zasięg odgłosów rytmu. */
  movingPieces: {
    rampS: 0.7,
    slackM: 0.01,
    // Bliżej niż ok. 7 cm kontroler Rapiera ciągnie postać za kinematyczną bryłą i wpycha ją w ościeże.
    clearM: 0.1,
    /** Po tylu sekundach czekania linia cofa się przez `retreatS` i robi przejście. */
    waitS: 1.5,
    retreatS: 2,
    beatRangeM: 16,
  },
  /** Ekrany `voiceScreen` (run31): tempo wypisywania, postój gotowego zdania, przerwa i próg „mało zdrowia”. */
  modelVoice: {
    tokenS: 0.11,
    holdS: 2.6,
    idleGapS: 3.2,
    lowHpShare: 0.3,
    redrawHz: 10,
  },
  /** Żywa stacja: parametry oprawy Węzła Kamienna. */
  hideoutAmbience: {
    trainIntervalS: { min: 40, max: 70 },
    trainDurationS: 3.8,
    trainFadeOutFraction: 0.2,
    trainWidthM: 3.4,
    trainHeightM: 1.7,
    trainOpacity: 0.9,
    trainLightBoost: 6,
    dustMax: 64,
    dustSizeM: { min: 0.025, max: 0.055 },
    dustDriftM: 0.24,
    dustDriftHz: 0.13,
    dustOpacity: 0.45,
    steamMax: 40,
    steamRate: 2,
    steamLifeS: 4,
    steamSpeedMS: 0.38,
    steamSpreadM: 0.55,
    steamStartSizeM: 0.18,
    steamEndSizeM: 1.25,
    steamOpacity: 0.28,
    dripMax: 9,
    dripRate: 1.4,
    dripSpeedMS: 7.2,
    dripWidthM: 0.018,
    dripLengthM: 0.17,
    dripOpacity: 0.72,
    lampBuzzStrength: 0.48,
    lampBuzzPeriodS: 0.12,
    lampFailStrength: 0.68,
    lampFailPeriodS: 8,
    lampPulseStrength: 0.32,
    lampPulsePeriodS: 4.8,
  },
  /** Kryjówka: zasięg od oka i margines bryły interakcji (m). */
  hub: {
    /** Ukrycie przewodnika przy stacji celu (m). */
    guideHideRadiusM: 4,
    /** Margines planu stacji wokół stref (m). */
    mapPaddingM: 2,
    /** Podpis strefy na planie: minimalna szerokość i głębokość strefy, margines od rogu, szacunkowa szerokość znaku i wysokość podpisu (m). */
    mapLabelMinWidthM: 5,
    mapLabelMinDepthM: 3,
    mapLabelMarginM: 0.5,
    mapLabelCharM: 0.7,
    mapLabelHeightM: 1.6,
    propCooldownS: 1,
    noodlesCooldownS: 20,
    noodlesWarmthS: 2,
    bagImpulseRadS: 0.8,
    bagGravityRadS2: 3.4,
    bagDamping: 0.75,
    bagMaxAngleRad: 0.5,
    bagRestEpsilon: 0.001,
    bagCeilingM: 4,
    bagRopeRadiusM: 0.018,
    bagRopeSegments: 8,
    bagRimExtraM: 0.02,
    bagRimHeightM: 0.1,
    catSpeedMS: 0.75,
    catRadiusM: 0.22,
    catHeightM: 0.6,
    catStaticClearanceM: 0.6,
    faunaSampleM: 0.1,
    catYieldM: 0.8,
    catYieldConeCos: 0.3,
    catFleeM: 2,
    /** Kot ucieka tylko przed sprintem (chód 7 m/s, sprint 11 m/s). */
    catRunThresholdMS: 8,
    catApproachConeCos: 0.6,
    catFleeSideM: 1.1,
    catFleeSpeedMS: 2.4,
    catFleeCooldownS: 4,
    catGroomChance: 0.3,
    catLieChance: 0.4,
    catGroomMinS: 1.5,
    catGroomMaxS: 3,
    catGroomIntervalMinS: 12,
    catGroomIntervalMaxS: 28,
    catMeowChance: 0.16,
    catMeowCooldownS: 25,
    catDebugDistanceM: 2,
    /** Głaskanie kota: zasięg poziomy (XZ) od gracza (m), czas (s), ułamek czasu na wyciągnięcie i cofnięcie ręki, liczba pociągnięć, długość pociągnięcia (m). */
    catPetRangeM: 2.2,
    catPetDurationS: 1.5,
    catPetStrokes: 2,
    catPetStrokeM: 0.12,
    cutaway: {
      noodlesS: 8,
      catS: 4.5,
      blendInS: 0.6,
      blendOutS: 0.6,
      distanceM: 1.9,
      heightM: 1.45,
      focusHeightM: 1.2,
      catDistanceM: 1.6,
      catEyeM: 1.1,
      catFocusM: 0.55,
      npcSphereM: 0.35,
      minDistanceM: 1,
      wallPadM: 0.25,
      pushM: 0.24,
      biteCount: 4,
      biteBobM: 0.026,
      catStandM: 0.62,
      /** Światło kluczowe ujęcia (lokalnie względem postaci: x w bok, y w górę, z ku celowi). */
      keyLight: {
        intensity: 5,
        distanceM: 3.5,
        offset: [0.35, 2.1, 0.8] as [number, number, number],
      },
      /** Kandydaci kadru (stopnie od kierunku gracz→cel; 0 = kamera przed graczem), w kolejności preferencji. */
      noodlesAnglesDeg: [-75, -90, 90, -110, 110, 60],
      catAnglesDeg: [120, -120, 100, -100, 140, -140],
      bowlStandM: 0.44,
      noodlesPhases: {
        serve: 0.22,
        pickUp: 0.32,
        eat: 0.68,
        putDown: 0.78,
        push: 0.84,
        hide: 0.9,
        take: 0.94,
      },
      catPhases: { kneel: 0.2, stroke: 0.8 },
    },
    /** Linia wzroku interakcji: przesłania tylko bryła, której górna krawędź jest wyżej niż tyle nad podłogą (m). */
    losOccluderMinTopM: 1.4,
    /** Dzieci przy kocie: zasięg (m) od dziecka do odpoczywającego kota, odnowienie (s), czas głaskania (s), odległość od kota (m), zasięg dołączenia drugiego dziecka (m), odległość kota od trasy w debugu (m). */
    kidsCatRangeM: 2.5,
    kidsCatCooldownS: 60,
    kidsCatPetS: 6,
    kidsCatStandM: 0.7,
    kidsCatJoinM: 4,
    kidsCatDebugM: 1.5,
    /** Szczury: długość kroku i wychylenia łap/ogona (proceduralny widok). */
    catStrideM: 0.7,
    catLegSwingRad: 0.55,
    catTailSwingRad: 0.2,
    /** Kot (`hub_cat.glb`): przenikanie klipów, prędkość klipu `walk` bez poślizgu łap i limit przyspieszenia. */
    catAnimFadeS: 0.3,
    catWalkClipSpeedMS: 0.55,
    catWalkMaxTimeScale: 2.5,
    catRimGain: 0.025,
    catEyeGain: 0.3,
    catColor: '#25282d',
    ratColor: '#34312f',
    catEyeColor: '#ffae1a',
    faunaRimColor: '#fff1d6',
    ratMaxActive: 2,
    ratSpeedMinMS: 2.5,
    ratSpeedMaxMS: 3.5,
    ratStartClearanceM: 3,
    ratRetryS: 1,
    ratBurstHz: 8,
    ratBurstFraction: 0.12,
    /** Nocna drezyna bez świateł: pierwszy przejazd i odstęp (s), czas dojazdu i odjazdu (s), postój (s), rozświetlanie latarni (s). */
    nightTrainFirstS: { min: 45, max: 80 },
    nightTrainIntervalS: { min: 260, max: 420 },
    nightTrainRollS: 15,
    nightTrainHoldS: 11,
    nightTrainLanternFadeS: 1.6,
    nightTrainLanternColor: '#ffae1a',
    nightTrainGlowM: 3.4,
    /** Wychylenie dźwigni (rad), jej faza na metr drogi i odstęp stuków na złączach szyn (m). */
    nightTrainLeverRad: 0.3,
    nightTrainLeverRadPerM: 1.7,
    nightTrainJointM: 2.4,
    nightTrainCommentRadiusM: 22,
    /** Poranna łódź: pierwszy kurs (s), wpłynięcie i odpłynięcie (s), przerwa na cumowanie (s), jeden kurs żurawika (s). */
    ferryFirstS: { min: 14, max: 26 },
    ferryGlideS: 26,
    ferryMoorS: 2.4,
    ferryCraneS: 6.4,
    ferryCommentRadiusM: 20,
    /** Zanurzenie (m), kołysanie (Hz, m, rad). */
    ferryDraughtM: 0.06,
    ferryBobHz: 0.23,
    ferryBobM: 0.012,
    ferryRollRad: 0.02,
    /** Drąg: rytm pchnięć (s), chwyt od końca (m), wysuw (m), pochylenie i obrót przewoźnika (rad, 1/s). */
    ferryStrokeS: 3.4,
    ferryPoleGripM: 2.1,
    ferryPoleLiftM: 0.85,
    ferryLeanRad: 0.09,
    ferryTurnRad: 0.6,
    ferryTurnRate: 1.6,
    ferryCrateSkewRad: 0.05,
    ferryLanternColor: '#ffae1a',
    ferryLanternOpacity: 0.85,
    ferryGlowM: 2.6,
    /** Czerpnia Seweryna: krople, kamyki, ruch jałowy (m, rad/s), rozstępowanie przed graczem i fala po nauce spella. */
    mentorDrops: 170,
    mentorLowDropShare: 0.22,
    mentorDropSizeM: { min: 0.006, max: 0.013 },
    mentorStones: 9,
    mentorBobM: 0.012,
    mentorOrbitRadS: 0.09,
    mentorPartRadiusM: 0.65,
    mentorPulseS: 2.4,
    mentorPulseReachM: 9,
    mentorPulseLiftM: 0.3,
    mentorHaloOpacity: 0.32,
    /** Jasność kamertonu znanego spella na poziomach 1–3. */
    mentorForkLevel: [0.55, 0.85, 1.35],
    /** Bilard w barze: prędkość białej po uderzeniu (m/s), opór sukna (m/s²), sprężystość bil i band, podkroki, próg stuku (m/s). */
    billiardCueSpeedMS: { min: 4.3, max: 4.8 },
    billiardFrictionMS2: 0.36,
    billiardBounce: 0.96,
    billiardCushionBounce: 0.74,
    billiardSubsteps: 6,
    billiardClickMinMS: 0.12,
    /** Wieczorny koncert Jarka: pierwszy występ, przerwy (s) i zasięg od sceny (m). */
    concertFirstS: { min: 6, max: 16 },
    concertGapS: { min: 100, max: 170 },
    concertHeardM: 14,
    concertCommentRadiusM: 16,
    concertPoseFadeS: 0.6,
    /** Ruch dłoni: przesunięcie chwytu na gryfie i zamach nad strunami (m). */
    concertGripM: 0.07,
    concertStrumM: 0.07,
    /** Gitara w układzie siedzącej postaci (m, rad). */
    concertGuitar: {
      position: { x: -0.06, y: 0.56, z: 0.27 },
      pitch: -0.18,
      yaw: 0.28,
      roll: 0.26,
    },
    /** Noże w filar: linia rzutu (m od tarczy), drżenie dłoni (m), przerwa między nożami i po serii (s). */
    knifeLineM: 2.75,
    knifeSwayM: 0.085,
    knifeCooldownS: 0.55,
    knifeRoundPauseS: 1.6,
    /** Lot (s), łuk (m), obroty, skręt wbitego noża (rad), punkt wyrzutu względem oka (m), odbicie i spadek pudła. */
    knifeFlightS: 0.3,
    knifeArcM: 0.09,
    knifeTurns: 1.5,
    knifeRollRad: 0.35,
    /** Zwis rękojeści wbitego noża (rad) i skala modelu: oba dla czytelności z linii rzutu. */
    knifeDroopRad: 0.5,
    knifeScale: 1.35,
    knifeHand: { x: 0.24, y: -0.2, z: 0.35 },
    knifeBounceMS: 0.9,
    knifeFallMS2: 9.8,
    /** Seria (max 50): próg rekordu do skomentowania, dobra i słaba seria. */
    knifeRecordMin: 20,
    knifeGoodMin: 34,
    knifePoorMax: 9,
    knifeMarkerColor: '#fff1d6',
    /** Teatrzyk: czas kwestii (stały i na znak, s), cisza (s), odległość, z której widownia „wychodzi” (m). */
    puppetLineBaseS: 1.8,
    puppetCharS: 0.045,
    puppetHushS: 4,
    /** Ostatnia kwestia wybrzmiewa, zanim ktoś zaklaszcze (s). */
    puppetEndS: 0.3,
    /** Światło rampy: siła na lalkach w przerwie i w czasie sztuki, tempo rozjaśniania (1/s). */
    puppetIdleLight: 0.22,
    puppetPlayLight: 0.85,
    puppetLightRate: 3,
    puppetLeaveM: 6,
    /** Ruch kukiełek: rytm mowy (Hz, m), czas gestu (s), skok, ukłon, kiwanie, upadek i zwrot do mówiącego (rad). */
    puppetTalkHz: 3.4,
    puppetTalkM: 0.022,
    puppetMoveS: 0.9,
    puppetHopM: 0.09,
    puppetBowRad: 0.7,
    puppetShakeRad: 0.22,
    puppetShakeHz: 2.2,
    puppetChargeReach: 0.62,
    puppetFallS: 0.45,
    puppetFallRad: 1.45,
    puppetTurnRad: 0.6,
    /** „Ostatni kurs”: zasłona tunelu (s), odcinek z rozpędem i hamowaniem (s), postój z zapowiedzią (s). */
    rideDarkS: 1.4,
    rideRunS: 9,
    rideAccelS: 3,
    rideBrakeS: 2.6,
    rideStopS: 4.4,
    /** Prędkość (m/s), odstęp złączy szyn (m), lampy tunelu na stronę i ich odstęp (m), smuga przy pełnej prędkości. */
    rideSpeedMS: 17,
    rideJointM: 12.5,
    rideLampCount: 6,
    rideLampGapM: 5.2,
    rideStreak: 4.5,
    /** Światła przed kabiną i głębia tunelu (m). */
    rideFrontLamps: 8,
    rideFrontDepthM: 70,
    /** Wychylenie nastawnika (rad) i tempo (1/s). */
    rideLeverRad: 1.5,
    rideLeverRate: 5,
    /** Bramki w śluzie: tempo obrotu (1/s), zasięg przejścia obok słupka (m) i najdłuższy krok liczony jako ruch (m). */
    turnstileRate: 7,
    turnstileReachM: 2.7,
    turnstileMaxStepM: 1.5,
    turnstileColors: { out: '#ffae1a', back: '#6dff4a', passes: '#3d7bff' },
    /** Niebo z żarówek: odstęp od sklepienia (ułamek promienia), promienie (m), jasność i tempo pulsu. */
    starInset: 0.13,
    starRadiusM: 0.2,
    starDustCount: 420,
    starDustRadiusM: 0.062,
    starWireM: 0.035,
    starWireLevel: 0.75,
    starNewestRate: 0.8,
    /** Po tylu sekundach leżenia ktoś w pobliżu zagaduje (s, m); szansa na słowo przy bramce. */
    starsCommentS: 9,
    starsCommentRadiusM: 14,
    gateCommentChance: 0.4,
    /** Jasność drobnych światełek po całej kampanii. */
    starAllBoost: 1.35,
    /** „Nit w rurze”: prędkość (px/s) i jej przyrost na przebyty piksel. */
    arcadeSpeed: { start: 105, max: 260, gainPerPx: 0.0125 },
    /** Zmiana toru (s na tor), widoczny odcinek rury (px), zasięg zetknięcia (px, tory). */
    arcadeLaneS: 0.11,
    arcadeViewPx: 280,
    arcadeReachPx: 17,
    arcadeReachLanes: 0.55,
    /** Odstęp kolumn przeszkód (s) i skrócenie na odcinek rury o długości `arcadeStagePx`. */
    arcadeGapS: { max: 1.15, min: 0.62, perStage: 0.13 },
    arcadeStagePx: 2600,
    arcadePxPerPoint: 10,
    arcadeNutPoints: 15,
    arcadeNutChance: 0.55,
    arcadeHelmetChance: 0.12,
    /** Nietykalność po utracie kasku (s) i przerwa przed kolejnym biegiem (s). */
    arcadeSafeS: 1.2,
    arcadeRetryS: 0.7,
    /** Tafla ekranu (m), odległość rysowania (m) i odświeżanie tablicy (s). */
    arcadeScreenM: { w: 0.56, h: 0.42 },
    arcadeCullM: 9,
    arcadeIdleFrameS: 0.1,
    /** Kolejka na makiecie Tea (m/s). */
    dioramaSpeedMS: 0.2,
    /** Połowa długości i szerokości wnętrza wagonu (m). */
    rideCarHalfM: { x: 6.4, z: 1.15 },
    /** Ponowne ustawienie po wbiciu wszystkich (s), ruch kija (s), odstęp kija od białej (m), zasięg rysowania (m). */
    billiardRerackS: 5,
    billiardStrokeS: 0.22,
    billiardCueGapM: 0.09,
    billiardAimColor: '#fff1d6',
    billiardCullM: 22,
    toyCommentRadiusM: 11,
    /** Drobne sprawy mieszkańców: ile propozycji naraz i ile stoi karta z notatką. */
    favorMaxOpen: 4,
    favorCardS: 7,
    favorGlintColor: '#ffd27a',
    favorGlintM: 0.8,
    favorGlintY: 0.12,
    favorFloatGlintY: 0.3,
    favorGlintHz: 0.7,
    /** Szansa, że ktoś skomentuje wbitą bilę, łódkę albo gitarę (0-1). */
    toyCommentChance: 0.45,
    /** Papierowe łódki: limit, liczba na wejściu, odstęp cudzych (s), odnowienie (s), prąd (m/s), pół szerokości nurtu (m). */
    boatMax: 9,
    boatInitialCount: 2,
    boatStrayS: { min: 55, max: 110 },
    boatCooldownS: 1.2,
    boatSpeedMS: 0.42,
    boatLaneM: 0.9,
    boatWanderM: 0.35,
    boatPull: 0.12,
    boatSettleS: 6,
    /** Zsunięcie z nabrzeża (s), jego łuk (m), miejsce wodowania (z) i krawędź względem skrzynki. */
    boatDropS: 0.9,
    boatHopM: 0.18,
    boatShoreZ: -5.1,
    boatQuayOffset: { x: 0, y: 0.12, z: 0.75 },
    boatBobHz: 0.42,
    boatBobM: 0.012,
    boatYawRad: 0.45,
    boatFadeM: 5,
    boatScale: 2,
    boatGlowM: 2.8,
    boatAuraM: 1.7,
    /** Wierzch skrzynki z łódkami (m). */
    boatStandTopM: 0.5,
    boatCandleColor: '#ffae1a',
    guitarCooldownS: 1.1,
    /** Spadek napięcia: odstęp od początku do początku i pierwszy po wejściu (s), czas trwania (s), poziom minimalny (0-1), promień wyboru komentującego NPC (m). */
    powerDipIntervalS: { min: 240, max: 480 },
    powerDipFirstS: { min: 90, max: 180 },
    powerDipDurationS: 2.5,
    powerDipMinLevel: 0.15,
    powerDipCommentRadiusM: 14,
    /** Krzywa z błyskami: liczba mrugnięć na początku, czas przygaszenia i przerwy (s), poziom w mrugnięciu, spadek do minimum i powrót (s), przerwa przed dodatkowym mrugnięciem przy powrocie (s). */
    powerDipBlinkCount: 3,
    powerDipBlinkS: 0.09,
    powerDipBlinkGapS: 0.07,
    powerDipBlinkLevel: 0.4,
    powerDipFallS: 0.25,
    powerDipRiseS: 0.25,
    powerDipReturnGapS: 0.1,
    /** Krzywa bez błysków (ustawienie dostępności): łagodny spadek i powrót (s). */
    powerDipSoftFallS: 0.5,
    powerDipSoftRiseS: 0.6,
    trainIntervalS: { min: 70, max: 140 },
    trainFirstS: { min: 25, max: 40 },
    trainDurationS: 7,
    trainGain: 0.9,
    trainLowHz: 38,
    trainFilterHz: 130,
    trainToneGain: 0.45,
    /** Drżenie lamp w szczycie przejazdu (0-1; zero przy wyłączonych błyskach), jego częstotliwość (Hz), szansa i promień komentarza (m). */
    trainLampDip: 0.2,
    trainLampHz: 2.3,
    trainCommentChance: 0.6,
    trainCommentRadiusM: 12,
    trainShakeIntensity: 0.16,
    trainShakeS: 1.5,
    trainDustMax: 96,
    trainDustCount: 60,
    trainDustClusters: 4,
    trainDustRadiusM: 3,
    trainDustSpreadM: 0.45,
    trainDustCeilingM: 4.4,
    trainDustCeilingGapM: 0.08,
    trainDustLifeS: 3.6,
    trainDustGravity: -0.8,
    trainDustDriftMS: 0.2,
    trainDustFallMS: 0.3,
    trainDustSizeM: 0.035,
    trainDustOpacity: 0.55,
    trainDustColor: '#b7ada0',
    interactRangeM: 3.5,
    focusPaddingM: 0.2,
    /** Dymek rozmowy z NPC znika po tylu sekundach (albo po odejściu gracza). */
    npcLineS: 5,
    arrivalDelayS: 2.5,
    /** Siadanie: czas przejścia kamery do punktu oka i z powrotem (s) oraz zakres obrotu głowy wokół kierunku siedziska (stopnie). */
    sitBlendS: 0.4,
    sitYawLimitDeg: 100,
    /** Znacznik niewykorzystanej reakcji nad NPC: wysokość nad stopami, obniżenie dla siedzących i niskich póz, rozmiar (m), szerokość względem wysokości, jasność (HDR, bloom), pulsowanie (Hz, amplituda). */
    markerHeightM: 2.25,
    markerSeatedDropM: 0.5,
    markerLowDropM: 0.7,
    markerSizeM: 0.12,
    markerWidthRatio: 0.45,
    markerGlow: 1.8,
    markerPulseHz: 0.8,
    markerPulseAmp: 0.18,
    npcYieldRadiusM: 1.2,
    npcYieldConeCos: 0.5,
    /** Zapas (m) ponad sumę promieni NPC i gracza, przy którym NPC na trasie czeka zamiast go dosunąć. */
    npcContactMarginM: 0.15,
    npcWalkSpeedMS: 1.3,
    npcWalkTurnRadS: 3,
    npcAnimFadeS: 0.25,
    /** Droga na pełny cykl, z ruchu palców w fazie podporu klipów GLB (skala 1). */
    npcWalkCycleM: 1.44,
    npcJogCycleM: 5.5,
    npcNodRangeM: 2.8,
    npcNodDurationS: 0.68,
    npcNodRad: 0.21,
    npcNodConeRad: 0.65,
    /** Odstęp [min, max] s między wstawkami animacji statycznych NPC i długość [min, max] s wstawki. */
    npcIdleVarietyS: [18, 45],
    npcIdleVarietyLenS: [3, 5],
    npcAnimFarM: 18,
    npcAnimFarFrames: 3,
    /** Co ile klatek aktualizuje się mixer NPC poza kadrem i dalej niż `npcAnimFarM` (dt się sumuje). */
    npcAnimHiddenFrames: 20,
    /** Sfera ograniczająca ciała NPC w układzie siatki: środek (m, oś Y) i promień (m); cullowanie kadrem. */
    npcBoundsCenterM: 0.9,
    npcBoundsRadiusM: 1.3,
    /**
     * Kolory stroju cywilów (`npc_civilian.glb`): koszula i spodnie wybierane deterministycznie z id NPC,
     * reszta wspólna. Wierzchnią warstwę barwi `look.shade`.
     */
    npcShirtColors: ['#5b5852', '#4f535a', '#625a50', '#4a4844'],
    npcPantsColors: ['#20232b', '#272624', '#1c2130'],
    npcBootsColor: '#141416',
    npcSkinColor: '#8a8279',
    npcGearColor: '#2f2c28',
    npcMetalColor: '#6d737b',
    /** Mimika mieszkańców: okres i czas mrugnięcia (s), kąt domknięcia powiek (rad). */
    npcBlinkPeriodS: 4.4,
    npcBlinkS: 0.17,
    npcLidCloseRad: 0.95,
    /** Skrzydło: odświeżanie ekranów (Hz), ich jasność, zasięg (m) i podmiana treści (s). */
    wingScreenHz: 8,
    wingScreenGlow: 1.25,
    wingScreenRangeM: 34,
    wingScreenRowS: 0.35,
    /** Rozruch ekranów w nowo kupionej sali (s). */
    wingRevealS: 2.4,
    /** Drony nad halą: skala modelu, kołysanie (m) i przechył w zakręcie (rad). */
    wingFlyerScale: 0.5,
    wingFlyerBobM: 0.12,
    wingFlyerBankRad: 0.22,
    /** Piszący haker: tempo klawiszy (Hz), ruch palca (m), powrót rąk (1/s). */
    typeHz: 3.4,
    typeKeyM: 0.022,
    typeFadeRate: 6,
    /**
     * Straż: chwyt broni (stopy w zerze, przód +Z, lewa ręka +X) i kierunek lufy na posterunku,
     * w marszu i w rozmowie; przechył broni, tempo zmiany pozy (1/s), punkty pasa w układzie broni.
     */
    rifleCarry: {
      post: { grip: [-0.1, 1.17, 0.25], aim: [0.76, -0.46, 0.44] },
      march: { grip: [-0.12, 1.16, 0.25], aim: [0.82, -0.26, 0.42] },
      talk: { grip: [-0.12, 1.12, 0.24], aim: [0.58, -0.76, 0.32] },
      /** Rozmowa z karabinem o lufie dłuższej niż `longReachM` od chwytu: skosem przed sobą, nie w nogę. */
      talkLong: { grip: [-0.12, 1.14, 0.27], aim: [0.72, -0.4, 0.5] },
      longReachM: 0.65,
    },
    rifleCant: 0.25,
    rifleFadeRate: 4,
    rifleStrap: { front: [-0.02, 0.05, -0.36], rear: [-0.01, 0.04, 0.2] },
    /** Komentarz po zakupie: opóźnienie (s), jak długo czeka na ciszę w rozmowach (s) i zasięg (m). Straż zagaduje z tej odległości (m), z przerwą (s). */
    builtRemarkDelayS: 5.5,
    builtRemarkPatienceS: 30,
    builtRemarkRadiusM: 12,
    guardGreetM: 2.6,
    guardGreetPauseS: 25,
    /**
     * Tłum Kamiennej Dolnej: z ilu metrów patrzy na gracza, z ilu odpowiada, skręt tułowia (rad), odstępy
     * idących (m) i połowa szerokości pasa, w którym ustępują sobie; tempo zwrotu (rad/s). Zza drzwi nie
     * wychodzi graczowi bliżej niż `crowdDoorM`.
     */
    crowdLookM: 3.2,
    crowdTalkM: 2.4,
    crowdTurnMaxRad: 0.9,
    crowdYieldM: 1.3,
    crowdGapM: 1.1,
    crowdLaneHalfM: 0.62,
    crowdDoorM: 2.2,
    crowdWalkTurnRadS: 5,
    /**
     * Miejsce dla gracza (m): odstęp, który tłum chce trzymać; najmniejszy, przy którym mija bez zatrzymania;
     * granica zetknięcia; odstęp, na jaki odsuwa się ktoś, do kogo gracz podszedł mimo to; o ile gracz musi odejść dalej, żeby stojący wrócił; najdłuższy krok w tył stojącego
     * i zejście idącego z trasy; z ilu metrów (plus sekunda marszu) idący zaczyna obchodzić. Tempo kroku (m/s).
     */
    crowdClearM: 1.15,
    crowdNarrowM: 0.85,
    crowdTouchM: 0.66,
    crowdKeepM: 0.95,
    crowdReturnM: 0.45,
    crowdStepMaxM: 0.8,
    crowdAsideMaxM: 1.6,
    crowdAsideLookM: 2.6,
    crowdStepMs: 1.3,
    /** Rzucane w przejściu słowo tłumu: przerwa (s). Komunikaty z megafonu: przerwa od–do (s). */
    crowdBarkPauseS: 14,
    crowdMegaphoneS: [50, 90],
    /** Obraz tłumu: klatki wypalonych póz na sekundę, przejście między pozami (s), progi szczegółu (m). */
    crowdBakeFps: 15,
    /** Musztra: chwile ciosów w klipie `jab` (lewa i prawa pięść najdalej z przodu, s) i zasięg odgłosu. */
    crowdStrikeS: [0.2, 1.117],
    crowdStrikeHearM: 26,
    /** Tyle przed końcem postoju (s) ładunek trafia w ręce albo na półkę; reszta to sięganie. */
    crowdCargoS: { load: 0.7, unload: 2.1 },
    crowdFadeS: 0.25,
    crowdNearM: 8,
    crowdMidM: 24,
    crowdFarM: 36,
    crowdLodMarginM: 1,
    /** Oczko siatki, do którego zlepia się postać na dystans i w głębi hali oraz jej rekwizyt (m). */
    crowdLowCellM: 0.05,
    crowdFarCellM: 0.09,
    crowdPropCellM: 0.022,
    /** Ilu mieszkańców rzuci w przejściu słowo o graczu w czasie jednej wizyty. */
    respectGreetsPerVisit: 5,
    /** Co ile sekund kryjówka dopisuje dochód i od ilu minut nieobecności pokazuje raport. */
    hideoutIncomeTickS: 30,
    hideoutReportMinAwayMin: 10,
    /** Pora stacji: opóźnienie i czas napisu z godziną oraz ściemnienie przy drzemce (s). */
    shiftCaptionDelayS: 1.2,
    shiftCaptionS: 5,
    napFadeS: 2.2,
    /** Śpiący: opad głowy na siedząco i skręt na leżąco (rad), oddech (Hz), barwy koców. */
    npcSleepNodRad: 0.62,
    npcSleepTurnRad: 0.55,
    npcSleepBreathHz: 0.22,
    npcBlanketColors: ['#4a4f63', '#5a4c3c', '#3f5148', '#57495f', '#6a5a44'],
    /** Usta przy mówieniu: tempo sylab (Hz), opad dolnej wargi (m) i rozciągnięcie szczeliny ust. */
    npcMouthHz: 4.2,
    npcLipDropM: 0.008,
    npcMouthOpen: 3.2,
    /** Do tej odległości (m) mieszkaniec ma pełną twarz i detale stroju; margines przeciw migotaniu. */
    npcDetailM: 9,
    npcDetailMarginM: 1,
    /** Postacie neutralne: ile koloru lamp przejmują (0..1) i stałe doświetlenie w mroku. */
    npcLightTint: 0.28,
    npcLightFloor: 0.22,
    /** Ludzie na mapach: siła chłodnego brzegu sylwetki. */
    npcEdge: 0.5,
    /** Od tylu metrów (+ margines) giną świecące drobiazgi stroju mniejsze niż `npcGlintSizeM`: na ekranie to jeden piksel. */
    npcGlintM: 22,
    npcGlintSizeM: 0.16,
    /** Oczko, do którego zlepia się broń straży z dystansu (m). */
    npcRifleCellM: 0.022,
    /** Drobne rekwizyty interaktywne (miski, księga, worek) znikają dalej niż tyle metrów od kamery. */
    propCullM: 26,
    /** Podnoszenie wzroku na gracza: limit (rad), szybkość (1/s) i wysokość oczu nad kością głowy (m). */
    npcPitchMaxRad: 0.75,
    npcPitchRate: 4,
    npcEyeAboveHeadM: 0.127,
    /** Dzieci (skala postaci poniżej progu) mają głowę większą względem ciała. */
    npcChildScale: 0.8,
    npcChildHead: 1.22,
    /** Zapas (m) ponad sferę NPC w teście kadru. */
    npcCullMarginM: 0.3,
    npcRouteSampleM: 0.25,
    npcRouteStaticClearanceM: 0.9,
    chatterRadiusM: 5,
    /** Rozmowa rusza dopiero, gdy żadna para uczestników nie stoi dalej od siebie (m). */
    chatterSpreadM: 9,
    /** Rozmowy słychać tylko na swoim piętrze: największa różnica wysokości (m). */
    chatterFloorM: 2.6,
    chatterLineBaseS: 1.8,
    chatterLineCharS: 0.045,
    chatterGapS: 0.45,
    /** Po wysłuchaniu rozmowa wraca najwcześniej po tym czasie (i dopiero gdy grupa nie ma rzadziej słyszanych). */
    chatterCooldownS: 240,
    /** Przerwa grupy NPC po skończonej rozmowie, zanim zacznie inny temat (s). */
    chatterGroupGapS: 25,
    chatterExitMarginM: 1,
    /** NPC zwraca się do gracza w tym zasięgu (m); tułów obraca się z tą prędkością (rad/s). */
    npcTurnRangeM: 4.5,
    npcTurnSpeedRadS: 2,
    /** Maks. odchylenie głowy od tułowia oraz tułowia od pozy bazowej (stojący / siedzący), rad. */
    npcHeadMaxRad: 1,
    npcStandBodyMaxRad: 1.9,
    npcSeatedBodyMaxRad: 0.5,
    fireDefaultSizeM: 0.6,
    /** Płomień beczki: szerokość = size × skala (≤ 0,8 m, mieści się w otworze), wysokość × fireHeightRatio. */
    fireSizeScale: 0.7,
    fireBrightness: 0.85,
    fireOpacity: 0.9,
    fireHeightRatio: 1.45,
    firePlanes: 3,
    fireFlickerHz: 7,
    fireFlickerAmplitude: 0.12,
    fireFlickerSecondaryAmplitude: 0.07,
    /** Płomień zwęża się, gdy strzela w górę (ułamek wychylenia wysokości oddany szerokości). */
    fireSway: 0.3,
    /** Poświaty `glow` (quady bez źródła światła): mnożnik jasności, domyślna jasność, wykładnik spadku gradientu. */
    glowStrength: 1,
    glowDefault: 0.4,
    glowFalloff: 1.3,
    /** Mnożnik podświetlenia plakatów-kasetonów (`poster.glow`). */
    posterGlowStrength: 1,
    fireFlickerSecondaryRate: 2.7,
    fireFlickerSecondaryPhase: 1.3,
    fireSeedPhase: 2.1,
    firePlanePhase: 1.7,
  },
  sandbox: { cubeSpawnHeight: 6 },
  /** S4-03: prototypy eskorty więźnia i wagonu (sceny `escort-test`, `payload-test`). */
  /** Sojusznicy (docs/systems/allies.md). Liczby postaci (zdrowie, zasięgi, broń) są w `src/data/allies`. */
  allies: {
    maxSquad: 4,
    /** Najjaśniejszy punkt stroju: światła lamp dochodzą do tej granicy miękko, więc jasna kurtka zachowuje cienie. */
    clothMaxLight: 0.62,
    /** Ilu członków drużyny gracz bierze do runu, areny i trybów (kryjówka). */
    maxPicked: 2,
    /** Drużyna w runie i na arenie: +25% liczby wrogów w falach na każdego sojusznika. */
    enemyCountPerAlly: 0.25,
    /** W trybach bez fal (Przejęcie, Szturm, Kradzież rdzenia): +15% zdrowia wrogów na sojusznika. */
    enemyHealthPerAlly: 0.15,
    colliderHeightM: 1.75,
    colliderRadiusM: 0.4,
    /** Wysokość środka sylwetki (cel wrogów) i wylotu broni nad stopami. */
    chestM: 1.1,
    muzzleM: 1.35,
    muzzleForwardM: 0.45,
    /** Marsz przy graczu; powyżej `catchUpDistanceM` sojusznik biegnie pełnym `moveSpeed`. */
    walkSpeedScale: 0.6,
    catchUpDistanceM: 8,
    /** Rusza za graczem dopiero po oddaleniu o `followDistanceM + followSlackM`. */
    followSlackM: 1.2,
    arrivalM: 0.6,
    /** Miejsca w szyku za plecami gracza: kolejne sloty co `slotSpreadDeg` na boki. */
    slotSpreadDeg: 40,
    /** Dalej niż `teleportDistanceM` od gracza sojusznik dołącza skokiem za jego plecy. */
    teleportDistanceM: 45,
    teleportBehindM: 3,
    /** Promień ustawienia drużyny wokół checkpointu albo gracza. */
    regroupRadiusM: 1.8,
    orderRangeM: 60,
    orderMoveRangeM: 30,
    focusRangeScale: 1.5,
    focusTimeoutS: 12,
    coverFollowDistanceM: 1.6,
    coverAttackerBias: 0.2,
    coverOrderHpFraction: 0.7,
    /** W rozkazie „za mną”: dalej niż `leashM` przerywa walkę, wraca do niej w `leashResumeM`. */
    leashM: 24,
    leashResumeM: 14,
    /** Gracz bliżej niż `yieldRadiusM` — sojusznik schodzi w bok z przejścia. */
    yieldRadiusM: 1.5,
    yieldSpeedScale: 0.8,
    separationM: 1.3,
    maxStepM: 0.6,
    groundProbeM: 2.5,
    stuckS: 2,
    stuckEpsM: 0.4,
    /** Siatka nawigacji budowana dla pokoi i poziomów bez danych areny. */
    navCellM: 1,
    navClearanceM: 0.45,
    retargetS: 0.25,
    /** Wróg, który ranił gracza w ostatnich `threatMemoryS`, liczy się jako atakujący gracza. */
    threatMemoryS: 3,
    /** Mnożniki odległości przy wyborze celu sojusznika (mniej = większa preferencja). */
    playerAttackerBias: 0.6,
    stickyBias: 0.85,
    /** Rozrzut przy `accuracy = 0`; przy 1 strzał leci w punkt. */
    maxSpreadDeg: 9,
    aimS: 0.35,
    turnRateDegS: 540,
    loseSightS: 1.2,
    repositionChance: 0.35,
    repositionM: 3,
    repositionS: 1.6,
    coverHpFraction: 0.35,
    coverRadiusM: 7,
    coverSamples: 10,
    coverTravelS: 3,
    coverHoldS: 4,
    coverRegenPerS: 6,
    coverRetryS: 6,
    /** Powalony czeka tyle sekund na podniesienie; potem wraca przy checkpoincie albo po fali. */
    downedTimeoutS: 30,
    reviveRadiusM: 2.6,
    reviveHpFraction: 0.5,
    reviveInvulnS: 1.5,
    reviveDecayPerS: 1.5,
    /** Wróg wybiera cel: odległość do sojusznika × `enemyAllyBias` (gracz = 1), bieżący cel × `enemyStickyBias`. */
    enemyAllyBias: 1.25,
    enemyStickyBias: 0.8,
    barkCooldownS: 5,
    barkShowS: 3,
    markerHeightM: 2.08,
    markerSizeM: 0.085,
    hpBarWidthM: 0.6,
    hpBarHeightM: 0.06,
    animFadeS: 0.18,
    shotFlashS: 0.07,
    shotFlashM: 0.07,
    hpBarColor: '#fff1d6',
    hpBarBackColor: '#0a1220',
    /** Powalony: uniesienie leżącej sylwetki i wysokość znacznika. */
    downedLiftM: 0.2,
    downedMarkerM: 0.9,
    /** Chwyt broni w kości dłoni (m i rad w układzie kości, kalibrowane w `Pistol_Aim_Neutral`). */
    /**
     * Broń sojusznika względem kości DEF-hand.R (metry, radiany). Ułożenie przeniesione z gniazda
     * hand_R modelu enemy_gunner (ten sam szkielet) i obrócone o 180°, bo lufy broni gracza są w −Z.
     */
    weaponGrip: {
      x: 0,
      y: 0.075,
      z: 0,
      rotX: 1.3852,
      rotY: -0.03,
      rotZ: 0.042,
      scale: 1,
    },
    downedRingM: 0.75,
    downedPulseHz: 1.2,
  },
  prototypes: {
    escort: {
      maxHealth: 120,
      /** Marsz za graczem; powyżej `catchUpDistanceM` więzień biegnie z `catchUpSpeedMps`. */
      speedMps: 4.5,
      catchUpSpeedMps: 8,
      followDistanceM: 3,
      catchUpDistanceM: 10,
      /** Dalej niż leashM od gracza więzień staje i czeka; rusza ponownie w leashResumeM. */
      leashM: 25,
      leashResumeM: 20,
      /** Uwolnienie: gracz stoi w freeRadiusM przez freeHoldS (jak cele „interact” misji). */
      freeRadiusM: 2.5,
      freeHoldS: 1.5,
      evacRadiusM: 4,
      /** Utknięcie: w `following` przesunięcie < stuckEpsM przez stuckS. */
      stuckS: 2.5,
      stuckEpsM: 0.5,
      unstickMinStepM: 0.5,
      colliderHeightM: 1.7,
      colliderRadiusM: 0.4,
      markerHeightM: 8,
      animFadeS: 0.2,
      /** Cywile celów misji dalej niż tyle metrów nie są rysowani ani animowani. */
      drawDistanceM: 55,
    },
    payload: {
      maxHealth: 400,
      speedMps: 3.5,
      /** Gracz w tym promieniu od wagonu go „pcha” (wagon jedzie). */
      pushRadiusM: 9,
      /** Żywy wróg w tym promieniu zatrzymuje wagon. */
      contestRadiusM: 22,
      /** Połowy wymiarów hurtboxa (model `port_flatcar`: 14 × 3,8 × 3 m). */
      bodyHalfLengthM: 7,
      bodyHalfHeightM: 1.9,
      bodyHalfWidthM: 1.5,
      markerHeightM: 10,
      stopPostHeightM: 4,
    },
  },
  /** Duch najlepszej próby w trybie „Na czas”. */
  ghost: {
    /** Po tym czasie próby nagrywanie ustaje (s). */
    limitS: 900,
    /** Przesunięcie w jednym kroku uznawane za skok pozycji (m). */
    breakStepM: 1.5,
    runMinMps: 0.8,
    /** Czas widoczności różnicy po celu (s). */
    splitShowS: 2.5,
    color: '#36dce7',
    opacity: 0.55,
    /** Zanikanie przy kamerze: pełny od `fadeFarM`, niewidoczny od `fadeNearM`. */
    fadeFarM: 2,
    fadeNearM: 0.9,
    scanLineM: 0.07,
    blendS: 0.15,
    trailS: 0.8,
    trailWidthM: 0.34,
    dissolveS: 1.2,
    fakeSpeedMps: 7,
    /** Przewaga ducha z komendy `ghost fake` (s). */
    fakeLeadS: 1,
  },
};
export type Tuning = typeof tuning;

export function createTuningGui(t: Tuning = tuning): GUI {
  const gui = new GUI({ title: 'NEORYDER — strojenie' });
  function populate(parent: GUI, group: Record<string, unknown>): void {
    for (const [key, value] of Object.entries(group)) {
      if (key === 'panoramaKind')
        parent.add(group, key, ['city', 'forest', 'mountain']);
      else if (typeof value === 'number' || typeof value === 'boolean')
        parent.add(group, key);
      else if (typeof value === 'string' && value.startsWith('#'))
        parent.addColor(group, key);
      else if (typeof value === 'object' && value !== null)
        populate(parent.addFolder(key), value as Record<string, unknown>);
    }
  }
  populate(gui, t);
  return gui;
}
