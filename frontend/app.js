const API_BASE = "http://127.0.0.1:5000";
const ALERT_COOLDOWN_MS = 4200;
const FATIGUE_ALERT_THRESHOLD = 35;
const TTS_LANGUAGE_CODES = { "en-IN": "en", "ta-IN": "ta", "ml-IN": "ml", "te-IN": "te", "hi-IN": "hi" };
const GUIDE_POSES = {
	squat: {
		head: [100, 25], left_shoulder: [79, 58], right_shoulder: [121, 58],
		left_hip: [84, 111], right_hip: [116, 111], left_knee: [68, 148], right_knee: [132, 148],
		left_ankle: [76, 207], right_ankle: [124, 207], left_elbow: [63, 76], right_elbow: [137, 76], left_hand: [61, 93], right_hand: [139, 93],
		left_toe: [52, 214], right_toe: [148, 214],
	},
	landing: {
		head: [100, 23], left_shoulder: [78, 54], right_shoulder: [122, 54],
		left_hip: [87, 110], right_hip: [113, 110], left_knee: [70, 160], right_knee: [130, 160],
		left_ankle: [76, 207], right_ankle: [124, 207], left_elbow: [59, 66], right_elbow: [141, 66], left_hand: [45, 80], right_hand: [155, 80],
		left_toe: [50, 214], right_toe: [150, 214],
	},
};
const GUIDE_FIXES = {
	KNEES: ["Gently press both knees outward and keep them over the mid-foot.", "Keep your feet planted and follow the same knee line as you rise."],
	LOWER_BACK_TORSO: ["Brace your core before lowering and keep your chest lifted.", "Keep your spine neutral; avoid folding forward as you stand."],
	HIP_SHIFT: ["Keep both hips level and share your weight evenly.", "Press through both feet with equal control."],
	SHOULDERS: ["Level your shoulders and keep your spine tall.", "Brace your core to keep your upper body steady."],
	FATIGUE_DRIFT: ["Slow the next rep and brace before you move.", "Take a short rest if your alignment continues to drift."],
	HIPS: ["Sit your hips back and lower with control.", "Keep your weight balanced through the whole foot."],
	NONE: ["Keep your chest tall and your core braced.", "Track both knees over the center of your feet."],
};
const FITNESS_GOALS = {
	general: {
		label: "GENERAL FITNESS",
		duration: "Aim for about 30 minutes of moderate movement on most days.",
		volume: "A flexible weekly target is 150-300 minutes of moderate aerobic activity, plus strength work at least 2 days a week.",
	},
	strength: {
		label: "STRENGTH & FORM",
		duration: "Plan 20-40 minute strength sessions on 2-3 days each week.",
		volume: "Add easy walks, cycling, or other cardio through the week; build toward 150 minutes of moderate aerobic movement when it suits you.",
	},
	mobility: {
		label: "MOBILITY & RECOVERY",
		duration: "Try 10-20 minutes of comfortable mobility on lighter or recovery days.",
		volume: "Gentle walks count too. Keep some easy movement in the week and allow demanding muscles time to recover.",
	},
};
const LANGUAGE_COPY = {
	"en-IN": { high: "High risk", moderate: "Form check", fatigue: "Fatigue building", pose: "Pose not clear", test: "VeloForm voice test. English selected.", speaking: "Speaking test phrase", unavailable: "Speech synthesis is unavailable in this browser." },
	"ta-IN": { high: "அதிக ஆபத்து", moderate: "உடல் நிலையைச் சரிபார்க்கவும்", fatigue: "சோர்வு அதிகரிக்கிறது", pose: "உடல் நிலை தெளிவாக இல்லை", test: "இது வீலோஃபார்ம் குரல் சோதனை. தமிழ் தேர்ந்தெடுக்கப்பட்டுள்ளது.", speaking: "குரல் சோதனை ஒலிக்கிறது", unavailable: "இந்த உலாவியில் குரல் வசதி இல்லை." },
	"ml-IN": { high: "ഉയർന്ന അപകടസാധ്യത", moderate: "നില പരിശോധിക്കുക", fatigue: "ക്ഷീണം കൂടുന്നു", pose: "ശരീരനില വ്യക്തമല്ല", test: "ഇത് വീലോഫോം ശബ്ദ പരിശോധനയാണ്. മലയാളം തിരഞ്ഞെടുത്തു.", speaking: "ശബ്ദ പരിശോധന കേൾക്കുന്നു", unavailable: "ഈ ബ്രൗസറിൽ ശബ്ദ സൗകര്യമില്ല." },
	"te-IN": { high: "ప్రమాదం ఎక్కువ", moderate: "భంగిమను చూడండి", fatigue: "అలసట పెరుగుతోంది", pose: "భంగిమ స్పష్టంగా లేదు", test: "ఇది వీలోఫార్మ్ వాయిస్ పరీక్ష. తెలుగు ఎంచుకున్నారు.", speaking: "వాయిస్ పరీక్ష వినిపిస్తోంది", unavailable: "ఈ బ్రౌజర్‌లో వాయిస్ సౌకర్యం లేదు." },
	"hi-IN": { high: "जोखिम अधिक", moderate: "मुद्रा जाँचें", fatigue: "थकान बढ़ रही है", pose: "मुद्रा साफ़ नहीं दिख रही", test: "यह वेलोफॉर्म की आवाज़ जाँच है। हिंदी चुनी गई है।", speaking: "आवाज़ की जाँच चल रही है", unavailable: "इस ब्राउज़र में आवाज़ की सुविधा उपलब्ध नहीं है." },
};
const video = document.querySelector("#video");
const photoPreview = document.querySelector("#photo-preview");
const canvas = document.createElement("canvas");
const context = canvas.getContext("2d", { willReadFrequently: false });
const poseOverlay = document.querySelector("#pose-overlay");
const elements = {
	cameraButton: document.querySelector("#camera-button"),
	stopButton: document.querySelector("#stop-button"),
	reanalyzePhoto: document.querySelector("#reanalyze-photo"),
	uploadPhoto: document.querySelector("#photo-upload"),
	upload: document.querySelector("#video-upload"),
	reset: document.querySelector("#reset-button"),
	placeholder: document.querySelector("#video-placeholder"),
	capture: document.querySelector("#capture-state"),
	feedTag: document.querySelector("#feed-tag"),
	hint: document.querySelector("#source-hint"),
	connectionDot: document.querySelector("#connection-dot"),
	connectionLabel: document.querySelector("#connection-label"),
	riskBadge: document.querySelector("#risk-badge"),
	riskLabel: document.querySelector("#risk-label"),
	riskScore: document.querySelector("#risk-score"),
	riskFill: document.querySelector("#risk-fill"),
	reps: document.querySelector("#rep-count"),
	fatigue: document.querySelector("#fatigue-value"),
	fatigueFill: document.querySelector("#fatigue-fill"),
	fatigueTrack: document.querySelector("#fatigue-track"),
	fatigueCaption: document.querySelector("#fatigue-caption"),
	feedback: document.querySelector("#feedback-text"),
	language: document.querySelector("#language-select"),
	voiceToggle: document.querySelector("#voice-toggle"),
	voiceState: document.querySelector("#voice-state"),
	testVoice: document.querySelector("#test-voice"),
	voiceStatus: document.querySelector("#voice-status"),
	toast: document.querySelector("#alert-toast"),
	toastTitle: document.querySelector("#alert-title"),
	toastMessage: document.querySelector("#alert-message"),
	toastDismiss: document.querySelector("#alert-dismiss"),
	videoStage: document.querySelector("#video-stage"),
	inputScreen: document.querySelector("#input-screen"),
	analysisScreen: document.querySelector("#analysis-screen"),
	inputTab: document.querySelector("#input-tab"),
	analysisTab: document.querySelector("#analysis-tab"),
	inputPreviewSlot: document.querySelector("#input-preview-slot"),
	analysisPreviewSlot: document.querySelector("#analysis-preview-slot"),
	analysisSourceTag: document.querySelector("#analysis-source-tag"),
	changeSource: document.querySelector("#change-source"),
	goalOptions: document.querySelectorAll(".goal-option"),
	wellnessFocusLabel: document.querySelector("#wellness-focus-label"),
	wellnessDuration: document.querySelector("#wellness-duration"),
	wellnessVolume: document.querySelector("#wellness-volume"),
	problemCard: document.querySelector("#problem-card"),
	issueZone: document.querySelector("#issue-zone-tag"),
	issueTitle: document.querySelector("#issue-title"),
	consequence: document.querySelector("#consequence-text"),
	correctCue: document.querySelector("#correct-cue"),
	focusNote: document.querySelector("#focus-note"),
	referenceSkeleton: document.querySelector("#reference-skeleton"),
	referenceUrlForm: document.querySelector("#reference-url-form"),
	referenceUrl: document.querySelector("#reference-url"),
	referenceVideo: document.querySelector("#reference-video"),
	referenceYoutube: document.querySelector("#reference-youtube"),
	referenceVideoUpload: document.querySelector("#reference-video-upload"),
	referenceVideoPlaceholder: document.querySelector("#reference-video-placeholder"),
	referenceYoutubeFallback: document.querySelector("#reference-youtube-fallback"),
	referenceVideoStatus: document.querySelector("#reference-video-status"),
	referenceCard: document.querySelector("#reference-card"),
	referenceContent: document.querySelector("#reference-content"),
	guideToggle: document.querySelector("#guide-toggle"),
	guideToggleLabel: document.querySelector("#guide-toggle-label"),
	howToFixList: document.querySelector("#how-to-fix-list"),
	guideCaption: document.querySelector("#guide-caption"),
};

