(function () {
  var MAX_MS = 180000;
  var MAX_AUDIO_BYTES = 4 * 1024 * 1024;
  var ORDER = ["welcome", "stage", "frustration", "fix", "details", "thanks"];
  var TITLES = {
    welcome: "Let's get you hired! · Dinma Aniugbo",
    details: "Your email · Dinma Aniugbo",
    stage: "Your job search · Dinma Aniugbo",
    frustration: "The frustrating part · Dinma Aniugbo",
    fix: "One thing to fix · Dinma Aniugbo",
    thanks: "Thank you · Dinma Aniugbo",
  };
  var COUNTRIES = [
    "Afghanistan", "Albania", "Algeria", "Andorra", "Angola", "Antigua and Barbuda", "Argentina", "Armenia", "Australia", "Austria", "Azerbaijan",
    "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize", "Benin", "Bhutan", "Bolivia", "Bosnia and Herzegovina", "Botswana", "Brazil", "Brunei", "Bulgaria", "Burkina Faso", "Burundi",
    "Cambodia", "Cameroon", "Canada", "Cape Verde", "Central African Republic", "Chad", "Chile", "China", "Colombia", "Comoros", "Congo", "Costa Rica", "Croatia", "Cuba", "Cyprus", "Czechia",
    "Denmark", "Djibouti", "Dominica", "Dominican Republic",
    "Ecuador", "Egypt", "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia", "Eswatini", "Ethiopia",
    "Fiji", "Finland", "France",
    "Gabon", "Gambia", "Georgia", "Germany", "Ghana", "Greece", "Grenada", "Guatemala", "Guinea", "Guinea-Bissau", "Guyana",
    "Haiti", "Honduras", "Hungary",
    "Iceland", "India", "Indonesia", "Iran", "Iraq", "Ireland", "Israel", "Italy",
    "Jamaica", "Japan", "Jordan",
    "Kazakhstan", "Kenya", "Kiribati", "Kosovo", "Kuwait", "Kyrgyzstan",
    "Laos", "Latvia", "Lebanon", "Lesotho", "Liberia", "Libya", "Liechtenstein", "Lithuania", "Luxembourg",
    "Madagascar", "Malawi", "Malaysia", "Maldives", "Mali", "Malta", "Marshall Islands", "Mauritania", "Mauritius", "Mexico", "Micronesia", "Moldova", "Monaco", "Mongolia", "Montenegro", "Morocco", "Mozambique", "Myanmar",
    "Namibia", "Nauru", "Nepal", "Netherlands", "New Zealand", "Nicaragua", "Niger", "Nigeria", "North Macedonia", "Norway",
    "Oman",
    "Pakistan", "Palau", "Palestine", "Panama", "Papua New Guinea", "Paraguay", "Peru", "Philippines", "Poland", "Portugal",
    "Qatar",
    "Romania", "Rwanda",
    "Saint Lucia", "Samoa", "Saudi Arabia", "Senegal", "Serbia", "Seychelles", "Sierra Leone", "Singapore", "Slovakia", "Slovenia", "Solomon Islands", "Somalia", "South Africa", "South Korea", "South Sudan", "Spain", "Sri Lanka", "Sudan", "Suriname", "Sweden", "Switzerland", "Syria",
    "Taiwan", "Tajikistan", "Tanzania", "Thailand", "Timor-Leste", "Togo", "Tonga", "Trinidad and Tobago", "Tunisia", "Turkey", "Turkmenistan", "Tuvalu",
    "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom", "United States", "Uruguay", "Uzbekistan",
    "Vanuatu", "Vatican City", "Venezuela", "Vietnam",
    "Yemen",
    "Zambia", "Zimbabwe"
  ];

  var form = document.getElementById("survey");
  var current = "welcome";
  var sending = false;
  var recorders = [];
  var recordingOk = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof window.MediaRecorder === "function");

  function endpointUrl() {
    var configured = String(window.SURVEY_ENDPOINT || "").trim();
    if (configured) return configured;
    var host = location.hostname;
    if (host === "localhost" || host === "127.0.0.1") return location.origin + "/api/survey";
    return "";
  }

  function announce(message) {
    var el = document.getElementById("announce");
    el.textContent = "";
    window.setTimeout(function () { el.textContent = message; }, 40);
  }

  function section(name) {
    return document.querySelector('[data-step="' + name + '"]');
  }

  function checked(name) {
    var el = form.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : "";
  }

  function stageOtherValue() {
    return document.getElementById("stage_other").value.replace(/\s+/g, " ").trim();
  }

  function nameValue(id) {
    return document.getElementById(id).value.replace(/\s+/g, " ").trim();
  }

  function countryValue() {
    var select = document.getElementById("country");
    if (select.value === "Somewhere else") {
      return document.getElementById("country_other").value.replace(/\s+/g, " ").trim();
    }
    return select.value.trim();
  }

  function validEmail(value) {
    return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
  }

  function clearAlert(stepEl) {
    var box = stepEl.querySelector("[data-alert]");
    if (box) {
      box.hidden = true;
      box.textContent = "";
    }
    stepEl.querySelectorAll("[aria-invalid='true']").forEach(function (el) {
      el.removeAttribute("aria-invalid");
    });
  }

  function fail(stepEl, message, field) {
    var box = stepEl.querySelector("[data-alert]");
    box.hidden = false;
    box.textContent = message;
    if (field) {
      field.setAttribute("aria-invalid", "true");
      if (typeof field.focus === "function") field.focus();
    }
    return false;
  }

  function humanError(err) {
    var message = String((err && err.message) || "");
    if (!message || /failed to fetch|networkerror|load failed/i.test(message)) {
      return "We couldn't reach the server. Check your connection and try again.";
    }
    return message;
  }

  // The Instagram embed script (which can set Meta cookies) is only fetched
  // when someone chooses to play the video on the thank-you screen.
  var instagramRequested = false;
  function loadInstagram() {
    if (instagramRequested) {
      if (window.instgrm && window.instgrm.Embeds) window.instgrm.Embeds.process();
      return;
    }
    if (!document.querySelector(".instagram-media")) return;
    instagramRequested = true;
    var script = document.createElement("script");
    script.async = true;
    script.src = "https://www.instagram.com/embed.js";
    document.body.appendChild(script);
  }

  var videoButton = document.querySelector("[data-load-video]");
  if (videoButton) {
    videoButton.addEventListener("click", function () {
      var box = document.querySelector("[data-video-consent]");
      if (box) box.hidden = true;
      loadInstagram();
    });
  }

  function show(step) {
    recorders.forEach(function (recorder) {
      recorder.stop();
      if (step !== current) recorder.dropUndo();
    });
    current = step;
    ORDER.forEach(function (name) {
      var el = section(name);
      if (el) el.hidden = name !== step;
    });
    document.title = TITLES[step] || TITLES.welcome;
    var heading = section(step).querySelector("h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus();
    }
    window.scrollTo(0, 0);
  }

  function fillCountries() {
    var select = document.getElementById("country");
    var pinned = "United Kingdom";
    var rest = COUNTRIES.filter(function (name) { return name !== pinned; })
      .sort(function (a, b) { return a.localeCompare(b, "en"); });
    [pinned].concat(rest, ["Somewhere else"]).forEach(function (name) {
      var option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      select.appendChild(option);
    });
  }

  function syncChoice(input) {
    form.querySelectorAll('input[name="' + input.name + '"]').forEach(function (item) {
      item.closest(".choice").classList.toggle("is-selected", item.checked);
    });
    if (input.name === "stage") {
      var otherField = document.getElementById("stage-other-field");
      var wasHidden = otherField.hidden;
      otherField.hidden = checked("stage") !== "Other";
      if (wasHidden && !otherField.hidden) document.getElementById("stage_other").focus();
    }
  }

  function fileName(blob, stem) {
    var type = String(blob.type || "");
    var ext = "webm";
    if (type.indexOf("mp4") !== -1 || type.indexOf("aac") !== -1 || type.indexOf("m4a") !== -1) ext = "m4a";
    else if (type.indexOf("ogg") !== -1) ext = "ogg";
    else if (type.indexOf("wav") !== -1) ext = "wav";
    else if (type.indexOf("mpeg") !== -1 || type.indexOf("mp3") !== -1) ext = "mp3";
    return stem + "." + ext;
  }

  function mountRecorder(root) {
    var button = root.querySelector("[data-record]");
    var label = root.querySelector("[data-record-label]");
    var elapsedEl = root.querySelector("[data-elapsed]");
    var timer = root.querySelector("[data-timer]");
    var status = root.querySelector("[data-status]");
    var playback = root.querySelector("[data-playback]");
    var audio = root.querySelector("[data-audio]");
    var recordBlock = root.querySelector(".record-block");
    var idleStatus = status.textContent;
    var mediaRecorder = null;
    var chunks = [];
    var stream = null;
    var blob = null;
    var objectUrl = "";
    var startedAt = 0;
    var duration = 0;
    var tick = 0;
    var recording = false;
    var mime = "";
    var stopWait = null;
    var session = 0;
    var saved = null;
    var discarding = false;

    var undoBar = document.createElement("p");
    undoBar.className = "undo";
    undoBar.hidden = true;
    var undoText = document.createElement("span");
    var undoBtn = document.createElement("button");
    undoBtn.type = "button";
    undoBtn.className = "linkish";
    undoBar.appendChild(undoText);
    undoBar.appendChild(document.createTextNode(" "));
    undoBar.appendChild(undoBtn);
    recordBlock.appendChild(undoBar);

    function offerUndo(kind) {
      undoText.textContent = kind === "removed" ? "Recording removed." : "Your previous recording is saved.";
      undoBtn.textContent = kind === "removed" ? "Undo" : "Keep my previous recording";
      undoBar.hidden = false;
    }

    function dropUndo() {
      saved = null;
      undoBar.hidden = true;
    }

    function restore() {
      if (!saved) return;
      var keep = saved;
      function bringBack() {
        blob = keep.blob;
        duration = keep.duration;
        dropUndo();
        showPlayback();
        status.textContent = "Recording ready. Listen back if you want.";
        announce("Your previous recording is back.");
        var play = playback.querySelector("[data-again]");
        if (play) play.focus();
      }
      if (recording) {
        discarding = true;
        stop().then(bringBack);
      } else {
        stop();
        bringBack();
      }
    }

    undoBtn.addEventListener("click", restore);

    function fmt(ms) {
      var total = Math.min(MAX_MS / 1000, Math.max(0, Math.round(ms / 1000)));
      var minutes = Math.floor(total / 60);
      var seconds = total % 60;
      return minutes + ":" + (seconds < 10 ? "0" : "") + seconds;
    }

    function setElapsed(ms) {
      elapsedEl.textContent = fmt(ms);
      timer.classList.toggle("is-warning", ms >= 150000);
    }

    function setRecordingUi(on) {
      button.setAttribute("aria-pressed", on ? "true" : "false");
      label.textContent = on ? "Tap to stop" : "Tap to record";
      if (on) status.textContent = "Recording. Tap stop when you are done. The limit is 3 minutes.";
    }

    function releaseStream() {
      if (!stream) return;
      stream.getTracks().forEach(function (track) { track.stop(); });
      stream = null;
    }

    function pickMime() {
      var types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
      if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return "";
      for (var i = 0; i < types.length; i++) {
        if (MediaRecorder.isTypeSupported(types[i])) return types[i];
      }
      return "";
    }

    function revoke() {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = "";
      if (audio) audio.removeAttribute("src");
    }

    function showPlayback() {
      revoke();
      objectUrl = URL.createObjectURL(blob);
      audio.src = objectUrl;
      playback.hidden = false;
      recordBlock.hidden = true;
      setElapsed(duration);
      var note = playback.querySelector("p");
      if (note) {
        if (!note.dataset.base) note.dataset.base = note.textContent;
        note.textContent = note.dataset.base.replace(/\s*Length:.*$/, "") + " Length: " + fmt(duration) + ".";
      }
    }

    function hidePlayback() {
      playback.hidden = true;
      recordBlock.hidden = false;
      revoke();
    }

    function resolveStop() {
      if (!stopWait) return;
      var resolve = stopWait;
      stopWait = null;
      resolve();
    }

    function finish() {
      releaseStream();
      window.clearInterval(tick);
      recording = false;
      button.disabled = false;
      setRecordingUi(false);
      if (discarding) {
        discarding = false;
        chunks = [];
        resolveStop();
        return;
      }
      duration = Math.max(0, Date.now() - startedAt);
      var type = (mediaRecorder && mediaRecorder.mimeType) || mime || "audio/webm";
      blob = new Blob(chunks, { type: type });
      if (!blob.size) {
        blob = null;
        duration = 0;
        status.textContent = "That recording was empty. Please try again, or type your answer.";
        announce("The recording was empty.");
        resolveStop();
        return;
      }
      dropUndo();
      showPlayback();
      if (duration >= MAX_MS - 400) {
        status.textContent = "That's the 3 minute limit, so the recording stopped. Listen back, or record again.";
        announce("3 minutes reached. Recording stopped.");
      } else {
        status.textContent = "Recording ready. Listen back if you want.";
        announce("Recording stopped. You can listen back.");
      }
      resolveStop();
    }

    function start() {
      if (recording || button.disabled) return;
      recorders.forEach(function (other) {
        if (other !== api) other.stop();
      });
      var mySession = ++session;
      button.disabled = true;
      label.textContent = "Asking for the microphone…";
      navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false,
      }).then(function (userStream) {
        if (mySession !== session) {
          userStream.getTracks().forEach(function (track) { track.stop(); });
          button.disabled = false;
          label.textContent = "Tap to record";
          return;
        }
        stream = userStream;
        mime = pickMime();
        chunks = [];
        try {
          mediaRecorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        } catch (err) {
          releaseStream();
          button.disabled = false;
          label.textContent = "Tap to record";
          status.textContent = "Recording isn't available in this browser. Type your answer below.";
          root.classList.add("is-unsupported");
          return;
        }
        mediaRecorder.ondataavailable = function (event) {
          if (event.data && event.data.size) chunks.push(event.data);
        };
        mediaRecorder.onstop = finish;
        try {
          mediaRecorder.start(1000);
        } catch (err) {
          mediaRecorder.start();
        }
        recording = true;
        startedAt = Date.now();
        button.disabled = false;
        setRecordingUi(true);
        setElapsed(0);
        announce("Recording started. The limit is 3 minutes.");
        window.clearInterval(tick);
        tick = window.setInterval(function () {
          var elapsed = Date.now() - startedAt;
          setElapsed(elapsed);
          if (elapsed >= MAX_MS) api.stop();
        }, 200);
      }).catch(function () {
        button.disabled = false;
        label.textContent = "Tap to record";
        status.textContent = "The microphone is blocked or unavailable. You can type your answer instead.";
        announce("Microphone unavailable. You can type your answer.");
      });
    }

    function stop() {
      session += 1;
      if (!recording) return Promise.resolve();
      recording = false;
      window.clearInterval(tick);
      return new Promise(function (resolve) {
        var settled = false;
        function done() {
          if (settled) return;
          settled = true;
          resolve();
        }
        stopWait = done;
        window.setTimeout(done, 2000);
        try {
          if (mediaRecorder && mediaRecorder.state !== "inactive") mediaRecorder.stop();
          else {
            releaseStream();
            done();
          }
        } catch (err) {
          releaseStream();
          done();
        }
      });
    }

    function clearTake(silent) {
      stop();
      if (blob) saved = { blob: blob, duration: duration };
      blob = null;
      duration = 0;
      chunks = [];
      setElapsed(0);
      timer.classList.remove("is-warning");
      hidePlayback();
      setRecordingUi(false);
      status.textContent = idleStatus;
      if (saved) offerUndo(silent ? "again" : "removed");
      if (!silent) announce(saved ? "Recording removed. You can undo this." : "Recording removed.");
    }

    button.addEventListener("click", function () {
      if (recording) stop();
      else start();
    });

    root.querySelector("[data-again]").addEventListener("click", function () {
      clearTake(true);
      announce("Ready to record again.");
      button.focus();
    });

    root.querySelector("[data-remove]").addEventListener("click", function () {
      clearTake(false);
    });

    var api = {
      stop: stop,
      revoke: revoke,
      dropUndo: dropUndo,
      blob: function () { return blob; },
      duration: function () { return duration; },
      button: function () { return button; },
      problem: function () {
        if (!blob) return "";
        if (duration < 1000) return "That recording is under a second. Record a little longer, or remove it and type your answer.";
        if (blob.size > MAX_AUDIO_BYTES) return "That recording is too large to send. Record a shorter note, or remove it and type your answer.";
        return "";
      },
    };
    return api;
  }

  function recorderBy(name) {
    return recorders.filter(function (recorder) {
      return recorder.root === name;
    })[0];
  }

  function checkDetails(stepEl) {
    if (!nameValue("first_name")) return fail(stepEl, "Enter your first name.", document.getElementById("first_name"));
    if (!nameValue("last_name")) return fail(stepEl, "Enter your last name.", document.getElementById("last_name"));
    var email = document.getElementById("email").value.trim();
    if (!validEmail(email)) return fail(stepEl, "Enter a valid email address.", document.getElementById("email"));
    var country = countryValue();
    if (!country || country.length > 80) {
      var countryField = document.getElementById("country").value === "Somewhere else"
        ? document.getElementById("country_other")
        : document.getElementById("country");
      return fail(stepEl, "Choose your country.", countryField);
    }
    return true;
  }

  function advance() {
    var stepEl = section(current);
    clearAlert(stepEl);
    if (current === "details" && !checkDetails(stepEl)) return;
    if (current === "stage" && !checked("stage")) {
      return fail(stepEl, "Choose the option that fits best.", stepEl.querySelector('input[name="stage"]'));
    }
    if (current === "stage" && checked("stage") === "Other" && !stageOtherValue()) {
      return fail(stepEl, "Tell me where you are in your job search.", document.getElementById("stage_other"));
    }
    if (current === "frustration") {
      var voice = recorderBy("frustration");
      var typed = document.getElementById("frustration_text").value.trim();
      if (voice.problem()) return fail(stepEl, voice.problem(), voice.button());
      if (!voice.blob() && typed.length < 3) {
        return fail(stepEl, "Record a voice note, type an answer, or both.", recordingOk ? voice.button() : document.getElementById("frustration_text"));
      }
    }
    if (current === "fix") {
      var fixVoice = recorderBy("fix");
      var fixTyped = document.getElementById("fix_text").value.trim();
      if (fixVoice.problem()) return fail(stepEl, fixVoice.problem(), fixVoice.button());
      if (!fixVoice.blob() && fixTyped.length < 3) {
        return fail(stepEl, "Record a voice note, type an answer, or both.", recordingOk ? fixVoice.button() : document.getElementById("fix_text"));
      }
    }
    var index = ORDER.indexOf(current);
    if (index < ORDER.length - 1) show(ORDER[index + 1]);
  }

  function send() {
    if (sending || current !== "details") return;
    var stepEl = section("details");
    clearAlert(stepEl);
    if (!checkDetails(stepEl)) return;
    var consent = document.getElementById("consent");
    if (!consent.checked) return fail(stepEl, "Tick the box to agree to receive emails.", consent);
    var endpoint = endpointUrl();
    if (!endpoint) return fail(stepEl, "This survey isn't accepting answers yet.", document.getElementById("submit-btn"));

    var frustration = recorderBy("frustration");
    var fix = recorderBy("fix");
    if (frustration.problem()) return fail(stepEl, frustration.problem(), document.getElementById("submit-btn"));
    if (fix.problem()) return fail(stepEl, fix.problem(), document.getElementById("submit-btn"));

    sending = true;
    var submitBtn = document.getElementById("submit-btn");
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending…";
    form.setAttribute("aria-busy", "true");

    Promise.all(recorders.map(function (recorder) { return recorder.stop(); })).then(function () {
      var body = new FormData();
      body.set("first_name", nameValue("first_name"));
      body.set("last_name", nameValue("last_name"));
      body.set("email", document.getElementById("email").value.trim());
      body.set("country", countryValue());
      body.set("stage", checked("stage"));
      if (checked("stage") === "Other") body.set("stage_other", stageOtherValue());
      body.set("frustration_text", document.getElementById("frustration_text").value.trim());
      body.set("fix_text", document.getElementById("fix_text").value.trim());
      body.set("pay", "");
      body.set("consent", "yes");
      body.set("hp_leave_blank", document.getElementById("hp_leave_blank").value);
      if (frustration.blob()) body.set("frustration_audio", frustration.blob(), fileName(frustration.blob(), "frustration"));
      if (fix.blob()) body.set("fix_audio", fix.blob(), fileName(fix.blob(), "fix"));
      return fetch(endpoint, { method: "POST", body: body }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (payload) {
          if (!res.ok || !payload.ok) {
            throw new Error(payload.error || "We couldn't send your answer. Please try again.");
          }
          show("thanks");
        });
      });
    }).catch(function (err) {
      fail(stepEl, humanError(err), submitBtn);
    }).then(function () {
      sending = false;
      submitBtn.disabled = false;
      submitBtn.textContent = "Send my answer";
      form.removeAttribute("aria-busy");
    });
  }

  fillCountries();

  if (!recordingOk) {
    document.querySelectorAll(".recorder").forEach(function (el) { el.classList.add("is-unsupported"); });
    document.querySelectorAll(".or").forEach(function (divider) { divider.hidden = true; });
  }

  document.querySelectorAll("[data-recorder]").forEach(function (root) {
    var api = mountRecorder(root);
    api.root = root.getAttribute("data-recorder");
    recorders.push(api);
  });

  document.querySelectorAll("[data-count-for]").forEach(function (output) {
    var input = document.getElementById(output.getAttribute("data-count-for"));
    var update = function () { output.textContent = String(input.value.length); };
    input.addEventListener("input", update);
    update();
  });

  document.getElementById("country").addEventListener("change", function (event) {
    document.getElementById("country-other-field").hidden = event.target.value !== "Somewhere else";
  });

  function clearCurrentAlert() {
    var stepEl = section(current);
    if (!stepEl) return;
    stepEl.querySelectorAll("[aria-invalid='true']").forEach(function (el) {
      el.removeAttribute("aria-invalid");
    });
    var box = stepEl.querySelector("[data-alert]");
    if (box) {
      box.hidden = true;
      box.textContent = "";
    }
  }

  form.addEventListener("change", function (event) {
    if (event.target.closest(".choice")) syncChoice(event.target);
    if (event.target.id === "consent") {
      event.target.closest(".check").classList.toggle("is-selected", event.target.checked);
    }
    clearCurrentAlert();
  });

  form.addEventListener("input", clearCurrentAlert);

  // Your name always leads back to the survey start. Mid-survey, keep what the visitor has entered.
  document.querySelectorAll("[data-survey-home]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
      if (current === "thanks") return;
      event.preventDefault();
      if (current !== "welcome") show("welcome");
      window.scrollTo(0, 0);
    });
  });

  form.addEventListener("click", function (event) {
    var target = event.target.closest("[data-goto]");
    if (!target) return;
    var dest = target.getAttribute("data-goto");
    if (dest === "next") advance();
    else if (dest === "back") {
      var index = ORDER.indexOf(current);
      if (index > 0) show(ORDER[index - 1]);
    } else {
      show(dest);
    }
  });

  form.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && event.target.tagName === "INPUT" && event.target.type !== "radio" && current === "details") {
      event.preventDefault();
      send();
    }
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    send();
  });

  window.addEventListener("pagehide", function () {
    recorders.forEach(function (recorder) {
      recorder.stop();
      recorder.revoke();
    });
  });
})();

