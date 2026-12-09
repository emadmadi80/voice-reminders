const apiKeyInput = document.getElementById("apiKeyInput");
const btnSaveKey = document.getElementById("btnSaveKey");
const btnContinuous = document.getElementById("btnContinuous");
const btnManual = document.getElementById("btnManual");
const btnClearAll = document.getElementById("btnClearAll");
const statusBadge = document.getElementById("statusBadge");
const statusText = document.getElementById("statusText");
const volumeBar = document.getElementById("volumeBar");
const remindersList = document.getElementById("remindersList");

// نغمات المنبه الداخلية المتاحة للاختيار والمعاينة
const ALARM_SOUNDS = {
  classic: {
    label: "كلاسيكي (نغمة منبه)",
    pattern: [
      { freq: 880, dur: 0.22, gap: 0.10, type: "sine" },
      { freq: 880, dur: 0.22, gap: 0.25, type: "sine" },
      { freq: 880, dur: 0.22, gap: 0.10, type: "sine" },
      { freq: 880, dur: 0.22, gap: 0.0, type: "sine" }
    ]
  },
  gentle: {
    label: "هادئ ومريح",
    pattern: [
      { freq: 523.25, dur: 0.35, gap: 0.12, type: "triangle" },
      { freq: 659.25, dur: 0.35, gap: 0.12, type: "triangle" },
      { freq: 783.99, dur: 0.45, gap: 0.0, type: "triangle" }
    ]
  },
  digital: {
    label: "رقمي سريع",
    pattern: [
      { freq: 1046.5, dur: 0.12, gap: 0.08, type: "square" },
      { freq: 1046.5, dur: 0.12, gap: 0.08, type: "square" },
      { freq: 1318.5, dur: 0.16, gap: 0.08, type: "square" },
      { freq: 1046.5, dur: 0.12, gap: 0.0, type: "square" }
    ]
  },
  chime: {
    label: "رنين ناعم",
    pattern: [
      { freq: 587.33, dur: 0.28, gap: 0.10, type: "sine" },
      { freq: 880.0, dur: 0.35, gap: 0.10, type: "sine" },
      { freq: 1174.66, dur: 0.40, gap: 0.0, type: "sine" }
    ]
  }
};

let selectedAlarmSound = localStorage.getItem("voice_reminder_alarm_sound") || "classic";
if (!ALARM_SOUNDS[selectedAlarmSound]) selectedAlarmSound = "classic";