let stream = null;
let videoUrl = null;
let photoUrl = null;
let referenceVideoUrl = null;
let photoLoaded = false;
let active = false;
let busy = false;
let photoAnalysisBusy = false;
let sourceGeneration = 0;
let healthAvailable = false;
let lastResult = null;
let activeAlertSignature = null;
let lastSpokenSignature = null;
let lastSpokenAt = 0;
let queuedSpeech = null;
let cooldownTimer = null;
let toastTimer = null;
let overlayFrame = null;
let referenceMode = "squat";
let guideUserPreference = null;
let speechPlaybackGeneration = 0;
let browserStartTimer = null;
let fallbackAudio = null;
let fallbackAudioUrl = null;
let activeScreen = "input";

function selectedLanguage() {
	return elements.language.value;
}

function languageCopy() {
	return LANGUAGE_COPY[selectedLanguage()] || LANGUAGE_COPY["en-IN"];
}

function feedbackFor(result, key = "feedback_i18n") {
	const translations = result[key] || {};
	return translations[selectedLanguage()] || translations["en-IN"] || result.feedback_1line || "Keep your movement controlled.";
}

function clearQueuedSpeech() {
	queuedSpeech = null;
	if (cooldownTimer) window.clearTimeout(cooldownTimer);
	cooldownTimer = null;
}

function clearAlert() {
	activeAlertSignature = null;
	elements.toast.hidden = true;
	if (toastTimer) window.clearTimeout(toastTimer);
	toastTimer = null;
	clearQueuedSpeech();
	lastSpokenSignature = null;
}

function selectedVoice(locale) {
	const voices = window.speechSynthesis?.getVoices?.() || [];
	const normalizedLocale = locale.toLowerCase();
	const language = normalizedLocale.split("-")[0];
	const exact = voices.filter((voice) => voice.lang.toLowerCase() === normalizedLocale);
	if (exact.length) return exact.find((voice) => voice.localService) || exact[0];
	const related = voices.filter((voice) => {
		const voiceLanguage = voice.lang.toLowerCase();
		return voiceLanguage === language || voiceLanguage.startsWith(`${language}-`);
	});
	return related.find((voice) => voice.localService) || related[0] || null;
}

function stopVoicePlayback() {
	if (browserStartTimer) window.clearTimeout(browserStartTimer);
	browserStartTimer = null;
	window.speechSynthesis?.cancel();
	if (fallbackAudio) {
		fallbackAudio.onended = null;
		fallbackAudio.onerror = null;
		fallbackAudio.pause();
		fallbackAudio.removeAttribute("src");
		fallbackAudio.load();
		fallbackAudio = null;
	}
	if (fallbackAudioUrl) {
		URL.revokeObjectURL(fallbackAudioUrl);
		fallbackAudioUrl = null;
	}
}