/* Interactive tile background, ported from design.dinmaaniugbo.com/bg-tiles.js ("tiles" mode). */
(function () {
  var layer = document.querySelector(".bg");
  if (!layer) return;
  var mx = -999, my = -999, tiles = [];
  var rest = "rgba(0,0,0,.008)";
  function build() {
    layer.replaceChildren();
    tiles = [];
    var sz = innerWidth <= 820 ? 52 : 70, w = innerWidth, h = innerHeight;
    for (var y = 0; y < h; y += sz) {
      for (var x = 0; x < w; x += sz) {
        var t = document.createElement("i");
        t.style.cssText = "position:absolute;left:" + (x + 4) + "px;top:" + (y + 4) + "px;width:" + (sz - 8) + "px;height:" + (sz - 8) + "px;border-radius:12px;background:" + rest + ";transition:transform .5s cubic-bezier(.25,1,.5,1),background .5s";
        layer.appendChild(t);
        tiles.push([t, x + sz / 2, y + sz / 2]);
      }
    }
  }
  build();
  addEventListener("resize", build);
  try { if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; } catch (e) {}
  addEventListener("mousemove", function (e) { mx = e.clientX; my = e.clientY; });
  document.addEventListener("mouseleave", function () { mx = my = -999; });
  function tp(e) { var t = e.touches && e.touches[0]; if (!t) return; mx = t.clientX; my = t.clientY; }
  addEventListener("touchstart", tp, { passive: true });
  addEventListener("touchmove", tp, { passive: true });
  addEventListener("touchend", function () { setTimeout(function () { mx = my = -999; }, 250); }, { passive: true });
  (function frame() {
    for (var i = 0; i < tiles.length; i++) {
      var t = tiles[i][0], dx = mx - tiles[i][1], dy = my - tiles[i][2];
      var d = Math.hypot(dx, dy), k = Math.max(0, 1 - d / 240);
      t.style.transform = k ? "rotateX(" + (-dy / d * k * 13) + "deg) rotateY(" + (dx / d * k * 13) + "deg) scale(" + (1 - k * 0.06) + ")" : "none";
      t.style.background = k ? "rgba(150,124,239," + (0.008 + k * 0.045) + ")" : rest;
    }
    requestAnimationFrame(frame);
  })();
})();