// 1. حقن التنسيقات الإضافية (الموجات الصوتية + توسعة النص + خيارات صوت المنبه وساعة سامسونج والتعديل والحذف)
(function injectExtraStyles() {
  if (document.getElementById("reminder-extra-styles")) return;
  const style = document.createElement("style");
  style.id = "reminder-extra-styles";
  style.textContent = `
    .status-badge.listening::before {
      content: "";
      display: inline-block;
      width: 8px;
      height: 8px;
      background: #dc2626;
      border-radius: 50%;
      margin-left: 6px;
      vertical-align: middle;
      animation: statusPulse 1.1s infinite ease-in-out;
    }
    @keyframes statusPulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.45); opacity: 0.45; }
    }

    .wave-container {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: 54px;
      margin: 10px 0 14px;
      padding: 8px 14px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      transition: border-color 0.25s, background-color 0.25s;
    }
    .wave-container.active {
      background: #fef2f2;
      border-color: #fecaca;
    }
    .wave-bar {
      width: 5px;
      height: 8px;
      border-radius: 999px;
      background: #cbd5e1;
      transition: height 0.08s ease-out, background-color 0.2s;
    }
    .wave-container.active .wave-bar {
      background: linear-gradient(180deg, #ef4444 0%, #2563eb 100%);
    }
    .wave-container.active.idle-wave .wave-bar {
      animation: waveIdle 1.2s infinite ease-in-out;
    }
    .wave-container.active.idle-wave .wave-bar:nth-child(2n) { animation-delay: 0.15s; }
    .wave-container.active.idle-wave .wave-bar:nth-child(3n) { animation-delay: 0.3s; }
    .wave-container.active.idle-wave .wave-bar:nth-child(4n) { animation-delay: 0.45s; }
    @keyframes waveIdle {
      0%, 100% { height: 10px; }
      50% { height: 22px; }
    }

    .sound-picker-box {
      display: flex;
      flex-direction: column;
      gap: 8px;
      text-align: right;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 12px 14px;
      margin-bottom: 14px;
    }
    .sound-picker-label {
      font-size: 0.84rem;
      font-weight: 700;
      color: #334155;
    }
    .sound-picker-row {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }
    .sound-picker-row select {
      flex: 1;
      min-width: 170px;
      padding: 9px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      background: #ffffff;
      color: #0f172a;
      font-size: 0.9rem;
      font-family: inherit;
    }
    .btn-preview-sound {
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
      padding: 9px 14px;
      border-radius: 10px;
      font-size: 0.85rem;
      font-weight: 700;
    }

    .transcript-preview {
      display: none;
      text-align: right;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 12px 14px;
      margin-bottom: 14px;
    }
    .transcript-preview.visible {
      display: block;
    }
    .transcript-preview-label {
      display: block;
      font-size: 0.78rem;
      font-weight: 700;
      color: #64748b;
      margin-bottom: 6px;
    }
    .transcript-preview-text {
      font-size: 0.96rem;
      line-height: 1.75;
      color: #0f172a;
      white-space: pre-wrap;
      word-break: break-word;
      min-height: 52px;
      max-height: 220px;
      overflow-y: auto;
    }

    .reminder-transcript {
      font-size: 0.93rem !important;
      line-height: 1.75 !important;
      color: #334155 !important;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 10px 12px;
      margin: 8px 0 12px !important;
      white-space: pre-wrap;
      word-break: break-word;
      min-height: 52px;
    }

    .action-link.alarm-btn {
      background: #ede9fe;
      color: #6d28d9;
    }
    .action-link.edit-btn {
      background: #fef3c7;
      color: #b45309;
    }
    .action-link.delete-btn {
      background: #fee2e2;
      color: #b91c1c;
    }

    .alarm-helper-box {
      margin-top: 12px;
      padding: 12px;
      background: #f5f3ff;
      border: 1px solid #ddd6fe;
      border-radius: 12px;
      font-size: 0.86rem;
      line-height: 1.65;
      color: #3b0764;
    }
    .alarm-helper-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 10px;
    }
    .alarm-intent-link {
      display: inline-block;
      text-decoration: none;
      background: #6d28d9;
      color: #ffffff;
      padding: 7px 12px;
      border-radius: 8px;
      font-size: 0.82rem;
      font-weight: 700;
    }
    .alarm-intent-link.samsung {
      background: #1d4ed8;
    }

    .edit-form {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px dashed #cbd5e1;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .edit-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .edit-field label {
      font-size: 0.8rem;
      font-weight: 600;
      color: #475569;
    }
    .edit-field input,
    .edit-field select,
    .edit-field textarea {
      padding: 8px 10px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 0.92rem;
      width: 100%;
      font-family: inherit;
      background: #ffffff;
    }
    .edit-field textarea {
      resize: vertical;
      min-height: 80px;
      line-height: 1.6;
    }
    .edit-row {
      display: flex;
      gap: 8px;
    }
    .edit-row .edit-field {
      flex: 1;
    }
    .edit-actions {
      display: flex;
      gap: 8px;
      margin-top: 4px;
    }
    .btn-save-edit {
      background: #16a34a;
      color: #ffffff;
      padding: 8px 14px;
      border-radius: 8px;
      font-size: 0.85rem;
    }
    .btn-cancel-edit {
      background: #e2e8f0;
      color: #334155;
      padding: 8px 14px;
      border-radius: 8px;
      font-size: 0.85rem;
    }
  `;
  document.head.appendChild(style);
})();

// 2. إنشاء عناصر الموجات الترددية + اختيار صوت المنبه + مربع عرض النص المستخلص
const BAR_COUNT = 11;
let waveContainer = null;
let waveBars = [];
let soundSelectEl = null;
let transcriptPreviewBox = null;
let transcriptPreviewText = null;

