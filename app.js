const apiKeyInput = document.getElementById("apiKeyInput");
const btnSaveKey = document.getElementById("btnSaveKey");
const btnContinuous = document.getElementById("btnContinuous");
const btnManual = document.getElementById("btnManual");
const btnClearAll = document.getElementById("btnClearAll");
const statusBadge = document.getElementById("statusBadge");
const statusText = document.getElementById("statusText");
const volumeBar = document.getElementById("volumeBar");
const remindersList = document.getElementById("remindersList");

let reminders = JSON.parse(localStorage.getItem("voice_reminders") || "[]");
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

// حفظ مفتاح API
btnSaveKey.addEventListener("click", () => {
  const key = apiKeyInput.value.trim();
  if (!key) return alert("يرجى إدخال مفتاح API صحيح.");
  localStorage.setItem("gemini_api_key", key);
  alert("تم حفظ المفتاح محلياً في متصفحك بنجاح.");
});

// مسح التذكيرات
btnClearAll.addEventListener("click", () => {
  reminders = [];
  saveAndRender();
});

// طلب إذن الإشعارات للمنبه داخل المتصفح
if ("Notification" in window && Notification.permission === "default") {
  Notification.requestPermission();
}

// 1. الاستماع المستمر (VAD)
btnContinuous.addEventListener("click", async () => {
  if (!getApiKey()) return;
  if (isContinuous) {
    stopContinuous();
  } else {
    await startContinuous();
  }
});

// 2. التسجيل اليدوي
btnManual.addEventListener("click", async () => {
  if (!getApiKey()) return;
  if (isContinuous) stopContinuous();

  if (!isManualRecording) {
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      startRecorder(mediaStream);
      isManualRecording = true;
      btnManual.textContent = "⏹️ إيقاف وتحليل الصوت";
      btnManual.classList.add("active");
      setStatus("جاري التسجيل...", "تحدث الآن ثم اضغط إيقاف", true);
    } catch (e) {
      alert("تعذر الوصول للميكروفون: " + e.message);
    }
  } else {
    isManualRecording = false;
    btnManual.textContent = "تسجيل يدوي (ضغطة)";
    btnManual.classList.remove("active");
    stopRecorderAndProcess();
    if (mediaStream) mediaStream.getTracks().forEach(t => t.stop());
  }
});

async function startContinuous() {
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioContext.createMediaStreamSource(mediaStream);
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);

    isContinuous = true;
    btnContinuous.textContent = "⏹️ إيقاف الاستماع المستمر";
    btnContinuous.classList.add("active");
    setStatus("الاستماع نشط", "تحدث في أي وقت وسألتقط التذكير تلقائياً...", true);

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    const SPEECH_THRESHOLD = 22; // حساسية الصوت
    const SILENCE_MS = 1500;

    function detectVoice() {
      if (!isContinuous) return;
      analyser.getByteFrequencyData(dataArray);
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
      const avg = sum / dataArray.length;
      volumeBar.style.width = Math.min(100, avg * 2) + "%";

      if (avg > SPEECH_THRESHOLD) {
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
            setStatus("الاستماع نشط", "جاري تحليل التذكير...", true);
          }
        }, SILENCE_MS);
      }
      vadLoopId = requestAnimationFrame(detectVoice);
    }
    detectVoice();
  } catch (e) {
    alert("تعذر تشغيل الميكروفون: " + e.message);
  }
}

function stopContinuous() {
  isContinuous = false;
  isSpeaking = false;
  clearTimeout(silenceTimer);
  cancelAnimationFrame(vadLoopId);
  if (mediaRecorder && mediaRecorder.state !== "inactive") mediaRecorder.stop();
  if (mediaStream) mediaStream.getTracks().forEach(t => t.stop());
  if (audioContext) audioContext.close();
  volumeBar.style.width = "0%";
  btnContinuous.textContent = "🎙️ تفعيل الاستماع المستمر";
  btnContinuous.classList.remove("active");
  setStatus("متوقف", "تم إيقاف الاستماع المستمر.", false);
}

