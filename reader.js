// "Ouvir esta página": reads the policy aloud with the browser's own speech
// engine (Web Speech API). Nothing is sent to any server.
(function () {
  "use strict";
  const synth = window.speechSynthesis;
  const bar = document.querySelector("[data-reader]");
  const root = document.querySelector("[data-reader-content]");
  if (!bar || !root || !synth || typeof SpeechSynthesisUtterance === "undefined") {
    return;
  }

  const play = bar.querySelector("[data-reader-play]");
  const stop = bar.querySelector("[data-reader-stop]");
  const rate = bar.querySelector("[data-reader-rate]");
  const status = bar.querySelector("[data-reader-status]");
  const blocks = [...root.querySelectorAll("h1, h2, p, li")].filter(
    (el) => !el.closest("[data-reader]") && el.textContent.trim(),
  );

  let index = 0;
  let state = "idle"; // idle | playing | paused
  let voice = null;

  function pickVoice() {
    const voices = synth.getVoices();
    voice =
      voices.find((v) => v.lang === "pt-BR") ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("pt")) ||
      null;
  }
  pickVoice();
  if (typeof synth.addEventListener === "function") {
    synth.addEventListener("voiceschanged", pickVoice);
  }

  function mark(el) {
    blocks.forEach((block) => block.classList.remove("is-reading"));
    if (el) {
      el.classList.add("is-reading");
      el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }

  function render() {
    bar.dataset.state = state;
    play.textContent = state === "playing" ? "Pausar" : state === "paused" ? "Continuar" : "Ouvir esta página";
    play.setAttribute("aria-pressed", state === "playing" ? "true" : "false");
    stop.hidden = state === "idle";
    status.textContent =
      state === "idle" ? "" : `Trecho ${Math.min(index + 1, blocks.length)} de ${blocks.length}`;
  }

  function speakFrom(position) {
    if (position >= blocks.length) {
      finish();
      return;
    }
    index = position;
    const el = blocks[index];
    const utterance = new SpeechSynthesisUtterance(el.textContent.replace(/\s+/g, " ").trim());
    utterance.lang = "pt-BR";
    if (voice) utterance.voice = voice;
    utterance.rate = Number(rate.value) || 1;
    let started = false;
    utterance.onstart = () => {
      started = true;
    };
    utterance.onend = () => {
      if (state !== "playing") return;
      // Without any installed voice some browsers "end" at once without
      // ever starting: report it instead of silently skipping the page.
      if (!started) {
        fail();
        return;
      }
      speakFrom(index + 1);
    };
    utterance.onerror = (event) => {
      if (event.error !== "interrupted" && event.error !== "canceled") fail();
    };
    mark(el);
    render();
    synth.speak(utterance);
  }

  function fail() {
    finish();
    status.textContent =
      "Não foi possível ler em voz alta. Verifique se o seu sistema tem uma voz em português instalada.";
  }

  function finish() {
    synth.cancel();
    state = "idle";
    index = 0;
    mark(null);
    render();
  }

  play.addEventListener("click", () => {
    if (state === "playing") {
      state = "paused";
      synth.pause();
    } else if (state === "paused") {
      state = "playing";
      synth.resume();
    } else {
      synth.cancel();
      state = "playing";
      speakFrom(0);
    }
    render();
  });

  stop.addEventListener("click", finish);

  rate.addEventListener("change", () => {
    if (state === "playing") {
      // Restart the current passage at the new speed.
      synth.cancel();
      speakFrom(index);
    }
  });

  // Click a paragraph while listening to jump there.
  root.addEventListener("click", (event) => {
    const el = event.target.closest("h1, h2, p, li");
    const position = blocks.indexOf(el);
    if (state !== "idle" && position >= 0 && !event.target.closest("a")) {
      synth.cancel();
      state = "playing";
      speakFrom(position);
    }
  });

  window.addEventListener("pagehide", () => synth.cancel());
  bar.hidden = false;
  render();
})();
