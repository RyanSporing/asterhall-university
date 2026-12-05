/* Asterhall Sudoku — playable, locally saved prototype.
 * Each base puzzle below was independently checked to have exactly one solution.
 * Difficulty names currently refer to clue-count tiers, NOT certified skill grading.
 */
(() => {
  "use strict";
  const PUZZLES = {
    Beginner: {
      puzzle:
        "510274068070690100090513720105782306700936405036000802401000039000359040300420600",
      solution:
        "513274968274698153698513724145782396782936415936145872421867539867359241359421687",
      givens: 46,
    },
    Amateur: {
      puzzle:
        "400817530081523000050094000604978000000030200510046000036400000175360008940750320",
      solution:
        "469817532781523649352694871624978153897135264513246987236489715175362498948751326",
      givens: 40,
    },
    Intermediate: {
      puzzle:
        "230001800000960200090300075400100000080274500519030027300000000001580300058623700",
      solution:
        "234751896175968234896342175427195683683274519519836427362417958741589362958623741",
      givens: 35,
    },
    Advanced: {
      puzzle:
        "000307900700000801590180070008000000174000000359820710035000080800030000062010045",
      solution:
        "281347956743695821596182473628471539174953268359826714435269187817534692962718345",
      givens: 32,
    },
    Expert: {
      puzzle:
        "000100400050070090006300072060703080000000100900560007000010738000807926000020010",
      solution:
        "278196453354278691196354872561743289743982165982561347629415738415837926837629514",
      givens: 29,
    },
    Master: {
      puzzle:
        "002000070907050301000008405000000037010800500600001080409006000000080294001000000",
      solution:
        "542613879987254361136798425298465137713829546654371982429536718365187294871942653",
      givens: 26,
    },
  };
  const DIFFICULTIES = Object.keys(PUZZLES);

  function normalizeDifficulty(difficulty) {
    return difficulty === "Impossible" ? "Master" : difficulty;
  }

  function displayDifficulty(difficulty) {
    return difficulty === "Impossible" ? "Master" : difficulty;
  }
  // Confirmed time penalties for incorrect placements, in seconds.
  const MISTAKE_PENALTY_SECONDS = Object.freeze({
    Beginner: 3,
    Amateur: 4,
    Intermediate: 5,
    Advanced: 7,
    Expert: 9,
    Master: 12,
  });
  const $ = (id) => document.getElementById(id);
  const digits = (s) => [...s].map(Number);
  const shuffled = (arr) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  function coordinateOrder() {
    return shuffled([0, 1, 2]).flatMap((group) =>
      shuffled([0, 1, 2]).map((within) => group * 3 + within),
    );
  }
  function transformedPuzzle(difficulty) {
    const original = PUZZLES[difficulty];
    if (!original) throw new Error("Unknown Sudoku difficulty");
    const rowOrder = coordinateOrder(),
      colOrder = coordinateOrder();
    const digitOrder = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const transpose = Math.random() < 0.5;
    const convert = (source) => {
      let result = "";
      for (let row = 0; row < 9; row++) {
        for (let col = 0; col < 9; col++) {
          const oldRow = transpose ? colOrder[col] : rowOrder[row];
          const oldCol = transpose ? rowOrder[row] : colOrder[col];
          const digit = Number(source[oldRow * 9 + oldCol]);
          result += digit ? digitOrder[digit - 1] : "0";
        }
      }
      return result;
    };
    return {
      puzzle: convert(original.puzzle),
      solution: convert(original.solution),
    };
  }
  function validDraft(draft) {
    return (
      !!draft &&
      typeof draft.id === "string" &&
      DIFFICULTIES.includes(draft.difficulty) &&
      typeof draft.puzzle === "string" &&
      /^[0-9]{81}$/.test(draft.puzzle) &&
      typeof draft.solution === "string" &&
      /^[1-9]{81}$/.test(draft.solution) &&
      Array.isArray(draft.values) &&
      draft.values.length === 81 &&
      draft.values.every((v) => Number.isInteger(v) && v >= 0 && v <= 9) &&
      Array.isArray(draft.notes) &&
      draft.notes.length === 81 &&
      draft.notes.every((v) => Number.isInteger(v) && v >= 0 && v <= 511) &&
      Number.isFinite(draft.elapsedMs) &&
      draft.elapsedMs >= 0 &&
      (draft.mode == null || ["timed", "classic"].includes(draft.mode)) &&
      draft.puzzle
        .split("")
        .every(
          (digit, index) =>
            digit === "0" || draft.values[index] === Number(digit),
        )
    );
  }
  function makeDraft(difficulty, mode = "timed") {
    const { puzzle, solution } = transformedPuzzle(difficulty);
    return {
      id:
        window.crypto?.randomUUID?.() ||
        `sudoku-${Date.now()}-${Math.floor(Math.random() * 1e7)}`,
      difficulty,
      mode,
      puzzle,
      solution,
      values: digits(puzzle),
      notes: Array(81).fill(0),
      elapsedMs: 0,
      penaltySeconds: 0,
      firstCheckMistakes: null,
      createdAt: new Date().toISOString(),
    };
  }
  function isPeer(first, second) {
    if (first === second) return false;
    const r1 = Math.floor(first / 9),
      c1 = first % 9;
    const r2 = Math.floor(second / 9),
      c2 = second % 9;
    return (
      r1 === r2 ||
      c1 === c2 ||
      (Math.floor(r1 / 3) === Math.floor(r2 / 3) &&
        Math.floor(c1 / 3) === Math.floor(c2 / 3))
    );
  }
  function formatTime(ms) {
    const seconds = Math.floor(ms / 1000);
    return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }

  window.AsterhallSudoku = {
    // Supply the local player's save/score callbacks to keep this game independent
    // of the Campus/Hub navigation and its player profile schema.
    create: function (api) {
      let state = null;
      let selected = -1;
      let notesMode = false;
      let paused = false;
      let completed = false;
      let lastTick = 0;
      let undoStack = [];
      let reward = null;
      let message = "";
      let penaltyNoticeTimeout = 0;
      // Classic answers remain unverified until the player presses Check on a filled grid.
      let lastCheckErrors = new Set();
      const isTimed = () => state && state.mode !== "classic";
      const allFilled = () => !!state && state.values.every(Boolean);
      function clearCheckFeedback() {
        lastCheckErrors.clear();
      }

      function save() {
        if (state && !completed) api.saveDraft(state);
      }
      function timeActive() {
        return (
          isTimed() &&
          !completed &&
          !paused &&
          api.isVisible() &&
          !document.hidden
        );
      }
      function clockFlush() {
        if (lastTick && timeActive())
          state.elapsedMs += Math.max(0, Date.now() - lastTick);
        lastTick = timeActive() ? Date.now() : 0;
      }
      function setMessage(value, severity = "info") {
        message = value;
        $("sudokuMessage").textContent = value;
        $("sudokuMessage").dataset.severity = severity;
      }
      function syncClock() {
        $("sudokuTimer").textContent = state
          ? formatTime(state.elapsedMs)
          : "00:00";
      }
      function clearPenaltyNotice() {
        window.clearTimeout(penaltyNoticeTimeout);
        $("sudokuPenaltyFlash").hidden = true;
      }
      function showPenaltyNotice(seconds) {
        clearPenaltyNotice();
        $("sudokuPenaltyFlash").textContent = `+${seconds}s`;
        $("sudokuPenaltyFlash").hidden = false;
        const clock = $("sudokuTimer");
        clock.classList.remove("penalty-applied");
        void clock.offsetWidth; // Restart the short clock highlight on consecutive guesses.
        clock.classList.add("penalty-applied");
        penaltyNoticeTimeout = window.setTimeout(clearPenaltyNotice, 1800);
      }
      function correctDigitCounts() {
        const counts = Array(10).fill(0);
        if (state)
          state.values.forEach((value, index) => {
            // An older V3 saved puzzle may contain wrong values: never count these as complete.
            if (value > 0 && value === Number(state.solution[index]))
              counts[value]++;
          });
        return counts;
      }
      function countConflicts() {
        const conflicts = new Set();
        if (!state) return conflicts;
        for (let a = 0; a < 81; a++) {
          if (!state.values[a]) continue;
          for (let b = a + 1; b < 81; b++) {
            if (state.values[a] === state.values[b] && isPeer(a, b)) {
              conflicts.add(a);
              conflicts.add(b);
            }
          }
        }
        return conflicts;
      }
      function renderBoard(focus = false) {
        if (!state) return;
        const conflicts = isTimed() ? countConflicts() : lastCheckErrors;
        const selectedValue = selected < 0 ? 0 : state.values[selected];
        let content = "";
        for (let i = 0; i < 81; i++) {
          const row = Math.floor(i / 9),
            col = i % 9;
          const fixed = state.puzzle[i] !== "0";
          const value = state.values[i];
          const notes = state.notes[i];
          const classes = ["sudoku-cell"];
          if (fixed) classes.push("is-given");
          if (i === selected) classes.push("is-selected");
          else if (selected >= 0 && isPeer(i, selected))
            classes.push("is-peer");
          if (
            value &&
            selectedValue &&
            i !== selected &&
            value === selectedValue
          )
            classes.push("is-matching");
          if (conflicts.has(i)) classes.push("is-conflicting");
          if (col === 2 || col === 5) classes.push("end-box-col");
          if (row === 2 || row === 5) classes.push("end-box-row");
          const valueMarkup = value
            ? `<span class="sudoku-cell-value">${value}</span>`
            : notes
              ? `<span class="sudoku-cell-notes">${Array.from({ length: 9 }, (_, n) => `<i>${notes & (1 << n) ? n + 1 : ""}</i>`).join("")}</span>`
              : "";
          const speech = `Row ${row + 1}, column ${col + 1}, ${value ? `value ${value}` : "empty"}${fixed ? ", fixed clue" : ""}${conflicts.has(i) ? ", conflict" : ""}`;
          content += `<button type="button" role="gridcell" class="${classes.join(" ")}" data-index="${i}" aria-label="${speech}" aria-selected="${i === selected}" ${completed || paused ? "disabled" : ""}>${valueMarkup}</button>`;
        }
        $("sudokuBoard").innerHTML = content;
        $("sudokuBoard").classList.toggle("paused", paused);
        $("sudokuFilledCount").textContent =
          `${state.values.filter(Boolean).length} / 81 filled`;
        $("sudokuDifficulty").textContent = displayDifficulty(state.difficulty);
        $("sudokuModeBadge").textContent = isTimed()
          ? "⏱ Timed Mode"
          : "✎ Classic Mode";
        $("sudokuTimer").hidden = !isTimed();
        $("sudokuUntimed").hidden = !!isTimed();
        $("sudokuPenaltyFlash").hidden =
          !isTimed() || $("sudokuPenaltyFlash").hidden;
        $("sudokuCheck").hidden = !!isTimed();
        $("sudokuCheck").disabled =
          isTimed() || !allFilled() || completed || paused;
        $("sudokuPause").textContent = paused
          ? "Resume Puzzle"
          : isTimed()
            ? "Pause Timer"
            : "Pause Puzzle";
        $("sudokuPadHint").hidden = true;
        $("sudokuModeHelp").textContent = isTimed()
          ? "Timed Mode checks entries automatically. Wrong answers are rejected and add time: Beginner +3s, Amateur +4s, Intermediate +5s, Advanced +7s, Expert +9s, Master +12s. No Check button needed."
          : "Classic Mode has no clock or automatic error checking. Enter answers as you would in a Sudoku book, then press Check Answers once all 81 squares are filled. It shows how many entries are wrong and highlights them for correction. Pencil notes are never graded.";
        $("sudokuPuzzleId").textContent =
          `${state.puzzle.replace(/0/g, "").length} starting clues · unique solution`;
        $("sudokuPausedOverlay").hidden = !paused;
        $("sudokuNotes").setAttribute("aria-pressed", String(notesMode));
        $("sudokuNotes").querySelector("strong").textContent =
          `Notes: ${notesMode ? "On" : "Off"}`;
        $("sudokuUndo").disabled = !undoStack.length || completed || paused;
        ["sudokuErase", "sudokuNotes", "sudokuReset"].forEach(
          (id) => ($(id).disabled = completed || paused),
        );
        const shownCounts = isTimed()
          ? correctDigitCounts()
          : (() => {
              const counts = Array(10).fill(0);
              state.values.forEach((v) => {
                if (v) counts[v]++;
              });
              return counts;
            })();
        $("sudokuNumberPad")
          .querySelectorAll("button")
          .forEach((button) => {
            const digit = Number(button.dataset.digit);
            const digitCompleted = shownCounts[digit] >= 9;
            button.classList.toggle("is-complete", digitCompleted);
            button.classList.toggle(
              "is-classic-unverified",
              !isTimed() && digitCompleted,
            );
            // Classic entries are unverified; allow correction even after nine are placed.
            button.disabled =
              completed || paused || (isTimed() && digitCompleted);
            const detail = isTimed()
              ? digitCompleted
                ? "all nine correct"
                : `${shownCounts[digit]} of 9 correct`
              : `${shownCounts[digit]} placed, not yet checked`;
            button.setAttribute("aria-label", `${digit}: ${detail}`);
            button.title = `${digit}: ${detail}`;
          });
        syncClock();
        if (focus && selected >= 0 && !paused && !completed) {
          $("sudokuBoard")
            .querySelector(`[data-index="${selected}"]`)
            ?.focus({ preventScroll: true });
        }
      }
      function rememberMove() {
        undoStack.push({ values: [...state.values], notes: [...state.notes] });
        if (undoStack.length > 100) undoStack.shift();
      }
      function select(index, focus = false) {
        if (!state || paused || completed || index < 0 || index >= 81) return;
        selected = index;
        renderBoard(focus);
      }
      // ============================================================
      // ASTERHALL MAGIC WAVE SYSTEM
      // ============================================================

      function completedMagicUnits(values) {
        const units = new Map();

        function inspectUnit(key, type, indexes) {
          const numbers = indexes.map((index) => values[index]);

          if (numbers.some((number) => number === 0)) return;
          if (new Set(numbers).size !== 9) return;

          if (
            isTimed() &&
            indexes.some(
              (index) => values[index] !== Number(state.solution[index]),
            )
          ) {
            return;
          }

          units.set(key, {
            type,
            indexes,
          });
        }

        for (let row = 0; row < 9; row++) {
          const indexes = Array.from({ length: 9 }, (_, col) => row * 9 + col);

          inspectUnit(`row-${row}`, "row", indexes);
        }

        for (let col = 0; col < 9; col++) {
          const indexes = Array.from({ length: 9 }, (_, row) => row * 9 + col);

          inspectUnit(`column-${col}`, "column", indexes);
        }

        for (let box = 0; box < 9; box++) {
          const startRow = Math.floor(box / 3) * 3;
          const startCol = (box % 3) * 3;

          const indexes = [];

          for (let row = 0; row < 3; row++) {
            for (let col = 0; col < 3; col++) {
              indexes.push((startRow + row) * 9 + startCol + col);
            }
          }

          inspectUnit(`box-${box}`, "box", indexes);
        }

        // Celebrate all nine matching digits.
        for (let digit = 1; digit <= 9; digit++) {
          const indexes = [];

          values.forEach((value, index) => {
            if (
              value === digit &&
              (!isTimed() || value === Number(state.solution[index]))
            ) {
              indexes.push(index);
            }
          });

          if (indexes.length === 9) {
            units.set(`digit-${digit}`, {
              type: "digit",
              indexes,
            });
          }
        }

        return units;
      }

      function clearMagicWaves() {
        const board = $("sudokuBoard");

        board
          .closest(".sudoku-board-shell")
          ?.querySelectorAll(".sudoku-magic-layer")
          .forEach((element) => element.remove());

        board.classList.remove("sudoku-magic-victory");
      }

      function playMagicWave(indexes, type, origin = selected) {
        const board = $("sudokuBoard");
        const shell = board.closest(".sudoku-board-shell");

        if (!shell) return;

        if (origin < 0 || origin >= 81) {
          origin = 40;
        }

        const originRow = Math.floor(origin / 9);
        const originCol = origin % 9;

        const layer = document.createElement("div");

        layer.className = "sudoku-magic-layer";
        layer.setAttribute("aria-hidden", "true");

        shell.appendChild(layer);

        const shellRect = shell.getBoundingClientRect();

        indexes.forEach((index) => {
          const cell = board.querySelector(`[data-index="${index}"]`);

          if (!cell) return;

          const rect = cell.getBoundingClientRect();

          const row = Math.floor(index / 9);
          const col = index % 9;

          let distance = 0;

          if (type === "row") {
            distance = Math.abs(col - originCol);
          } else if (type === "column") {
            distance = Math.abs(row - originRow);
          } else {
            distance = Math.hypot(row - originRow, col - originCol);
          }

          const delay = distance * (type === "victory" ? 95 : 80);

          const energy = document.createElement("span");

          energy.className = `sudoku-magic-energy magic-${type}`;

          energy.style.left = `${rect.left - shellRect.left}px`;

          energy.style.top = `${rect.top - shellRect.top}px`;

          energy.style.width = `${rect.width}px`;
          energy.style.height = `${rect.height}px`;

          energy.style.setProperty("--magic-delay", `${delay}ms`);

          layer.appendChild(energy);

          const particleCount = type === "victory" ? 2 : 3;

          for (let p = 0; p < particleCount; p++) {
            const particle = document.createElement("span");

            particle.className = "sudoku-magic-particle";
            particle.textContent = p % 2 === 0 ? "✦" : "✧";

            particle.style.left = `${
              rect.left -
              shellRect.left +
              rect.width * (0.2 + Math.random() * 0.6)
            }px`;

            particle.style.top = `${
              rect.top -
              shellRect.top +
              rect.height * (0.2 + Math.random() * 0.6)
            }px`;

            particle.style.setProperty("--magic-delay", `${delay + p * 45}ms`);

            particle.style.setProperty(
              "--magic-x",
              `${(Math.random() - 0.5) * 70}px`,
            );

            particle.style.setProperty(
              "--magic-y",
              `${-20 - Math.random() * 55}px`,
            );

            particle.style.setProperty(
              "--magic-size",
              `${8 + Math.random() * 10}px`,
            );

            layer.appendChild(particle);
          }
        });

        if (type === "victory") {
          board.classList.remove("sudoku-magic-victory");

          void board.offsetWidth;

          board.classList.add("sudoku-magic-victory");
        }

        window.setTimeout(() => {
          layer.remove();

          if (type === "victory") {
            board.classList.remove("sudoku-magic-victory");
          }
        }, 2400);
      }

      function celebrateNewMagicUnits(previousValues) {
        if (!state || completed || paused) return;

        const previous = completedMagicUnits(previousValues);
        const current = completedMagicUnits(state.values);

        current.forEach((unit, key) => {
          if (!previous.has(key)) {
            playMagicWave(unit.indexes, unit.type, selected);
          }
        });
      }

      function playVictoryMagic() {
        clearMagicWaves();

        playMagicWave(
          Array.from({ length: 81 }, (_, index) => index),
          "victory",
          selected,
        );
      }
      function removeConflictingNotes() {
        if (!state) return;

        for (let i = 0; i < 81; i++) {
          if (state.values[i] !== 0) {
            state.notes[i] = 0;
            continue;
          }

          for (let j = 0; j < 81; j++) {
            const value = state.values[j];

            if (value > 0 && isPeer(i, j)) {
              state.notes[i] &= ~(1 << (value - 1));
            }
          }
        }
      }
      function useDigit(digit) {
        if (
          !state ||
          completed ||
          paused ||
          selected < 0 ||
          state.puzzle[selected] !== "0"
        )
          return;
        if (!Number.isInteger(digit) || digit < 1 || digit > 9) return;
        if (isTimed() && correctDigitCounts()[digit] === 9) return; // Timed entries are verified instantly.
        if (notesMode && state.values[selected] === 0) {
          const noteMask = 1 << (digit - 1);

          const alreadyNoted = (state.notes[selected] & noteMask) !== 0;

          const conflictsWithPeer = state.values.some(
            (value, index) => value === digit && isPeer(selected, index),
          );

          if (!alreadyNoted && conflictsWithPeer) {
            return;
          }

          rememberMove();
          clearCheckFeedback();
          state.notes[selected] ^= noteMask;
          removeConflictingNotes();
        } else if (!notesMode) {
          if (state.values[selected] === digit) return;
          if (isTimed() && digit !== Number(state.solution[selected])) {
            // Incorrect entries are rejected; the punishment is added clock time.
            // This also catches wrong answers that don't create a visible row/box conflict.
            const seconds = MISTAKE_PENALTY_SECONDS[state.difficulty];
            clockFlush();
            state.elapsedMs += seconds * 1000;
            state.penaltySeconds =
              (Number(state.penaltySeconds) || 0) + seconds;
            save();
            renderBoard(true);
            showPenaltyNotice(seconds);
            setMessage(
              `Not quite! +${seconds} seconds added to your time. Try again.`,
              "warning",
            );
            return;
          }
          rememberMove();
          clearCheckFeedback();
          state.values[selected] = digit;
          state.notes[selected] = 0;

          removeConflictingNotes();
          if (isTimed())
            setMessage("Correct placement. Keep going!", "success");
          else if (allFilled())
            setMessage(
              "Board filled. Press Check Answers to reveal your mistake count.",
            );
          else
            setMessage(
              "Answer entered. No automatic checking in Classic Mode.",
            );
        } else return;
        save();
        renderBoard(true);

        if (isTimed()) {
          finishIfSolved();
        }

        if (!completed && !notesMode && undoStack.length) {
          const previousMove = undoStack[undoStack.length - 1];

          celebrateNewMagicUnits(previousMove.values);
        }
      }
      function erase() {
        if (
          !state ||
          completed ||
          paused ||
          selected < 0 ||
          state.puzzle[selected] !== "0"
        )
          return;
        if (!state.values[selected] && !state.notes[selected]) return;
        rememberMove();
        clearCheckFeedback();
        state.values[selected] = 0;
        state.notes[selected] = 0;
        save();
        renderBoard(true);
      }
      function undo() {
        if (!state || completed || paused || !undoStack.length) return;
        const previous = undoStack.pop();
        clearCheckFeedback();
        state.values = previous.values;
        state.notes = previous.notes;
        save();
        renderBoard(true);
        setMessage("Last change undone.");
      }
      function check() {
        if (!state || completed || paused || isTimed() || !allFilled()) return;
        // Revealed errors are only those currently on the filled board, never every past guess.
        const errors = new Set();
        state.values.forEach((value, index) => {
          if (value !== Number(state.solution[index])) errors.add(index);
        });
        lastCheckErrors = errors;
        if (
          state.firstCheckMistakes === null ||
          state.firstCheckMistakes === undefined
        )
          state.firstCheckMistakes = errors.size;
        save();
        if (errors.size) {
          renderBoard();
          setMessage(
            `Check complete: ${errors.size} incorrect ${errors.size === 1 ? "square" : "squares"}. Highlighted squares can be corrected, then checked again.`,
            "warning",
          );
        } else {
          finishIfSolved(true);
        }
      }
      function finishIfSolved(fromClassicCheck = false) {
        if (
          !state ||
          completed ||
          (state.mode === "classic" && !fromClassicCheck) ||
          state.values.some(
            (value, idx) => value !== Number(state.solution[idx]),
          )
        )
          return;
        clockFlush();
        completed = true;
        lastTick = 0;
        const finalSeconds = isTimed()
          ? Math.max(1, Math.round(state.elapsedMs / 1000))
          : null;
        reward = api.complete({
          id: state.id,
          difficulty: state.difficulty,
          durationSeconds: finalSeconds,
          mode: isTimed() ? "timed" : "classic",
          firstCheckMistakes: isTimed() ? null : state.firstCheckMistakes,
        });
        $("sudokuWinSummary").textContent = isTimed()
          ? `${displayDifficulty(state.difficulty)} Sudoku completed in ${formatTime(state.elapsedMs)}${state.penaltySeconds ? ` (including +${state.penaltySeconds}s in mistake penalties)` : ""}. Your solution was verified.`
          : `${displayDifficulty(state.difficulty)} Sudoku completed in Classic Mode, without a timer. First check: ${state.firstCheckMistakes ?? 0} incorrect ${state.firstCheckMistakes === 1 ? "square" : "squares"}. All answers are now correct.`;
        const awardedXp = Number(reward?.grantedXp || 0);
        const meritAward = Number(reward?.meritAward || 0);
        $("sudokuWinReward").textContent = reward?.duplicate
          ? "This completion was already recorded."
          : `+${awardedXp} University XP${meritAward ? `  ·  +${meritAward} Merit` : ""}${reward?.levelUp ? `  ·  Reached Level ${reward.newLevel}!` : ""}${reward?.guestCap ? "  ·  Guest Level 10 limit" : ""}`;
        $("sudokuWin").hidden = true;

        renderBoard();

        playVictoryMagic();

        setMessage("✦ Puzzle Complete! ✦", "success");

        const victoriousState = state;

        const victoryDelay = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches
          ? 250
          : 2400;

        window.setTimeout(() => {
          if (state !== victoriousState || !completed || !api.isVisible()) {
            return;
          }

          $("sudokuWin").hidden = false;

          setMessage(
            "Puzzle complete! Your result has been added to your student records.",
            "success",
          );
        }, victoryDelay);
      }
      function fresh(difficulty, mode = "timed", askFirst = true) {
        if (!["timed", "classic"].includes(mode)) return false;
        if (!DIFFICULTIES.includes(difficulty)) return false;
        if (
          askFirst &&
          state &&
          !completed &&
          !window.confirm(
            "Start a new Sudoku? This replaces your unfinished puzzle and its notes.",
          )
        )
          return false;
        clockFlush();
        clearPenaltyNotice();
        clearMagicWaves();
        state = makeDraft(difficulty, mode);
        selected = state.values.findIndex((v) => v === 0);
        notesMode = false;
        paused = false;
        completed = false;
        reward = null;
        undoStack = [];
        clearCheckFeedback();
        $("sudokuWin").hidden = true;
        save();
        renderBoard();
        setMessage("New puzzle ready. Select a square and choose a number.");
        lastTick = timeActive() ? Date.now() : 0;
        return true;
      }
      function enter(difficulty, mode = "timed") {
        difficulty = normalizeDifficulty(difficulty);
        if (!["timed", "classic"].includes(mode)) return false;
        const old = api.loadDraft();
        const hasSaved = validDraft(old);
        if (
          hasSaved &&
          old.difficulty === difficulty &&
          (old.mode || "timed") === mode
        ) {
          clearPenaltyNotice();
          clearMagicWaves();
          state = old;
          removeConflictingNotes();
          save();
          // Existing V3/V4 drafts were always timed; migrate them transparently.
          state.mode = state.mode || "timed";
          // V3 drafts didn't track penalty totals; their existing elapsed time is preserved.
          state.penaltySeconds = Number.isFinite(state.penaltySeconds)
            ? state.penaltySeconds
            : 0;
          selected = state.values.findIndex((v) => v === 0);
          notesMode = false;
          paused = false;
          completed = false;
          reward = null;
          undoStack = [];
          clearCheckFeedback();
          $("sudokuWin").hidden = true;
          api.setView();
          renderBoard();
          setMessage(
            "Saved puzzle restored. Continue where you left off.",
            "success",
          );
          lastTick = timeActive() ? Date.now() : 0;
          return true;
        }
        if (
          hasSaved &&
          !window.confirm(
            `Replace your unfinished ${displayDifficulty(old.difficulty)} ${old.mode === "classic" ? "Classic" : "Timed"} Sudoku with a new ${displayDifficulty(difficulty)} ${mode === "classic" ? "Classic" : "Timed"} puzzle?`,
          )
        )
          return false;
        api.setView();
        return fresh(difficulty, mode, false);
      }
      function leave() {
        clearMagicWaves();
        clockFlush();
        save();
        paused = false;
        clearPenaltyNotice();
      }
      function togglePause() {
        if (!state || completed) return;
        clockFlush();
        paused = !paused;
        lastTick = timeActive() ? Date.now() : 0;
        renderBoard();
        setMessage(
          paused ? "Puzzle paused. Resume when ready." : "Puzzle resumed.",
        );
        save();
      }
      function setup() {
        $("sudokuBoard").addEventListener("click", (e) => {
          const button = e.target.closest("[data-index]");
          if (button) select(Number(button.dataset.index), true);
        });
        $("sudokuNumberPad").addEventListener("click", (e) => {
          const button = e.target.closest("[data-digit]");
          if (button) useDigit(Number(button.dataset.digit));
        });
        $("sudokuNotes").addEventListener("click", () => {
          if (!state || completed || paused) return;
          notesMode = !notesMode;
          renderBoard();
          setMessage(
            notesMode
              ? "Pencil notes enabled. Numbers become small candidates."
              : "Pencil notes disabled. Numbers fill the square.",
          );
        });
        $("sudokuErase").addEventListener("click", erase);
        $("sudokuUndo").addEventListener("click", undo);
        $("sudokuCheck").addEventListener("click", check);
        $("sudokuPause").addEventListener("click", togglePause);
        $("sudokuResumeOverlay").addEventListener("click", togglePause);
        $("sudokuReset").addEventListener("click", () => {
          if (!state || paused || completed) return;
          if (
            !window.confirm(
              "Clear your entries and pencil notes for this puzzle? Your clock will continue.",
            )
          )
            return;
          rememberMove();
          clearCheckFeedback();
          state.values = digits(state.puzzle);
          state.notes = Array(81).fill(0);
          save();
          renderBoard();
          setMessage("Entries cleared. Your starting clues remain.");
        });
        $("sudokuNew").addEventListener("click", () => {
          if (!state) return;
          fresh(state.difficulty, state.mode);
        });
        $("sudokuPlayAgain").addEventListener("click", () => {
          if (!state) return;
          fresh(state.difficulty, state.mode, false);
        });
        $("sudokuBackLibrary").addEventListener("click", () => api.goLibrary());
        $("sudokuSeeRecords").addEventListener("click", () => api.goRecords());
        document.addEventListener("keydown", (e) => {
          if (
            !state ||
            !api.isVisible() ||
            completed ||
            paused ||
            e.altKey ||
            e.ctrlKey ||
            e.metaKey
          )
            return;
          if (
            e.target.matches('input,textarea,select,[contenteditable="true"]')
          )
            return;
          if (/^[1-9]$/.test(e.key)) {
            e.preventDefault();
            useDigit(Number(e.key));
            return;
          }
          if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
            e.preventDefault();
            erase();
            return;
          }
          if (e.key.toLowerCase() === "n") {
            e.preventDefault();
            $("sudokuNotes").click();
            return;
          }
          const direction = {
            ArrowLeft: [0, -1],
            ArrowRight: [0, 1],
            ArrowUp: [-1, 0],
            ArrowDown: [1, 0],
          }[e.key];
          if (direction) {
            e.preventDefault();
            const row = Math.floor(Math.max(0, selected) / 9),
              col = Math.max(0, selected) % 9;
            select(
              ((row + direction[0] + 9) % 9) * 9 +
                ((col + direction[1] + 9) % 9),
              true,
            );
          }
        });
        document.addEventListener("visibilitychange", () => {
          clockFlush();
          save();
        });
        setInterval(() => {
          if (state && api.isVisible()) {
            clockFlush();
            syncClock();
            if (Math.floor(state.elapsedMs / 1000) % 8 === 0) save();
          }
        }, 1000);
      }
      setup();
      return {
        enter,
        leave,
        hasDraft: () => validDraft(api.loadDraft()),
        savedDifficulty: () =>
          validDraft(api.loadDraft()) ? api.loadDraft().difficulty : null,
        savedMode: () =>
          validDraft(api.loadDraft()) ? api.loadDraft().mode || "timed" : null,
      };
    },
    validateTemplate: function (difficulty) {
      return !!PUZZLES[normalizeDifficulty(difficulty)];
    },
  };
})();