(function injectDynamicUI() {
  const visualizerWrap = document.querySelector(".visualizer-wrap");
  if (visualizerWrap && !document.getElementById("waveContainer")) {
    waveContainer = document.createElement("div");
    waveContainer.id = "waveContainer";
    waveContainer.className = "wave-container";
    waveContainer.setAttribute("aria-label", "مؤشر الاستماع الصوتي");
    for (let i = 0; i < BAR_COUNT; i++) {
      const bar = document.createElement("span");
      bar.className = "wave-bar";
      waveContainer.appendChild(bar);
      waveBars.push(bar);
    }
    visualizerWrap.parentNode.insertBefore(waveContainer, visualizerWrap);

    const soundBox = document.createElement("div");
    soundBox.className = "sound-picker-box";
    const optionsHtml = Object.entries(ALARM_SOUNDS)
      .map(([key, cfg]) => `<option value="${key}" ${key === selectedAlarmSound ? "selected" : ""}>${cfg.label}</option>`)
      .join("");
    soundBox.innerHTML = `
      <span class="sound-picker-label">🔔 صوت المنبه الافتراضي للتذكيرات:</span>
      <div class="sound-picker-row">
        <select id="alarmSoundSelect" aria-label="اختيار صوت المنبه">${optionsHtml}</select>
        <button type="button" id="btnPreviewSound" class="btn-preview-sound">🔊 تجربة الصوت</button>
      </div>
    `;
    visualizerWrap.parentNode.insertBefore(soundBox, visualizerWrap.nextSibling);

    soundSelectEl = document.getElementById("alarmSoundSelect");
    soundSelectEl.addEventListener("change", () => {
      selectedAlarmSound = soundSelectEl.value;
      localStorage.setItem("voice_reminder_alarm_sound", selectedAlarmSound);
    });

    document.getElementById("btnPreviewSound").addEventListener("click", () => {
      playAlarmSound(soundSelectEl.value);
    });

    transcriptPreviewBox = document.createElement("div");
    transcriptPreviewBox.id = "transcriptPreviewBox";
    transcriptPreviewBox.className = "transcript-preview";
    transcriptPreviewBox.innerHTML = `
      <span class="transcript-preview-label">النص المستخلص من الصوت:</span>
      <div id="transcriptPreviewText" class="transcript-preview-text"></div>
    `;
    soundBox.parentNode.insertBefore(transcriptPreviewBox, soundBox.nextSibling);
    transcriptPreviewText = document.getElementById("transcriptPreviewText");
  }
})();

function setWaveActive(active) {
  if (!waveContainer) return;
  waveContainer.classList.toggle("active", active);
  if (!active) {
    waveContainer.classList.remove("idle-wave");
    waveBars.forEach(bar => { bar.style.height = "8px"; });
    volumeBar.style.width = "0%";
  }
}

function updateWaveBarsFromFrequency(dataArray, avg) {
  if (!waveContainer || waveBars.length === 0) return;
  if (avg < 4) {
    waveContainer.classList.add("idle-wave");
    return;
  }
  waveContainer.classList.remove("idle-wave");
  const step = Math.max(1, Math.floor(dataArray.length / (BAR_COUNT * 2)));
  const center = Math.floor(BAR_COUNT / 2);
  for (let i = 0; i < BAR_COUNT; i++) {
    const distFromCenter = Math.abs(i - center);
    const val = dataArray[distFromCenter * step + 2] || avg;
    const heightPx = Math.max(10, Math.min(44, Math.round((val / 255) * 44) + 8));
    waveBars[i].style.height = heightPx + "px";
  }
}

function showLatestTranscript(text) {
  if (!transcriptPreviewBox || !transcriptPreviewText) return;
  if (text && text.trim()) {
    transcriptPreviewText.textContent = text.trim();
    transcriptPreviewBox.classList.add("visible");
  } else {
    transcriptPreviewBox.classList.remove("visible");
  }
}

let reminders = JSON.parse(localStorage.getItem("voice_reminders") || "[]");
let editingId = null;
let alarmPanelId = null;
apiKeyInput.value = localStorage.getItem("gemini_api_key") || "";

let mediaStream = null;
let audioContext = null;
let analyser = null;
let mediaRecorder = null;
let audioChunks = [];
let isContinuous = false;
let isManualRecording = false;
let isSpeaking = false;
let silenceTimer = null;
let vadLoopId = null;
let manualAnimLoopId = null;
let lastActivityTime = 0;

btnSaveKey.addEventListener("click", () => {
  const key = apiKeyInput.value.trim();
  if (!key) return alert("يرجى إدخال مفتاح API صحيح.");
  localStorage.setItem("gemini_api_key", key);
  alert("تم حفظ المفتاح محلياً في متصفحك بنجاح.");
});

btnClearAll.addEventListener("click", () => {
  if (reminders.length === 0) return;
  if (!confirm("هل أنت متأكد من مسح جميع التذكيرات؟")) return;
  reminders = [];
  editingId = null;
  alarmPanelId = null;
  saveAndRender();
});

if ("Notification" in window && Notification.permission === "default") {
  Notification.requestPermission();
}