function speakInBrowser(text, locale, voice, generation) {
	return new Promise((resolve) => {
		let started = false;
		let boundarySeen = false;
		let settled = false;
		let completionTimer = null;
		let silenceTimer = null;
		let utterance;
		const finish = (success) => {
			if (settled) return;
			settled = true;
			if (browserStartTimer) window.clearTimeout(browserStartTimer);
			if (completionTimer) window.clearTimeout(completionTimer);
			if (silenceTimer) window.clearTimeout(silenceTimer);
			browserStartTimer = null;
			resolve(success);
		};
		try {
			utterance = new SpeechSynthesisUtterance(text);
			utterance.lang = locale;
			utterance.rate = 0.92;
			utterance.pitch = 1;
			utterance.voice = voice;
			utterance.onstart = () => {
				started = true;
				if (browserStartTimer) window.clearTimeout(browserStartTimer);
				browserStartTimer = null;
				elements.voiceStatus.textContent = `Browser voice · ${locale}`;
				console.info(`[VeloForm] Browser voice selected: ${voice.name} (${voice.lang})`);
				silenceTimer = window.setTimeout(() => {
					if (!boundarySeen) {
						window.speechSynthesis?.cancel();
						finish(false);
					}
				}, 2400);
				completionTimer = window.setTimeout(() => {
					window.speechSynthesis?.cancel();
					finish(false);
				}, 12000);
			};
			utterance.onboundary = () => { boundarySeen = true; };
			utterance.onend = () => finish(started && boundarySeen);
			utterance.onerror = () => finish(false);
			browserStartTimer = window.setTimeout(() => {
				if (!started) {
					window.speechSynthesis?.cancel();
					finish(false);
				}
			}, 1800);
			window.speechSynthesis.speak(utterance);
		} catch {
			finish(false);
		}
	});
}

async function speakWithServer(text, locale, generation) {
	const language = TTS_LANGUAGE_CODES[locale];
	if (!language || generation !== speechPlaybackGeneration || !elements.voiceToggle.checked) return false;
	elements.voiceStatus.textContent = `Server audio · ${locale}`;
	const response = await fetch(`${API_BASE}/api/tts`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ text, lang: language }),
		signal: AbortSignal.timeout(12000),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => ({}));
		throw new Error(error.error || `Server TTS returned ${response.status}.`);
	}
	const audioBlob = await response.blob();
	if (generation !== speechPlaybackGeneration || !elements.voiceToggle.checked) return false;
	fallbackAudioUrl = URL.createObjectURL(audioBlob);
	fallbackAudio = new Audio(fallbackAudioUrl);
	const audio = fallbackAudio;
	const audioUrl = fallbackAudioUrl;
	const releaseAudio = () => {
		if (fallbackAudio === audio) fallbackAudio = null;
		if (fallbackAudioUrl === audioUrl) fallbackAudioUrl = null;
		URL.revokeObjectURL(audioUrl);
		elements.voiceStatus.textContent = "";
	};
	audio.onended = releaseAudio;
	audio.onerror = () => {
		releaseAudio();
		elements.voiceStatus.textContent = "Audio playback unavailable";
		console.warn("[VeloForm] Server audio could not be played by this browser.");
	};
	console.info(`[VeloForm] Using server audio fallback: ${language}`);
	await audio.play();
	return true;
}

async function speakNow(text, locale, signature = null) {
	const generation = ++speechPlaybackGeneration;
	stopVoicePlayback();
	if (!elements.voiceToggle.checked) return;
	lastSpokenAt = Date.now();
	if (signature) lastSpokenSignature = signature;

	const voice = selectedVoice(locale);
	if (voice && window.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined") {
		const browserPlayed = await speakInBrowser(text, locale, voice, generation);
		if (generation !== speechPlaybackGeneration || browserPlayed) {
			if (browserPlayed && generation === speechPlaybackGeneration) {
				elements.voiceStatus.textContent = "";
			}
			return;
		}
		console.warn(`[VeloForm] Browser speech failed or did not start for ${locale}; trying server audio.`);
	}
	if (generation !== speechPlaybackGeneration || !elements.voiceToggle.checked) return;
	try {
		await speakWithServer(text, locale, generation);
	} catch (error) {
		if (generation !== speechPlaybackGeneration) return;
		elements.voiceStatus.textContent = "Voice unavailable; check server/network";
		console.warn("[VeloForm] Both browser and server speech paths failed.", error);
	}
}

function speakAlert(text, signature) {
	if (!elements.voiceToggle.checked) return;
	if (signature === lastSpokenSignature) return;
	const remaining = ALERT_COOLDOWN_MS - (Date.now() - lastSpokenAt);
	if (remaining > 0) {
		queuedSpeech = { text, locale: selectedLanguage(), signature };
		if (!cooldownTimer) {
			cooldownTimer = window.setTimeout(() => {
				cooldownTimer = null;
				const next = queuedSpeech;
				queuedSpeech = null;
				if (next && elements.voiceToggle.checked) speakNow(next.text, next.locale, next.signature);
			}, remaining);
		}
		return;
	}
	clearQueuedSpeech();
	speakNow(text, selectedLanguage(), signature);
}

function alertForResult(result) {
	const copy = languageCopy();
	if (!result.pose_detected) {
		return { kind: "pose", title: copy.pose, message: feedbackFor(result) };
	}
	if (Number(result.fatigue_drift) >= FATIGUE_ALERT_THRESHOLD) {
		return { kind: "fatigue", title: copy.fatigue, message: feedbackFor(result, "fatigue_feedback_i18n") };
	}
	if (result.risk_level === "HIGH RISK") {
		return { kind: "high", title: copy.high, message: feedbackFor(result) };
	}
	if (result.risk_level === "MODERATE" || ["knee", "torso", "depth", "hip_shift", "shoulder_drop"].includes(result.feedback_key)) {
		return { kind: "moderate", title: copy.moderate, message: feedbackFor(result) };
	}
	return null;
}

function updateAlert(result, announce = true) {
	const alert = alertForResult(result);
	if (!alert) {
		clearAlert();
		return;
	}
	const signature = `${alert.kind}:${result.risk_level}:${result.feedback_key}`;
	elements.toast.className = `alert-toast toast-${alert.kind}`;
	elements.toastTitle.textContent = alert.title;
	elements.toastMessage.textContent = alert.message;
	if (signature === activeAlertSignature) return;
	activeAlertSignature = signature;
	elements.toast.hidden = false;
	if (toastTimer) window.clearTimeout(toastTimer);
	toastTimer = window.setTimeout(() => { elements.toast.hidden = true; }, 6500);
	if (announce) speakAlert(alert.message, signature);
}

