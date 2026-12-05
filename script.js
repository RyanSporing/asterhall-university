/* Asterhall University — local player-system + playable Sudoku prototype (NOT production authentication).
 * Keep provisional balancing values in this configuration block.
 */
(() => {
  "use strict";
  const SCHEMA_VERSION = 1;
  const STORE = {
    guest: "asterhall-v1-guest",
    student: "asterhall-v1-student",
    active: "asterhall-v1-active",
  };
  const DIFFICULTIES = [
    "Beginner",
    "Amateur",
    "Intermediate",
    "Advanced",
    "Expert",
    "Master",
  ];
  const CHECKERS_DIFFICULTIES = [
    "Beginner",
    "Amateur",
    "Intermediate",
    "Advanced",
    "Expert",
    "Master",
  ];
  // ==================================================
  // ASTERHALL — PUZZLE SELECTION ARTWORK
  // ==================================================

  const PUZZLE_SELECTION_FILES = [
    "01_Beginner.png",
    "02_Amateur.png",
    "03_Intermediate.png",
    "04_Advanced.png",
    "05_Expert.png",
    "06_Master.png",
  ];

  const PUZZLE_SELECTION_THEMES = [
    {
      instructor: "Noodlewild",
      accent: "#36A9FF",
      glow: "#168DFF",
      background: "#101C38",
    },
    {
      instructor: "Noodlewild",
      accent: "#36A9FF",
      glow: "#168DFF",
      background: "#101C38",
    },
    {
      instructor: "Noodlewild",
      accent: "#36A9FF",
      glow: "#168DFF",
      background: "#101C38",
    },
    {
      instructor: "Bramblepop",
      accent: "#B6E85C",
      glow: "#86C92C",
      background: "#142719",
    },
    {
      instructor: "Bramblepop",
      accent: "#FFB34D",
      glow: "#FF8C24",
      background: "#302018",
    },
    {
      instructor: "Wyrn — The Warden",
      accent: "#C17AFF",
      glow: "#9E40FF",
      background: "#241536",
    },
  ];

  function getPuzzleSelectionArtwork(gameId, difficultyIndex) {
    return `assets/puzzle-selection/${gameId}/${PUZZLE_SELECTION_FILES[difficultyIndex]}`;
  }
  const MASTERY_RANKS = [
    "Beginner",
    "Novice",
    "Apprentice",
    "Adept",
    "Expert",
    "Virtuoso",
    "Grandmaster",
  ];

  const MASTERY_REQUIREMENTS = [0, 5, 10, 20, 30, 40, 50];
  // ASTERHALL — Official University XP Rewards
  const XP_BY_DIFFICULTY = Object.freeze({
    Beginner: 3,
    Amateur: 5,
    Intermediate: 8,
    Advanced: 12,
    Expert: 16,
    Master: 20,
  });

  const FAILURE_XP_BY_DIFFICULTY = Object.freeze({
    Beginner: 1,
    Amateur: 2,
    Intermediate: 4,
    Advanced: 6,
    Expert: 8,
    Master: 10,
  });
  // ASTERHALL — Official University Level Progression
  const MAX_UNIVERSITY_LEVEL = 100;
  const GUEST_LEVEL_CAP = 10;

  const LEVEL_STARTS = (() => {
    const thresholds = [0, 3, 10, 24, 45, 75, 115, 165, 230, 310, 400];

    for (let level = 11; level <= MAX_UNIVERSITY_LEVEL; level++) {
      const n = level - 10;

      const requiredXp = 5 * Math.round((90 + 2 * n + 0.18 * n * n) / 5);

      thresholds.push(thresholds[level - 1] + requiredXp);
    }

    return Object.freeze(thresholds);
  })();
  // Proposed, one-time milestone, currently tested with Beginner Sudoku completions only.
  const BEGINNER_MERIT_MILESTONE = {
    count: 10,
    merit: 100,
    id: "sudoku_beginner_10",
  };
  const GAMES = {
    sudoku: {
      label: "Sudoku",
      icon: "▦",
      type: "puzzle",
      genre: "LOGIC · NUMBERS",
      description:
        "Fill the grid with digits so each row, column, and section contains each digit once.",
    },
    checkers: {
      label: "Checkers",
      icon: "♟",
      type: "match",
      category: "board",
      genre: "STRATEGY · BOARD GAME",
      description:
        "Challenge an opponent across the board, capturing pieces and crowning kings.",
    },
    mahjong: {
      label: "Mahjong Solitaire",
      icon: "▱",
      type: "puzzle",
      genre: "PATTERNS · TILE MATCHING",
      description:
        "Pair matching free tiles to clear the board. The puzzle ends when all tiles are removed.",
    },
    nonograms: {
      label: "Nonograms",
      icon: "▧",
      type: "puzzle",
      genre: "DEDUCTION · PICTURE PUZZLES",
      description:
        "Read row and column clues to uncover the picture inside the grid.",
    },
  };
  let profile = null;
  let activeType = null;
  let activeTab = "overview";
  let activeView = "welcome";
  let selectedGame = null;
  // ASTERHALL — PUZZLE SELECTION STATE

  let puzzleSelectionGame = null;
  let puzzleSelectionDifficulty = 0;
  let toastTimer = null;
  let checkersSessionId = null;
  let pendingCheckersSettings = null;
  let mahjongSessionId = null;
  let pendingNonogramsResult = null;
  const $ = (id) => document.getElementById(id);
  const safe = (str) =>
    String(str).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const number = (x) => Number(x || 0).toLocaleString("en-US");
  const dateDisplay = (iso) => {
    const value = new Date(iso);
    return Number.isNaN(value.getTime())
      ? "Unknown"
      : value.toLocaleDateString(undefined, {
          year: "numeric",
          month: "short",
          day: "numeric",
        });
  };
  const durationText = (secs) => {
    if (secs === null || secs === undefined || secs === "") return "Untimed";
    const n = Number(secs);
    return Number.isFinite(n)
      ? `${Math.floor(n / 60)}m ${String(n % 60).padStart(2, "0")}s`
      : "—";
  };

  function readJSON(key) {
    try {
      const s = localStorage.getItem(key);
      return s ? JSON.parse(s) : null;
    } catch {
      return null;
    }
  }
  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      notify(
        "Browser storage is unavailable. Progress may not survive a refresh.",
      );
      return false;
    }
  }
  function removeKey(key) {
    try {
      localStorage.removeItem(key);
    } catch {}
  }
  function uniqueId() {
    return window.crypto && typeof window.crypto.randomUUID === "function"
      ? window.crypto.randomUUID()
      : `local-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  }
  function initialStats() {
    return {
      played: 0,
      completed: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      xpEarned: 0,
      masteryRank: MASTERY_RANKS[0],
      byDifficulty: Object.fromEntries(DIFFICULTIES.map((d) => [d, 0])),
      bestTimes: {},
    };
  }
  function createProfile(type, name) {
    return {
      schemaVersion: SCHEMA_VERSION,
      id: uniqueId(),
      accountType: type,
      displayName: name,
      createdAt: new Date().toISOString(),
      totalXp: 0,
      merit: 0,
      games: Object.fromEntries(
        Object.keys(GAMES).map((id) => [id, initialStats()]),
      ),
      achievements: [],
      ownedCosmetics: [],
      appearance: normalizeStudentAppearance(),
      history: [],
    };
  }
  function isValidProfile(p) {
    return (
      !!p &&
      p.schemaVersion === SCHEMA_VERSION &&
      ["guest", "student"].includes(p.accountType) &&
      typeof p.displayName === "string" &&
      Number.isFinite(p.totalXp) &&
      typeof p.games === "object" &&
      p.games !== null &&
      Array.isArray(p.history) &&
      Array.isArray(p.achievements)
    );
  }
  function migrateDifficultyNames(p) {
    if (!p) return p;

    // Preserve existing game statistics.
    Object.values(p.games || {}).forEach((stats) => {
      if (
        stats.byDifficulty &&
        Object.hasOwn(stats.byDifficulty, "Impossible")
      ) {
        stats.byDifficulty.Master =
          Number(stats.byDifficulty.Master || 0) +
          Number(stats.byDifficulty.Impossible || 0);

        delete stats.byDifficulty.Impossible;
      }

      if (stats.bestTimes && Object.hasOwn(stats.bestTimes, "Impossible")) {
        const times = [
          stats.bestTimes.Master,
          stats.bestTimes.Impossible,
        ].filter((time) => Number.isFinite(time) && time > 0);

        if (times.length) {
          stats.bestTimes.Master = Math.min(...times);
        }

        delete stats.bestTimes.Impossible;
      }
    });

    // Preserve historical results.
    (p.history || []).forEach((entry) => {
      if (entry.difficulty === "Impossible") {
        entry.difficulty = "Master";
      }
    });

    // Preserve unfinished Sudoku puzzles.
    if (p.sudokuDraft?.difficulty === "Impossible") {
      p.sudokuDraft.difficulty = "Master";
    }

    return p;
  }

  function saved(type) {
    const p = readJSON(STORE[type]);

    if (!isValidProfile(p) || p.accountType !== type) {
      return null;
    }

    return migrateDifficultyNames(p);
  }
  function persist() {
    if (profile && activeType) {
      writeJSON(STORE[activeType], profile);
      writeJSON(STORE.active, activeType);
    }
  }
  function levelThreshold(level) {
    const target = Math.max(
      0,
      Math.min(MAX_UNIVERSITY_LEVEL, Math.floor(level)),
    );

    return LEVEL_STARTS[target];
  }

  function universityLevel(totalXp) {
    const xp = Math.max(0, Number(totalXp) || 0);

    const maximumLevel =
      activeType === "guest" ? GUEST_LEVEL_CAP : MAX_UNIVERSITY_LEVEL;

    let level = 0;

    while (level < maximumLevel && xp >= levelThreshold(level + 1)) {
      level++;
    }

    return level;
  }
  function qualifyingMasteryWins(stats, minimumDifficulty) {
    return DIFFICULTIES.slice(minimumDifficulty).reduce(
      (total, difficulty) =>
        total + Number(stats.masteryWins?.[difficulty] || 0),
      0,
    );
  }

  function calculateMasteryRank(stats) {
    let stage = 0;

    for (let next = 1; next <= 6; next++) {
      const wins = qualifyingMasteryWins(stats, next - 1);

      if (wins < MASTERY_REQUIREMENTS[next]) break;

      stage = next;
    }

    return MASTERY_RANKS[stage];
  }

  function getGame(id) {
    if (!Object.hasOwn(GAMES, id)) throw new Error("Unknown Asterhall game");

    if (!profile.games || typeof profile.games !== "object") profile.games = {};

    const stats = (profile.games[id] ||= initialStats());

    if (!stats.byDifficulty)
      stats.byDifficulty = Object.fromEntries(DIFFICULTIES.map((d) => [d, 0]));

    if (!stats.bestTimes) stats.bestTimes = {};

    // Recover existing legitimate mastery progress once.
    if (!stats.masteryWins) {
      stats.masteryWins = Object.fromEntries(DIFFICULTIES.map((d) => [d, 0]));

      (profile.history || []).forEach((entry) => {
        if (
          entry.game === id &&
          entry.source === `played-${id}` &&
          ["won", "completed"].includes(entry.result)
        ) {
          const difficulty =
            entry.difficulty === "Impossible" ? "Master" : entry.difficulty;

          if (DIFFICULTIES.includes(difficulty)) {
            stats.masteryWins[difficulty]++;
          }
        }
      });
    }

    stats.masteryRank = calculateMasteryRank(stats);

    return stats;
  }
  function notify(message) {
    const t = $("toast");
    t.textContent = message;
    t.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("visible"), 4100);
  }

  // The four games can be selected ONLY after opening the Puzzle Library from campus.
  function setActiveView(view) {
    if (view !== "campus") {
      setCampusMenu(false);
    }
    if (activeView === "campus" && view !== "campus" && view !== "hub") {
      $("campusFrame").removeAttribute("src");
    }
    if (activeView === "sudoku" && view !== "sudoku") sudoku.leave();
    if (activeView === "checkers" && view !== "checkers") {
      pendingCheckersSettings = null;
      checkersSessionId = null;

      $("checkersFrame").removeAttribute("src");
    }
    if (activeView === "mahjong" && view !== "mahjong") {
      $("mahjongFrame").removeAttribute("src");
      mahjongSessionId = null;
    }

    if (activeView === "nonograms" && view !== "nonograms") {
      $("nonogramsFrame").removeAttribute("src");

      pendingNonogramsResult = null;
    }
    if (view !== "campus" && view !== "hub") {
      $("campusFrame").removeAttribute("src");
    }

    if (view === "hub") {
      $("campusFrame").blur();
    }
    activeView = view;
    $("sudokuView").hidden = view !== "sudoku";
    $("checkersView").hidden = view !== "checkers";
    $("mahjongView").hidden = view !== "mahjong";
    $("nonogramsView").hidden = view !== "nonograms";
    $("welcomeView").hidden = view !== "welcome";
    $("campusView").hidden =
      view !== "campus" &&
      !(view === "hub" && $("campusFrame").getAttribute("src"));
    $("libraryView").hidden = view !== "library";
    $("hubView").hidden = view !== "hub";
    $("navWelcome").classList.toggle("active", view === "welcome");
    $("navCampus").classList.toggle(
      "active",
      [
        "campus",
        "library",
        "sudoku",
        "checkers",
        "mahjong",
        "nonograms",
      ].includes(view),
    );
    $("navHub").classList.toggle("active", view === "hub");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function activate(p) {
    profile = p;

    // Restore or initialize the student's appearance.
    profile.appearance = normalizeStudentAppearance(profile.appearance);

    activeType = p.accountType;
    persist();
    renderAll();
    showCampus();
  }
  function showWelcome() {
    setActiveView("welcome");
  }
  function showCampus(returnFromLibrary = false) {
    if (!profile) {
      notify("Choose a guest or demo student profile first.");
      showWelcome();
      return;
    }

    const level = universityLevel(profile.totalXp);

    $("campusIdentity").textContent = `${profile.displayName} · Level ${level}`;

    setActiveView("campus");

    const frame = $("campusFrame");

    if (!frame.getAttribute("src")) {
      frame.src =
        "games/campus/campus.html?v=5" +
        (returnFromLibrary === true ? "&spawn=library" : "");
    }
  }
  // ==================================================
  // ASTERHALL — INTERACTIVE PUZZLE LIBRARY
  // ==================================================

  function setLibraryCatalog(category = null) {
    const grid = $("libraryGrid");

    if (!grid) return;

    grid.classList.toggle("catalog-open", category !== null);

    grid.dataset.category = category || "all";

    const heading = $("libraryCatalogHeading");

    if (heading) {
      heading.textContent =
        category === "visual" ? "Visual & Spatial" : "Puzzle Catalog";
    }
  }

  function setupLibraryInterior() {
    const grid = $("libraryGrid");

    if (!grid || $("libraryInterior")) return;

    const scene = document.createElement("div");

    scene.id = "libraryInterior";

    scene.innerHTML = `
    <img
      src="assets/puzzle_library.png"
      alt="Asterhall University Puzzle Library"
      class="library-interior-image"
      draggable="false"
    >

    <button
      type="button"
      class="library-interaction"
      data-library-entry="logic"
      aria-label="Enter Logic and Numbers"
      style="--x:12.5%; --y:53%;"
    >
      <span>✦</span>
      <small>Logic & Numbers</small>
    </button>

    <button
      type="button"
      class="library-interaction"
      data-library-entry="strategy"
      aria-label="Enter Strategy"
      style="--x:50%; --y:48%;"
    >
      <span>✦</span>
      <small>Strategy</small>
    </button>

    <button
      type="button"
      class="library-interaction"
      data-library-entry="visual"
      aria-label="Enter Visual and Spatial"
      style="--x:71.5%; --y:55%;"
    >
      <span>✦</span>
      <small>Visual & Spatial</small>
    </button>

    <button
      type="button"
      class="library-interaction catalog-interaction"
      data-library-entry="catalog"
      aria-label="Open Puzzle Catalog"
      style="--x:50%; --y:59%;"
    >
      <span>✦</span>
      <small>Puzzle Catalog</small>
    </button>
  `;

    grid.before(scene);

    grid.insertAdjacentHTML(
      "afterbegin",
      `
      <div class="library-catalog-header">

        <h2 id="libraryCatalogHeading">
          Puzzle Catalog
        </h2>

        <button
          type="button"
          id="closeLibraryCatalog"
          aria-label="Close Puzzle Catalog"
        >
          ×
        </button>

      </div>
    `,
    );

    scene.addEventListener("click", (event) => {
      const marker = event.target.closest("[data-library-entry]");

      if (!marker) return;

      switch (marker.dataset.libraryEntry) {
        case "logic":
          openGameDetail("sudoku");
          break;

        case "strategy":
          openGameDetail("checkers");
          break;

        case "visual":
          setLibraryCatalog("visual");
          break;

        case "catalog":
          setLibraryCatalog("all");
          break;
      }
    });

    $("closeLibraryCatalog").addEventListener("click", () =>
      setLibraryCatalog(null),
    );

    $("backToLibraryGrid").textContent = "← Return to Library";
  }
  function showLibrary() {
    if (!profile) {
      showWelcome();
      return;
    }
    selectedGame = null;
    $("libraryGrid").hidden = false;
    setLibraryCatalog(null);
    $("libraryDetail").hidden = true;
    $("libraryFootnote").hidden = false;
    setActiveView("library");
  }
  function showHub(tab) {
    if (!profile) {
      notify("Choose a guest or demo student profile first.");
      showWelcome();
      return;
    }
    if (typeof tab === "string") activeTab = tab;
    renderAll();
    setActiveView("hub");
  }
  // ==================================================
  // ASTERHALL — UNIVERSAL PUZZLE SELECTION CONTROLLER
  // ==================================================
  // ==================================================
  // ASTERHALL — CHECKERS DIFFICULTY BADGE ARTWORK
  // ==================================================

  function createCheckerBadgeArtwork(index) {
    const gold = `badgeGold${index}`;

    function checker(x, y, color, crown = false) {
      return `
      <g transform="translate(${x} ${y})">

        <path
          d="M-24 0 V8 A24 13 0 0 0 24 8 V0 Z"
          fill="#99702f"
          stroke="#eac575"
          stroke-width="1.5"
        />

        <ellipse
          cy="0"
          rx="24"
          ry="13"
          fill="${color}"
          stroke="url(#${gold})"
          stroke-width="2"
        />

        <ellipse
          rx="19"
          ry="10"
          fill="none"
          stroke="#c5a04b"
          stroke-width="1"
        />

        ${
          crown
            ? `
              <path
                d="M-14 3 L-17 -7 L-8 -2 L0 -9
                   L8 -2 L17 -7 L14 3 Z"
                fill="url(#${gold})"
              />

              <path
                d="M-14 6 Q0 9 14 6"
                fill="none"
                stroke="#f8d991"
                stroke-width="2"
              />
            `
            : `
              <path
                d="M0 -9 L4 -3 L14 0 L4 3
                   L0 9 L-4 3 L-14 0 L-4 -3 Z"
                fill="url(#${gold})"
              />
            `
        }

      </g>
    `;
    }

    let artwork = "";

    switch (index) {
      case 0:
        artwork = checker(60, 59, "#263d60");
        break;

      case 1:
        artwork = checker(73, 45, "#e8dfc9") + checker(47, 67, "#263d60");
        break;

      case 2:
        artwork =
          checker(60, 36, "#263d60") +
          checker(38, 65, "#e8dfc9") +
          checker(82, 65, "#263d60");
        break;

      case 3:
        artwork =
          checker(60, 75, "#263d60") +
          checker(60, 35, "#263d60") +
          `
          <path
            d="M27 43 V64 M21 58 L27 64 L33 58
               M93 43 V64 M87 58 L93 64 L99 58"
            fill="none"
            stroke="#f5d58b"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        `;
        break;

      case 4:
        artwork = checker(60, 70, "#263d60") + checker(60, 54, "#263d60");
        break;

      case 5:
        artwork = checker(60, 70, "#463267") + checker(60, 54, "#463267", true);
        break;
    }

    return `
    <svg
      viewBox="0 0 120 110"
      aria-hidden="true"
      class="selection-badge-artwork"
    >
      <defs>
        <linearGradient id="${gold}" x2="0.6" y2="1">
          <stop offset="0%" stop-color="#fff0b5"/>
          <stop offset="40%" stop-color="#e9bb65"/>
          <stop offset="75%" stop-color="#986125"/>
          <stop offset="100%" stop-color="#f6d78a"/>
        </linearGradient>
      </defs>

      ${artwork}

    </svg>
  `;
  }

  // ==================================================
  // ASTERHALL — INTERACTIVE DIFFICULTY BADGES
  // ==================================================

  function buildPuzzleSelectionDifficulties() {
    const container = $("puzzleSelectionDifficulties");

    container.innerHTML = CHECKERS_DIFFICULTIES.map(
      (difficulty, index) => `
      <button
        type="button"
        class="selection-difficulty-badge"
        data-difficulty-index="${index}"
        aria-label="${difficulty} difficulty"
        aria-pressed="false"
      >
        <span class="selection-badge-shield"></span>

        <span class="selection-badge-top-star">✦</span>

        ${createCheckerBadgeArtwork(index)}

        <span class="selection-badge-name">
          ${difficulty}
        </span>

        <span class="selection-badge-bottom-star">✦</span>
      </button>
    `,
    ).join("");

    container
      .querySelectorAll(".selection-difficulty-badge")
      .forEach((button) => {
        button.addEventListener("click", () => {
          setPuzzleSelectionDifficulty(Number(button.dataset.difficultyIndex));
        });
      });
  }
  function openPuzzleSelection(gameId) {
    if (!profile || !Object.hasOwn(GAMES, gameId)) return;

    puzzleSelectionGame = gameId;
    puzzleSelectionDifficulty = 0;
    selectedGame = gameId;

    $("puzzleSelectionView").hidden = false;

    buildPuzzleSelectionDifficulties();

    updatePuzzleSelection();
  }

  function closePuzzleSelection() {
    $("puzzleSelectionView").hidden = true;

    puzzleSelectionGame = null;

    showLibrary();
  }

  function setPuzzleSelectionDifficulty(index) {
    puzzleSelectionDifficulty = (index + 6) % 6;

    updatePuzzleSelection();
  }

  function updatePuzzleSelection() {
    if (!puzzleSelectionGame) return;

    const difficultyIndex = puzzleSelectionDifficulty;

    const theme = PUZZLE_SELECTION_THEMES[difficultyIndex];

    const view = $("puzzleSelectionView");

    const artwork = $("puzzleSelectionArtwork");

    // Update the difficulty artwork.
    const artworkPath = getPuzzleSelectionArtwork(
      puzzleSelectionGame,
      difficultyIndex,
    );

    artwork.src = artworkPath;

    artwork.alt =
      `${GAMES[puzzleSelectionGame].label} — ` +
      CHECKERS_DIFFICULTIES[difficultyIndex];

    // Update the instructor's visual theme.
    view.style.setProperty("--selection-accent", theme.accent);

    view.style.setProperty("--selection-glow", theme.glow);

    view.style.setProperty("--selection-background", theme.background);

    view.dataset.difficulty =
      CHECKERS_DIFFICULTIES[difficultyIndex].toLowerCase();

    view.dataset.game = puzzleSelectionGame;
    // Update the selected difficulty badge.

    $("puzzleSelectionDifficulties")
      .querySelectorAll(".selection-difficulty-badge")
      .forEach((button) => {
        const index = Number(button.dataset.difficultyIndex);

        const isSelected = index === puzzleSelectionDifficulty;

        button.classList.toggle("is-selected", isSelected);

        button.setAttribute("aria-pressed", String(isSelected));
      });
    console.log(
      "ASTERHALL SELECTION:",
      puzzleSelectionGame,
      CHECKERS_DIFFICULTIES[difficultyIndex],
      theme.instructor,
    );
  }
  function openGameDetail(gameId) {
    if (!profile || !Object.hasOwn(GAMES, gameId) || activeView !== "library")
      return;

    selectedGame = gameId;

    const game = GAMES[gameId];

    $("detailName").textContent = game.label;
    $("detailGenre").textContent = game.genre;
    $("detailDescription").textContent = game.description;
    $("detailEmblem").textContent = game.icon;
    $("detailRecordTitle").textContent = `${game.label} Progress`;

    $("libraryDifficulty").value =
      gameId === "sudoku" ? sudoku.savedDifficulty() || "Beginner" : "Beginner";

    const sudokuPlayable = gameId === "sudoku";
    const checkersPlayable = gameId === "checkers";
    const mahjongPlayable = gameId === "mahjong";
    const nonogramsPlayable = gameId === "nonograms";
    $("checkersMatchSettings").hidden = !checkersPlayable;

    if (checkersPlayable) {
      $("checkersHouseRules").hidden =
        $("checkersMatchMode").value !== "casual";
    }

    // Godot games choose difficulty inside the game.
    $("libraryDifficulty").closest("label").hidden =
      checkersPlayable || mahjongPlayable || nonogramsPlayable;

    // Sudoku keeps its existing mode selector.
    $("sudokuModeChooser").hidden = !sudokuPlayable;

    $("librarySudokuMode").value = sudokuPlayable
      ? sudoku.savedMode() || "timed"
      : "timed";

    // Show the matching Play button.
    $("detailPlaySudoku").hidden = !sudokuPlayable;
    $("detailPlayCheckers").hidden = !checkersPlayable;
    $("detailPlayMahjong").hidden = !mahjongPlayable;
    $("detailPlayNonograms").hidden = !nonogramsPlayable;

    // All four games now have playable builds.
    $("detailTestResult").hidden = true;

    if (sudokuPlayable) {
      $("detailGameStatus").textContent = "Playable now · Sudoku";

      $("detailGameStatusText").textContent =
        "Solve a real 9 × 9 Sudoku and save your completed result.";

      $("detailGameplayNote").textContent =
        "Choose Timed or Classic Mode before starting.";
    } else if (checkersPlayable) {
      $("detailGameStatus").textContent =
        "Playable now · Asterhall 3D Checkers";

      $("detailGameStatusText").textContent =
        "Play Asterhall Checkers against six CPU difficulties, including Master.";

      $("detailGameplayNote").textContent =
        "Choose your match type, difficulty and preferred settings before starting.";
    } else if (mahjongPlayable) {
      $("detailGameStatus").textContent = "Playable now · Asterhall 3D Mahjong";

      $("detailGameStatusText").textContent =
        "Match free tiles across six difficulty levels. Results count toward university XP.";

      $("detailGameplayNote").textContent =
        "Choose your difficulty on the Mahjong start screen. Completing a puzzle records XP.";
    } else if (nonogramsPlayable) {
      $("detailGameStatus").textContent = "Playable now · Asterhall Nonograms";

      $("detailGameStatusText").textContent =
        "Discover 48 picture puzzles across six difficulties and two game modes.";

      $("detailGameplayNote").textContent =
        "Choose Normal or Color Nonograms and your difficulty inside the game.";
    }

    $("libraryGrid").hidden = true;
    $("libraryDetail").hidden = false;
    $("libraryFootnote").hidden = true;

    renderGameDetailStats();

    $("libraryDetail").scrollIntoView({
      block: "start",
      behavior: "instant",
    });
  }

  // ==================================================
  // ASTERHALL — CHECKERS MATCH LAUNCH
  // ==================================================

  function startCheckers() {
    if (!profile || selectedGame !== "checkers") return;
    if (activeView !== "library") return;

    // Store the selected settings before loading Godot.
    pendingCheckersSettings = {
      mode: $("checkersMatchMode").value,
      difficulty: $("checkersDifficulty").value,
      moveAssist: $("checkersMoveAssist").checked,

      houseRules: {
        forcedCaptures: $("checkersForcedCaptures").checked,
        multipleJumps: $("checkersMultipleJumps").checked,
        backwardCaptures: $("checkersBackwardCaptures").checked,
        flyingKings: $("checkersFlyingKings").checked,
        continuousCrowning: $("checkersContinuousCrowning").checked,
      },
    };

    checkersSessionId = uniqueId();

    console.log("ASTERHALL: Preparing Checkers match", pendingCheckersSettings);

    setActiveView("checkers");

    $("checkersFrame").src = "games/checkers/Asterhall_Checkers_Web.html";
  }

  // ==================================================
  // ASTERHALL — CHECKERS GODOT CONNECTION
  // ==================================================

  function receiveCheckersConnection(event) {
    const frame = $("checkersFrame");

    if (
      !profile ||
      activeView !== "checkers" ||
      !checkersSessionId ||
      !pendingCheckersSettings ||
      event.origin !== window.location.origin ||
      event.source !== frame.contentWindow
    ) {
      return;
    }

    const data = event.data;

    if (!data || typeof data !== "object") return;

    if (data.type === "asterhall-checkers-ready") {
      console.log("ASTERHALL: Godot Checkers is ready.");

      frame.contentWindow.postMessage(
        {
          type: "asterhall-checkers-start",
          settings: pendingCheckersSettings,
        },
        window.location.origin,
      );

      console.log(
        "ASTERHALL: Checkers settings sent.",
        pendingCheckersSettings,
      );

      return;
    }

    if (data.type === "asterhall-checkers-started") {
      console.log("ASTERHALL: Checkers match started successfully.");

      pendingCheckersSettings = null;

      frame.focus();
    }
  }

  function startMahjong() {
    if (!profile || selectedGame !== "mahjong") return;
    // A new session scope prevents another iframe launch replaying a result.
    mahjongSessionId = uniqueId();
    setActiveView("mahjong");
    // Export the Godot project into games/mahjong/ using this HTML filename.
    $("mahjongFrame").src = "games/mahjong/Asterhall_Mahjong_Web.html";
  }

  function startNonograms() {
    if (!profile || selectedGame !== "nonograms") return;

    setActiveView("nonograms");

    $("nonogramsFrame").src = "games/Nonograms/asterhall-nonograms/index.html";
  }

  function renderGameDetailStats() {
    if (!selectedGame || !profile) return;
    const game = GAMES[selectedGame],
      stats = getGame(selectedGame),
      difficulty = $("libraryDifficulty").value;
    if (selectedGame === "sudoku") {
      const isResume =
        sudoku.savedDifficulty() === difficulty &&
        sudoku.savedMode() === $("librarySudokuMode").value;
      $("detailPlaySudoku").textContent = isResume
        ? "Continue Saved Sudoku →"
        : "Start Sudoku Puzzle →";
    }
    const match = game.type === "match";
    const mainCount = match ? stats.played : stats.completed;
    const best =
      !match && stats.bestTimes[difficulty]
        ? durationText(stats.bestTimes[difficulty])
        : "—";
    $("detailStats").innerHTML = `
      <div class="detail-stat"><span>${match ? "Matches played" : "Puzzles completed"}</span><strong>${number(mainCount)}</strong></div>
      <div class="detail-stat"><span>${match ? "Matches played" : "Completions"} · ${safe(difficulty)}</span><strong>${number(stats.byDifficulty[difficulty] || 0)}</strong></div>
      ${match ? `<div class="detail-stat"><span>Wins / losses / draws</span><strong>${number(stats.wins)} / ${number(stats.losses)} / ${number(stats.draws)}</strong></div>` : `<div class="detail-stat"><span>Best time · ${safe(difficulty)}</span><strong>${best}</strong></div>`}
      <div class="detail-stat"><span>Total XP earned here</span><strong>${number(stats.xpEarned)}</strong></div>
      <div class="detail-stat"><span>Mastery rank</span><strong>${safe(stats.masteryRank || "Beginner")}</strong></div>`;
  }
  function openTestFromLibrary() {
    if (!selectedGame) return;
    $("testGame").value = selectedGame;
    $("testDifficulty").value = $("libraryDifficulty").value;
    toggleTestOutcome();
    showHub("overview");
    $("testResultForm").scrollIntoView({ block: "center", behavior: "smooth" });
    notify("Player-system test only. No actual puzzle was played.");
  }
  function toggleTestOutcome() {
    const isCheckers = $("testGame").value === "checkers";
    $("testOutcomeLabel").hidden = !isCheckers;

    // Keep the test form consistent with the games' distinct top difficulties.
    const finalOption = $("testDifficulty").options[5];
    if (finalOption) {
      finalOption.value = "Master";
      finalOption.textContent = "Master";
    }
  }

  function guestEntry() {
    const p = saved("guest") || createProfile("guest", "Guest Explorer");
    activate(p);
    notify("Guest journey started. Your progress saves in this browser.");
  }
  function studentSignIn() {
    const p = saved("student");
    if (!p) {
      notify(
        "No demo student exists yet. Choose “Begin Your Journey” to create one.",
      );
      return;
    }
    activate(p);
    notify(`Welcome back, ${p.displayName}! (Local demo profile)`);
  }
  // ASTERHALL — Student Character Selection

  function selectStudentCharacter(type) {
    const selected = type === "girl" ? "girl" : "boy";

    $("selectedStudentCharacter").value = selected;

    document.querySelectorAll(".student-character-option").forEach((option) => {
      option.classList.toggle(
        "is-selected",
        option.dataset.character === selected,
      );
    });
  }

  function switchStudentCharacter() {
    const current = $("selectedStudentCharacter").value;

    selectStudentCharacter(current === "boy" ? "girl" : "boy");
  }
  function signup() {
    $("accountForm").reset();
    selectStudentCharacter("boy");
    $("dialogTitle").textContent = "Create a Demo Profile";
    $("dialogDescription").textContent =
      "Choose a display name to test the student experience. No actual account or password is created.";
    $("accountName").value = "";
    $("accountName").required = true;
    $("dialogError").textContent = "";
    $("transferChoice").hidden = !(
      saved("guest") ||
      (profile && profile.accountType === "guest")
    );
    $("accountSubmit").textContent = "Create Demo Student";
    $("accountDialog").showModal();
    $("accountName").focus();
  }
  function submitSignup(e) {
    e.preventDefault();
    const name = $("accountName").value.trim();
    if (name.length < 2 || name.length > 24) {
      $("dialogError").textContent = "Please use 2–24 characters.";
      return;
    }
    const existing = saved("student");
    if (
      existing &&
      !window.confirm(
        "This will replace your existing local demo student. Export its data first if you want to keep it. Continue?",
      )
    )
      return;
    const transfer =
      document.querySelector("input[name=transfer]:checked")?.value ===
      "transfer";
    const guest =
      saved("guest") ||
      (profile && profile.accountType === "guest" ? profile : null);
    let next;
    if (transfer && guest) {
      next = structuredClone(guest);
      next.id = uniqueId();
      next.accountType = "student";
      next.displayName = name;
      next.createdAt = new Date().toISOString();
      // Registration lifts the level cap; any lost XP from the guest cap is not retroactively earned.
      removeKey(STORE.guest);
    } else {
      next = createProfile("student", name);
    }
    next.appearance = normalizeStudentAppearance({
      ...next.appearance,
      characterType: $("selectedStudentCharacter").value,
    });

    $("accountDialog").close();
    profile = next;
    activeType = "student";
    persist();
    renderAll();
    $("introDialog").showModal();
  }
  function signOut() {
    removeKey(STORE.active);
    profile = null;
    activeType = null;
    $("headerProfile").hidden = true;
    showWelcome();
  }
  function openIntro() {
    $("introDialog").showModal();
  }

  // One reward pipeline for actual puzzle completions and clearly labelled test events.
  // This remains CLIENT-SIDE and is not trusted / multiplayer-ready.
  function recordGameResult({
    gameId,
    difficulty,
    duration,
    result,
    source,
    puzzleId = null,
    matchId = null,
    mode = "timed",
    firstCheckMistakes = null,
  }) {
    const untimedSudoku =
      source === "played-sudoku" && gameId === "sudoku" && mode === "classic";
    if (
      !profile ||
      !Object.hasOwn(GAMES, gameId) ||
      !(
        gameId === "checkers" || gameId === "mahjong" || gameId === "nonograms"
          ? CHECKERS_DIFFICULTIES
          : DIFFICULTIES
      ).includes(difficulty) ||
      (untimedSudoku
        ? duration !== null
        : !Number.isInteger(duration) || duration < 1 || duration > 86400) ||
      !["completed", "won", "lost", "draw"].includes(result)
    )
      return null;
    if (GAMES[gameId].type === "match" && result === "completed") return null;
    if (
      GAMES[gameId].type !== "match" &&
      result !== "completed" &&
      !(gameId === "mahjong" && result === "lost")
    )
      return null;
    if (source === "played-sudoku") {
      if (gameId !== "sudoku" || typeof puzzleId !== "string" || !puzzleId)
        return null;
      // Deduplicate a puzzle completion, even if the win callback runs twice.
      if (
        profile.history.some(
          (h) => h.source === "played-sudoku" && h.puzzleId === puzzleId,
        )
      ) {
        return { duplicate: true, grantedXp: 0, meritAward: 0 };
      }
    }
    const beforeLevel = universityLevel(profile.totalXp);

    if (source === "played-checkers") {
      if (gameId !== "checkers" || typeof matchId !== "string" || !matchId) {
        return null;
      }

      // Never award the same Checkers match twice.
      const alreadyRecorded = profile.history.some(
        (h) => h.source === "played-checkers" && h.matchId === matchId,
      );

      if (alreadyRecorded) {
        return {
          duplicate: true,
          grantedXp: 0,
          meritAward: 0,
        };
      }
    }

    if (source === "played-mahjong") {
      if (
        gameId !== "mahjong" ||
        typeof matchId !== "string" ||
        !matchId ||
        !["completed", "lost"].includes(result)
      )
        return null;
      if (
        profile.history.some(
          (h) => h.source === "played-mahjong" && h.matchId === matchId,
        )
      ) {
        return { duplicate: true, grantedXp: 0, meritAward: 0 };
      }
    }

    const rawXp =
      result === "completed" || result === "won"
        ? XP_BY_DIFFICULTY[difficulty]
        : 0;
    const guestRoom =
      activeType === "guest"
        ? Math.max(0, levelThreshold(10) - profile.totalXp)
        : rawXp;
    const grantedXp = Math.max(0, Math.min(rawXp, guestRoom));
    profile.totalXp += grantedXp;
    const stats = getGame(gameId);
    stats.played++;
    stats.byDifficulty[difficulty] = (stats.byDifficulty[difficulty] || 0) + 1;
    if (result === "completed") {
      stats.completed++;
      const previous = stats.bestTimes[difficulty];
      // Classic Sudoku is untimed and must never replace a timed personal best.
      if (duration !== null && (previous == null || duration < previous))
        stats.bestTimes[difficulty] = duration;
    }
    if (result === "won") stats.wins++;
    if (result === "lost") stats.losses++;
    if (result === "draw") stats.draws++;
    stats.xpEarned += grantedXp;
    // ASTERHALL — Individual Puzzle Mastery
    if (
      source === `played-${gameId}` &&
      ["won", "completed"].includes(result)
    ) {
      stats.masteryWins[difficulty] =
        Number(stats.masteryWins[difficulty] || 0) + 1;

      stats.masteryRank = calculateMasteryRank(stats);
    }
    let meritAward = 0;
    // Proposed milestone, NOT a finalized official reward policy.
    const beginnerCompletions =
      profile.history.filter(
        (h) =>
          h.game === "sudoku" &&
          h.difficulty === "Beginner" &&
          h.result === "completed",
      ).length +
      (gameId === "sudoku" &&
      difficulty === "Beginner" &&
      result === "completed"
        ? 1
        : 0);
    if (
      beginnerCompletions >= BEGINNER_MERIT_MILESTONE.count &&
      !profile.achievements.includes(BEGINNER_MERIT_MILESTONE.id)
    ) {
      profile.achievements.push(BEGINNER_MERIT_MILESTONE.id);
      meritAward = BEGINNER_MERIT_MILESTONE.merit;
      profile.merit += meritAward;
    }
    profile.history.unshift({
      id: uniqueId(),
      game: gameId,
      difficulty,
      result,
      durationSeconds: duration,
      mode: source === "played-sudoku" ? mode : null,
      firstCheckMistakes: untimedSudoku ? firstCheckMistakes : null,
      earnedXp: grantedXp,
      earnedMerit: meritAward,
      timestamp: new Date().toISOString(),
      source,
      puzzleId,
      matchId,
    });
    profile.history = profile.history.slice(0, 250);
    persist();
    renderAll();
    const newLevel = universityLevel(profile.totalXp);
    return {
      grantedXp,
      meritAward,
      newLevel,
      levelUp: newLevel > beforeLevel,
      guestCap: activeType === "guest" && newLevel >= 10,
    };
  }
  function addTestResult(e) {
    e.preventDefault();
    const gameId = $("testGame").value;
    const result =
      GAMES[gameId]?.type === "match" ? $("testOutcome").value : "completed";
    const awards = recordGameResult({
      gameId,
      difficulty: $("testDifficulty").value,
      duration: Number($("testDuration").value),
      result,
      source: "developer-test",
    });
    if (!awards) {
      notify("Enter a valid game, difficulty, outcome and duration.");
      return;
    }
    let msg = `Test result saved: +${awards.grantedXp} XP`;
    if (awards.levelUp)
      msg += ` • Reached University Level ${awards.newLevel}!`;
    if (awards.meritAward) msg += ` • +${awards.meritAward} Merit milestone!`;
    if (awards.guestCap) msg += " • Guest cap reached";
    notify(msg);
  }
  // ASTERHALL — Student Portrait Synchronization

  function renderStudentPortraits() {
    if (!profile) return;

    const character =
      profile.appearance?.characterType === "girl" ? "girl" : "boy";

    const portraitPath = `assets/student-${character}-portrait.png`;

    document
      .querySelectorAll(".royal-portrait, .hud-avatar")
      .forEach((element) => {
        element.style.setProperty(
          "--student-portrait",
          `url("${portraitPath}")`,
        );

        element.classList.add("has-student-portrait");
      });
  }
  function renderAll() {
    if (!profile) return;

    renderStudentPortraits();
    syncAchievements();
    syncPlayerTitles();
    const level = universityLevel(profile.totalXp);

    const capped = activeType === "guest" && level >= GUEST_LEVEL_CAP;

    const maximumLevel = capped || level >= MAX_UNIVERSITY_LEVEL;

    const bottom = levelThreshold(level);
    const next = levelThreshold(level + 1);

    const progress = maximumLevel
      ? 100
      : Math.round(((profile.totalXp - bottom) / (next - bottom)) * 100);
    $("headerProfile").hidden = false;
    $("headerProfile").textContent = `${profile.displayName} • Lv ${level}`;
    $("profileName").textContent = profile.displayName;
    $("hubGreeting").textContent =
      `Welcome ${profile.displayName}. Every challenge adds a new chapter to your university journey.`;
    $("accountType").textContent =
      activeType === "guest" ? "Guest explorer" : "Demo university student";
    $("playerLevel").textContent = `University Level ${level}`;
    $("xpCount").textContent = `${number(profile.totalXp)} XP`;
    $("xpFill").style.width = `${Math.max(0, Math.min(100, progress))}%`;
    $("xpProgress").setAttribute(
      "aria-valuenow",
      String(Math.max(0, Math.min(100, progress))),
    );
    $("xpDetail").textContent = capped
      ? "Level 10 guest cap reached. Register to continue."
      : maximumLevel
        ? "Maximum University Level Reached"
        : `${number(profile.totalXp - bottom)} / ${number(next - bottom)} XP toward Level ${level + 1}`;
    $("meritBalance").textContent = number(profile.merit);
    // ASTERHALL — Update campus HUD

    $("hudPlayerName").textContent = profile.displayName;

    $("hudPlayerLevel").textContent = `University Level ${level}`;

    $("hudXpFill").style.width = `${Math.max(0, Math.min(100, progress))}%`;

    $("hudXpText").textContent = capped
      ? "Maximum Guest Level"
      : maximumLevel
        ? "Maximum University Level"
        : `${number(profile.totalXp - bottom)} / ${number(next - bottom)} XP`;

    $("hudMerit").textContent = number(profile.merit);
    // ASTERHALL — Student Profile Overview

    $("overviewPlayerName").textContent = profile.displayName;

    $("overviewAccountType").textContent =
      activeType === "guest" ? "Guest Student" : "Registered Student";

    $("overviewPlayerLevel").textContent = `University Level ${level}`;
    $("overviewLevelNumber").textContent = number(level);
    $("overviewTotalXP").textContent = `${number(profile.totalXp)} XP`;

    $("overviewXPFill").style.width =
      `${Math.max(0, Math.min(100, progress))}%`;

    $("overviewXPDetail").textContent = capped
      ? "Maximum Guest Level"
      : maximumLevel
        ? "Maximum University Level"
        : `${number(profile.totalXp - bottom)} / ${number(next - bottom)} XP`;

    $("overviewMerit").textContent = number(profile.merit);
    // Recorded timed gameplay from saved history.

    const overviewRecordedSeconds = profile.history
      .filter(
        (entry) =>
          typeof entry.source === "string" &&
          entry.source.startsWith("played-") &&
          Number.isFinite(entry.durationSeconds) &&
          entry.durationSeconds > 0,
      )
      .reduce((sum, entry) => sum + entry.durationSeconds, 0);

    const overviewHours = Math.floor(overviewRecordedSeconds / 3600);

    const overviewMinutes = Math.floor((overviewRecordedSeconds % 3600) / 60);

    $("overviewPlaytime").textContent =
      overviewHours > 0
        ? `${overviewHours}h ${overviewMinutes}m`
        : `${overviewMinutes}m`;
    $("totalCompleted").textContent = number(
      Object.keys(GAMES)
        .filter((id) => GAMES[id].type === "puzzle")
        .reduce((sum, id) => sum + getGame(id).completed, 0),
    );

    $("totalWins").textContent = number(
      Object.keys(GAMES)
        .filter((id) => GAMES[id].category === "board")
        .reduce((sum, id) => sum + getGame(id).wins, 0),
    );
    $("achievementCount").textContent = number(profile.achievements.length);
    $("guestBanner").hidden = activeType !== "guest";
    renderMastery();
    renderRecords();
    renderStatistics();
    renderCampus();
    renderAchievements();
    renderFeaturedAchievements();
    renderProfile();
    renderTitlesPrestige();
    setTab(activeTab);
  }
  function renderMastery() {
    const masteryOrder = ["checkers", "sudoku", "mahjong", "nonograms"];

    const masteryIcons = {
      checkers: "♟",
      sudoku: "▦",
      mahjong: "▱",
      nonograms: "▧",
    };

    $("masteryGrid").innerHTML = masteryOrder
      .map((id) => {
        const game = GAMES[id];
        const stats = getGame(id);

        const rank = stats.masteryRank || "Beginner";

        const stage = Math.max(0, MASTERY_RANKS.indexOf(rank));

        return `
                <div class="mastery-card">

                    <div
                      class="mastery-icon mastery-art"
                      data-game="${id}"
                      aria-hidden="true">
                    </div>
                    <p class="game-name">
                        ${safe(game.label)}
                    </p>

                    <p class="game-rank">
                        ${safe(rank)}
                    </p>

                    <div class="game-note">
                        Stage ${stage} / 6
                    </div>

                    <div class="game-note">
                        ${number(stats.xpEarned)} XP
                    </div>

                </div>
            `;
      })
      .join("");
  }
  let selectedRecordGame = "checkers";
  let selectedRecordTab = "records";

  function renderRecords() {
    const root = $("recordsContent");

    if (!root) {
      console.warn("ASTERHALL: Records container not found.");
      return;
    }

    const gameOrder = ["checkers", "sudoku", "mahjong", "nonograms"];

    const id = selectedRecordGame;
    const game = GAMES[id];
    const stats = getGame(id);
    const isMatch = game.type === "match";

    const rank = stats.masteryRank || "Beginner";

    const stage = Math.max(0, MASTERY_RANKS.indexOf(rank));

    const history = profile.history.filter(
      (entry) =>
        entry.game === id &&
        typeof entry.source === "string" &&
        entry.source.startsWith("played-"),
    );

    const successful = history.filter(
      (entry) => entry.result === "won" || entry.result === "completed",
    );

    const times = successful
      .map((entry) => entry.durationSeconds)
      .filter((time) => Number.isFinite(time) && time > 0);

    const fastest = times.length ? durationText(Math.min(...times)) : "—";

    const winRate =
      stats.played > 0
        ? `${((stats.wins / stats.played) * 100).toFixed(1)}%`
        : "—";

    let currentStreak = 0;
    let bestStreak = 0;

    [...history].reverse().forEach((entry) => {
      if (entry.result === "won") {
        currentStreak++;
        bestStreak = Math.max(bestStreak, currentStreak);
      } else {
        currentStreak = 0;
      }
    });

    const difficulties = id === "sudoku" ? DIFFICULTIES : CHECKERS_DIFFICULTIES;

    const row = (label, value) => `
        <div class="record-stat-row">
            <span>${label}</span>
            <strong>${value}</strong>
        </div>
    `;

    const personalBests = isMatch
      ? [
          row("Fastest Recorded Win", fastest),
          row("Recorded Best Win Streak", number(bestStreak)),
          row("Total Wins", number(stats.wins)),
          row("Total Matches", number(stats.played)),
          row("Win Rate", winRate),
        ].join("")
      : [
          row("Fastest Recorded Completion", fastest),
          row("Puzzles Completed", number(stats.completed)),
          row("Attempts", number(stats.played)),
          row("Total XP Earned", number(stats.xpEarned)),
          row("Mastery Rank", safe(rank)),
        ].join("");

    const difficultyRows = difficulties
      .map((difficulty, i) => {
        const entries = history.filter(
          (entry) => entry.difficulty === difficulty,
        );

        const wins = entries.filter((entry) => entry.result === "won").length;

        const losses = entries.filter(
          (entry) => entry.result === "lost",
        ).length;

        const rate = entries.length
          ? `${((wins / entries.length) * 100).toFixed(1)}%`
          : "—";

        const completed = entries.filter(
          (entry) => entry.result === "completed",
        ).length;

        return `
            <div class="record-difficulty-row">
                <span class="difficulty-emblem">
                    ${["❧", "✦", "★", "✥", "✧", "♛"][i]}
                </span>

                <span>${safe(difficulty)}</span>

                ${
                  isMatch
                    ? `
                        <span>W: ${wins}</span>
                        <span>L: ${losses}</span>
                        <strong>${rate}</strong>
                    `
                    : `
                        <span>${completed} solved</span>
                        <strong>
                            ${
                              stats.bestTimes[difficulty]
                                ? durationText(stats.bestTimes[difficulty])
                                : "—"
                            }
                        </strong>
                    `
                }
            </div>
        `;
      })
      .join("");

    const renderHistoryRows = (limit) => {
      const entries = history.slice(0, limit);

      if (!entries.length) {
        return `
                <div class="records-empty">
                    No recorded games yet.
                </div>
            `;
      }

      return entries
        .map((entry) => {
          const success =
            entry.result === "won" || entry.result === "completed";

          const resultName =
            {
              won: "Win",
              lost: "Loss",
              draw: "Draw",
              completed: "Completed",
            }[entry.result] || entry.result;

          return `
                <div class="royal-history-row">

                    <span class="${
                      success ? "record-success" : "record-neutral"
                    }">
                        ${success ? "♜" : "◇"}
                        ${safe(resultName)}
                    </span>

                    <span>
                        ${safe(entry.difficulty)}
                    </span>

                    <span>
                        ${durationText(entry.durationSeconds)}
                    </span>

                    <strong>
                        +${number(entry.earnedXp)} XP
                    </strong>

                    <span>
                        ${dateDisplay(entry.timestamp)}
                    </span>

                </div>
            `;
        })
        .join("");
    };

    let content = "";

    if (selectedRecordTab === "records") {
      content = `
            <div class="record-summary-grid">

                <div class="royal-panel">
                    <h3 class="royal-ribbon">
                        Personal Bests
                    </h3>
                    ${personalBests}
                </div>

                <div class="royal-panel">
                    <h3 class="royal-ribbon">
                        Performance by Difficulty
                    </h3>
                    ${difficultyRows}
                </div>

            </div>

            <div class="royal-panel record-recent">
                <h3 class="royal-ribbon">
                    Recent ${isMatch ? "Matches" : "Puzzles"}
                </h3>

                ${renderHistoryRows(5)}
            </div>
        `;
    }

    if (selectedRecordTab === "difficulty") {
      content = `
            <div class="royal-panel record-full-panel">

                <h3 class="royal-ribbon">
                    Performance by Difficulty
                </h3>

                ${difficultyRows}

                <p class="record-note">
                    Results reflect retained gameplay history.
                </p>

            </div>
        `;
    }

    if (selectedRecordTab === "progression") {
      content = `
            <div class="royal-panel record-full-panel">

                <h3 class="royal-ribbon">
                    Puzzle Mastery Progression
                </h3>

                <div class="record-rank-path">

                    ${MASTERY_RANKS.map(
                      (name, i) => `
                        <div class="record-rank
                            ${i === stage ? "current" : ""}">

                            <span>✦</span>
                            <strong>${safe(name)}</strong>
                            <small>Stage ${i}</small>

                        </div>
                    `,
                    ).join("")}

                </div>

                ${row("Current Mastery", safe(rank))}
                ${row("Earned Game XP", number(stats.xpEarned))}
                ${row("Games Played", number(stats.played))}

                <p class="record-note">
  ${
    stage >= 6
      ? "Congratulations! You have achieved Grandmaster mastery."
      : `Next rank: ${MASTERY_RANKS[stage + 1]} —
         ${Math.min(
           qualifyingMasteryWins(stats, stage),
           MASTERY_REQUIREMENTS[stage + 1],
         )}
         / ${MASTERY_REQUIREMENTS[stage + 1]}
         victories at ${DIFFICULTIES[stage]}
         difficulty or higher.`
  }