btnContinuous.addEventListener("click", async () => {
  if (!getApiKey()) return;
  if (isManualRecording) stopManualRecording(false);
  if (isContinuous) {
    stopContinuous("تم إيقاف الاستماع المستمر.");
  } else {
    await startContinuous();
  }
});

btnManual.addEventListener("click", async () => {
  if (!getApiKey()) return;
  if (isContinuous) stopContinuous("تم التبديل للتسجيل اليدوي.");

  if (!isManualRecording) {
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      startRecorder(mediaStream);

      audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const source = audioContext.createMediaStreamSource(mediaStream);
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      isManualRecording = true;
      btnManual.textContent = "⏹️ إيقاف وتحليل الصوت";
      btnManual.classList.add("active");
      setWaveActive(true);
      setStatus("جاري الاستماع...", "تحدث الآن ثم اضغط إيقاف", true);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      function animateManualWave() {
        if (!isManualRecording) return;
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
        const avg = sum / dataArray.length;
        volumeBar.style.width = Math.min(100, avg * 2) + "%";
        updateWaveBarsFromFrequency(dataArray, avg);
        manualAnimLoopId = requestAnimationFrame(animateManualWave);
      }
      animateManualWave();
    } catch (e) {
      alert("تعذر الوصول للميكروفون: " + e.message);
    }
  } else {
    stopManualRecording(true);
  }
});

function stopManualRecording(shouldProcess = true) {
  isManualRecording = false;
  cancelAnimationFrame(manualAnimLoopId);
  btnManual.textContent = "تسجيل يدوي (ضغطة)";
  btnManual.classList.remove("active");
  setWaveActive(false);

  if (shouldProcess) {
    stopRecorderAndProcess();
  } else if (mediaRecorder && mediaRecorder.state !== "inactive") {
    try { mediaRecorder.stop(); } catch (_) {}
  }

  if (mediaStream) {
    mediaStream.getTracks().forEach(t => t.stop());
    mediaStream = null;
  }
  if (audioContext) {
    try { audioContext.close(); } catch (_) {}
    audioContext = null;
  }
}

async function startContinuous() {
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioContext.createMediaStreamSource(mediaStream);
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);

    isContinuous = true;
    isSpeaking = false;
    lastActivityTime = Date.now();
    btnContinuous.textContent = "⏹️ إيقاف الاستماع المستمر";
    btnContinuous.classList.add("active");
    setWaveActive(true);
    setStatus("الاستماع نشط", "تحدث الآن... (سيتوقف تلقائياً إذا لم يُسمع صوت لأكثر من 3 ثوانٍ)", true);

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    const SPEECH_THRESHOLD = 18;
    const SILENCE_MS = 1500;
    const NO_VOICE_TIMEOUT_MS = 3000;

    function detectVoice() {
      if (!isContinuous) return;
      analyser.getByteFrequencyData(dataArray);
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
      const avg = sum / dataArray.length;
      volumeBar.style.width = Math.min(100, avg * 2) + "%";
      updateWaveBarsFromFrequency(dataArray, avg);

      const now = Date.now();

      if (avg > SPEECH_THRESHOLD) {
        lastActivityTime = now;
        if (!isSpeaking) {
          isSpeaking = true;
          startRecorder(mediaStream);
          setStatus("جاري التقاط كلامك...", "استمر في الحديث...", true);
        }
        clearTimeout(silenceTimer);
        silenceTimer = setTimeout(() => {
          if (isSpeaking) {
            isSpeaking = false;
            stopRecorderAndProcess();
            if (isContinuous) {
              setStatus("الاستماع نشط", "جاري تحليل التذكير...", true);
            }
          }
        }, SILENCE_MS);
      } else if (!isSpeaking && (now - lastActivityTime) > NO_VOICE_TIMEOUT_MS) {
        stopContinuous("تم إيقاف الاستماع المستمر تلقائياً لعدم استشعار أي صوت لأكثر من 3 ثوانٍ.");
        return;
      }

      vadLoopId = requestAnimationFrame(detectVoice);
    }
    detectVoice();
  } catch (e) {
    alert("تعذر تشغيل الميكروفون: " + e.message);
  }
}