function updateIssuePanel(result) {
	const zone = result.issue_zone || "NONE";
	const poseDetected = Boolean(result.pose_detected);
	const className = zone === "NONE" ? (poseDetected && result.risk_level === "SAFE" ? "issue-safe" : "issue-none") : `issue-${zone.toLowerCase()}`;
	elements.problemCard.className = `problem-card ${className}`;
	elements.issueZone.className = "issue-zone-tag";
	if (zone === "FATIGUE_DRIFT") elements.issueZone.classList.add("issue-fatigue");
	else if (zone !== "NONE") elements.issueZone.classList.add("issue-alert");
	elements.issueZone.textContent = !poseDetected ? "POSE NEEDED" : zone === "NONE" ? "NO FOCAL ISSUE" : zone.replaceAll("_", " ");
	elements.issueTitle.textContent = result.issue_title || (poseDetected ? "No Localized Issue Detected" : "Pose Not Detected");
	elements.consequence.textContent = result.consequence_text || "No specific issue is currently isolated; continue to monitor your form.";
	elements.correctCue.textContent = result.correct_cue || "Keep a steady tempo and track your knees over your mid-foot.";
	const mistakeLandmarks = result.mistake_landmarks || [];
	const names = mistakeLandmarks.map((point) => point.name.replace("left_", "L ").replace("right_", "R ").replaceAll("_", " "));
	elements.focusNote.textContent = names.length && poseDetected
		? `${result.mistake_label || result.issue_title}: ${names.join(", ")}.`
		: poseDetected ? "No localized mistake detected; full-body tracking remains active." : "Landmark highlights appear on the video when a pose is detected.";
	updateReferenceGuide(result);
	highlightReference(result);
}

function setReferenceExpanded(expanded) {
	elements.referenceContent.hidden = !expanded;
	elements.referenceCard.classList.toggle("is-expanded", expanded);
	elements.guideToggle.setAttribute("aria-expanded", String(expanded));
	elements.guideToggleLabel.textContent = expanded ? "Hide guide" : "Show guide";
}

function updateReferenceGuide(result) {
	const zone = result.issue_zone || "NONE";
	const fatigueDrift = Number(result.fatigue_drift) || 0;
	const attention = result.risk_level === "MODERATE" || result.risk_level === "HIGH RISK" || zone !== "NONE" || fatigueDrift >= FATIGUE_ALERT_THRESHOLD;
	const fixZone = zone !== "NONE" ? zone : fatigueDrift >= FATIGUE_ALERT_THRESHOLD ? "FATIGUE_DRIFT" : "NONE";
	const steps = GUIDE_FIXES[fixZone] || GUIDE_FIXES.NONE;
	const fixCue = result.correct_cue || steps[0];
	elements.howToFixList.replaceChildren(...[fixCue, steps[1]].map((step) => {
		const item = document.createElement("li");
		item.textContent = step;
		return item;
	}));
	elements.referenceCard.classList.toggle("is-attention", attention);
	elements.referenceCard.classList.toggle("is-high", result.risk_level === "HIGH RISK");
	elements.referenceCard.classList.toggle("is-moderate", result.risk_level === "MODERATE" && zone !== "FATIGUE_DRIFT");
	elements.referenceCard.classList.toggle("is-fatigue", zone === "FATIGUE_DRIFT" || fatigueDrift >= FATIGUE_ALERT_THRESHOLD);
	elements.guideToggle.disabled = attention;
	elements.guideToggle.title = attention ? "The active form issue keeps its reference guide open." : "Show or hide the correct-form reference.";
	setReferenceExpanded(attention || Boolean(guideUserPreference));
	updateGuideCaption(zone, referenceMode);
}

function updateGuideCaption(zone, mode) {
	const exercise = mode === "landing" ? "Land softly with knees tracking over mid-foot and chest steady." : "Knees follow the mid-foot line; chest stays tall.";
	const captions = {
		KNEES: mode === "landing" ? "Land softly; let both knees track over the mid-foot." : "Keep both knees over mid-foot; press gently outward.",
		LOWER_BACK_TORSO: "Stack shoulders over hips; brace and keep a neutral spine.",
		FATIGUE_DRIFT: "Return to your early-rep posture; slow down or rest if form drifts.",
		HIPS: "Sit hips back with control while keeping both feet grounded.",
		HIP_SHIFT: "Keep hips level and distribute weight evenly across both feet.",
		SHOULDERS: "Level the shoulders and keep the spine tall and neutral.",
	};
	elements.guideCaption.textContent = captions[zone] || exercise;
}

function highlightReference(result) {
	const zone = result.issue_zone || "NONE";
	elements.referenceSkeleton.dataset.focusZone = zone;
	let joints = [];
	if (zone === "KNEES") joints = ["left_knee", "right_knee"];
	if (zone === "LOWER_BACK_TORSO") joints = ["left_shoulder", "right_shoulder", "left_hip", "right_hip"];
	if (zone === "HIPS") joints = ["left_hip", "right_hip", "left_knee", "right_knee"];
	if (zone === "HIP_SHIFT") joints = ["left_hip", "right_hip"];
	if (zone === "SHOULDERS") joints = ["left_shoulder", "right_shoulder"];
	if (zone === "FATIGUE_DRIFT") joints = ["left_hip", "right_hip", "left_knee", "right_knee"];
	elements.referenceSkeleton.querySelectorAll("[data-joint]").forEach((joint) => {
		joint.classList.toggle("problem-focus", joints.includes(joint.dataset.joint));
	});
	elements.referenceSkeleton.querySelectorAll("[data-segment]").forEach((segment) => {
		const segments = segment.dataset.segment.split(" ");
		const focused = zone === "KNEES" ? segments.includes("knees")
			: zone === "LOWER_BACK_TORSO" ? segments.includes("torso")
				: zone === "FATIGUE_DRIFT" ? segments.includes("fatigue")
					: zone === "HIPS" ? segments.includes("knees")
						: zone === "HIP_SHIFT" ? segments.includes("hips")
							: zone === "SHOULDERS" ? segments.includes("torso") : false;
		segment.classList.toggle("segment-focus", focused);
	});
}

