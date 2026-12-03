<!DOCTYPE html>
<html lang="da">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Hide & Hunt · NFCMedia Play</title>
  <link rel="icon" href="../../assets/favicon.ico" type="image/x-icon">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;800;900&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../../style.css" />
  <link rel="stylesheet" href="hide.css" />
</head>
<body>
  <header id="main-header" class="site-header">
    <div class="container header-inner">
      <a class="brand" href="../../index.html">NFCMEDIA.DK</a>
      <nav class="nav">
        <a href="../index.html">← ALLE SPIL</a>
        <a href="index.html" class="active">HIDE & HUNT</a>
      </nav>
    </div>
  </header>

  <!-- SKÆRM 1: LOBBY START -->
  <main id="lobby-screen" class="lobby-container">
    <div class="hide-card">
      <p class="lead" style="text-align:center;">NFCMEDIA ARCADE · SOCIAL STEALTH (2–6 SPILLERE)</p>
      <h1 class="hide-title">🎭 HIDE & HUNT</h1>
      <p class="sub-text">HIDERS: Gem jer iblandt 35 NPC'er og hack 3 terminaler · HUNTER: Afslør og skyd dem</p>

      <div class="input-group">
        <label for="player-name">DIT SPILLERNAVN</label>
        <input type="text" id="player-name" placeholder="F.eks. Tristan" maxlength="16" />
      </div>

      <div class="lobby-grid">
        <div class="action-box">
          <h3>OPRET LOBBY</h3>
          <p>Vælg map og runde-tid før start.</p>

          <div class="settings-two-col">
            <div class="setting-row">
              <label for="setting-map">VÆLG MAP</label>
              <select id="setting-map">
                <option value="RANDOM" selected>🎲 Random Map</option>
                <option value="PLAZA">🏙️ Bytorvet</option>
                <option value="BAZAR">🏜️ Sandstorm Bazar</option>
                <option value="PARK">🌲 Skovparken</option>
              </select>
            </div>

            <div class="setting-row">
              <label for="setting-time">RUNDE-TID</label>
              <select id="setting-time">
                <option value="120">2 minutter</option>
                <option value="150" selected>2 min 30 sek</option>
                <option value="210">3 min 30 sek</option>
              </select>
            </div>
          </div>

          <button id="create-btn" class="btn-primary">OPRET LOBBY</button>
        </div>

        <div class="divider-txt">ELLER</div>

        <div class="action-box">
          <h3>JOIN LOBBY</h3>
          <p>Indtast den 4-tegns kode fra din ven.</p>
          <div class="join-row">
            <input type="text" id="room-code-input" placeholder="KODE" maxlength="4" />
            <button id="join-btn" class="btn-secondary">JOIN</button>
          </div>
        </div>
      </div>
      <p id="lobby-error" class="error-msg"></p>
    </div>
  </main>

  <!-- SKÆRM 2: VENTERUM -->
  <section id="waiting-screen" class="lobby-container hidden">
    <div class="hide-card" style="text-align:center;">
      <p class="lead">HIDE & HUNT LOBBY · KLAR TIL START</p>
      <h2>DEL DENNE LOBBYKODE MED DINE VENNER:</h2>
      <div class="code-display" id="display-room-code">----</div>
      <p id="waiting-rules-info" class="sub-text" style="margin-bottom:14px;"></p>

      <div style="margin-bottom:20px;">
        <button id="copy-code-btn" class="btn-secondary">KOPIER KODE</button>
        <p id="copy-feedback" class="copy-feedback"></p>
      </div>

      <div class="lobby-players-box">
        <div class="lobby-players-title">SPILLERE I LOBBYEN (<span id="lobby-player-count">1</span>/6)</div>
        <div id="lobby-players-list" class="lobby-players-list"></div>
      </div>

      <div style="max-width:340px; margin:20px auto 0;">
        <button id="host-start-btn" class="btn-primary hidden">START SPILLET NU 🎭</button>
        <p id="guest-wait-msg" class="sub-text hidden">Venter på at lobby-leaderen starter spillet...</p>
      </div>
    </div>
  </section>

  <!-- SKÆRM 3: 3D SPILVERDEN + HUD -->
  <div id="game-container" class="hidden">
    <canvas id="hide-canvas"></canvas>

    <!-- TOP HUD -->
    <div class="hide-hud-top">
      <div class="hud-pill role-pill" id="hud-role-badge">ROLLE: ---</div>
      <div class="hud-pill timer-pill" id="hud-timer">02:30</div>
      <div class="hud-pill objective-pill" id="hud-objectives">TERMINALER: 0/3</div>
      <div class="hud-pill map-pill"><span id="hud-map-name">BYTORVET</span> · KODE: <span id="hud-code">----</span></div>
    </div>

    <div id="alert-banner" class="alert-banner hidden"></div>

    <!-- HACK BAR (KUN FOR HIDERS) -->
    <div id="hack-bar-wrap" class="hack-bar-wrap hidden">
      <div class="hack-title">HACKER TERMINAL... STÅ HELT STILLE!</div>
      <div class="hack-track">
        <div id="hack-fill" class="hack-fill"></div>
      </div>
    </div>

    <!-- BUND HUD -->
    <div class="hide-hud-bottom">
      <div id="hunter-controls-hud" class="hud-bottom-box hidden">
        <span class="ammo-badge">🎯 PATRONER: <strong id="hud-ammo">3 / 3</strong></span>
        <span class="hint-txt">Venstreklik på en mistænkt for at skyde · Pas på civile! · ESC: Pause</span>
      </div>

      <div id="hider-controls-hud" class="hud-bottom-box hidden">
        <span class="hider-badge" id="hud-hider-status">🟢 SKJULT I MÆNGDEN</span>
        <span class="hint-txt">WASD / Piletaster: Gå · Stå ved grøn terminal for at hacke · ESC: Pause</span>
      </div>
    </div>

    <!-- PAUSE OVERLAY (ESC) -->
    <div id="pause-overlay" class="lock-overlay hidden">
      <div class="lock-box">
        <h2>PAUSE</h2>
        <p>Tryk på knappen nedenfor for at vende tilbage til spillet eller afslutte.</p>
        <div style="display:flex; flex-direction:column; gap:10px;">
          <button id="resume-btn" class="btn-primary">FORTSÆT SPIL</button>
          <button onclick="location.href='../index.html'" class="btn-secondary" style="width:100%;">← TILBAGE TIL MENU</button>
        </div>
      </div>
    </div>

    <!-- GAME OVER MODAL -->
    <div id="gameover-modal" class="lock-overlay hidden">
      <div class="lock-box gameover-box" style="text-align:center;">
        <p class="lead">RUNDEN ER SLUT</p>
        <h2 id="gameover-title" style="font-size:30px; margin:6px 0;">HIDERNE VANDT!</h2>
        <p id="gameover-reason" style="margin-bottom:14px;"></p>
        <div id="gameover-roles-list" class="final-standings"></div>

        <!-- HOST KAN VÆLGE NÆSTE MAP DIREKTE -->
        <div id="next-map-host-section" class="next-map-section hidden">
          <p class="next-map-label">VÆLG NÆSTE MAP FOR AT SPILLE VIDERE:</p>
          <div class="next-map-grid">
            <button type="button" class="map-vote-btn" data-map="RANDOM">🎲 Random</button>
            <button type="button" class="map-vote-btn" data-map="PLAZA">🏙️ Bytorvet</button>
            <button type="button" class="map-vote-btn" data-map="BAZAR">🏜️ Sandstorm Bazar</button>
            <button type="button" class="map-vote-btn" data-map="PARK">🌲 Skovparken</button>
          </div>
        </div>

        <p id="next-map-guest-msg" class="sub-text hidden" style="margin-top:16px;">
          Venter på at lobby-leaderen starter næste runde...
        </p>

        <button type="button" onclick="location.href='../index.html'" class="btn-secondary" style="margin-top:16px; width:100%;">← GÅ TIL MENU</button>
      </div>
    </div>
  </div>

  <script type="module" src="hide.js"></script>
</body>
</html>