function stopContinuous(reasonText = "تم إيقاف الاستماع المستمر.") {
  isContinuous = false;
  isSpeaking = false;
  clearTimeout(silenceTimer);
  cancelAnimationFrame(vadLoopId);
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    try { mediaRecorder.stop(); } catch (_) {}
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach(t => t.stop());
    mediaStream = null;
  }
  if (audioContext) {
    try { audioContext.close(); } catch (_) {}
    audioContext = null;
  }
  setWaveActive(false);
  btnContinuous.textContent = "🎙️ تفعيل الاستماع المستمر";
  btnContinuous.classList.remove("active");
  setStatus("متوقف", reasonText, false);
}

function startRecorder(stream) {
  audioChunks = [];
  const preferredTypes = ["audio/webm", "audio/mp4", "audio/ogg"];
  const supportedType = preferredTypes.find(t => MediaRecorder.isTypeSupported(t));
  mediaRecorder = supportedType
    ? new MediaRecorder(stream, { mimeType: supportedType })
    : new MediaRecorder(stream);

  mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) audioChunks.push(e.data);
  };
  mediaRecorder.start();
}

function stopRecorderAndProcess() {
  if (!mediaRecorder || mediaRecorder.state === "inactive") return;
  mediaRecorder.onstop = async () => {
    const mimeType = mediaRecorder.mimeType || "audio/webm";
    const blob = new Blob(audioChunks, { type: mimeType });
    if (blob.size < 500) {
      setStatus(isContinuous ? "الاستماع نشط" : "جاهز", "التسجيل قصير جداً أو فارغ، حاول مرة أخرى.", isContinuous);
      return;
    }
    await sendToGemini(blob, mimeType);
  };
  mediaRecorder.stop();
}

async function sendToGemini(audioBlob, mimeType) {
  const apiKey = getApiKey();
  if (!apiKey) return;

  setStatus("جاري الفهم...", "يتم تحليل الصوت عبر Gemini 3.5 Flash Lite...", false);
  const base64Audio = await blobToBase64(audioBlob);

  const now = new Date();
  const pad = n => String(n).padStart(2, "0");
  const isoDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const arabicDay = now.toLocaleDateString("ar-EG", { weekday: "long" });

  const prompt = `أنت مساعد ذكي متخصص في فهم اللهجة المصرية والعربية واستخراج التذكيرات بدقة.
التاريخ والوقت الحالي هو: ${isoDate} (${arabicDay}).
استمع للصوت وأعد النتيجة بصيغة JSON فقط بهذا الهيكل الدقيق:
{
  "is_reminder": true,
  "transcript": "النص المنطوق كاملاً كما سمعته بالضبط بدون اختصار",
  "title": "عنوان التذكير مختصر وواضح",
  "year": ${now.getFullYear()},
  "month": ${now.getMonth() + 1},
  "day": ${now.getDate()},
  "hour": ${now.getHours()},
  "minute": ${now.getMinutes()}
}
قواعد مهمة:
- اكتب في حقل transcript الجملة كاملة كما نطقها المستخدم دون حذف أو اختصار.
- أي جملة يطلب فيها المستخدم تذكيراً أو يذكر مهمة أو موعداً (حتى لو كانت قصيرة جداً أو بدون وقت محدد) اجعل is_reminder يساوي true.
- استخدم نظام 24 ساعة في حقل hour (مثلاً 5 العصر = 17).
- إذا لم يذكر المستخدم وقتاً محدداً، افترض الوقت بعد ساعة واحدة من الوقت الحالي.
- إذا لم تسمع أي كلام واضح (صمت أو ضوضاء فقط)، اجعل is_reminder يساوي false واكتب في transcript "لا يوجد صوت واضح".`;

  const body = {
    contents: [{
      parts: [
        { inline_data: { mime_type: mimeType.split(";")[0], data: base64Audio } },
        { text: prompt }
      ]
    }],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.1
    }
  };

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.error?.message || `HTTP ${res.status}`);
    }

    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error("لم يصل رد نصي من النموذج");

    const cleanText = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const data = JSON.parse(cleanText);

    showLatestTranscript(data.transcript || "");

    if (data.is_reminder) {
      data.id = Date.now();
      data.triggered = false;
      data.sound = selectedAlarmSound;
      reminders.unshift(data);
      saveAndRender();
      setStatus("تمت الإضافة", `تم التعرف على: ${data.title}`, isContinuous);
    } else {
      setStatus(
        isContinuous ? "الاستماع نشط" : "جاهز",
        "لم يتم التعرف على تذكير في الكلام.",
        isContinuous
      );
    }
  } catch (err) {
    setStatus("خطأ", "حدث خطأ أثناء الاتصال: " + err.message, false);
  }
}