function drawPoseOverlay(result) {
	const rect = elements.videoStage.getBoundingClientRect();
	const pixelRatio = window.devicePixelRatio || 1;
	const width = rect.width;
	const height = rect.height;
	if (!width || !height) return;
	if (poseOverlay.width !== Math.round(width * pixelRatio) || poseOverlay.height !== Math.round(height * pixelRatio)) {
		poseOverlay.width = Math.round(width * pixelRatio);
		poseOverlay.height = Math.round(height * pixelRatio);
	}
	const ctx = poseOverlay.getContext("2d");
	ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
	ctx.clearRect(0, 0, width, height);
	const sourceWidth = photoLoaded ? photoPreview.naturalWidth : video.videoWidth;
	const sourceHeight = photoLoaded ? photoPreview.naturalHeight : video.videoHeight;
	if (!result?.pose_detected || !sourceWidth || !sourceHeight) return;

	const scale = Math.min(width / sourceWidth, height / sourceHeight);
	const imageWidth = sourceWidth * scale;
	const imageHeight = sourceHeight * scale;
	const offsetX = (width - imageWidth) / 2;
	const offsetY = (height - imageHeight) / 2;
	const points = new Map((result.pose_landmarks || []).map((point) => [
		point.name,
		{ x: offsetX + Number(point.x) * imageWidth, y: offsetY + Number(point.y) * imageHeight, visibility: Number(point.visibility ?? 1) },
	]));
	const neutralColor = "#64ddc1";
	const warningColor = result.risk_level === "HIGH RISK" ? "#ff554c" : "#ffb84f";
	const poseConnections = result.pose_connections || [];
	const mistakeLandmarks = result.mistake_landmarks || [];
	const mistakeNames = new Set(mistakeLandmarks.map((point) => point.name));
	ctx.lineCap = "round";
	ctx.lineJoin = "round";
	ctx.strokeStyle = "#64ddc16e";
	ctx.lineWidth = 2;
	poseConnections.forEach(([start, end]) => {
		const a = points.get(start);
		const b = points.get(end);
		if (!a || !b || a.visibility < 0.28 || b.visibility < 0.28) return;
		ctx.beginPath();
		ctx.moveTo(a.x, a.y);
		ctx.lineTo(b.x, b.y);
		ctx.stroke();
	});
	points.forEach((point, name) => {
		if (point.visibility < 0.28) return;
		const isFace = ["nose", "left_eye_inner", "left_eye", "left_eye_outer", "right_eye_inner", "right_eye", "right_eye_outer", "left_ear", "right_ear", "mouth_left", "mouth_right"].includes(name);
		ctx.beginPath();
		ctx.arc(point.x, point.y, isFace ? 1.5 : 2.6, 0, Math.PI * 2);
		ctx.fillStyle = neutralColor;
		ctx.fill();
	});

	const pulse = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : (Math.sin(Date.now() / 190) + 1) * 2.5;
	const warningSegments = poseConnections.filter(([start, end]) => mistakeNames.has(start) && mistakeNames.has(end));
	ctx.strokeStyle = `${warningColor}ed`;
	ctx.lineWidth = 4.5;
	warningSegments.forEach(([start, end]) => {
		const a = points.get(start);
		const b = points.get(end);
		if (!a || !b || a.visibility < 0.28 || b.visibility < 0.28) return;
		ctx.beginPath();
		ctx.moveTo(a.x, a.y);
		ctx.lineTo(b.x, b.y);
		ctx.stroke();
	});
	const visibleFocus = [...mistakeNames].map((name) => [name, points.get(name)]).filter((entry) => entry[1] && entry[1].visibility >= 0.28);
	visibleFocus.forEach(([, point]) => {
		ctx.beginPath();
		ctx.arc(point.x, point.y, 11 + pulse, 0, Math.PI * 2);
		ctx.strokeStyle = warningColor;
		ctx.lineWidth = 3;
		ctx.stroke();
		ctx.beginPath();
		ctx.arc(point.x, point.y, 3.5, 0, Math.PI * 2);
		ctx.fillStyle = warningColor;
		ctx.fill();
	});
	if (visibleFocus.length) {
		const label = result.mistake_label || result.issue_title || "FORM MISTAKE";
		const anchor = visibleFocus[0][1];
		ctx.font = "700 10px sans-serif";
		const labelWidth = ctx.measureText(label).width + 14;
		const labelX = Math.max(4, Math.min(width - labelWidth - 4, anchor.x + 14));
		const labelY = Math.max(20, anchor.y - 16);
		ctx.fillStyle = "#111a16e8";
		ctx.fillRect(labelX, labelY - 13, labelWidth, 20);
		ctx.fillStyle = warningColor;
		ctx.fillText(label, labelX + 7, labelY + 1);
	}
}

function animatePoseOverlay() {
	if (!active && !photoLoaded) return;
	drawPoseOverlay(lastResult);
	overlayFrame = window.requestAnimationFrame(animatePoseOverlay);
}

function startPoseOverlay() {
	if (overlayFrame) window.cancelAnimationFrame(overlayFrame);
	animatePoseOverlay();
}

function setReferenceMode(mode) {
	referenceMode = mode in GUIDE_POSES ? mode : "squat";
	const pose = GUIDE_POSES[referenceMode];
	elements.referenceSkeleton.querySelectorAll("[data-joint]").forEach((joint) => {
		const point = pose[joint.dataset.joint];
		if (point) {
			joint.setAttribute("cx", point[0]);
			joint.setAttribute("cy", point[1]);
		}
	});
	elements.referenceSkeleton.querySelectorAll("[data-bone]").forEach((bone) => {
		const [start, end] = bone.dataset.bone.split(":");
		const a = start === "shoulder_mid" ? [(pose.left_shoulder[0] + pose.right_shoulder[0]) / 2, (pose.left_shoulder[1] + pose.right_shoulder[1]) / 2] : pose[start];
		const b = end === "hip_mid" ? [(pose.left_hip[0] + pose.right_hip[0]) / 2, (pose.left_hip[1] + pose.right_hip[1]) / 2] : pose[end];
		if (a && b) {
			bone.setAttribute("x1", a[0]);
			bone.setAttribute("y1", a[1]);
			bone.setAttribute("x2", b[0]);
			bone.setAttribute("y2", b[1]);
		}
	});
	updateTorsoGeometry(pose);
	const head = pose.head;
	elements.referenceSkeleton.querySelector("#head-glint").setAttribute("cx", head[0] - 4);
	elements.referenceSkeleton.querySelector("#head-glint").setAttribute("cy", head[1] - 4);
	const landing = referenceMode === "landing";
	elements.referenceSkeleton.setAttribute("aria-label", landing ? "Correct jump landing skeleton with knees aligned over mid-foot" : "Correct squat skeleton with knees aligned over mid-foot");
	updateGuideCaption(lastResult?.issue_zone || "NONE", referenceMode);
	document.querySelectorAll(".movement-option").forEach((button) => {
		const selected = button.dataset.pose === referenceMode;
		button.classList.toggle("selected", selected);
		button.setAttribute("aria-pressed", String(selected));
	});
	if (lastResult) highlightReference(lastResult);
}