</p>

            </div>
        `;
    }

    if (selectedRecordTab === "history") {
      content = `
            <div class="royal-panel record-full-panel">

                <h3 class="royal-ribbon">
                    Game History
                </h3>

                <div class="record-history-scroll">
                    ${renderHistoryRows(250)}
                </div>

            </div>
        `;
    }

    root.innerHTML = `
        <aside class="royal-panel record-game-selector">

            <h3 class="royal-ribbon">
                Select Puzzle
            </h3>

            ${gameOrder
              .map(
                (gameId) => `
                <button
                    type="button"
                    class="record-game-button
                        ${gameId === id ? "selected" : ""}"
                    data-record-game="${gameId}">

                    <div
                        class="mastery-art record-game-art"
                        data-game="${gameId}">
                    </div>

                    <span>${safe(GAMES[gameId].label)}</span>

                </button>
            `,
              )
              .join("")}

        </aside>

        <div class="record-main">

            <div class="royal-panel record-game-heading">

                <div
                    class="mastery-art record-heading-art"
                    data-game="${id}">
                </div>

                <div class="record-heading-name">
                    <h2>${safe(game.label)}</h2>
                    <span>Puzzle Records</span>
                </div>

                <div class="record-mastery-heading">
                    <small>Mastery</small>
                    <strong>${safe(rank)}</strong>
                    <span>Stage ${stage} of 6</span>
                    <div class="record-earned-xp">
                        ${number(stats.xpEarned)} XP Earned
                    </div>
                </div>

            </div>

            <div class="record-subnavigation">

                ${[
                  ["records", "♜", "Records"],
                  ["difficulty", "♛", "By Difficulty"],
                  ["progression", "▥", "Progression"],
                  ["history", "◷", "History"],
                ]
                  .map(
                    ([key, icon, label]) => `
                    <button
                        type="button"
                        class="${selectedRecordTab === key ? "selected" : ""}"
                        data-record-tab="${key}">

                        <span>${icon}</span>
                        ${label}

                    </button>
                `,
                  )
                  .join("")}

            </div>

            <div class="record-main-content">
                ${content}
            </div>

        </div>
    `;

    root.onclick = (event) => {
      const gameButton = event.target.closest("[data-record-game]");

      const tabButton = event.target.closest("[data-record-tab]");

      if (gameButton) {
        selectedRecordGame = gameButton.dataset.recordGame;

        selectedRecordTab = "records";
        renderRecords();
      }

      if (tabButton) {
        selectedRecordTab = tabButton.dataset.recordTab;

        renderRecords();
      }
    };
  }
  // ==================================================
  // ASTERHALL — UNIVERSITY STATISTICS
  // ==================================================

  let selectedStatisticsTab = "overview";

  function renderStatistics() {
    const root = $("historyContent");

    if (!root || !profile) return;

    const ids = ["checkers", "sudoku", "mahjong", "nonograms"];

    const games = ids.map((id) => ({
      id,
      name: GAMES[id].label,
      stats: getGame(id),
    }));

    const history = profile.history.filter(
      (entry) =>
        typeof entry.source === "string" &&
        entry.source.startsWith("played-") &&
        ids.includes(entry.game),
    );

    const sum = (key) =>
      games.reduce((total, game) => total + Number(game.stats[key] || 0), 0);

    const totalPlayed = sum("played");
    const totalCompleted = sum("completed");
    const totalWins = sum("wins");
    const totalLosses = sum("losses");
    const totalDraws = sum("draws");

    const level = universityLevel(profile.totalXp);

    const capped = activeType === "guest" && level >= 10;

    const maximumLevel = capped || level >= 100;

    const bottom = levelThreshold(level);
    const next = levelThreshold(level + 1);

    const levelProgress = maximumLevel
      ? 100
      : Math.max(
          0,
          Math.min(100, ((profile.totalXp - bottom) / (next - bottom)) * 100),
        );

    const validTime = (entry) =>
      Number.isFinite(entry.durationSeconds) && entry.durationSeconds > 0;

    const timeText = (seconds) => {
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      const secs = Math.floor(seconds % 60);

      return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m ${secs}s`;
    };

    const recordedSeconds = history
      .filter(validTime)
      .reduce((total, entry) => total + entry.durationSeconds, 0);

    const dayKey = (date) => {
      const d = new Date(date);

      return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0"),
      ].join("-");
    };

    const activeDays = new Set(
      history
        .filter((entry) => Number.isFinite(new Date(entry.timestamp).getTime()))
        .map((entry) => dayKey(entry.timestamp)),
    ).size;

    const mostPlayed = [...games].sort(
      (a, b) => b.stats.played - a.stats.played,
    )[0];

    const fastest = history
      .filter((entry) => entry.result === "completed" && validTime(entry))
      .sort((a, b) => a.durationSeconds - b.durationSeconds)[0];

    const checkersHistory = history.filter(
      (entry) => entry.game === "checkers",
    );

    let streak = 0;
    let bestStreak = 0;

    [...checkersHistory].reverse().forEach((entry) => {
      streak = entry.result === "won" ? streak + 1 : 0;

      bestStreak = Math.max(bestStreak, streak);
    });

    const matchTimes = checkersHistory.filter(validTime);

    const averageMatch = matchTimes.length
      ? timeText(
          matchTimes.reduce(
            (total, entry) => total + entry.durationSeconds,
            0,
          ) / matchTimes.length,
        )
      : "—";

    const winRate = (stats) =>
      stats.played > 0
        ? `${((stats.wins / stats.played) * 100).toFixed(1)}%`
        : "—";

    const row = (icon, label, value) => `
    <div class="statistics-row">
      <span class="statistics-icon">${icon}</span>
      <span>${safe(label)}</span>
      <strong>${safe(value)}</strong>
    </div>
  `;

    const panel = (title, content, extra = "") => `
    <div class="royal-panel statistics-panel ${extra}">
      <h3 class="royal-ribbon">${title}</h3>
      ${content}
    </div>
  `;

    const artwork = (id) => `
    <div
      class="mastery-art record-game-art statistics-game-art"
      data-game="${id}"
      aria-hidden="true">
    </div>
  `;

    const progressBar = (percent, label) => `
    <div class="statistics-progress-track">
      <div
        class="statistics-progress-fill"
        style="width:${Math.max(0, Math.min(100, percent))}%">
      </div>

      <strong>${safe(label)}</strong>
    </div>
  `;

    const performance = games
      .map(
        (game) => `
    <div class="statistics-performance-row">

      ${artwork(game.id)}

      <strong class="statistics-puzzle-name">
        ${safe(game.name)}
      </strong>

      <div class="statistics-puzzle-results">
        ${
          game.id === "checkers"
            ? `Wins: ${number(game.stats.wins)}
               <small>Win Rate: ${winRate(game.stats)}</small>`
            : `Completed: ${number(game.stats.completed)}
               <small>${number(game.stats.xpEarned)} XP Earned</small>`
        }
      </div>

      <div class="statistics-mastery">
        <small>Mastery</small>
        <strong>
          ${safe(game.stats.masteryRank || "Beginner")}
        </strong>
      </div>

    </div>
  `,
      )
      .join("");

    let content = "";

    // ==========================================
    // STATISTICS OVERVIEW
    // ==========================================

    if (selectedStatisticsTab === "overview") {
      content = `

      <div class="statistics-top-grid">

        ${panel(
          "University Overview",
          `
            <div class="statistics-university-content">

              <div class="statistics-book-art"></div>

              <div class="statistics-university-values">

                <div>
                  ${row("♜", "University Level", level)}
                  ${row("◆", "Total XP Earned", number(profile.totalXp))}
                  ${row("▦", "Puzzles Completed", number(totalCompleted))}
                  ${row("♛", "Total Wins", number(totalWins))}
                </div>

                <div>
                  ${row("×", "Total Losses", number(totalLosses))}
                  ${row("⚔", "Board Matches", number(getGame("checkers").played))}
                  ${row("◷", "Recorded Playtime", timeText(recordedSeconds))}
                  ${row("▤", "Recorded Active Days", number(activeDays))}
                </div>

              </div>

            </div>
          `,
          "statistics-university",
        )}

        ${panel(
          "Current Level",
          `
            <div class="statistics-current-level">

              <div class="royal-level-shield">
                <div class="level-shield-inner">
                  <span>Level</span>
                  <strong>${level}</strong>
                </div>
              </div>

              <span>
                ${
                  maximumLevel
                    ? "Level Limit Reached"
                    : `XP to Level ${level + 1}`
                }
              </span>

              ${progressBar(
                levelProgress,
                maximumLevel
                  ? "MAX LEVEL"
                  : `${number(profile.totalXp - bottom)} / ${number(next - bottom)} XP`,
              )}

            </div>
          `,
        )}

      </div>

      <div class="statistics-middle-grid">

        ${panel("Puzzle Performance", performance)}

        ${panel(
          "Activity Summary",
          `
            ${row(
              "✥",
              "Most Played",
              totalPlayed
                ? `${mostPlayed.name} (${((mostPlayed.stats.played / totalPlayed) * 100).toFixed(1)}%)`
                : "—",
            )}

            ${row("★", "Recorded Best Win Streak", number(bestStreak))}

            ${row(
              "◷",
              "Fastest Recorded Puzzle",
              fastest
                ? `${timeText(fastest.durationSeconds)} (${GAMES[fastest.game].label})`
                : "—",
            )}

            ${row("◎", "Perfect Completions", "Not tracked")}
            ${row("❧", "No-Mistake Puzzles", "Not tracked")}
            ${row("▥", "Average Recorded Match", averageMatch)}
          `,
        )}

      </div>

      <div class="statistics-footer-grid">

        ${panel(
          "Achievements Progress",
          `
            <div class="statistics-footer-value">
              ${number(profile.achievements.length)}
              Unlocked
            </div>
            <small>Achievement collection</small>
          `,
        )}

        ${panel(
          "Titles & Prestige",
          `
            <div class="statistics-footer-value">
              ${safe(activePlayerTitle())}
            </div>
            <small>Campus Prestige: ${safe(currentCampusPrestige().name)}</small>
          `,
        )}

        ${panel(
          "Next Milestone",
          `
            <div class="statistics-footer-value">
              ${
                maximumLevel
                  ? "Level Limit Reached"
                  : `Reach Level ${level + 1}`
              }
            </div>

            ${progressBar(
              levelProgress,
              maximumLevel
                ? "MAX LEVEL"
                : `${number(Math.max(0, next - profile.totalXp))} XP Remaining`,
            )}
          `,
        )}

      </div>

    `;
    }

    // ==========================================
    // STATISTICS BY PUZZLE
    // ==========================================

    if (selectedStatisticsTab === "puzzle") {
      content = `
      <div class="statistics-puzzle-grid">

        ${games
          .map((game) =>
            panel(
              safe(game.name),
              `
            <div class="statistics-puzzle-emblem">
              ${artwork(game.id)}
            </div>

            ${row("▦", "Recorded Results", number(game.stats.played))}

            ${
              game.id === "checkers"
                ? `
                    ${row("♛", "Wins", number(game.stats.wins))}
                    ${row("×", "Losses", number(game.stats.losses))}
                    ${row("◇", "Draws", number(game.stats.draws))}
                    ${row("▥", "Win Rate", winRate(game.stats))}
                  `
                : `
                    ${row("✓", "Completed", number(game.stats.completed))}
                    ${row("×", "Recorded Losses", number(game.stats.losses))}
                  `
            }

            ${row("◆", "XP Earned", number(game.stats.xpEarned))}
            ${row("★", "Mastery", game.stats.masteryRank || "Beginner")}
          `,
            ),
          )
          .join("")}

      </div>
    `;
    }

    // ==========================================
    // STATISTICS BY DIFFICULTY
    // ==========================================

    if (selectedStatisticsTab === "difficulty") {
      const difficultyNames = [
        "Beginner",
        "Amateur",
        "Intermediate",
        "Advanced",
        "Expert",
        "Master",
      ];

      content = panel(
        "University Difficulty Performance",
        `
        <div class="statistics-table-wrap">

          <table class="statistics-table">
            <thead>
              <tr>
                <th>Difficulty</th>
                ${games.map((game) => `<th>${safe(game.name)}</th>`).join("")}
                <th>Total</th>
              </tr>
            </thead>

            <tbody>
              ${difficultyNames
                .map((difficulty, i) => {
                  const counts = games.map((game) => {
                    const data = game.stats.byDifficulty || {};

                    return (
                      Number(data[difficulty] || 0) +
                      (difficulty === "Master"
                        ? Number(data.Impossible || 0)
                        : 0)
                    );
                  });

                  const total = counts.reduce((a, b) => a + b, 0);

                  return `
                  <tr>
                    <th>
                      <span class="statistics-icon">
                        ${["❧", "✦", "★", "✥", "✧", "♛"][i]}
                      </span>
                      ${difficulty}
                    </th>

                    ${counts
                      .map((count) => `<td>${number(count)}</td>`)
                      .join("")}

                    <td>${number(total)}</td>
                  </tr>
                `;
                })
                .join("")}
            </tbody>
          </table>

        </div>

        <p class="statistics-note">
          Counts include recorded wins, losses, draws
          and puzzle completions. Older Impossible
          difficulty records are grouped under Master.
        </p>
      `,
      );
    }

    // ==========================================
    // ACTIVITY
    // ==========================================

    if (selectedStatisticsTab === "activity") {
      content = `

      <div class="statistics-activity-grid">

        ${panel(
          "Activity Overview",
          row("▤", "Recorded Active Days", number(activeDays)) +
            row("◷", "Recorded Playtime", timeText(recordedSeconds)) +
            row("✦", "Gameplay Results in History", number(history.length)) +
            row("▦", "All Saved Game Results", number(totalPlayed)),
        )}

        ${panel(
          "Student Journey",
          row("♜", "Joined Asterhall", dateDisplay(profile.createdAt)) +
            row(
              "★",
              "Latest Recorded Game",
              history.length ? dateDisplay(history[0].timestamp) : "—",
            ) +
            row("◆", "University XP", number(profile.totalXp)) +
            row("✧", "Merit Balance", number(profile.merit)),
        )}

      </div>

      ${panel(
        "Recent University Activity",
        history.length
          ? history
              .slice(0, 20)
              .map(
                (entry) => `
              <div class="statistics-activity-row">

                ${artwork(entry.game)}

                <div>
                  <strong>
                    ${safe(GAMES[entry.game].label)}
                  </strong>
                  <small>
                    ${safe(entry.difficulty)}
                    · ${safe(entry.result)}
                  </small>
                </div>

                <span>
                  ${
                    validTime(entry)
                      ? timeText(entry.durationSeconds)
                      : "Untimed"
                  }
                </span>

                <strong>
                  +${number(entry.earnedXp)} XP
                </strong>

                <span>
                  ${dateDisplay(entry.timestamp)}
                </span>

              </div>
            `,
              )
              .join("")
          : `<div class="records-empty">No gameplay recorded yet.</div>`,
      )}

    `;
    }

    // ==========================================
    // TRENDS
    // ==========================================

    if (selectedStatisticsTab === "trends") {
      const days = Array.from({ length: 7 }, (_, index) => {
        const date = new Date();

        date.setDate(date.getDate() - (6 - index));

        const entries = history.filter(
          (entry) => dayKey(entry.timestamp) === dayKey(date),
        );

        return {
          label: date.toLocaleDateString(undefined, {
            weekday: "short",
            day: "numeric",
          }),

          xp: entries.reduce(
            (total, entry) => total + Number(entry.earnedXp || 0),
            0,
          ),

          games: entries.length,
        };
      });

      const maxXP = Math.max(1, ...days.map((day) => day.xp));

      const weekXP = days.reduce((total, day) => total + day.xp, 0);

      const weekGames = days.reduce((total, day) => total + day.games, 0);

      content = panel(
        "University XP — Last Seven Days",
        `
        <div class="statistics-trend-summary">
          <div>
            <strong>${number(weekXP)} XP</strong>
            <small>Recorded XP Earned</small>
          </div>

          <div>
            <strong>${number(weekGames)}</strong>
            <small>Recorded Game Results</small>
          </div>
        </div>

        <div class="statistics-chart">

          ${days
            .map(
              (day) => `
            <div class="statistics-chart-column">

              <div class="statistics-chart-space">

                <div
                  class="statistics-chart-bar"
                  style="height:${(day.xp / maxXP) * 100}%">

                  <strong>${number(day.xp)}</strong>

                </div>

              </div>

              <span>${safe(day.label)}</span>

            </div>
          `,
            )
            .join("")}

        </div>

        <p class="statistics-note">
          Based on saved gameplay history.
          Days without recorded results display zero XP.
        </p>
      `,
      );
    }

    // ==========================================
    // STATISTICS NAVIGATION
    // ==========================================

    root.innerHTML = `

    <div class="statistics-navigation">

      ${[
        ["overview", "✦", "Overview"],
        ["puzzle", "▦", "By Puzzle"],
        ["difficulty", "★", "By Difficulty"],
        ["activity", "▤", "Activity"],
        ["trends", "↗", "Trends"],
      ]
        .map(
          ([id, icon, label]) => `
        <button
          type="button"
          data-statistics-tab="${id}"
          class="${selectedStatisticsTab === id ? "selected" : ""}">

          <span>${icon}</span>
          ${label}

        </button>
      `,
        )
        .join("")}

    </div>

    <div class="statistics-content">
      ${content}

      <p class="statistics-note">
        Saved totals may include earlier test results.
        Activity, playtime and trends use retained
        gameplay history only.
      </p>
    </div>

  `;

    root.onclick = (event) => {
      const button = event.target.closest("[data-statistics-tab]");

      if (!button) return;

      selectedStatisticsTab = button.dataset.statisticsTab;

      renderStatistics();
    };
  }
  function renderHistory() {
    // Show a message when no games have been recorded.
    if (!profile.history.length) {
      $("historyContent").innerHTML = `
      <div class="empty-state">
        No games recorded yet.
        Complete a puzzle or play Checkers to begin your history.
      </div>
    `;
      return;
    }

    // Display the 40 most recent game results.
    $("historyContent").innerHTML = profile.history
      .slice(0, 40)
      .map((h) => {
        const game = GAMES[h.game];

        // Recognize real Sudoku and Checkers games.
        const isPlayed = ["played-sudoku", "played-checkers"].includes(
          h.source,
        );

        const eventLabel = isPlayed ? "PLAYED" : "TEST EVENT";

        // Display Sudoku's mode when applicable.
        let modeLabel = "";

        if (h.source === "played-sudoku") {
          modeLabel =
            h.mode === "classic" ? " · Classic Mode" : " · Timed Mode";
        }

        // Show first-check mistakes for Classic Sudoku.
        let mistakesLabel = "";

        if (
          h.source === "played-sudoku" &&
          h.mode === "classic" &&
          h.firstCheckMistakes !== null &&
          h.firstCheckMistakes !== undefined
        ) {
          mistakesLabel = ` · First check: ${number(h.firstCheckMistakes)} mistakes`;
        }

        // Format the XP reward.
        const xpLabel = `+${number(h.earnedXp)} XP`;

        // Display Merit only when awarded.
        const meritLabel = h.earnedMerit
          ? `<small>+${number(h.earnedMerit)} Merit</small>`
          : "";

        // Build the history entry.
        return `
        <div class="history-item">

          <div>
            <strong>
              ${safe(game?.label || h.game)}
              <small>• ${eventLabel}</small>
            </strong>

            <small>
              ${safe(h.difficulty)}
              ${modeLabel}
              · ${dateDisplay(h.timestamp)}
              ${mistakesLabel}
            </small>
          </div>

          <div class="history-result">
            ${safe(h.result)}
          </div>

          <div class="history-time">
            ${durationText(h.durationSeconds)}
          </div>

          <div>
            <strong>${xpLabel}</strong>
            ${meritLabel}
          </div>

        </div>
      `;
      })
      .join("");
  }
  // ==================================================
  // ASTERHALL — ACHIEVEMENTS SYSTEM
  // ==================================================

  let achievementCategory = "all";
  let selectedAchievementId = "first_step";

  function achievementCatalog() {
    const level = universityLevel(profile.totalXp);

    const played = profile.history.filter(
      (entry) =>
        typeof entry.source === "string" && entry.source.startsWith("played-"),
    );

    const completed = played.filter((entry) => entry.result === "completed");

    return [
      {
        id: "first_step",
        name: "The First Step",
        description: "Complete your first puzzle.",
        category: "progression",
        art: "book",
        current: completed.length,
        target: 1,
        tracked: true,
      },
      {
        id: "promising_student",
        name: "A Promising Student",
        description: "Reach University Level 5.",
        category: "progression",
        art: "student",
        current: level,
        target: 5,
        tracked: true,
      },
      {
        id: "crown_collector",
        name: "Crown Collector",
        description: "Promote 100 Checkers pieces.",
        category: "mastery",
        art: "crown",
        current: 0,
        target: 100,
        tracked: false,
      },
      {
        id: "perfect_logic",
        name: "Perfect Logic",
        description: "Complete 10 Sudoku puzzles without mistakes.",
        category: "puzzles",
        art: "sudoku",
        current: 0,
        target: 10,
        tracked: false,
      },
      {
        id: "last_tile",
        name: "The Last Tile",
        description: "Complete a Mahjong Solitaire puzzle.",
        category: "puzzles",
        art: "mahjong",
        current: completed.filter((entry) => entry.game === "mahjong").length,
        target: 1,
        tracked: true,
      },
      {
        id: "picture_perfect",
        name: "Picture Perfect",
        description: "Complete 10 Nonograms without mistakes.",
        category: "puzzles",
        art: "nonograms",
        current: 0,
        target: 10,
        tracked: false,
      },
      {
        id: BEGINNER_MERIT_MILESTONE.id,
        name: "Sudoku Scholar",
        description: "Complete 10 Beginner Sudoku puzzles.",
        category: "special",
        art: "sudoku",
        current: profile.history.filter(
          (entry) =>
            entry.game === "sudoku" &&
            entry.difficulty === "Beginner" &&
            entry.result === "completed",
        ).length,
        target: BEGINNER_MERIT_MILESTONE.count,
        tracked: true,
        existingReward: true,
        merit: BEGINNER_MERIT_MILESTONE.merit,
      },
    ];
  }

  // Automatically save newly earned achievements.

  function syncAchievements() {
    if (!profile) return;

    let changed = false;

    achievementCatalog().forEach((achievement) => {
      // The existing Merit reward remains controlled
      // by our original game-result pipeline.

      if (achievement.existingReward) return;
      if (!achievement.tracked) return;

      if (
        achievement.current >= achievement.target &&
        !profile.achievements.includes(achievement.id)
      ) {
        profile.achievements.push(achievement.id);
        changed = true;
      }
    });

    if (changed) persist();
  }

  function achievementUnlocked(id) {
    return profile.achievements.includes(id);
  }

  function achievementArt(achievement) {
    return `
    <div
      class="achievement-art"
      data-art="${achievement.art}"
      aria-hidden="true">
    </div>
  `;
  }

  function achievementProgress(achievement) {
    if (achievementUnlocked(achievement.id)) {
      return `
      <span class="achievement-completed">
        <span>✓</span> Completed
      </span>
    `;
    }

    if (!achievement.tracked) {
      return `
      <span class="achievement-unavailable">
        Tracking Coming Soon
      </span>
    `;
    }

    const current = Math.min(achievement.current, achievement.target);

    const percent = (current / achievement.target) * 100;

    return `
    <div class="achievement-progress-track">

      <div
        class="achievement-progress-fill"
        style="width:${percent}%">
      </div>

      <strong>
        ${number(current)} / ${number(achievement.target)}
      </strong>

    </div>
  `;
  }

  // ==================================================
  // ACHIEVEMENTS INTERFACE
  // ==================================================

  function renderAchievements() {
    const root = $("achievementContent");

    if (!root || !profile) return;

    const catalog = achievementCatalog();

    const filtered = catalog.filter(
      (achievement) =>
        achievementCategory === "all" ||
        achievement.category === achievementCategory,
    );

    if (!filtered.some((item) => item.id === selectedAchievementId)) {
      selectedAchievementId = filtered[0]?.id;
    }

    const selected = catalog.find((item) => item.id === selectedAchievementId);

    const unlockedCount = catalog.filter((item) =>
      achievementUnlocked(item.id),
    ).length;

    const percent = Math.round((unlockedCount / catalog.length) * 100);

    const featured = Array.isArray(profile.featuredAchievements)
      ? profile.featuredAchievements
      : [];

    root.innerHTML = `

    <div class="achievement-body">

      <div class="achievement-main">

        <div class="achievement-filters">

          ${[
            ["all", "✦", "All Achievements"],
            ["progression", "♜", "Progression"],
            ["puzzles", "▦", "Puzzles"],
            ["mastery", "♛", "Mastery"],
            ["special", "★", "Special"],
          ]
            .map(
              ([id, icon, name]) => `
            <button
              type="button"
              data-achievement-filter="${id}"
              class="${achievementCategory === id ? "selected" : ""}">

              <span>${icon}</span>
              ${name}

            </button>
          `,
            )
            .join("")}

        </div>

        <div class="achievement-list">

          ${filtered
            .map(
              (achievement) => `
            <button
              type="button"
              data-achievement-id="${achievement.id}"
              class="achievement-entry
                ${achievement.id === selectedAchievementId ? "selected" : ""}">

              ${achievementArt(achievement)}

              <div class="achievement-entry-info">

                <strong>
                  ${safe(achievement.name)}
                </strong>

                <small>
                  ${safe(achievement.description)}
                </small>

              </div>

              <div class="achievement-entry-status">

                <span class="achievement-reward-text">
                  ${
                    achievement.merit
                      ? `+${achievement.merit} Merit`
                      : "Achievement Badge"
                  }
                </span>

                ${achievementProgress(achievement)}

              </div>

            </button>
          `,
            )
            .join("")}

        </div>

      </div>

      <aside class="royal-panel achievement-detail">

        ${
          selected
            ? `
              <div class="achievement-detail-art">
                ${achievementArt(selected)}
              </div>

              <h2 class="achievement-name-banner">
                ${safe(selected.name)}
              </h2>

              <p>
                ${safe(selected.description)}
              </p>

              ${achievementProgress(selected)}

              <div class="achievement-reward-panel">

                <h3>✦ Reward ✦</h3>

                <strong>
                  ${
                    selected.merit
                      ? `+${selected.merit} Merit`
                      : "Achievement Badge"
                  }
                </strong>

              </div>

              <button
                type="button"
                class="royal-small-button"
                data-feature-achievement="${selected.id}"
                ${achievementUnlocked(selected.id) ? "" : "disabled"}>

                ${
                  featured.includes(selected.id)
                    ? "Remove from Showcase"
                    : "Feature on Profile"
                }

              </button>
            `
            : ""
        }

      </aside>

    </div>

    <div class="royal-panel achievement-overall">

      <h3>❧ Achievement Progress</h3>

      <div class="achievement-progress-track">

        <div
          class="achievement-progress-fill"
          style="width:${percent}%">
        </div>

        <strong>
          ${unlockedCount} / ${catalog.length}
          Achievements Unlocked
        </strong>

      </div>

      <div class="achievement-percentage">
        ${percent}%
      </div>

    </div>

  `;

    root.onclick = (event) => {
      const filter = event.target.closest("[data-achievement-filter]");

      const entry = event.target.closest("[data-achievement-id]");

      const feature = event.target.closest("[data-feature-achievement]");

      if (filter) {
        achievementCategory = filter.dataset.achievementFilter;

        renderAchievements();
        return;
      }

      if (entry) {
        selectedAchievementId = entry.dataset.achievementId;

        renderAchievements();
        return;
      }

      if (feature) {
        const id = feature.dataset.featureAchievement;

        if (!achievementUnlocked(id)) return;

        let slots = Array.isArray(profile.featuredAchievements)
          ? profile.featuredAchievements.filter((item) =>
              achievementUnlocked(item),
            )
          : [];

        if (slots.includes(id)) {
          slots = slots.filter((item) => item !== id);
        } else {
          if (slots.length >= 3) {
            notify("Remove a featured achievement before adding another.");
            return;
          }

          slots.push(id);
        }

        profile.featuredAchievements = slots;

        persist();
        renderAchievements();
        renderFeaturedAchievements();
      }
    };
  }

  // ==================================================
  // PLAYER PROFILE — FEATURED ACHIEVEMENTS
  // ==================================================

  function renderFeaturedAchievements() {
    if (!profile) return;

    const root = document.querySelector(".featured-achievement-grid");

    if (!root) return;

    const catalog = achievementCatalog();

    const featured = Array.isArray(profile.featuredAchievements)
      ? profile.featuredAchievements
          .filter((id) => achievementUnlocked(id))
          .map((id) => catalog.find((item) => item.id === id))
          .filter(Boolean)
          .slice(0, 3)
      : [];

    root.innerHTML = `

    ${Array.from({ length: 3 }, (_, index) => {
      const achievement = featured[index];

      return `
        <div class="featured-achievement">

          ${
            achievement
              ? achievementArt(achievement)
              : `<div class="achievement-medallion">◇</div>`
          }

          <span>
            ${achievement ? safe(achievement.name) : "Empty Slot"}
          </span>

        </div>
      `;
    }).join("")}

    <button
      type="button"
      class="royal-small-button showcase-button"
      data-open-showcase>

      ⚙ Customize Showcase

    </button>

  `;

    root.onclick = (event) => {
      if (event.target.closest("[data-open-showcase]")) {
        achievementCategory = "all";

        renderAchievements();
        setTab("campus");
      }
    };
  }
  function renderCampus() {
    const level = universityLevel(profile.totalXp),
      isStudent = activeType === "student";
    const places = [
      {
        name: "Main Hall",
        detail: "Your university starting point and welcome hub.",
        status: "Accessible",
        open: true,
      },
      {
        name: "Community Park",
        detail:
          "Explore outdoor games and friendly gatherings. Unlocks at Level 5.",
        status:
          level >= 5
            ? "Accessible"
            : `Unlocks at Level 5 · Current Level ${level}`,
        open: level >= 5,
      },
      {
        name: "Puzzle Library",
        detail: "Enter from campus to select one of the four launch games.",
        status: "Accessible",
        open: true,
      },
      {
        name: "Clubs",
        detail:
          "A registered-student social feature. University Level requirement not finalized.",
        status: isStudent ? "Level requirement TBD" : "Registration required",
        open: false,
      },
      {
        name: "Competitive Division",
        detail:
          "A registered-student competitive feature. University Level requirement not finalized.",
        status: isStudent ? "Level requirement TBD" : "Registration required",
        open: false,
      },
    ];
    $("campusContent").innerHTML = places
      .map(
        (place) =>
          `<div class="campus-card"><h4>${place.name}</h4><p>${place.detail}</p><span class="campus-status ${place.open ? "open" : ""}">${place.open ? "✧ " : "◇ "}${place.status}</span>${place.name === "Puzzle Library" ? '<button class="btn btn-outline btn-small hub-enter-library" type="button">Return to Campus →</button>' : ""}</div>`,
      )
      .join("");
  }
  // ==================================================
  // ASTERHALL — CAMPUS PRESTIGE AND PLAYER TITLES
  // ==================================================

  const CAMPUS_PRESTIGE_RANKS = [
    {
      name: "Novice",
      level: 10,
      mastery: 1,
      games: 1,
    },
    {
      name: "Apprentice",
      level: 20,
      mastery: 2,
      games: 2,
    },
    {
      name: "Scholar",
      level: 35,
      mastery: 3,
      games: 3,
    },
    {
      name: "Senior Scholar",
      level: 50,
      mastery: 4,
      games: 5,
    },
    {
      name: "Master Scholar",
      level: 75,
      mastery: 5,
      games: 7,
    },
    {
      name: "Grandmaster",
      level: 100,
      mastery: 6,
      games: 10,
    },
  ];

  let prestigePreviewIndex = null;
  let titleCategory = "all";
  let selectedTitleId = "puzzle_prodigy";

  function masteryStage(id) {
    return Math.max(0, MASTERY_RANKS.indexOf(getGame(id).masteryRank));
  }

  function prestigeRequirements(rank) {
    const level = universityLevel(profile.totalXp);

    const games = Object.keys(GAMES).filter(
      (id) => masteryStage(id) >= rank.mastery,
    ).length;

    return [
      {
        label: "University Level",
        current: level,
        target: rank.level,
      },
      {
        label: `${MASTERY_RANKS[rank.mastery]} Mastery`,
        current: games,
        target: rank.games,
      },
    ];
  }

  function currentCampusPrestige() {
    // Academic promotions require examinations.
    // Until examinations are implemented,
    // all players retain Student standing.

    return {
      name: "Student",
      level: 0,
      mastery: 0,
      games: 0,
      index: -1,
    };
  }

  // ==================================================
  // PLAYER TITLE COLLECTION
  // ==================================================

  function playerTitleCatalog() {
    const masteryGames = Object.keys(GAMES);

    return [
      {
        id: "puzzle_prodigy",
        name: "Puzzle Prodigy",
        category: "puzzle",
        art: "puzzle",
        description: "Reach Expert mastery in all four launch games.",
        current: masteryGames.filter((id) => masteryStage(id) >= 4).length,
        target: 4,
        tracked: true,
      },
      {
        id: "master_of_logic",
        name: "Master of Logic",
        category: "puzzle",
        art: "logic",
        description: "Reach Grandmaster mastery in any puzzle game.",
        current: Math.max(
          ...masteryGames
            .filter((id) => GAMES[id].type === "puzzle")
            .map((id) => masteryStage(id)),
        ),
        target: 6,
        tracked: true,
      },
      {
        id: "tile_tactician",
        name: "Tile Tactician",
        category: "puzzle",
        art: "mahjong",
        description: "Clear 50 Mahjong boards.",
        current: getGame("mahjong").completed,
        target: 50,
        tracked: true,
      },
      {
        id: "picture_solver",
        name: "Picture Solver",
        category: "puzzle",
        art: "picture",
        description: "Complete 25 Nonograms in any mode.",
        current: getGame("nonograms").completed,
        target: 25,
        tracked: true,
      },
      {
        id: "grand_competitor",
        name: "Grand Competitor",
        category: "puzzle",
        art: "swords",
        description: "Win 10 Tournament matches.",
        current: 0,
        target: 10,
        tracked: false,
      },
      {
        id: "first_chapter",
        name: "First Chapter",
        category: "achievement",
        art: "book",
        description: "Earn The First Step achievement.",
        current: profile.achievements.includes("first_step") ? 1 : 0,
        target: 1,
        tracked: true,
      },
    ];
  }

  function syncPlayerTitles() {
    if (!profile) return;

    let changed = false;

    if (!Array.isArray(profile.ownedTitles)) {
      profile.ownedTitles = [];
      changed = true;
    }

    playerTitleCatalog().forEach((title) => {
      if (
        title.tracked &&
        title.current >= title.target &&
        !profile.ownedTitles.includes(title.id)
      ) {
        profile.ownedTitles.push(title.id);
        changed = true;
      }
    });

    if (
      profile.activeTitle &&
      !profile.ownedTitles.includes(profile.activeTitle)
    ) {
      profile.activeTitle = null;
      changed = true;
    }

    if (changed) persist();
  }

  function playerOwnsTitle(id) {
    return (
      Array.isArray(profile.ownedTitles) && profile.ownedTitles.includes(id)
    );
  }

  function activePlayerTitle() {
    if (!profile || !profile.activeTitle) {
      return "None Equipped";
    }

    if (!playerOwnsTitle(profile.activeTitle)) {
      return "None Equipped";
    }

    return (
      playerTitleCatalog().find((title) => title.id === profile.activeTitle)
        ?.name || "None Equipped"
    );
  }

  // ==================================================
  // ARTWORK HELPERS
  // ==================================================

  function prestigeArt(index) {
    return `
    <div
      class="prestige-rank-art"
      data-rank="${index}"
      aria-hidden="true">
    </div>
  `;
  }

  function titleArt(title) {
    return `
    <div
      class="player-title-art"
      data-art="${title.art}"
      aria-hidden="true">
    </div>
  `;
  }

  // ==================================================
  // TITLES AND PRESTIGE INTERFACE
  // ==================================================

  function renderTitlesPrestige() {
    if (!profile) return;

    const root = $("titlesContent");
    if (!root) return;

    const current = currentCampusPrestige();

    const previewIndex = Math.max(
      0,
      Math.min(
        CAMPUS_PRESTIGE_RANKS.length - 1,
        prestigePreviewIndex ?? current.index,
      ),
    );

    const preview = CAMPUS_PRESTIGE_RANKS[previewIndex];

    const next = CAMPUS_PRESTIGE_RANKS[current.index + 1];

    const catalog = playerTitleCatalog();

    const filtered = catalog.filter(
      (title) => titleCategory === "all" || title.category === titleCategory,
    );

    if (!filtered.some((title) => title.id === selectedTitleId)) {
      selectedTitleId = filtered[0]?.id || null;
    }

    const selected = catalog.find((title) => title.id === selectedTitleId);

    const requirements = prestigeRequirements(preview);

    const legacyPanel = document.querySelector("#tab-profile > .content-panel");

    if (legacyPanel) legacyPanel.hidden = true;

    root.innerHTML = `

    <div class="titles-prestige-grid">

      <!-- CAMPUS PRESTIGE -->

      <div class="royal-panel prestige-page">

        <h3 class="royal-ribbon">
          ♜ Campus Prestige
        </h3>

        <p class="prestige-introduction">
          Your official university rank at Asterhall.
          Earned through knowledge, mastery and progression.
        </p>

        <div class="prestige-rank-preview">

          <button
            class="prestige-arrow"
            type="button"
            data-prestige-direction="-1"
            aria-label="Previous rank"
            ${previewIndex === 0 ? "disabled" : ""}>
            ❮
          </button>

          <div class="prestige-large-medallion">
            ${prestigeArt(previewIndex)}
          </div>

          <button
            class="prestige-arrow"
            type="button"
            data-prestige-direction="1"
            aria-label="Next rank"
            ${previewIndex === 5 ? "disabled" : ""}>
            ❯
          </button>

        </div>

        <div class="prestige-page-banner">
          ${safe(preview.name)}
        </div>

        <div class="prestige-rank-status">
          Stage ${previewIndex + 1} of 6
          ·
          ${
            previewIndex === current.index
              ? "Current Rank"
              : previewIndex < current.index
                ? "Unlocked"
                : "Locked"
          }
        </div>

        <div class="prestige-rank-collection">

          ${CAMPUS_PRESTIGE_RANKS.map(
            (rank, i) => `
              <button
                type="button"
                data-prestige-index="${i}"
                class="prestige-rank-option
                  ${i === previewIndex ? "selected" : ""}
                  ${i > current.index ? "locked" : ""}">

                ${prestigeArt(i)}

                <span>${safe(rank.name)}</span>

              </button>
            `,
          ).join("")}

        </div>

        <div class="royal-panel prestige-requirements">

          <h3 class="royal-ribbon">
            Prestige Progress
          </h3>

          <strong class="prestige-next-rank">
            ${`Requirements: ${safe(preview.name)}`}
          </strong>

          ${requirements
            .map((requirement) => {
              const percent =
                requirement.target > 0
                  ? Math.min(
                      100,
                      (requirement.current / requirement.target) * 100,
                    )
                  : 100;

              return `
              <div class="prestige-requirement">

                <span>
                  ${safe(requirement.label)}
                </span>

                <div class="statistics-progress-track">

                  <div
                    class="statistics-progress-fill"
                    style="width:${percent}%">
                  </div>

                  <strong>
                    ${number(Math.min(requirement.current, requirement.target))}
                    /
                    ${number(requirement.target)}
                  </strong>

                </div>

              </div>
            `;
            })
            .join("")}
<p class="record-note">
  Academic examinations are coming soon.
  Continue earning XP and puzzle mastery to prepare.
</p>

${
  preview.games > Object.keys(GAMES).length
    ? `<p class="record-note">
      This promotion will become available as
      the Puzzle Library expands.
    </p>`
    : ""
}
          ${
            activeType === "guest"
              ? `
                <small class="prestige-guest-note">
                 Guests remain Students and are limited to Level 10.
                 Registration is required for academic promotions.
                </small>
              `
              : ""
          }

        </div>

      </div>

      <!-- PLAYER TITLES -->

      <div class="royal-panel player-titles-page">

        <h3 class="royal-ribbon">
          ❧ Player Titles
        </h3>

        <p class="prestige-introduction">
          Special honors that showcase your accomplishments
          and your unique university journey.
        </p>

        <div class="player-title-filters">

          ${[
            ["all", "All"],
            ["puzzle", "Puzzle"],
            ["achievement", "Achievement"],
            ["event", "Event"],
            ["prestige", "Prestige"],
          ]
            .map(
              ([id, name]) => `
            <button
              type="button"
              data-title-category="${id}"
              class="${titleCategory === id ? "selected" : ""}">

              ${name}

            </button>
          `,
            )
            .join("")}

        </div>

        <div class="player-title-list">

          ${
            filtered.length
              ? filtered
                  .map(
                    (title) => `
                  <button
                    type="button"
                    data-title-id="${title.id}"
                    class="player-title-entry
                      ${selectedTitleId === title.id ? "selected" : ""}">

                    ${titleArt(title)}

                    <div class="player-title-information">

                      <strong>
                        ${safe(title.name)}
                      </strong>

                      <small>
                        ${safe(title.description)}
                      </small>

                    </div>

                    <div class="player-title-state">

                      ${
                        profile.activeTitle === title.id
                          ? `<span class="title-is-active">
                               Active ✓
                             </span>`
                          : playerOwnsTitle(title.id)
                            ? `<span class="title-is-owned">
                                 ✓ Owned
                               </span>`
                            : title.tracked
                              ? `<span class="title-is-locked">
                                   Locked
                                 </span>`
                              : `<span class="title-is-locked">
                                   Coming Soon
                                 </span>`
                      }

                    </div>

                  </button>
                `,
                  )
                  .join("")
              : `
                <div class="records-empty">
                  No titles available in this category yet.
                </div>
              `
          }

        </div>

        <div class="royal-panel player-title-preview">

          <h3 class="royal-ribbon">
            Title Preview
          </h3>

          ${
            selected
              ? `
                <div class="title-preview-banner">
                  ❧ ${safe(selected.name)} ❧
                </div>

                <small class="title-preview-progress">
                  ${
                    playerOwnsTitle(selected.id)
                      ? "Title Unlocked"
                      : selected.tracked
                        ? `
                          Progress:
                          ${Math.min(selected.current, selected.target)}
                          / ${selected.target}
                        `
                        : "Tracking Coming Soon"
                  }
                </small>

                <button
                  type="button"
                  class="royal-small-button"
                  data-equip-title="${selected.id}"
                  ${playerOwnsTitle(selected.id) ? "" : "disabled"}>

                  ${
                    profile.activeTitle === selected.id
                      ? "Remove Active Title"
                      : "✓ Set as Active"
                  }

                </button>
              `
              : `
                <div class="title-preview-banner">
                  No Title Selected
                </div>
              `
          }

        </div>

      </div>

    </div>

    <div class="titles-page-footer">

      <span>
        Titles Owned:
        ${catalog.filter((title) => playerOwnsTitle(title.id)).length}
        / ${catalog.length}
      </span>

      <button
        type="button"
        class="royal-small-button"
        data-profile-data>
        Profile & Data
      </button>

    </div>

  `;

    root.onclick = (event) => {
      const arrow = event.target.closest("[data-prestige-direction]");

      const rank = event.target.closest("[data-prestige-index]");

      const category = event.target.closest("[data-title-category]");

      const title = event.target.closest("[data-title-id]");

      const equip = event.target.closest("[data-equip-title]");

      if (arrow) {
        prestigePreviewIndex =
          previewIndex + Number(arrow.dataset.prestigeDirection);

        renderTitlesPrestige();
        return;
      }

      if (rank) {
        prestigePreviewIndex = Number(rank.dataset.prestigeIndex);

        renderTitlesPrestige();
        return;
      }

      if (category) {
        titleCategory = category.dataset.titleCategory;
        renderTitlesPrestige();
        return;
      }

      if (title) {
        selectedTitleId = title.dataset.titleId;
        renderTitlesPrestige();
        return;
      }

      if (equip) {
        const id = equip.dataset.equipTitle;

        if (!playerOwnsTitle(id)) return;

        profile.activeTitle = profile.activeTitle === id ? null : id;

        persist();
        renderAll();

        notify(
          profile.activeTitle
            ? `${activePlayerTitle()} equipped.`
            : "Active title removed.",
        );

        return;
      }

      if (event.target.closest("[data-profile-data]") && legacyPanel) {
        legacyPanel.hidden = !legacyPanel.hidden;

        if (!legacyPanel.hidden) {
          legacyPanel.scrollIntoView({
            block: "start",
            behavior: "smooth",
          });
        }
      }
    };

    updatePrestigeProfile();
  }

  // ==================================================
  // CONNECT TO PLAYER PROFILE OVERVIEW
  // ==================================================

  function updatePrestigeProfile() {
    const current = currentCampusPrestige();

    const rankBanner = document.querySelector(
      ".royal-prestige .prestige-rank-banner",
    );

    if (rankBanner) {
      rankBanner.textContent = current.name;
    }

    const titleBanner = document.querySelector(".equipped-title strong");

    if (titleBanner) {
      titleBanner.textContent = activePlayerTitle();
    }

    const changeButton = document.querySelector(".royal-active-title button");

    if (changeButton) {
      changeButton.disabled = false;
      changeButton.title = "Change your active title";

      changeButton.onclick = () => {
        titleCategory = "all";

        renderTitlesPrestige();
        setTab("profile");
      };
    }
  }
  function renderProfile() {
    const values = [
      ["Display name", profile.displayName],
      [
        "Profile kind",
        activeType === "guest" ? "Guest" : "Demo student (local only)",
      ],
      ["University Level", universityLevel(profile.totalXp)],
      ["University XP", number(profile.totalXp)],
      ["Total Merit", number(profile.merit)],
      ["Game events stored", number(profile.history.length)],
      ["Created", dateDisplay(profile.createdAt)],
      ["Save location", "This browser only"],
    ];
    $("profileContent").innerHTML = values
      .map(
        ([k, v]) =>
          `<div class="profile-fact"><span>${safe(k)}</span><strong>${safe(v)}</strong></div>`,
      )
      .join("");
  }
  function setTab(name) {
    activeTab = [
      "overview",
      "records",
      "history",
      "campus",
      "profile",
      "quests",
      "guide",
      "settings",
    ].includes(name)
      ? name
      : "overview";

    const profileTitles = {
      overview: "Player Profile",
      records: "Puzzle Records",
      history: "Statistics",
      campus: "Achievements",
      profile: "Titles & Prestige",
      quests: "Quests",
      guide: "University Guide",
      settings: "Settings",
    };

    $("hubTitle").textContent = profileTitles[activeTab] || "Player Profile";

    document.querySelectorAll(".tab").forEach((btn) => {
      const selected = btn.dataset.tab === activeTab;

      btn.classList.toggle("active", selected);
      btn.setAttribute("aria-selected", String(selected));
    });

    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.hidden = panel.id !== `tab-${activeTab}`;
    });

    if (activeTab === "history" && profile) {
      renderStatistics();
    }
    if (activeTab === "quests" && profile) {
      renderRoyalQuests();
      $("tab-quests").scrollTop = 0;
    }
    if (activeTab === "settings" && profile) {
      openRoyalSettings();
    }
    if (activeTab === "guide" && profile) {
      renderRoyalGuide();
    }
  }
  function exportData() {
    if (!profile) return;
    const blob = new Blob([JSON.stringify(profile, null, 2)], {
      type: "application/json",
    });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = `asterhall-${activeType}-demo-progress.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("Downloaded a copy of your local demo progress.");
  }
  function resetData() {
    if (!profile) return;
    if (
      !window.confirm(
        `Permanently reset local progress for ${profile.displayName} in this browser? Export it first if needed.`,
      )
    )
      return;
    removeKey(STORE[activeType]);
    signOut();
    notify("The current local demo profile was reset.");
  }

  function showCheckersResult(data, awards) {
    showGodotGameResult("checkers", data, awards);
  }

  // Universal result screen for all embedded Godot games.
  function showGodotGameResult(gameId, data, awards) {
    const game = GAMES[gameId];

    if (!game || !awards) return;

    const messages = {
      won: {
        title: gameId === "checkers" ? "VICTORY!" : "PUZZLE COMPLETE!",
        description: `Congratulations! Your ${game.label} victory has been recorded.`,
        outcome: "Victory",
      },

      completed: {
        title: "BEAUTIFULLY SOLVED!",
        description: `You completed ${game.label}! Your progress has been recorded.`,
        outcome: "Completed",
      },

      lost: {
        title: "CHALLENGE ENDED",
        description: "Every challenge brings new wisdom. Keep practicing!",
        outcome: "Defeat",
      },

      draw: {
        title: "DRAW",
        description: "An evenly matched contest. Neither side claims victory.",
        outcome: "Draw",
      },
    };

    const message = messages[data.result];

    if (!message) return;

    $("checkersResultTitle").textContent = message.title;

    $("checkersResultDescription").textContent = message.description;

    $("checkersResultDifficulty").textContent = data.difficulty;

    $("checkersResultDuration").textContent = durationText(data.duration);

    $("checkersResultOutcome").textContent = message.outcome;

    $("checkersResultXP").textContent = `+${awards.grantedXp} XP`;

    const dialog = $("checkersResultDialog");

    dialog.dataset.game = gameId;

    if (!dialog.open) {
      dialog.showModal();
    }
  }

  function receiveCheckersResult(event) {
    const frame = $("checkersFrame");

    // Only accept messages from our active Checkers game.
    if (
      !profile ||
      activeView !== "checkers" ||
      !checkersSessionId ||
      event.origin !== window.location.origin ||
      event.source !== frame.contentWindow
    ) {
      return;
    }

    const data = event.data;

    if (
      !data ||
      typeof data !== "object" ||
      data.type !== "asterhall-checkers-result"
    ) {
      return;
    }

    const { matchId, difficulty, duration, result } = data;

    if (
      typeof matchId !== "string" ||
      !/^\d{1,20}$/.test(matchId) ||
      !CHECKERS_DIFFICULTIES.includes(difficulty) ||
      !["won", "lost", "draw"].includes(result) ||
      !Number.isInteger(duration) ||
      duration < 1 ||
      duration > 86400
    ) {
      return;
    }

    const awards = recordGameResult({
      gameId: "checkers",
      difficulty,
      duration,
      result,
      source: "played-checkers",
      matchId: `${checkersSessionId}:${matchId}`,
    });

    if (!awards || awards.duplicate) return;
    showCheckersResult(data, awards);
    const title =
      result === "won" ? "VICTORY" : result === "lost" ? "DEFEAT" : "DRAW";

    notify(`CHECKERS ${title} — ${difficulty} | +${awards.grantedXp} XP`);

    console.log("ASTERHALL: Checkers match saved", data);
  }

  function receiveMahjongResult(event) {
    const frame = $("mahjongFrame");
    // Same-origin, exact active iframe, and logged-in demo profile required.
    if (
      !profile ||
      activeView !== "mahjong" ||
      !mahjongSessionId ||
      event.origin !== window.location.origin ||
      event.source !== frame.contentWindow
    )
      return;

    const data = event.data;
    if (
      !data ||
      typeof data !== "object" ||
      data.type !== "asterhall-mahjong-result"
    )
      return;

    const { matchId, difficulty, duration, result } = data;
    if (
      typeof matchId !== "string" ||
      !/^[A-Za-z0-9._:-]{1,96}$/.test(matchId) ||
      !CHECKERS_DIFFICULTIES.includes(difficulty) ||
      !["won", "lost"].includes(result) ||
      !Number.isInteger(duration) ||
      duration < 0 ||
      duration > 86400
    )
      return;

    // Completed Mahjong wins use the existing puzzle record category.
    const awards = recordGameResult({
      gameId: "mahjong",
      difficulty,
      duration: Math.max(1, duration),
      result: result === "won" ? "completed" : "lost",
      source: "played-mahjong",
      matchId: `${mahjongSessionId}:${matchId}`,
    });
    if (!awards || awards.duplicate) return;

    const verb = result === "won" ? "CLEARED" : "ENDED";
    const levelText = awards.levelUp ? ` · Level ${awards.newLevel}!` : "";
    notify(
      `MAHJONG ${verb} — ${difficulty} | +${awards.grantedXp} XP${levelText}`,
    );
    showGodotGameResult("mahjong", data, awards);

    console.log("ASTERHALL: Mahjong result saved once", data, awards);
  }

  function receiveNonogramsResult(event) {
    const frame = $("nonogramsFrame");

    // Only accept messages from the active Nonograms game.
    if (
      !profile ||
      activeView !== "nonograms" ||
      event.origin !== window.location.origin ||
      event.source !== frame.contentWindow
    ) {
      return;
    }

    const data = event.data;

    console.log("NONOGRAMS MESSAGE RECEIVED:", data);

    if (
      !data ||
      typeof data !== "object" ||
      data.type !== "asterhall-nonograms-result"
    ) {
      return;
    }

    const { difficulty, duration, result, puzzleId, matchId, mode } = data;

    if (
      !CHECKERS_DIFFICULTIES.includes(difficulty) ||
      !Number.isInteger(duration) ||
      duration < 1 ||
      result !== "completed" ||
      typeof puzzleId !== "string" ||
      !puzzleId ||
      typeof matchId !== "string" ||
      !matchId ||
      !["normal", "color"].includes(mode)
    ) {
      console.warn("Invalid Nonograms result:", data);
      return;
    }

    // Prevent duplicate completion rewards.
    const alreadyRecorded = profile.history.some(
      (entry) =>
        entry.source === "played-nonograms" && entry.matchId === matchId,
    );

    if (alreadyRecorded) {
      console.log("Nonograms result already recorded.");
      return;
    }

    const awards = recordGameResult({
      gameId: "nonograms",
      difficulty,
      duration,
      result: "completed",
      source: "played-nonograms",
      puzzleId,
      matchId,
      mode,
    });

    if (!awards || awards.duplicate) {
      console.warn("Nonograms XP was not awarded.");
      return;
    }

    const levelText = awards.levelUp ? ` · Level ${awards.newLevel}!` : "";

    notify(
      `NONOGRAMS COMPLETE — ${difficulty} | +${awards.grantedXp} XP${levelText}`,
    );

    pendingNonogramsResult = {
      data,
      awards,
    };

    console.log("ASTERHALL: Nonograms XP recorded successfully", awards);
  }
  // Allow embedded Godot games to return to the Puzzle Library.
  function receiveLibraryReturn(event) {
    if (!profile) return;

    if (event.origin !== window.location.origin) return;

    const gameFrames = {
      checkers: "checkersFrame",
      mahjong: "mahjongFrame",
      nonograms: "nonogramsFrame",
    };

    const frameId = gameFrames[activeView];

    if (!frameId) return;

    const frame = $(frameId);

    if (!frame || event.source !== frame.contentWindow) return;

    const data = event.data;

    if (
      !data ||
      typeof data !== "object" ||
      data.type !== "asterhall-return-to-library"
    ) {
      return;
    }

    // Close the Checkers result dialog if it is open.
    const resultDialog = $("checkersResultDialog");

    if (resultDialog && resultDialog.open) {
      resultDialog.close();
    }

    showLibrary();

    console.log("ASTERHALL: Player returned to Puzzle Library");
  }
  function receiveNonogramsContinue(event) {
    if (!profile || activeView !== "nonograms") return;

    if (event.origin !== window.location.origin) return;

    const frame = $("nonogramsFrame");

    if (event.source !== frame.contentWindow) return;

    const data = event.data;

    if (
      !data ||
      typeof data !== "object" ||
      data.type !== "asterhall-nonograms-show-results"
    ) {
      return;
    }

    if (!pendingNonogramsResult) return;

    const result = pendingNonogramsResult;

    pendingNonogramsResult = null;

    showGodotGameResult("nonograms", result.data, result.awards);
  }
  function receiveCampusMessage(event) {
    const frame = $("campusFrame");

    if (
      !profile ||
      activeView !== "campus" ||
      event.origin !== window.location.origin ||
      event.source !== frame.contentWindow
    ) {
      return;
    }

    const data = event.data;

    if (
      !data ||
      typeof data !== "object" ||
      data.type !== "asterhall-enter-library"
    ) {
      return;
    }

    console.log("ASTERHALL: Entering Puzzle Library");

    showLibrary();

    // Remember the player's first successful library visit.
    if (activeView === "library") {
      try {
        localStorage.setItem("asterhall_library_visited", "true");

        console.log("ASTERHALL: Library tutorial completed");
      } catch (error) {
        console.warn("ASTERHALL: Could not save library visit.", error);
      }
    }
  }
  // ASTERHALL — Student Profile shortcut
  // ==================================================
  // ASTERHALL — EXPANDABLE CAMPUS GAME MENU
  // ==================================================

  function setCampusMenu(open) {
    const menu = $("campusGameMenu");
    const button = $("hudMenu");

    if (!menu || !button) return;

    const visible = Boolean(open) && activeView === "campus";

    menu.hidden = !visible;

    button.classList.toggle("menu-open", visible);

    button.setAttribute("aria-expanded", String(visible));

    button.setAttribute("aria-controls", "campusGameMenu");

    if (visible && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }
  // ==================================================
  // ASTERHALL — STUDENT QUEST JOURNAL
  // ==================================================

  let activeQuestCategory = "daily";

  function questCycleStart(category) {
    if (category === "journey") return 0;

    const date = new Date();
    date.setHours(0, 0, 0, 0);

    if (category === "weekly") {
      const daysSinceMonday = (date.getDay() + 6) % 7;
      date.setDate(date.getDate() - daysSinceMonday);
    }

    return date.getTime();
  }

  function questRewardKey(quest) {
    return `${quest.id}:${questCycleStart(quest.category)}`;
  }

  function getPlayerQuestProgress(quest) {
    return calculateQuestProgress(
      quest,
      profile.history || [],
      universityLevel(profile.totalXp),
      questCycleStart(quest.category),
    );
  }

  function getQuestDescription(quest) {
    switch (quest.id) {
      case "daily_complete_3":
        return "Successfully complete 3 puzzles today.";

      case "daily_sudoku_1":
        return "Successfully complete 1 Sudoku puzzle today.";

      case "daily_variety_2":
        return "Successfully complete 2 different puzzle types today.";

      case "weekly_complete_20":
        return "Successfully complete 20 puzzles this week.";

      case "weekly_variety_4":
        return "Successfully complete all 4 puzzle types this week.";

      case "journey_level_5":
        return "Reach University Level 5.";

      default:
        return "Continue your university journey.";
    }
  }

  function claimQuestReward(questId) {
    if (!profile) return;

    const quest = ASTERHALL_QUESTS.find((item) => item.id === questId);

    if (!quest) return;

    if (!Array.isArray(profile.questClaims)) {
      profile.questClaims = [];
    }

    const claimKey = questRewardKey(quest);

    if (profile.questClaims.includes(claimKey)) return;

    if (getPlayerQuestProgress(quest) < quest.target) {
      return;
    }

    profile.questClaims.push(claimKey);
    profile.merit += quest.reward;

    persist();
    renderAll();
    renderQuestJournal();

    notify(`Quest completed! +${quest.reward} Merit`);
  }

  function renderQuestJournal() {
    if (!profile) return;

    const root = $("questJournalContent");
    if (!root) return;

    const quests = ASTERHALL_QUESTS.filter(
      (quest) => quest.category === activeQuestCategory,
    );

    const claims = Array.isArray(profile.questClaims)
      ? profile.questClaims
      : [];

    document.querySelectorAll("[data-quest-category]").forEach((button) => {
      button.classList.toggle(
        "active",
        button.dataset.questCategory === activeQuestCategory,
      );
    });

    root.innerHTML = quests
      .map((quest) => {
        const progress = getPlayerQuestProgress(quest);
        const percentage = Math.min(100, (progress / quest.target) * 100);

        const claimed = claims.includes(questRewardKey(quest));

        const complete = progress >= quest.target;

        const buttonText = claimed
          ? "Reward Claimed"
          : complete
            ? "Claim Reward"
            : "In Progress";

        return `
      <article class="quest-journal-card
        ${claimed ? "quest-claimed" : ""}
        ${complete ? "quest-complete" : ""}">

        <h3>✦ ${quest.title}</h3>

        <p>${getQuestDescription(quest)}</p>

        <div class="quest-journal-progress">
          <div style="width: ${percentage}%"></div>
        </div>

        <div class="quest-journal-reward">

          <span>
            ${progress} / ${quest.target}
          </span>

          <strong>
            ✦ ${quest.reward} Merit
          </strong>

          <button
            type="button"
            class="royal-small-button"
            data-claim-quest="${quest.id}"
            ${claimed || !complete ? "disabled" : ""}
          >
            ${buttonText}
          </button>

        </div>

      </article>
    `;
      })
      .join("");
  }

  function openQuestJournal() {
    if (!profile) return;

    const dialog = $("questJournalDialog");
    if (!dialog || dialog.open) return;

    if (document.pointerLockElement) {
      document.exitPointerLock();
    }

    $("campusFrame")?.blur();

    if (!dialog.dataset.initialized) {
      dialog.dataset.initialized = "true";

      dialog.addEventListener("click", (event) => {
        const tab = event.target.closest("[data-quest-category]");

        if (tab) {
          activeQuestCategory = tab.dataset.questCategory;
          renderQuestJournal();
          return;
        }

        const claim = event.target.closest("[data-claim-quest]");

        if (claim && !claim.disabled) {
          claimQuestReward(claim.dataset.claimQuest);
        }
      });

      dialog.addEventListener("close", () => {
        $("campusFrame")?.focus();
      });
    }

    activeQuestCategory = "daily";

    renderQuestJournal();
    dialog.showModal();
  }
  // ==================================================
  // ASTERHALL — OFFICIAL ROYAL QUEST INTERFACE
  // ==================================================

  function renderRoyalQuests() {
    const root = $("royalQuestContent");

    if (!root || !profile) return;

    const categories = [
      {
        id: "daily",
        icon: "▦",
        name: "Daily Quests",
        description: "Quick challenges that refresh each day.",
      },
      {
        id: "weekly",
        icon: "▣",
        name: "Weekly Quests",
        description: "Larger challenges with greater rewards.",
      },
      {
        id: "journey",
        icon: "♜",
        name: "University Quests",
        description: "Long-term goals tied to your campus journey.",
      },
      {
        id: "instructor",
        icon: "♟",
        name: "Instructor Quests",
        description: "Special challenges from your instructors.",
      },
    ];

    const selected =
      categories.find((category) => category.id === activeQuestCategory) ||
      categories[0];

    const quests = ASTERHALL_QUESTS.filter(
      (quest) => quest.category === selected.id,
    );

    const claims = profile.questClaims || [];

    const dailyQuests = ASTERHALL_QUESTS.filter(
      (quest) => quest.category === "daily",
    );

    const dailyCompleted = dailyQuests.filter(
      (quest) => getPlayerQuestProgress(quest) >= quest.target,
    ).length;

    const tomorrow = new Date();
    tomorrow.setHours(24, 0, 0, 0);

    const minutes = Math.max(
      0,
      Math.floor((tomorrow.getTime() - Date.now()) / 60000),
    );

    const resetTime = `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;

    root.innerHTML = `

    <div class="rq-balances">

      <div class="rq-balance">
        <span class="rq-art rq-merit"></span>
        <div>
          <small>Merit</small>
          <strong>${number(profile.merit || 0)}</strong>
        </div>
      </div>

      <div class="rq-balance">
        <span class="rq-art rq-meritium"></span>
        <div>
          <small>Meritium</small>
          <strong>${number(profile.meritium || 0)}</strong>
        </div>
      </div>

    </div>

    <div class="rq-tabs">
      ${categories
        .map(
          (category) => `
        <button
          type="button"
          data-rq-category="${category.id}"
          class="${selected.id === category.id ? "selected" : ""}"
        >
          <span>${category.icon}</span>
          ${category.name}
        </button>
      `,
        )
        .join("")}
    </div>

    <div class="rq-main">

      <div class="rq-left">

        <div class="royal-panel rq-hero">

          <div class="rq-hero-art"></div>

          <div class="rq-hero-content">
            <h2>❧ ${selected.name} ❧</h2>

            <p>${selected.description}</p>

            ${
              selected.id === "daily"
                ? `
              <div class="rq-reset">
                ◷ Resets In: ${resetTime}
              </div>
            `
                : ""
            }

          </div>

        </div>

        <div class="royal-panel rq-list">

          ${
            quests.length
              ? quests
                  .map((quest, index) => {
                    const progress = getPlayerQuestProgress(quest);
                    const completed = progress >= quest.target;
                    const claimed = claims.includes(questRewardKey(quest));

                    return `
              <article class="rq-quest">

                <span class="rq-art rq-quest-icon rq-icon-${index % 3}">
                </span>

                <div class="rq-quest-info">

                  <h3>${quest.title}</h3>
                  <p>${getQuestDescription(quest)}</p>

                  <div class="rq-progress">

                    <div style="width:
                      ${Math.min(100, (progress / quest.target) * 100)}%">
                    </div>

                    <strong>${progress} / ${quest.target}</strong>

                  </div>

                </div>

                <div class="rq-quest-reward">

                  <span class="rq-art rq-merit"></span>
                  <strong>+${quest.reward} Merit</strong>

                  <button
                    type="button"
                    class="royal-small-button"
                    data-rq-claim="${quest.id}"
                    ${claimed || !completed ? "disabled" : ""}
                  >
                    ${claimed ? "Claimed" : completed ? "Claim" : "In Progress"}
                  </button>

                </div>

              </article>
            `;
                  })
                  .join("")
              : `
            <div class="rq-empty">
              <h2>Instructor Quests</h2>
              <p>Special instructor challenges are coming soon.</p>
            </div>
          `
          }

        </div>

      </div>

      <div class="rq-right">

        <div class="royal-panel rq-daily-reward">

          <h3 class="royal-ribbon">Daily Rewards</h3>

          <div class="rq-chest-layout">

            <span class="rq-art rq-chest"></span>

            <div>
              <p>Complete all 3 Daily Quests!</p>

              <div class="rq-daily-steps">
                ${dailyQuests
                  .map(
                    (quest) => `
                  <span class="${
                    getPlayerQuestProgress(quest) >= quest.target
                      ? "complete"
                      : ""
                  }">
                    ${getPlayerQuestProgress(quest) >= quest.target ? "✓" : "○"}
                  </span>
                `,
                  )
                  .join("")}
              </div>

              <strong>${dailyCompleted} / ${dailyQuests.length}</strong>

              <small>Bonus chest rewards coming soon</small>
            </div>

          </div>

        </div>

        <div class="royal-panel rq-categories">

          <h3 class="royal-ribbon">Quest Categories</h3>

          ${categories
            .map(
              (category) => `
            <button
              type="button"
              class="rq-category"
              data-rq-category="${category.id}"
            >

              <span class="rq-category-icon">
                ${category.icon}
              </span>

              <div>
                <strong>${category.name}</strong>
                <small>${category.description}</small>
              </div>

              <span class="rq-category-count">
                ${
                  ASTERHALL_QUESTS.filter(
                    (quest) => quest.category === category.id,
                  ).length
                } Quests
              </span>

              <span>❯</span>

            </button>
          `,
            )
            .join("")}

        </div>

      </div>

    </div>

    <div class="royal-panel rq-footer">

      <h3>❧ Asterhall<br>University Credits ❧</h3>

      <div class="rq-credit">

        <span class="rq-art rq-merit"></span>

        <div>
          <h3>Merit</h3>
          <p>Earned through gameplay, quests and accomplishments.</p>
        </div>

      </div>

      <div class="rq-credit">

        <span class="rq-art rq-meritium"></span>

        <div>
          <h3>Meritium</h3>
          <p>Magical currency for future cosmetic customization.</p>
        </div>

      </div>

      <button
        type="button"
        class="royal-small-button"
        disabled
      >
        University Shop
      </button>

    </div>

  `;

    root.onclick = (event) => {
      const category = event.target.closest("[data-rq-category]");

      if (category) {
        activeQuestCategory = category.dataset.rqCategory;
        renderRoyalQuests();
        return;
      }

      const claim = event.target.closest("[data-rq-claim]");

      if (claim && !claim.disabled) {
        claimQuestReward(claim.dataset.rqClaim);
        renderRoyalQuests();
      }
    };
  }
  // ==================================================
  // ASTERHALL — ROYAL SETTINGS INTERFACE
  // ==================================================

  let royalSettingsCategory = "general";
  let royalSettingsDraft = {};

  function openRoyalSettings() {
    royalSettingsDraft = { ...asterhallSettings };
    royalSettingsCategory = "general";
    renderRoyalSettings();
  }

  function royalSettingSlider(key, label, icon) {
    const value = royalSettingsDraft[key];

    return `
    <label class="rs-row">
      <span class="rs-label">
        <span class="rs-icon">${icon}</span>
        ${label}
      </span>

      <span class="rs-slider-group">
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          value="${value}"
          data-rs-setting="${key}"
          style="--rs-value: ${value}%"
        >
        <output>${value}%</output>
      </span>
    </label>
  `;
  }

  function royalSettingToggle(key, label, icon) {
    const enabled = royalSettingsDraft[key];

    return `
    <label class="rs-row">
      <span class="rs-label">
        <span class="rs-icon">${icon}</span>
        ${label}
      </span>

      <span class="rs-switch">
        <input
          type="checkbox"
          data-rs-setting="${key}"
          ${enabled ? "checked" : ""}
        >
        <span class="rs-switch-track">
          <span class="rs-switch-text">
            ${enabled ? "ON" : "OFF"}
          </span>
        </span>
      </span>
    </label>
  `;
  }

  function royalSettingSelect(key, label, icon, options) {
    return `
    <label class="rs-row">

      <span class="rs-label">
        <span class="rs-icon">${icon}</span>
        ${label}
      </span>

      <select data-rs-setting="${key}">
        ${options
          .map(
            ([value, name]) => `
          <option
            value="${value}"
            ${royalSettingsDraft[key] === value ? "selected" : ""}
          >
            ${name}
          </option>
        `,
          )
          .join("")}
      </select>

    </label>
  `;
  }

  function royalSettingStatic(label, icon, value) {
    return `
    <div class="rs-row">
      <span class="rs-label">
        <span class="rs-icon">${icon}</span>
        ${label}
      </span>

      <span class="rs-static">${value}</span>
    </div>
  `;
  }

  function renderRoyalSettings() {
    const root = $("royalSettingsContent");
    if (!root) return;

    const categories = [
      ["general", "▣", "General"],
      ["audio", "♫", "Audio"],
      ["graphics", "▧", "Graphics"],
      ["controls", "✥", "Controls"],
      ["accessibility", "✦", "Accessibility"],
      ["account", "♟", "Account"],
    ];

    const generalPanel = `
    <section class="royal-panel rs-panel rs-general">

      <h3 class="royal-ribbon">General</h3>

      ${royalSettingStatic("Language", "◎", "English")}
      ${royalSettingStatic("Time Format", "◷", "12-Hour")}
      ${royalSettingStatic("Date Format", "▦", "MM / DD / YYYY")}

      ${royalSettingToggle("interactionPrompts", "Interaction Prompts", "ⓘ")}

      ${royalSettingToggle("interfaceAnimations", "Interface Animations", "✦")}

      <p class="rs-note">
        Additional general preferences are planned.
      </p>

    </section>
  `;

    const audioPanel = `
    <section class="royal-panel rs-panel">

      <h3 class="royal-ribbon">♫ Audio</h3>

      ${royalSettingSlider("masterVolume", "Master Volume", "◖")}

      ${royalSettingSlider("musicVolume", "Music Volume", "♫")}

      ${royalSettingSlider("effectsVolume", "SFX Volume", "✦")}

      ${royalSettingSlider("voiceVolume", "Voice Volume", "♩")}

      <p class="rs-note">
        Preferences saved. Audio integration planned.
      </p>

    </section>
  `;

    const graphicsPanel = `
    <section class="royal-panel rs-panel">

      <h3 class="royal-ribbon">▧ Graphics</h3>

      ${royalSettingStatic("Display Mode", "▣", "Browser")}

      ${royalSettingStatic("Resolution", "▧", "Automatic")}

      ${royalSettingSelect("graphicsQuality", "Graphics Quality", "✦", [
        ["low", "Low"],
        ["medium", "Medium"],
        ["high", "High"],
      ])}

      <p class="rs-note">
        Graphics quality integration planned.
      </p>

    </section>
  `;

    const controlsPanel = `
    <section class="royal-panel rs-panel">

      <h3 class="royal-ribbon">✥ Controls</h3>

      ${royalSettingStatic("Movement", "✥", "W A S D")}
      ${royalSettingStatic("Sprint", "➜", "Shift")}
      ${royalSettingStatic("Camera", "◎", "Mouse")}
      ${royalSettingStatic("Zoom", "↕", "Mouse Wheel")}
      ${royalSettingStatic("Player Profile", "♟", "Tab")}
      ${royalSettingStatic("Release Cursor", "↶", "Escape")}

      ${royalSettingSlider("cameraSensitivity", "Camera Sensitivity", "◎")}

      <p class="rs-note">
        Camera sensitivity is saved; gameplay effect
        remains under testing.
      </p>

    </section>
  `;

    const accessibilityPanel = `
    <section class="royal-panel rs-panel">

      <h3 class="royal-ribbon">✦ Accessibility</h3>

      ${royalSettingToggle("interfaceAnimations", "Interface Animations", "✦")}

      ${royalSettingToggle("interactionPrompts", "Interaction Prompts", "ⓘ")}

      <p class="rs-note">
        Interface animations can be reduced.
        Interaction prompt integration is planned.
      </p>

    </section>
  `;

    const accountPanel = `
    <section class="royal-panel rs-panel">

      <h3 class="royal-ribbon">♟ Student Account</h3>

      ${royalSettingStatic(
        "Student Name",
        "♟",
        safe(profile.displayName || "Student"),
      )}

      ${royalSettingStatic("Progress Storage", "▣", "Local Browser")}

      <div class="rs-account-notice">
        <h3>Private Alpha</h3>

        <p>
          Your university progress is currently saved
          on this browser. Online accounts and cloud
          synchronization are planned for a future update.
        </p>
      </div>

    </section>
  `;

    const panels = {
      general: `
      <div class="rs-column">
        ${generalPanel}
      </div>

      <div class="rs-column">
        ${audioPanel}
        ${graphicsPanel}
      </div>
    `,

      audio: audioPanel,
      graphics: graphicsPanel,
      controls: controlsPanel,
      accessibility: accessibilityPanel,
      account: accountPanel,
    };

    root.innerHTML = `

    <div class="rs-tabs">
      ${categories
        .map(
          ([id, icon, name]) => `
        <button
          type="button"
          data-rs-category="${id}"
          class="${royalSettingsCategory === id ? "selected" : ""}"
        >
          <span>${icon}</span>
          ${name}
        </button>
      `,
        )
        .join("")}
    </div>

    <div class="rs-main ${
      royalSettingsCategory === "general" ? "rs-overview" : "rs-single"
    }">

      ${panels[royalSettingsCategory]}

    </div>

    <div class="rs-actions">

      <button type="button" data-rs-action="restore">
        ↻ Restore Defaults
      </button>

      <button
        type="button"
        class="rs-apply"
        data-rs-action="apply"
      >
        ✓ Apply
      </button>

      <button type="button" data-rs-action="cancel">
        × Cancel
      </button>

    </div>

    <p class="rs-footer-note">
      ✦ Asterhall University — Student Preferences ✦
    </p>

  `;

    root.oninput = (event) => {
      const input = event.target;
      const key = input.dataset.rsSetting;

      if (!key) return;

      if (input.type === "range") {
        royalSettingsDraft[key] = Number(input.value);

        input.style.setProperty("--rs-value", `${input.value}%`);

        const output = input.parentElement.querySelector("output");

        if (output) output.textContent = `${input.value}%`;
      } else if (input.type === "checkbox") {
        royalSettingsDraft[key] = input.checked;

        const text = input.parentElement.querySelector(".rs-switch-text");

        if (text) {
          text.textContent = input.checked ? "ON" : "OFF";
        }
      } else {
        royalSettingsDraft[key] = input.value;
      }
    };

    root.onclick = (event) => {
      const category = event.target.closest("[data-rs-category]");

      if (category) {
        royalSettingsCategory = category.dataset.rsCategory;
        renderRoyalSettings();
        return;
      }

      const action = event.target.closest("[data-rs-action]");

      if (!action) return;

      switch (action.dataset.rsAction) {
        case "restore":
          royalSettingsDraft = {
            ...ASTERHALL_DEFAULT_SETTINGS,
          };

          renderRoyalSettings();
          break;

        case "apply":
          asterhallSettings = {
            ...royalSettingsDraft,
          };

          saveAsterhallSettings();
          notify("University settings saved.");
          break;

        case "cancel":
          royalSettingsDraft = {
            ...asterhallSettings,
          };

          renderRoyalSettings();
          notify("Unsaved changes discarded.");
          break;
      }
    };
  }
  // ==================================================
  // ASTERHALL — OFFICIAL UNIVERSITY GUIDE
  // ==================================================

  let royalGuideCategory = "welcome";

  const ROYAL_GUIDE = {
    welcome: {
      icon: "✦",
      title: "Welcome to Asterhall",
      subtitle: "Your journey begins here.",
      entries: [
        [
          "Your University Journey",
          "Asterhall University is a magical academy devoted to puzzles, strategy, logic and discovery. Every student follows their own path toward mastery.",
        ],
        [
          "Getting Started",
          "Explore the campus and visit the Puzzle Library to begin your first puzzle. Complete challenges to earn experience and build your student records.",
        ],
        [
          "Your Instructors",
          "Noodlewild specializes in foundational puzzle education, while Bramblepop specializes in advanced studies. Wyrn, the Warden, oversees the university's final mastery examination.",
        ],
        [
          "Private Alpha",
          "You are exploring an early version of Asterhall University. New buildings, lessons, challenges and opportunities will become available as the university develops.",
        ],
      ],
    },

    campus: {
      icon: "♜",
      title: "Campus Directory",
      subtitle: "Discover the halls of Asterhall University.",
      entries: [
        [
          "Puzzle Library",
          "Your destination for puzzle games, practice and personal mastery.",
          "Available",
        ],
        [
          "Main Hall",
          "The central university hall and home of our three instructors.",
          "Coming Soon",
        ],
        [
          "Academic Wing",
          "Attend lessons, develop puzzle skills and prepare for examinations.",
          "Coming Soon",
        ],
        [
          "Community Park",
          "Relax and enjoy casual puzzle matches with fellow students.",
          "Coming Soon",
        ],
        [
          "Residence Hall",
          "Your personal dormitory, accomplishments and private matches.",
          "Coming Soon",
        ],
        [
          "Student Commons",
          "A gathering place for the university community.",
          "Coming Soon",
        ],
        [
          "Clubs Building",
          "Discover student clubs and shared puzzle interests.",
          "Coming Soon",
        ],
        [
          "Competitive Division",
          "Challenge other students through ranked puzzle competitions.",
          "Coming Soon",
        ],
      ],
    },

    puzzles: {
      icon: "✥",
      title: "Puzzle Guide",
      subtitle: "Discover your strengths through play.",
      entries: [
        [
          "Checkers",
          "Develop strategic thinking by capturing opposing pieces and planning your moves ahead.",
          "Available",
          "checkers",
        ],
        [
          "Sudoku",
          "Complete a number grid using logic. Choose between Timed and Classic gameplay.",
          "Available",
          "sudoku",
        ],
        [
          "Mahjong Solitaire",
          "Find matching available tiles and carefully clear the board.",
          "Available",
          "mahjong",
        ],
        [
          "Nonograms",
          "Use numerical clues to reveal hidden pictures through Normal and Color puzzles.",
          "Available",
          "nonograms",
        ],
        [
          "Future Puzzles",
          "Additional puzzle disciplines will become available as the university expands.",
          "Coming Soon",
        ],
      ],
    },

    progression: {
      icon: "♛",
      title: "Student Progression",
      subtitle: "Every accomplishment brings you closer to mastery.",
      entries: [
        [
          "University Experience",
          "Earn XP through successful puzzle gameplay and increase your University Level.",
        ],
        [
          "Puzzle Mastery",
          "Each puzzle has its own progression and performance records. Develop your skills independently across different games.",
        ],
        [
          "Difficulty Levels",
          "Beginner, Amateur, Intermediate, Advanced, Expert and Master represent increasingly challenging levels of puzzle gameplay.",
        ],
        [
          "Campus Prestige",
          "Your academic standing represents your journey through Asterhall. Future examinations will recognize your mastery of the puzzle games you choose.",
        ],
        [
          "Achievements and Titles",
          "Celebrate your accomplishments through achievements and unlockable student titles.",
        ],
        [
          "Guest Students",
          "Guest progression is limited to University Level 10. Create a demo student profile to continue beyond the guest limit.",
        ],
      ],
    },

    controls: {
      icon: "✥",
      title: "University Controls",
      subtitle: "Learn to navigate your new surroundings.",
      entries: [
        ["Move Forward", "W"],
        ["Move Backward", "S"],
        ["Move Left", "A"],
        ["Move Right", "D"],
        ["Sprint", "Shift"],
        ["Look Around", "Move your mouse"],
        ["Camera Zoom", "Mouse wheel"],
        ["Student Profile", "Tab"],
        ["Release Mouse Cursor", "Escape"],
        ["Capture Mouse Cursor", "Left mouse click"],
      ],
    },

    credits: {
      icon: "★",
      title: "University Credits",
      subtitle: "Rewards for your dedication to Asterhall.",
      entries: [
        [
          "Merit",
          "University credits earned through eligible gameplay rewards, quests and accomplishments. Future university rewards will be available using Merit.",
        ],
        [
          "Meritium",
          "A magical currency intended for future cosmetic customization and special university rewards.",
        ],
        ["Daily Quests", "Short challenges that refresh each day."],
        ["Weekly Quests", "Larger challenges that refresh each week."],
        [
          "University Quests",
          "Long-term accomplishments tied to your university journey.",
        ],
        [
          "University Shop",
          "Future destination for cosmetic items and university rewards.",
          "Coming Soon",
        ],
      ],
    },
  };

  function renderRoyalGuide() {
    const root = $("royalGuideContent");

    if (!root) return;

    const current = ROYAL_GUIDE[royalGuideCategory];

    root.innerHTML = `

    <div class="rg-tabs">
      ${Object.entries(ROYAL_GUIDE)
        .map(
          ([id, item]) => `
        <button
          type="button"
          data-rg-category="${id}"
          class="${id === royalGuideCategory ? "selected" : ""}"
        >
          <span>${item.icon}</span>
          ${item.title}
        </button>
      `,
        )
        .join("")}
    </div>

    <div class="rg-hero royal-panel">
      <span class="rg-hero-icon">${current.icon}</span>

      <h2>✦ ${current.title} ✦</h2>

      <p>${current.subtitle}</p>
    </div>

    <div class="rg-grid ${
      royalGuideCategory === "controls" ? "rg-controls" : ""
    }">

      ${current.entries
        .map(
          ([title, description, status, game]) => `
        <article class="royal-panel rg-card">

          <div class="rg-card-heading">

            ${
              game
                ? `
              <span
                class="mastery-art rg-game-art"
                data-game="${game}"
              ></span>
            `
                : ""
            }

            <h3>${title}</h3>

            ${
              status
                ? `
              <span class="rg-status ${
                status === "Available" ? "available" : ""
              }">
                ${status}
              </span>
            `
                : ""
            }

          </div>

          <p>${description}</p>

        </article>
      `,
        )
        .join("")}

    </div>

    <div class="rg-footer">
      ✦ Knowledge • Discovery • Mastery ✦
      <small>Asterhall University — Student Handbook</small>
    </div>

  `;

    root.onclick = (event) => {
      const button = event.target.closest("[data-rg-category]");

      if (!button) return;

      royalGuideCategory = button.dataset.rgCategory;

      renderRoyalGuide();
    };
  }
  function setupCampusMenu() {
    const button = $("hudMenu");
    const menu = $("campusGameMenu");

    if (!button || !menu) return;

    setCampusMenu(false);

    button.addEventListener("click", () => {
      setCampusMenu(menu.hidden);
    });

    menu.addEventListener("click", (event) => {
      const item = event.target.closest("[data-menu-action]");

      if (!item) return;

      const action = item.dataset.menuAction;

      setCampusMenu(false);

      switch (action) {
        case "profile":
          showHub("overview");
          break;

        case "records":
          showHub("records");
          break;

        case "quests":
          showHub("quests");
          break;

        case "guide":
          showHub("guide");
          break;

        case "settings":
          showHub("settings");
          break;

        case "welcome":
          if (
            window.confirm(
              "Return to the Main Menu? Your saved progress will be kept.",
            )
          ) {
            persist();
            showWelcome();
          }

          break;
      }
    });

    // Close when clicking elsewhere.

    document.addEventListener("click", (event) => {
      if (menu.hidden) return;

      if (!menu.contains(event.target) && !button.contains(event.target)) {
        setCampusMenu(false);
      }
    });

    // Escape closes the menu.

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !menu.hidden) {
        event.preventDefault();
        setCampusMenu(false);
      }
    });
  }
  function toggleStudentProfile() {
    if (!profile) return;

    if (activeView === "campus") {
      showHub("overview");
      $("backCampus").focus();
    } else if (activeView === "hub" && !$("campusView").hidden) {
      showCampus();
      $("campusFrame").focus();
    }
  }

  function receiveProfileToggle(event) {
    if (event.data?.type === "asterhall-toggle-profile") {
      console.log("ASTERHALL: Profile toggle message received");
    }
    if (event.origin !== window.location.origin) return;

    if (event.source !== $("campusFrame").contentWindow) return;

    if (event.data?.type !== "asterhall-toggle-profile") return;

    toggleStudentProfile();
  }
  function setup() {
    // ASTERHALL — PUZZLE SELECTION NAVIGATION

    $("puzzleSelectionClose").addEventListener("click", closePuzzleSelection);
    // Difficulty keyboard navigation.

    window.addEventListener("keydown", (event) => {
      if ($("puzzleSelectionView").hidden) return;

      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLSelectElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();

        setPuzzleSelectionDifficulty(puzzleSelectionDifficulty + 1);
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();

        setPuzzleSelectionDifficulty(puzzleSelectionDifficulty - 1);
      }

      if (event.key === "Escape") {
        event.preventDefault();

        closePuzzleSelection();
      }
    });
    window.addEventListener("message", receiveCheckersResult);
    window.addEventListener("message", receiveCheckersConnection);

    $("checkersMatchMode").addEventListener("change", () => {
      $("checkersHouseRules").hidden =
        $("checkersMatchMode").value !== "casual";
    });
    window.addEventListener("message", receiveMahjongResult);
    window.addEventListener("message", receiveNonogramsResult);
    window.addEventListener("message", receiveNonogramsContinue);
    window.addEventListener("message", receiveLibraryReturn);
    window.addEventListener("message", receiveCampusMessage);
    // Play another game using the correct game menu.
    $("checkersResultRematch").addEventListener("click", () => {
      const dialog = $("checkersResultDialog");
      const gameId = dialog.dataset.game;

      dialog.close();

      showLibrary();
      openGameDetail(gameId);

      switch (gameId) {
        case "checkers":
          startCheckers();
          break;

        case "mahjong":
          startMahjong();
          break;

        case "nonograms":
          startNonograms();
          break;
      }
    });

    // Open the player's game records.
    $("checkersResultRecords").addEventListener("click", () => {
      $("checkersResultDialog").close();
      showHub("records");
    });

    // Return to the main Puzzle Library.
    $("checkersResultLibrary").addEventListener("click", () => {
      $("checkersResultDialog").close();
      showLibrary();
    });
    $("brandHome").addEventListener("click", showWelcome);
    $("navWelcome").addEventListener("click", showWelcome);
    $("navCampus").addEventListener("click", showCampus);
    $("navHub").addEventListener("click", () => showHub());
    $("headerProfile").addEventListener("click", () => showHub());
    // ASTERHALL — Campus Student Journal

    $("hudJournal").addEventListener("click", () => {
      showHub("overview");
    });
    setupCampusMenu();
    $("backCampus").addEventListener("click", showCampus);
    $("heroEnterLibrary").addEventListener("click", showLibrary);
    $("enterLibrary").addEventListener("click", showLibrary);
    $("libraryBackCampus").addEventListener("click", () => showCampus(true));
    $("parkCard").addEventListener("click", () =>
      notify(
        universityLevel(profile.totalXp) < 5
          ? "Community Park unlocks at University Level 5."
          : "Community Park is unlocked. Its 3D area is still in development.",
      ),
    );
    document
      .querySelectorAll(".library-card")
      .forEach((card) =>
        card.addEventListener("click", () => openGameDetail(card.dataset.game)),
      );
    setupLibraryInterior();
    $("backToLibraryGrid").addEventListener("click", showLibrary);
    $("libraryDifficulty").addEventListener("change", renderGameDetailStats);
    $("detailTestResult").addEventListener("click", openTestFromLibrary);
    $("detailPlaySudoku").addEventListener("click", () => {
      if (selectedGame === "sudoku") {
        sudoku.enter(
          $("libraryDifficulty").value,
          $("librarySudokuMode").value,
        );
      }
    });

    $("detailPlayCheckers").addEventListener("click", () => {
      console.log("ASTERHALL: Launching Checkers");
      startCheckers();
    });

    $("checkersBackLibrary").addEventListener("click", () => {
      showLibrary();
      openGameDetail("checkers");
    });
    $("detailPlayMahjong").addEventListener("click", startMahjong);

    $("detailPlayNonograms").addEventListener("click", startNonograms);

    $("nonogramsBackLibrary").addEventListener("click", () => {
      showLibrary();
      openGameDetail("nonograms");
    });
    $("mahjongBackLibrary").addEventListener("click", () => {
      showLibrary();
      openGameDetail("mahjong");
    });

    $("librarySudokuMode").addEventListener("change", renderGameDetailStats);
    $("detailViewRecords").addEventListener("click", () => showHub("records"));
    $("campusContent").addEventListener("click", (event) => {
      if (event.target.closest(".hub-enter-library")) showCampus();
    });
    $("guestBtn").addEventListener("click", guestEntry);
    $("signupBtn").addEventListener("click", signup);
    $("studentPrevious").addEventListener("click", switchStudentCharacter);

    $("studentNext").addEventListener("click", switchStudentCharacter);
    $("upgradeGuest").addEventListener("click", signup);
    $("signinBtn").addEventListener("click", studentSignIn);
    $("signOutBtn").addEventListener("click", signOut);
    $("accountForm").addEventListener("submit", submitSignup);
    document
      .querySelector(".dialog-close")
      .addEventListener("click", () => $("accountDialog").close());
    $("enterUniversityBtn").addEventListener("click", () => {
      $("introDialog").close();
      showCampus();
      notify("Welcome to your Asterhall demo student profile!");
    });
    $("testResultForm").addEventListener("submit", addTestResult);
    $("testGame").addEventListener("change", toggleTestOutcome);
    document
      .querySelectorAll(".tab")
      .forEach((btn) =>
        btn.addEventListener("click", () => setTab(btn.dataset.tab)),
      );
    $("viewIntroBtn").addEventListener("click", openIntro);
    $("exportDataBtn").addEventListener("click", exportData);
    $("resetDataBtn").addEventListener("click", resetData);
    const type = readJSON(STORE.active);
    const p = type === "student" || type === "guest" ? saved(type) : null;

    if (p) {
      profile = p;
      activeType = type;
      renderAll();
    } else {
      removeKey(STORE.active);
    }
    showWelcome();
  }
  // ASTERHALL — Unified profile keyboard controls

  function handleProfileKey(event) {
    if (event.key !== "Tab" && event.code !== "Tab") return;

    if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey)
      return;

    if (!profile) return;

    if (document.querySelector("dialog[open]")) return;

    const campusActive = activeView === "campus";

    const profileActive = activeView === "hub" && !$("campusView").hidden;

    if (!campusActive && !profileActive) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    if (event.repeat) return;

    const frame = $("campusFrame");

    if (campusActive) {
      const campusDocument = frame.contentDocument;

      if (campusDocument?.pointerLockElement) {
        campusDocument.exitPointerLock();
      }

      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    }

    console.log("ASTERHALL: Profile shortcut activated");

    toggleStudentProfile();
  }

  // Listen inside the main website.
  window.addEventListener("keydown", handleProfileKey, true);

  // Listen directly inside the campus iframe.
  $("campusFrame").addEventListener("load", () => {
    const campusWindow = $("campusFrame").contentWindow;

    if (!campusWindow) return;

    campusWindow.addEventListener("keydown", handleProfileKey, true);

    console.log("ASTERHALL: Campus keyboard connected");
  });
  const sudoku = window.AsterhallSudoku.create({
    loadDraft: () => profile?.sudokuDraft || null,
    saveDraft: (draft) => {
      if (profile) {
        profile.sudokuDraft = draft;
        persist();
      }
    },
    isVisible: () => activeView === "sudoku",
    setView: () => setActiveView("sudoku"),
    goLibrary: () => {
      showLibrary();
      openGameDetail("sudoku");
    },
    goRecords: () => showLibrary(),
    complete: ({
      id,
      difficulty,
      durationSeconds,
      mode,
      firstCheckMistakes,
    }) => {
      const award = recordGameResult({
        gameId: "sudoku",
        difficulty,
        duration: durationSeconds,
        mode,
        firstCheckMistakes,
        result: "completed",
        source: "played-sudoku",
        puzzleId: id,
      });
      if (profile) {
        delete profile.sudokuDraft;
        persist();
      }
      return award;
    },
  });
  function initializeWelcomeEffects() {
    const effects = $("welcomeEffects");

    if (!effects) return;

    effects.replaceChildren();

    // Falling flower petals
    for (let i = 0; i < 12; i++) {
      const petal = document.createElement("span");

      petal.className = "welcome-petal";
      petal.style.left = `${Math.random() * 100}%`;
      petal.style.animationDuration = `${10 + Math.random() * 12}s`;
      petal.style.animationDelay = `${-Math.random() * 20}s`;

      const size = 7 + Math.random() * 9;

      petal.style.width = `${size}px`;
      petal.style.height = `${size * 0.65}px`;

      effects.appendChild(petal);
    }

    // Floating magical particles
    for (let i = 0; i < 18; i++) {
      const particle = document.createElement("span");

      particle.className = "welcome-magic";
      particle.style.left = `${10 + Math.random() * 80}%`;
      particle.style.animationDuration = `${8 + Math.random() * 12}s`;
      particle.style.animationDelay = `${-Math.random() * 18}s`;

      const size = 2 + Math.random() * 3;

      particle.style.width = `${size}px`;
      particle.style.height = `${size}px`;

      effects.appendChild(particle);
    }
  }

  setup();
  initializeWelcomeEffects();
})();
const ASTERHALL_SETTINGS_KEY = "asterhall_settings_v1";