// روابط فتح منبه سامسونج (Samsung Clock) وفتح المنبه العام في أندرويد
function buildSamsungAlarmIntent(r) {
  const hour = Number(r.hour) || 0;
  const minute = Number(r.minute) || 0;
  const msg = encodeURIComponent(r.title || "تذكير");
  return (
    `intent:#Intent;` +
    `action=android.intent.action.SET_ALARM;` +
    `package=com.sec.android.app.clockpackage;` +
    `i.android.intent.extra.alarm.HOUR=${hour};` +
    `i.android.intent.extra.alarm.MINUTES=${minute};` +
    `S.android.intent.extra.alarm.MESSAGE=${msg};` +
    `end`
  );
}

function buildSamsungClockAppIntent() {
  return (
    `intent:#Intent;` +
    `package=com.sec.android.app.clockpackage;` +
    `action=android.intent.action.MAIN;` +
    `category=android.intent.category.LAUNCHER;` +
    `end`
  );
}

function buildAndroidAlarmIntent(r) {
  const hour = Number(r.hour) || 0;
  const minute = Number(r.minute) || 0;
  const msg = encodeURIComponent(r.title || "تذكير");
  return (
    `intent:#Intent;` +
    `action=android.intent.action.SET_ALARM;` +
    `i.android.intent.extra.alarm.HOUR=${hour};` +
    `i.android.intent.extra.alarm.MINUTES=${minute};` +
    `S.android.intent.extra.alarm.MESSAGE=${msg};` +
    `end`
  );
}

function triggerIntentLink(url) {
  const a = document.createElement("a");
  a.href = url;
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// عند الضغط على الزر الرئيسي: فتح تطبيق منبه سامسونج مباشرة وإظهار خيارات سريعة
window.openAlarmApp = function(id) {
  const r = reminders.find(x => x.id === id);
  if (!r) return;

  alarmPanelId = (alarmPanelId === id) ? null : id;
  saveAndRender();

  if (alarmPanelId === id && /Android/i.test(navigator.userAgent)) {
    triggerIntentLink(buildSamsungAlarmIntent(r));
  }
};

window.launchSamsungClockOnly = function() {
  triggerIntentLink(buildSamsungClockAppIntent());
};

window.triggerTestAlarm = function(id) {
  const r = reminders.find(x => x.id === id);
  if (!r) return;
  const soundKey = r.sound || selectedAlarmSound;
  playAlarmSound(soundKey);
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification("⏰ تذكير الآن!", { body: r.title });
  } else {
    alert("⏰ تذكير الآن: " + r.title);
  }
};

window.copyAlarmDetails = function(id) {
  const r = reminders.find(x => x.id === id);
  if (!r) return;
  const pad = n => String(n).padStart(2, "0");
  const text = `${r.title} - ${pad(r.hour)}:${pad(r.minute)} (${pad(r.day)}/${pad(r.month)}/${r.year})`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => alert("تم نسخ بيانات المنبه: " + text));
  } else {
    prompt("انسخ بيانات المنبه:", text);
  }
};

window.startEditReminder = function(id) {
  editingId = id;
  saveAndRender();
};

window.cancelEditReminder = function() {
  editingId = null;
  saveAndRender();
};

window.saveEditReminder = function(id) {
  const r = reminders.find(x => x.id === id);
  if (!r) return;

  const newTitle = document.getElementById(`edit-title-${id}`)?.value.trim();
  const newDate = document.getElementById(`edit-date-${id}`)?.value;
  const newTime = document.getElementById(`edit-time-${id}`)?.value;
  const newSound = document.getElementById(`edit-sound-${id}`)?.value || selectedAlarmSound;
  const newTranscript = document.getElementById(`edit-transcript-${id}`)?.value.trim();

  if (!newTitle) {
    alert("يرجى إدخال عنوان للتذكير.");
    return;
  }
  if (!newDate || !newTime) {
    alert("يرجى تحديد التاريخ والوقت بشكل صحيح.");
    return;
  }

  const confirmed = confirm(`هل أنت متأكد من حفظ التعديلات على التذكير "${newTitle}"؟`);
  if (!confirmed) return;

  const [year, month, day] = newDate.split("-").map(Number);
  const [hour, minute] = newTime.split(":").map(Number);

  r.title = newTitle;
  r.year = year;
  r.month = month;
  r.day = day;
  r.hour = hour;
  r.minute = minute;
  r.sound = newSound;
  r.transcript = newTranscript || "";
  r.triggered = false;

  editingId = null;
  saveAndRender();
};