function updateTorsoGeometry(pose) {
	const leftShoulder = pose.left_shoulder;
	const rightShoulder = pose.right_shoulder;
	const leftHip = pose.left_hip;
	const rightHip = pose.right_hip;
	const shoulderMid = [(leftShoulder[0] + rightShoulder[0]) / 2, (leftShoulder[1] + rightShoulder[1]) / 2];
	const hipMid = [(leftHip[0] + rightHip[0]) / 2, (leftHip[1] + rightHip[1]) / 2];
	const torsoPath = [
		`M ${leftShoulder[0]} ${leftShoulder[1]}`,
		`C ${leftShoulder[0] - 5} ${leftShoulder[1] + 21}, ${leftHip[0] - 8} ${leftHip[1] - 16}, ${leftHip[0]} ${leftHip[1]}`,
		`Q ${hipMid[0]} ${hipMid[1] + 7}, ${rightHip[0]} ${rightHip[1]}`,
		`C ${rightHip[0] + 8} ${rightHip[1] - 16}, ${rightShoulder[0] + 5} ${rightShoulder[1] + 21}, ${rightShoulder[0]} ${rightShoulder[1]}`,
		`Q ${shoulderMid[0]} ${shoulderMid[1] - 7}, ${leftShoulder[0]} ${leftShoulder[1]} Z`,
	].join(" ");
	elements.referenceSkeleton.querySelector("#torso-shape").setAttribute("d", torsoPath);
	elements.referenceSkeleton.querySelector("#torso-shadow").setAttribute("d", torsoPath);
	elements.referenceSkeleton.querySelector("#torso-rim").setAttribute("d", `M ${shoulderMid[0] - 1} ${shoulderMid[1] + 5} Q ${shoulderMid[0] - 4} ${(shoulderMid[1] + hipMid[1]) / 2} ${hipMid[0] - 2} ${hipMid[1] - 4}`);
	elements.referenceSkeleton.querySelector("#neck-shape").setAttribute("d", `M ${shoulderMid[0]} ${shoulderMid[1] + 3} L ${shoulderMid[0]} ${pose.head[1] + 10}`);
}

async function checkHealth() {
	try {
		const response = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(2500) });
		if (!response.ok) throw new Error("Backend unavailable");
		const health = await response.json();
		healthAvailable = true;
		elements.connectionDot.className = `connection-dot ${health.pose_available ? "online" : "offline"}`;
		elements.connectionLabel.textContent = health.pose_available ? "Analysis ready" : "Pose model unavailable";
		if (!health.pose_available) elements.hint.textContent = "Backend is up, but pose detection could not load its local model.";
	} catch {
		healthAvailable = false;
		elements.connectionDot.className = "connection-dot offline";
		elements.connectionLabel.textContent = "Backend not connected";
		elements.hint.textContent = "Start Flask from the project venv, then refresh this page.";
	}
}

function setCaptureState(isActive) {
	active = isActive;
	elements.capture.classList.toggle("active", isActive);
	elements.capture.innerHTML = `<i></i> ${isActive ? "ANALYZING" : "STANDBY"}`;
	elements.stopButton.disabled = !isActive;
	elements.cameraButton.disabled = isActive && Boolean(stream);
}

function updateAnalysisSourceTag() {
	if (photoLoaded) elements.analysisSourceTag.textContent = "PHOTO READY";
	else if (stream) elements.analysisSourceTag.textContent = "LIVE WEBCAM";
	else if (videoUrl) elements.analysisSourceTag.textContent = "VIDEO CLIP";
	else elements.analysisSourceTag.textContent = "NO SOURCE";
}

function setActiveScreen(screen) {
	activeScreen = screen === "analysis" ? "analysis" : "input";
	const showAnalysis = activeScreen === "analysis";
	elements.inputScreen.hidden = showAnalysis;
	elements.analysisScreen.hidden = !showAnalysis;
	elements.inputTab.classList.toggle("selected", !showAnalysis);
	elements.analysisTab.classList.toggle("selected", showAnalysis);
	elements.inputTab.setAttribute("aria-selected", String(!showAnalysis));
	elements.analysisTab.setAttribute("aria-selected", String(showAnalysis));
	const target = showAnalysis ? elements.analysisPreviewSlot : elements.inputPreviewSlot;
	if (elements.videoStage.parentElement !== target) target.append(elements.videoStage);
	updateAnalysisSourceTag();
	window.requestAnimationFrame(() => drawPoseOverlay(lastResult));
}

function setFitnessGoal(goal) {
	const selectedGoal = FITNESS_GOALS[goal] ? goal : "general";
	const guidance = FITNESS_GOALS[selectedGoal];
	elements.wellnessFocusLabel.textContent = guidance.label;
	elements.wellnessDuration.textContent = guidance.duration;
	elements.wellnessVolume.textContent = guidance.volume;
	elements.goalOptions.forEach((button) => {
		const selected = button.dataset.goal === selectedGoal;
		button.classList.toggle("selected", selected);
		button.setAttribute("aria-pressed", String(selected));
	});
}

function parseYouTubeVideoId(value) {
	try {
		const url = new URL(value.trim());
		const host = url.hostname.toLowerCase().replace(/^www\./, "");
		let videoId = "";
		if (host === "youtu.be") {
			videoId = url.pathname.split("/").filter(Boolean)[0] || "";
	} else if (["youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"].includes(host)) {
			if (url.pathname === "/watch") videoId = url.searchParams.get("v") || "";
			else videoId = url.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})(?:\/|$)/)?.[1] || "";
		}
		return /^[A-Za-z0-9_-]{11}$/.test(videoId) ? videoId : null;
	} catch {
		return null;
	}
}

function clearReferenceVideo() {
	elements.referenceVideo.pause();
	elements.referenceVideo.removeAttribute("src");
	elements.referenceVideo.load();
	elements.referenceVideo.hidden = true;
	elements.referenceYoutube.src = "about:blank";
	elements.referenceYoutube.hidden = true;
	elements.referenceVideoPlaceholder.hidden = false;
	elements.referenceYoutubeFallback.hidden = true;
	if (referenceVideoUrl) {
		URL.revokeObjectURL(referenceVideoUrl);
		referenceVideoUrl = null;
	}
}

function loadYouTubeReference(value) {
	const videoId = parseYouTubeVideoId(value);
	if (!videoId) {
		elements.referenceVideoStatus.textContent = "Enter a valid YouTube watch, share, embed, or Shorts link.";
		return;
	}
	clearReferenceVideo();
	const safeEmbedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`;
	const fallbackUrl = `https://www.youtube.com/watch?v=${videoId}`;
	elements.referenceYoutube.src = safeEmbedUrl;
	elements.referenceYoutube.hidden = false;
	elements.referenceVideoPlaceholder.hidden = true;
	elements.referenceYoutubeFallback.href = fallbackUrl;
	elements.referenceYoutubeFallback.hidden = false;
	elements.referenceVideoStatus.textContent = "If the embed is unavailable offline or blocked, open the reference directly on YouTube.";
}