const ASTERHALL_DEFAULT_SETTINGS = Object.freeze({
  masterVolume: 80,
  musicVolume: 60,
  effectsVolume: 80,
  voiceVolume: 100,
  graphicsQuality: "medium",
  interfaceAnimations: true,
  cameraSensitivity: 50,
  interactionPrompts: true,
});

function loadAsterhallSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(ASTERHALL_SETTINGS_KEY));

    return {
      ...ASTERHALL_DEFAULT_SETTINGS,
      ...saved,
    };
  } catch {
    return { ...ASTERHALL_DEFAULT_SETTINGS };
  }
}

let asterhallSettings = loadAsterhallSettings();

function saveAsterhallSettings() {
  localStorage.setItem(
    ASTERHALL_SETTINGS_KEY,
    JSON.stringify(asterhallSettings),
  );

  window.dispatchEvent(
    new CustomEvent("asterhall:settingsChanged", {
      detail: { ...asterhallSettings },
    }),
  );
}

function updateAsterhallSetting(key, value) {
  if (!Object.hasOwn(ASTERHALL_DEFAULT_SETTINGS, key)) {
    return;
  }

  asterhallSettings[key] = value;
  saveAsterhallSettings();
}

function resetAsterhallSettings() {
  asterhallSettings = {
    ...ASTERHALL_DEFAULT_SETTINGS,
  };

  saveAsterhallSettings();
}
const ASTERHALL_QUESTS = [
  {
    id: "daily_complete_3",
    category: "daily",
    title: "A Scholar's Routine",
    type: "completions",
    target: 3,
    reward: 15,
  },
  {
    id: "daily_sudoku_1",
    category: "daily",
    title: "Sharpen Your Mind",
    type: "completions",
    game: "sudoku",
    target: 1,
    reward: 10,
  },
  {
    id: "daily_variety_2",
    category: "daily",
    title: "A New Challenge",
    type: "unique_games",
    target: 2,
    reward: 10,
  },
  {
    id: "weekly_complete_20",
    category: "weekly",
    title: "Dedication to Learning",
    type: "completions",
    target: 20,
    reward: 75,
  },
  {
    id: "weekly_variety_4",
    category: "weekly",
    title: "The Versatile Scholar",
    type: "unique_games",
    target: 4,
    reward: 50,
  },
  {
    id: "journey_level_5",
    category: "journey",
    title: "Your First Steps",
    type: "level",
    target: 5,
    reward: 50,
  },
];
function calculateQuestProgress(quest, records, playerLevel, cycleStart = 0) {
  const eligible = records.filter(
    (record) =>
      new Date(record.timestamp).getTime() >= cycleStart &&
      ["completed", "won"].includes(record.result) &&
      [
        "played-checkers",
        "played-sudoku",
        "played-mahjong",
        "played-nonograms",
      ].includes(record.source) &&
      record.privateMatch !== true,
  );

  let progress = 0;

  switch (quest.type) {
    case "completions":
      progress = eligible.filter(
        (record) => !quest.game || record.game === quest.game,
      ).length;
      break;

    case "unique_games":
      progress = new Set(eligible.map((record) => record.game)).size;
      break;

    case "level":
      progress = playerLevel;
      break;
  }

  return Math.min(progress, quest.target);
}
function getAsterhallQuestCycle(category, now = new Date()) {
  const date = new Date(now);

  date.setHours(0, 0, 0, 0);

  if (category === "journey") {
    return "permanent";
  }

  if (category === "weekly") {
    const day = date.getDay();
    const offset = (day + 6) % 7;

    date.setDate(date.getDate() - offset);
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${category}_${year}-${month}-${day}`;
}
const ASTERHALL_DEFAULT_APPEARANCE = Object.freeze({
  characterType: "boy",
  faceId: "default",
  hairId: "default",
  hairColorId: "default",
  skinToneId: "default",
  uniformId: "novice_01",
  uniformColorId: "default",
});

function normalizeStudentAppearance(savedAppearance) {
  return {
    ...ASTERHALL_DEFAULT_APPEARANCE,
    ...(savedAppearance || {}),
  };
}
// ==========================================
// ASTERHALL — SETTINGS INTERFACE
// ==========================================

function renderAsterhallSettings() {
  const dialog = document.getElementById("asterhallSettingsDialog");

  if (!dialog) return;

  dialog.querySelectorAll("[data-setting]").forEach((control) => {
    const key = control.dataset.setting;
    const value = asterhallSettings[key];

    if (control.type === "checkbox") {
      control.checked = Boolean(value);
    } else {
      control.value = value;
    }
  });

  dialog.querySelectorAll("[data-setting-value]").forEach((output) => {
    const key = output.dataset.settingValue;
    output.textContent = `${asterhallSettings[key]}%`;
  });
}

function openAsterhallSettings() {
  const dialog = document.getElementById("asterhallSettingsDialog");

  if (!dialog || dialog.open) return;

  renderAsterhallSettings();
  dialog.showModal();
}

function setupAsterhallSettingsInterface() {
  const dialog = document.getElementById("asterhallSettingsDialog");

  if (!dialog || dialog.dataset.initialized) return;

  dialog.dataset.initialized = "true";

  dialog.querySelectorAll("[data-setting]").forEach((control) => {
    const eventName = control.type === "range" ? "input" : "change";

    control.addEventListener(eventName, () => {
      const key = control.dataset.setting;

      let value;

      if (control.type === "checkbox") {
        value = control.checked;
      } else if (control.type === "range") {
        value = Number(control.value);
      } else {
        value = control.value;
      }

      updateAsterhallSetting(key, value);
      renderAsterhallSettings();
    });
  });

  document
    .getElementById("closeAsterhallSettings")
    .addEventListener("click", () => {
      dialog.close();
    });

  document
    .getElementById("finishAsterhallSettings")
    .addEventListener("click", () => {
      dialog.close();
    });

  document
    .getElementById("restoreAsterhallSettings")
    .addEventListener("click", () => {
      resetAsterhallSettings();
      renderAsterhallSettings();
    });

  dialog.addEventListener("close", () => {
    document.getElementById("campusFrame")?.focus();
  });

  renderAsterhallSettings();
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    setupAsterhallSettingsInterface,
  );
} else {
  setupAsterhallSettingsInterface();
}
// ASTERHALL — Apply Gameplay Preferences

function applyAsterhallSettings() {
  document.documentElement.classList.toggle(
    "asterhall-no-animations",
    !asterhallSettings.interfaceAnimations,
  );
}

window.addEventListener("asterhall:settingsChanged", applyAsterhallSettings);

applyAsterhallSettings();