window.deleteReminder = function(id) {
  const r = reminders.find(x => x.id === id);
  if (!r) return;

  const confirmed = confirm(`هل أنت متأكد من حذف التذكير "${r.title}"؟`);
  if (!confirmed) return;

  reminders = reminders.filter(x => x.id !== id);
  if (editingId === id) editingId = null;
  if (alarmPanelId === id) alarmPanelId = null;
  saveAndRender();
};

function saveAndRender() {
  localStorage.setItem("voice_reminders", JSON.stringify(reminders));
  if (reminders.length === 0) {
    remindersList.innerHTML = '<p class="empty-msg">لا توجد تذكيرات بعد.</p>';
    return;
  }

  remindersList.innerHTML = reminders.map(r => {
    const pad = n => String(n).padStart(2, "0");
    const timeLabel = `${pad(r.day)}/${pad(r.month)} - ${pad(r.hour)}:${pad(r.minute)}`;
    const gcalUrl = buildGoogleCalendarUrl(r);
    const isEditing = editingId === r.id;
    const isAlarmOpen = alarmPanelId === r.id;

    const rSound = ALARM_SOUNDS[r.sound] ? r.sound : selectedAlarmSound;
    const soundLabel = ALARM_SOUNDS[rSound]?.label || ALARM_SOUNDS.classic.label;

    const dateVal = `${r.year}-${pad(r.month)}-${pad(r.day)}`;
    const timeVal = `${pad(r.hour)}:${pad(r.minute)}`;
    const samsungIntentHref = buildSamsungAlarmIntent(r);
    const genericIntentHref = buildAndroidAlarmIntent(r);

    const soundSelectOptionsHtml = Object.entries(ALARM_SOUNDS)
      .map(([key, cfg]) => `<option value="${key}" ${key === rSound ? "selected" : ""}>${cfg.label}</option>`)
      .join("");

    const alarmPanelHtml = isAlarmOpen ? `
      <div class="alarm-helper-box">
        <div><strong>⏰ منبه سامسونج للساعة ${pad(r.hour)}:${pad(r.minute)} — ${escapeHtml(r.title)}</strong></div>
        <div>الصوت المحدد: <strong>${escapeHtml(soundLabel)}</strong></div>
        <div class="alarm-helper-actions">
          <a class="alarm-intent-link samsung" href="${samsungIntentHref}">📱 ضبط في منبه سامسونج</a>
          <button type="button" class="action-link" onclick="launchSamsungClockOnly()">🕰️ فتح تطبيق ساعة سامسونج</button>
          <a class="alarm-intent-link" href="${genericIntentHref}">⏰ منبه أندرويد عام</a>
          <button type="button" class="action-link" onclick="triggerTestAlarm(${r.id})">🔊 تجربة الصوت الآن</button>
          <button type="button" class="action-link" onclick="downloadIcs(${r.id})">⬇️ ملف (.ics)</button>
          <button type="button" class="action-link" onclick="copyAlarmDetails(${r.id})">📋 نسخ الوقت</button>
        </div>
      </div>
    ` : "";

    const editFormHtml = isEditing ? `
      <div class="edit-form">
        <div class="edit-field">
          <label for="edit-title-${r.id}">عنوان التذكير</label>
          <input type="text" id="edit-title-${r.id}" value="${escapeHtml(r.title)}" />
        </div>
        <div class="edit-row">
          <div class="edit-field">
            <label for="edit-date-${r.id}">التاريخ</label>
            <input type="date" id="edit-date-${r.id}" value="${dateVal}" />
          </div>
          <div class="edit-field">
            <label for="edit-time-${r.id}">الوقت</label>
            <input type="time" id="edit-time-${r.id}" value="${timeVal}" />
          </div>
        </div>
        <div class="edit-field">
          <label for="edit-sound-${r.id}">صوت المنبه لهذا التذكير</label>
          <select id="edit-sound-${r.id}">${soundSelectOptionsHtml}</select>
        </div>
        <div class="edit-field">
          <label for="edit-transcript-${r.id}">النص الكامل المستخلص من الصوت</label>
          <textarea id="edit-transcript-${r.id}" rows="3">${escapeHtml(r.transcript || "")}</textarea>
        </div>
        <div class="edit-actions">
          <button type="button" class="btn-save-edit" onclick="saveEditReminder(${r.id})">💾 حفظ التعديلات</button>
          <button type="button" class="btn-cancel-edit" onclick="cancelEditReminder()">إلغاء</button>
        </div>
      </div>
    ` : "";

    return `
      <div class="reminder-item">
        <div class="reminder-top">
          <span class="reminder-title">${escapeHtml(r.title)}</span>
          <span class="reminder-time">${timeLabel}</span>
        </div>
        <div class="reminder-transcript">${escapeHtml(r.transcript || "لا يوجد نص مستخلص")}</div>
        <div class="reminder-actions">
          <button type="button" class="action-link alarm-btn" onclick="openAlarmApp(${r.id})">⏰ منبه سامسونج</button>
          <a class="action-link gcal" href="${gcalUrl}" target="_blank">📅 تقويم جوجل</a>
          <button type="button" class="action-link" onclick="downloadIcs(${r.id})">⬇️ ملف (.ics)</button>
          <button type="button" class="action-link edit-btn" onclick="startEditReminder(${r.id})">✏️ تعديل</button>
          <button type="button" class="action-link delete-btn" onclick="deleteReminder(${r.id})">🗑️ حذف</button>
        </div>
        ${alarmPanelHtml}
        ${editFormHtml}
      </div>
    `;
  }).join("");
}