function loadLocalReferenceVideo(file) {
	clearReferenceVideo();
	referenceVideoUrl = URL.createObjectURL(file);
	elements.referenceVideo.src = referenceVideoUrl;
	elements.referenceVideo.hidden = false;
	elements.referenceVideoPlaceholder.hidden = true;
	elements.referenceVideoStatus.textContent = "Local reference clip loaded. Use the player controls to watch.";
	elements.referenceVideo.play().catch(() => {
		elements.referenceVideoStatus.textContent = "Local clip is ready. Press play to view the reference.";
	});
}

function showVideo() {
	photoPreview.classList.remove("visible");
	video.classList.add("visible");
	elements.placeholder.classList.add("hidden");
}

function showPhoto() {
	video.classList.remove("visible");
	photoPreview.classList.add("visible");
	elements.placeholder.classList.add("hidden");
}

function imageAsAnalysisBlob(image) {
	const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
	canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
	canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
	context.drawImage(image, 0, 0, canvas.width, canvas.height);
	return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
}

function startPhotoFile(file) {
	stopSource(false);
	const generation = sourceGeneration;
	photoUrl = URL.createObjectURL(file);
	photoPreview.onload = async () => {
		if (generation !== sourceGeneration) return;
		photoLoaded = true;
		updateAnalysisSourceTag();
		showPhoto();
		elements.feedTag.textContent = "PHOTO ANALYSIS";
		elements.hint.textContent = healthAvailable ? "Photo loaded. Analysis is complete; choose another photo or source to recheck." : "Photo loaded; connect Flask to analyze movement.";
		setCaptureState(false);
		elements.capture.innerHTML = "<i></i> PHOTO READY";
		elements.stopButton.disabled = false;
		elements.reanalyzePhoto.hidden = false;
		startPoseOverlay();
		analyzePhoto(generation);
	};
	photoPreview.onerror = () => {
		if (generation === sourceGeneration) elements.hint.textContent = "This image could not be opened. Try a PNG, JPG, JPEG, or WEBP photo.";
	};
	photoPreview.src = photoUrl;
}

async function analyzePhoto(generation = sourceGeneration) {
	if (!photoLoaded || photoAnalysisBusy) return;
	photoAnalysisBusy = true;
	elements.reanalyzePhoto.disabled = true;
	elements.hint.textContent = "Analyzing photo…";
	try {
		const blob = await imageAsAnalysisBlob(photoPreview);
		if (blob && photoLoaded && generation === sourceGeneration) {
			const analyzed = await sendFrame(blob, generation);
			if (analyzed && generation === sourceGeneration) elements.hint.textContent = "Photo analyzed. Re-analyze or load another source at any time.";
		}
	} catch {
		if (generation === sourceGeneration) elements.hint.textContent = "Could not prepare this photo for analysis. Try another image.";
	} finally {
		if (generation === sourceGeneration) {
			photoAnalysisBusy = false;
			elements.reanalyzePhoto.disabled = false;
		}
	}
}

async function startWebcam() {
	stopSource(false);
	if (!navigator.mediaDevices?.getUserMedia) {
		elements.hint.textContent = "Camera access needs localhost or HTTPS. Upload a video clip instead.";
		return;
	}
	try {
		stream = await navigator.mediaDevices.getUserMedia({
			audio: false,
			video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
		});
		video.srcObject = stream;
		updateAnalysisSourceTag();
		video.controls = false;
		await video.play();
		showVideo();
		elements.feedTag.textContent = "LIVE CAMERA";
		elements.hint.textContent = healthAvailable ? "Keep your full body in view and perform a few reps." : "Camera is ready; connect Flask to analyze movement.";
		setCaptureState(true);
		startPoseOverlay();
		analyzeLoop(sourceGeneration);
	} catch (error) {
		const message = error.name === "NotAllowedError" ? "Camera permission was denied. Upload a video clip to continue." : "Could not start the webcam. Check the camera and try again.";
		elements.hint.textContent = message;
	}
}

function startVideoFile(file) {
	stopSource(false);
	if (videoUrl) URL.revokeObjectURL(videoUrl);
	videoUrl = URL.createObjectURL(file);
	video.srcObject = null;
	video.src = videoUrl;
	updateAnalysisSourceTag();
	video.controls = true;
	video.loop = true;
	video.play().catch(() => {
		elements.hint.textContent = "Press play on the video to begin analysis.";
	});
	showVideo();
	elements.feedTag.textContent = "VIDEO FILE";
	elements.hint.textContent = healthAvailable ? "Clip loaded. Analysis follows playback; use the video controls to pause." : "Clip loaded; connect Flask to analyze movement.";
	setCaptureState(true);
	startPoseOverlay();
	analyzeLoop(sourceGeneration);
}

function stopSource(resetView = true) {
	sourceGeneration += 1;
	active = false;
	busy = false;
	photoAnalysisBusy = false;
	photoLoaded = false;
	updateAnalysisSourceTag();
	if (overlayFrame) window.cancelAnimationFrame(overlayFrame);
	overlayFrame = null;
	poseOverlay.getContext("2d").clearRect(0, 0, poseOverlay.width, poseOverlay.height);
	if (stream) {
		stream.getTracks().forEach((track) => track.stop());
		stream = null;
	}
	video.pause();
	video.srcObject = null;
	if (videoUrl) {
		URL.revokeObjectURL(videoUrl);
		videoUrl = null;
	}
	photoPreview.onload = null;
	photoPreview.onerror = null;
	photoPreview.removeAttribute("src");
	photoPreview.classList.remove("visible");
	elements.reanalyzePhoto.hidden = true;
	if (photoUrl) {
		URL.revokeObjectURL(photoUrl);
		photoUrl = null;
	}
	video.removeAttribute("src");
	video.controls = false;
	video.load();
	setCaptureState(false);
	if (resetView) {
		video.classList.remove("visible");
		photoPreview.classList.remove("visible");
		elements.placeholder.classList.remove("hidden");
		elements.feedTag.textContent = "NO INPUT";
		elements.hint.textContent = "Allow camera access, or load a squat clip to begin.";
	}
}

function analyzeLoop(generation = sourceGeneration) {
	if (!active || generation !== sourceGeneration) return;
	if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth && !busy) {
		busy = true;
		const ratio = Math.min(1, 640 / video.videoWidth);
		canvas.width = Math.max(1, Math.round(video.videoWidth * ratio));
		canvas.height = Math.max(1, Math.round(video.videoHeight * ratio));
		context.drawImage(video, 0, 0, canvas.width, canvas.height);
		canvas.toBlob(async (blob) => {
			if (blob && active && generation === sourceGeneration) await sendFrame(blob, generation);
			if (generation !== sourceGeneration) return;
			busy = false;
			if (active) window.setTimeout(() => analyzeLoop(generation), 180);
		}, "image/jpeg", 0.72);
		return;
	}
	window.setTimeout(() => analyzeLoop(generation), 180);
}