function startRecorder(stream) {
  audioChunks = [];
  const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
  mediaRecorder = new MediaRecorder(stream, { mimeType });
  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) audioChunks.push(e.data);
  };
  mediaRecorder.start();
}

function stopRecorderAndProcess() {
  if (!mediaRecorder || mediaRecorder.state === "inactive") return;
  mediaRecorder.onstop = async () => {
    const blob = new Blob(audioChunks, { type: mediaRecorder.mimeType });
    if (blob.size < 2000) return; // تجاهل الضوضاء القصيرة
    await sendToGemini(blob, mediaRecorder.mimeType);
  };
  mediaRecorder.stop();
}

async function sendToGemini(audioBlob, mimeType) {
  const apiKey = getApiKey();
  if (!apiKey) return;

  setStatus("جاري الفهم...", "يتم تحليل الصوت عبر Gemini Flash...", false);
  const base64Audio = await blobToBase64(audioBlob);
  const nowStr = new Date().toLocaleString("ar-EG", { dateStyle: "full", timeStyle: "short" });

  const prompt = `أنت مساعد ذكي متخصص في فهم اللهجة المصرية واستخراج التذكيرات بدقة.
التاريخ والوقت الحالي هو: ${nowStr}.
استمع للصوت واستخرج التذكير وأعد النتيجة بصيغة JSON فقط بهذا الهيكل الدقيق:
{
  "is_reminder": true,
  "transcript": "النص المنطوق",
  "title": "عنوان التذكير مختصر",
  "year": 2026,
  "month": 12,
  "day": 10,
  "hour": 14,
  "minute": 30
}
ملاحظات:
- استخدم نظام 24 ساعة في hour.
- إذا لم يكن الكلام تذكيراً اجعل is_reminder يساوي false.`;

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
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error(json?.error?.message || "لم يصل رد من Gemini");

    const data = JSON.parse(text);
    if (data.is_reminder) {
      data.id = Date.now();
      data.triggered = false;
      reminders.unshift(data);
      saveAndRender();
      setStatus("تمت الإضافة", `تم التعرف على: ${data.title}`, isContinuous);
    } else {
      setStatus(isContinuous ? "الاستماع نشط" : "جاهز", "لم يتم التعرف على تذكير في الكلام.", isContinuous);
    }
  } catch (err) {
    setStatus("خطأ", "حدث خطأ أثناء الاتصال: " + err.message, false);
  }
}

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
    return `
      <div class="reminder-item">
        <div class="reminder-top">
          <span class="reminder-title">${escapeHtml(r.title)}</span>
          <span class="reminder-time">${timeLabel}</span>
        </div>
        <p class="reminder-transcript">"${escapeHtml(r.transcript || "")}"</p>
        <div class="reminder-actions">
          <a class="action-link gcal" href="${gcalUrl}" target="_blank">📅 إضافة لتقويم جوجل</a>
          <button class="action-link" onclick="downloadIcs(${r.id})">⬇️ تحميل ملف تقويم (.ics)</button>
        </div>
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
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `reminder-${r.id}.ics`;
  a.click();
};

// فحص المنبهات داخل المتصفح كل 15 ثانية
setInterval(() => {
  const now = new Date();
  let changed = false;
  reminders.forEach(r => {
    if (r.triggered) return;
    const target = new Date(r.year, r.month - 1, r.day, r.hour, r.minute);
    if (now >= target && now - target < 60000) {
      r.triggered = true;
      changed = true;
      playAlarmBeep();
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("⏰ تذكير الآن!", { body: r.title });
      } else {
        alert("⏰ تذكير الآن: " + r.title);
      }
    }
  });
  if (changed) localStorage.setItem("voice_reminders", JSON.stringify(reminders));
}, 15000);

function playAlarmBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 1.2);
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
  return str.replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

saveAndRender();