function buildGoogleCalendarUrl(r) {
  const pad = n => String(n).padStart(2, "0");
  const start = `${r.year}${pad(r.month)}${pad(r.day)}T${pad(r.hour)}${pad(r.minute)}00`;
  const endDate = new Date(r.year, r.month - 1, r.day, r.hour + 1, r.minute);
  const end = `${endDate.getFullYear()}${pad(endDate.getMonth() + 1)}${pad(endDate.getDate())}T${pad(endDate.getHours())}${pad(endDate.getMinutes())}00`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: r.title,
    dates: `${start}/${end}`,
    details: `تم الإنشاء صوتياً: ${r.transcript || ""}`
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

window.downloadIcs = function(id) {
  const r = reminders.find(x => x.id === id);
  if (!r) return;
  const pad = n => String(n).padStart(2, "0");
  const dtStart = `${r.year}${pad(r.month)}${pad(r.day)}T${pad(r.hour)}${pad(r.minute)}00`;
  const endDate = new Date(r.year, r.month - 1, r.day, r.hour + 1, r.minute);
  const dtEnd = `${endDate.getFullYear()}${pad(endDate.getMonth() + 1)}${pad(endDate.getDate())}T${pad(endDate.getHours())}${pad(endDate.getMinutes())}00`;

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${r.title}`,
    `DESCRIPTION:${r.transcript || ""}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT0M",
    "ACTION:DISPLAY",
    `DESCRIPTION:تذكير: ${r.title}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `reminder-${r.id}.ics`;
  a.click();
};

setInterval(() => {
  const now = new Date();
  let changed = false;
  reminders.forEach(r => {
    if (r.triggered) return;
    const target = new Date(r.year, r.month - 1, r.day, r.hour, r.minute);
    if (now >= target && now - target < 60000) {
      r.triggered = true;
      changed = true;
      playAlarmSound(r.sound || selectedAlarmSound);
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("⏰ تذكير الآن!", { body: r.title });
      } else {
        alert("⏰ تذكير الآن: " + r.title);
      }
    }
  });
  if (changed) localStorage.setItem("voice_reminders", JSON.stringify(reminders));
}, 15000);

function playAlarmSound(soundKey = selectedAlarmSound) {
  try {
    const cfg = ALARM_SOUNDS[soundKey] || ALARM_SOUNDS.classic;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    let offset = ctx.currentTime;

    cfg.pattern.forEach(note => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = note.type;
      osc.frequency.setValueAtTime(note.freq, offset);

      gain.gain.setValueAtTime(0.001, offset);
      gain.gain.exponentialRampToValueAtTime(0.25, offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, offset + note.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(offset);
      osc.stop(offset + note.dur + 0.02);
      offset += note.dur + note.gap;
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, Math.ceil((offset - ctx.currentTime + 0.2) * 1000));
  } catch (_) {}
}

function getApiKey() {
  const key = localStorage.getItem("gemini_api_key");
  if (!key) {
    alert("يرجى إدخال وحفظ مفتاح Gemini API أولاً.");
    return null;
  }
  return key;
}

function setStatus(badge, text, listening) {
  statusBadge.textContent = badge;
  statusText.textContent = text;
  statusBadge.classList.toggle("listening", listening);
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

saveAndRender();