async function sendFrame(blob, generation = sourceGeneration) {
	try {
		const response = await fetch(`${API_BASE}/api/analyze-frame`, {
			method: "POST",
			headers: { "Content-Type": "application/octet-stream" },
			body: blob,
		});
		if (!response.ok) {
			const error = await response.json().catch(() => ({}));
			throw new Error(error.error || "Frame analysis failed.");
		}
		const result = await response.json();
		if (generation !== sourceGeneration) return false;
		renderResult(result);
		return true;
	} catch (error) {
		if (generation !== sourceGeneration) return false;
		elements.hint.textContent = `${error.message || "Could not reach analysis service."} Check that Flask is running.`;
		elements.connectionDot.className = "connection-dot offline";
		elements.connectionLabel.textContent = "Analysis disconnected";
		return false;
	}
}

function renderResult(result, announce = true) {
	lastResult = result;
	updateIssuePanel(result);
	drawPoseOverlay(result);
	elements.reps.textContent = result.rep_count ?? 0;
	const drift = Math.max(0, Math.min(100, Number(result.fatigue_drift) || 0));
	elements.fatigue.textContent = `${drift}%`;
	elements.fatigueFill.style.width = `${drift}%`;
	elements.fatigueTrack.setAttribute("aria-valuenow", String(drift));
	elements.fatigueCaption.textContent = result.rep_count > 2 ? "Compared with your first 2 reps" : "Building your early-rep baseline";
	elements.feedback.textContent = feedbackFor(result);

	if (!result.pose_detected) {
		elements.riskBadge.className = "risk-badge risk-unknown";
		elements.riskLabel.textContent = "AWAITING POSE";
		elements.riskScore.innerHTML = "--<small> / 100</small>";
		elements.riskFill.style.width = "0%";
		updateAlert(result, announce);
		return;
	}
	const level = result.risk_level;
	elements.riskBadge.className = `risk-badge ${level === "SAFE" ? "risk-safe" : level === "HIGH RISK" ? "risk-high" : "risk-moderate"}`;
	elements.riskLabel.textContent = level === "SAFE" ? "SAFE" : level === "HIGH RISK" ? "HIGH RISK" : "MODERATE";
	elements.riskScore.innerHTML = `${result.risk_score}<small> / 100</small>`;
	elements.riskFill.style.width = `${Math.max(0, Math.min(100, result.risk_score))}%`;
	updateAlert(result, announce);
}

async function resetBaseline() {
	elements.reset.disabled = true;
	try {
		const response = await fetch(`${API_BASE}/api/reset-baseline`, { method: "POST" });
		if (!response.ok) throw new Error("Could not reset baseline.");
		elements.reps.textContent = "0";
		elements.fatigue.textContent = "0%";
		elements.fatigueFill.style.width = "0%";
		elements.fatigueTrack.setAttribute("aria-valuenow", "0");
		elements.fatigueCaption.textContent = "Baseline is ready";
		elements.feedback.textContent = "Baseline reset. Your next reps will start a fresh comparison.";
		clearAlert();
	} catch {
		elements.hint.textContent = "Could not reset baseline. Check that Flask is running.";
	} finally {
		elements.reset.disabled = false;
	}
}

function testVoice() {
	clearQueuedSpeech();
	void speakNow(languageCopy().test, selectedLanguage());
}

elements.cameraButton.addEventListener("click", startWebcam);
elements.referenceUrlForm.addEventListener("submit", (event) => {
	event.preventDefault();
	loadYouTubeReference(elements.referenceUrl.value);
});
elements.referenceVideoUpload.addEventListener("change", (event) => {
	const file = event.target.files?.[0];
	if (file) loadLocalReferenceVideo(file);
	event.target.value = "";
});
elements.inputTab.addEventListener("click", () => setActiveScreen("input"));
elements.analysisTab.addEventListener("click", () => setActiveScreen("analysis"));
elements.changeSource.addEventListener("click", () => setActiveScreen("input"));
elements.goalOptions.forEach((button) => {
	button.addEventListener("click", () => setFitnessGoal(button.dataset.goal));
});
elements.stopButton.addEventListener("click", () => stopSource());
elements.reanalyzePhoto.addEventListener("click", () => analyzePhoto());
elements.uploadPhoto.addEventListener("change", (event) => {
	const file = event.target.files?.[0];
	if (file) startPhotoFile(file);
	event.target.value = "";
});
elements.upload.addEventListener("change", (event) => {
	const file = event.target.files?.[0];
	if (file) startVideoFile(file);
	event.target.value = "";
});
elements.reset.addEventListener("click", resetBaseline);
elements.language.addEventListener("change", () => {
	if (lastResult) renderResult(lastResult, false);
	else if (!elements.toast.hidden) {
		elements.toastTitle.textContent = languageCopy().moderate;
	}
});
elements.voiceToggle.addEventListener("change", () => {
	const enabled = elements.voiceToggle.checked;
	elements.voiceState.textContent = enabled ? "On" : "Off";
	if (!enabled) {
		speechPlaybackGeneration += 1;
		stopVoicePlayback();
		clearQueuedSpeech();
		lastSpokenSignature = null;
		elements.voiceStatus.textContent = "";
	} else if (lastResult) {
		const alert = alertForResult(lastResult);
		if (alert) speakAlert(alert.message, `${alert.kind}:${lastResult.risk_level}:${lastResult.feedback_key}`);
	}
});
elements.testVoice.addEventListener("click", testVoice);
elements.toastDismiss.addEventListener("click", () => { elements.toast.hidden = true; });
elements.guideToggle.addEventListener("click", () => {
	guideUserPreference = elements.referenceContent.hidden;
	setReferenceExpanded(guideUserPreference);
});
document.querySelectorAll(".movement-option").forEach((button) => {
	button.addEventListener("click", () => setReferenceMode(button.dataset.pose));
});
window.addEventListener("resize", () => drawPoseOverlay(lastResult));
window.addEventListener("pagehide", () => {
	stopSource(false);
	speechPlaybackGeneration += 1;
	stopVoicePlayback();
	clearQueuedSpeech();
});

setReferenceMode(referenceMode);
setFitnessGoal("general");
setActiveScreen(activeScreen);
checkHealth();
