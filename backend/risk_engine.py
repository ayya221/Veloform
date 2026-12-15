from __future__ import annotations

import math
import threading
from pathlib import Path
from typing import Any

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision

try:
    from sklearn.ensemble import RandomForestClassifier
except Exception:
    RandomForestClassifier = None


SUPPORTED_LANGUAGES = ("en-IN", "ta-IN", "ml-IN", "te-IN", "hi-IN")

POSE_LANDMARK_NAMES = (
    "nose", "left_eye_inner", "left_eye", "left_eye_outer", "right_eye_inner", "right_eye", "right_eye_outer",
    "left_ear", "right_ear", "mouth_left", "mouth_right", "left_shoulder", "right_shoulder", "left_elbow",
    "right_elbow", "left_wrist", "right_wrist", "left_pinky", "right_pinky", "left_index", "right_index",
    "left_thumb", "right_thumb", "left_hip", "right_hip", "left_knee", "right_knee", "left_ankle",
    "right_ankle", "left_heel", "right_heel", "left_foot_index", "right_foot_index",
)

POSE_CONNECTIONS = (
    ("nose", "left_eye_inner"), ("left_eye_inner", "left_eye"), ("left_eye", "left_eye_outer"),
    ("left_eye_outer", "left_ear"), ("nose", "right_eye_inner"), ("right_eye_inner", "right_eye"),
    ("right_eye", "right_eye_outer"), ("right_eye_outer", "right_ear"), ("mouth_left", "mouth_right"),
    ("left_shoulder", "right_shoulder"), ("left_shoulder", "left_elbow"), ("left_elbow", "left_wrist"),
    ("left_wrist", "left_pinky"), ("left_wrist", "left_index"), ("left_wrist", "left_thumb"),
    ("left_pinky", "left_index"), ("right_shoulder", "right_elbow"), ("right_elbow", "right_wrist"),
    ("right_wrist", "right_pinky"), ("right_wrist", "right_index"), ("right_wrist", "right_thumb"),
    ("right_pinky", "right_index"), ("left_shoulder", "left_hip"), ("right_shoulder", "right_hip"),
    ("left_hip", "right_hip"), ("left_hip", "left_knee"), ("left_knee", "left_ankle"),
    ("left_ankle", "left_heel"), ("left_heel", "left_foot_index"), ("left_ankle", "left_foot_index"),
    ("right_hip", "right_knee"), ("right_knee", "right_ankle"), ("right_ankle", "right_heel"),
    ("right_heel", "right_foot_index"), ("right_ankle", "right_foot_index"),
)

FEEDBACK_TRANSLATIONS = {
    "knee": {
        "en-IN": "Your knees are moving inward; push them out over your toes.",
        "ta-IN": "முழங்கால்கள் உள்நோக்கி வருகின்றன; அவற்றை பாத விரல்களின் திசையில் தள்ளுங்கள்.",
        "ml-IN": "മുട്ടുകൾ അകത്തേക്ക് വളയുന്നു; അവയെ കാൽവിരലുകളുടെ ദിശയിലേക്ക് തള്ളുക.",
        "te-IN": "మోకాళ్లు లోపలికి వంగుతున్నాయి; వాటిని పాదాల వేళ్ల దిశగా నెట్టండి.",
        "hi-IN": "घुटने अंदर जा रहे हैं; उन्हें पंजों की दिशा में बाहर रखें।",
    },
    "torso": {
        "en-IN": "Your chest is tipping forward; brace your core and lift your chest.",
        "ta-IN": "உடல் முன் சாய்கிறது; வயிற்றை இறுக்கி மார்பை உயர்த்துங்கள்.",
        "ml-IN": "ശരീരം മുന്നോട്ട് ചായുന്നു; വയർ മുറുക്കി നെഞ്ച് ഉയർത്തുക.",
        "te-IN": "శరీరం ముందుకు వంగుతోంది; పొట్ట బిగించి ఛాతీ పైకి ఉంచండి.",
        "hi-IN": "शरीर आगे झुक रहा है; पेट कसें और छाती ऊपर रखें।",
    },
    "depth": {
        "en-IN": "Your squat is shallow; sit your hips back and lower with control.",
        "ta-IN": "குந்து குறைவாக உள்ளது; இடுப்பைப் பின்னால் வைத்து கட்டுப்பாட்டுடன் கீழிறங்குங்கள்.",
        "ml-IN": "സ്ക്വാറ്റ് കുറവാണ്; ഇടുപ്പ് പിന്നിലേക്ക് നീക്കി നിയന്ത്രിച്ച് താഴുക.",
        "te-IN": "స్క్వాట్ లోతు తక్కువగా ఉంది; తుంటిని వెనక్కి జరిపి నెమ్మదిగా దిగండి.",
        "hi-IN": "स्क्वैट थोड़ा उथला है; कूल्हे पीछे ले जाकर धीरे नीचे बैठें।",
    },
    "hip_shift": {
        "en-IN": "Your hips are shifting unevenly; keep both sides level and share your weight.",
        "ta-IN": "இடுப்பு சமமின்றி நகர்கிறது; இருபுறமும் சமமாக வைத்து எடையைப் பகிருங்கள்.",
        "ml-IN": "ഇടുപ്പ് ഒരു വശത്തേക്ക് നീങ്ങുന്നു; ഇരുവശവും ഒരേ നിലയിൽ വച്ച് ഭാരം തുല്യമായി നൽകുക.",
        "te-IN": "తుంటి ఒక వైపుకు జరగుతోంది; రెండు వైపులా సమంగా ఉంచి బరువును పంచండి.",
        "hi-IN": "कूल्हे एक ओर खिसक रहे हैं; दोनों तरफ़ संतुलन रखें और भार बराबर बाँटें।",
    },
    "shoulder_drop": {
        "en-IN": "One shoulder is dropping; level your shoulders and keep your spine tall.",
        "ta-IN": "ஒரு தோள் தாழ்கிறது; தோள்களை நேராக வைத்து முதுகை நிமிர்த்துங்கள்.",
        "ml-IN": "ഒരു തോൾ താഴുന്നു; തോളുകൾ ഒരേ നിലയിൽ വച്ച് നട്ടെല്ല് നിവർത്തുക.",
        "te-IN": "ఒక భుజం దిగుతోంది; భుజాలను సమంగా ఉంచి వెన్నును నిటారుగా ఉంచండి.",
        "hi-IN": "एक कंधा नीचे झुक रहा है; कंधे बराबर रखें और रीढ़ सीधी रखें।",
    },
    "high_risk": {
        "en-IN": "High risk. Slow down, brace your core, and keep your knees over your toes.",
        "ta-IN": "ஆபத்து அதிகம். வேகத்தைக் குறைத்து, வயிற்றை இறுக்கி, முழங்கால்களை பாத விரல்களுக்கு மேல் வையுங்கள்.",
        "ml-IN": "അപകടസാധ്യത കൂടുതലാണ്. വേഗം കുറച്ച്, വയർ മുറുക്കി, മുട്ടുകൾ കാൽവിരലുകൾക്ക് മുകളിൽ വയ്ക്കുക.",
        "te-IN": "ప్రమాదం ఎక్కువ. వేగం తగ్గించి, పొట్ట బిగించి, మోకాళ్లను పాదాల వేళ్లపై ఉంచండి.",
        "hi-IN": "जोखिम अधिक है। गति धीमी करें, पेट कसें और घुटने पंजों के ऊपर रखें।",
    },
    "moderate": {
        "en-IN": "Moderate risk. Keep your knees over your toes and lower with control.",
        "ta-IN": "சிறிது கவனம் தேவை. முழங்கால்களை பாத விரல்களுக்கு மேல் வைத்து மெதுவாக இறங்குங்கள்.",
        "ml-IN": "ശ്രദ്ധിക്കുക. മുട്ടുകൾ കാൽവിരലുകൾക്ക് മുകളിൽ വച്ച് നിയന്ത്രിച്ച് താഴുക.",
        "te-IN": "కొంచెం జాగ్రత్త. మోకాళ్లను పాదాల వేళ్లపై ఉంచి నెమ్మదిగా దిగండి.",
        "hi-IN": "थोड़ा सावधान रहें। घुटने पंजों के ऊपर रखें और धीरे नीचे बैठें।",
    },
    "safe": {
        "en-IN": "Good alignment. Brace your core and keep this steady pace.",
        "ta-IN": "நல்ல நிலை. வயிற்றை இறுக்கி இதே சீரான வேகத்தைத் தொடருங்கள்.",
        "ml-IN": "നല്ല നില. വയർ മുറുക്കി ഇതേ വേഗം തുടരുക.",
        "te-IN": "మంచి భంగిమ. పొట్ట బిగించి ఇదే స్థిరమైన వేగాన్ని కొనసాగించండి.",
        "hi-IN": "मुद्रा अच्छी है। पेट कसें और इसी स्थिर गति से जारी रखें।",
    },
    "fatigue": {
        "en-IN": "Fatigue is building. Take a short rest, then continue.",
        "ta-IN": "சோர்வு அதிகரிக்கிறது. சிறிது ஓய்வெடுத்துவிட்டு தொடருங்கள்.",
        "ml-IN": "ക്ഷീണം കൂടുന്നു. കുറച്ച് വിശ്രമിച്ച ശേഷം തുടരുക.",
        "te-IN": "అలసట పెరుగుతోంది. కొద్దిసేపు విశ్రాంతి తీసుకుని కొనసాగించండి.",
        "hi-IN": "थकान बढ़ रही है। थोड़ा आराम करके फिर जारी रखें।",
    },
    "pose_missing": {
        "en-IN": "Step back until your full body is visible, then try again.",
        "ta-IN": "முழு உடலும் தெரியும்படி சற்று பின்னால் சென்று மீண்டும் முயற்சிக்கவும்.",
        "ml-IN": "മുഴുവൻ ശരീരവും കാണാൻ അല്പം പിന്നോട്ട് മാറി വീണ്ടും ശ്രമിക്കുക.",
        "te-IN": "మీ పూర్తి శరీరం కనిపించేలా వెనక్కి వెళ్లి మళ్లీ ప్రయత్నించండి.",
        "hi-IN": "पूरा शरीर दिखने तक थोड़ा पीछे जाएँ, फिर दोबारा कोशिश करें।",
    },
    "pose_unavailable": {
        "en-IN": "Pose detection is unavailable. Check the camera view and try again.",
        "ta-IN": "உடல் நிலையை கண்டறிய முடியவில்லை. கேமராவைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.",
        "ml-IN": "ശരീരനില കണ്ടെത്താനായില്ല. ക്യാമറ പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.",
        "te-IN": "భంగిమ గుర్తింపు అందుబాటులో లేదు. కెమెరా చూసి మళ్లీ ప్రయత్నించండి.",
        "hi-IN": "मुद्रा पहचान उपलब्ध नहीं है। कैमरा देखकर फिर कोशिश करें।",
    },
    "pose_unclear": {
        "en-IN": "Show your hips, knees, and ankles clearly to check your form.",
        "ta-IN": "உங்கள் உடல் நிலையைப் பார்க்க இடுப்பு, முழங்கால், கணுக்கால் தெளிவாகத் தெரியட்டும்.",
        "ml-IN": "നില പരിശോധിക്കാൻ ഇടുപ്പും മുട്ടുകളും കണങ്കാലും വ്യക്തമായി കാണിക്കുക.",
        "te-IN": "భంగిమను చూడటానికి తుంటి, మోకాళ్లు, చీలమండలు స్పష్టంగా కనిపించాలి.",
        "hi-IN": "मुद्रा जाँचने के लिए कूल्हे, घुटने और टखने साफ़ दिखने दें।",
    },
    "analysis_retry": {
        "en-IN": "Pose check paused. Keep moving and try another frame.",
        "ta-IN": "உடல் நிலை சரிபார்ப்பு தடைப்பட்டது. தொடர்ந்து அசைந்து மீண்டும் முயற்சிக்கவும்.",
        "ml-IN": "നില പരിശോധിക്കൽ തടസ്സപ്പെട്ടു. ചലനം തുടരുക, വീണ്ടും ശ്രമിക്കുക.",
        "te-IN": "భంగిమ తనిఖీ ఆగింది. కదలిక కొనసాగించి మళ్లీ ప్రయత్నించండి.",
        "hi-IN": "मुद्रा जाँच रुक गई। हिलते रहें और फिर कोशिश करें।",
    },
}


def _localized_feedback(key: str) -> dict[str, str]:
    return FEEDBACK_TRANSLATIONS[key]


class RiskEngine:
    """Lightweight pose scoring and per-demo rep/baseline state."""

    LANDMARK_INDICES = {
        "left_shoulder": 11,
        "right_shoulder": 12,
        "left_hip": 23,
        "right_hip": 24,
        "left_knee": 25,
        "right_knee": 26,
        "left_ankle": 27,
        "right_ankle": 28,
    }
    POSE_LANDMARK_INDICES = {name: index for index, name in enumerate(POSE_LANDMARK_NAMES)}

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._model = self._train_model()
        self.model_error = None if self._model is not None else "Scikit-learn classifier unavailable"
        self._landmarker: Any | None = None
        self.pose_error: str | None = None
        self._initialize_landmarker()
        self.reset_baseline()

    @staticmethod
    def _train_model() -> Any | None:
        if RandomForestClassifier is None:
            return None
        rng = np.random.default_rng(42)
        sample_count = 1800
        valgus = rng.beta(1.4, 7.0, sample_count) * 0.5
        torso_lean = rng.uniform(0.0, 55.0, sample_count)
        depth_deficit = rng.uniform(0.0, 1.0, sample_count)
        drift = rng.uniform(0.0, 1.0, sample_count)
        severity = (
            0.52 * (valgus / 0.20)
            + 0.34 * (torso_lean / 40.0)
            + 0.08 * depth_deficit
            + 0.18 * drift
        )
        labels = np.select((severity < 0.78, severity < 1.30), (0, 1), default=2)
        model = RandomForestClassifier(
            n_estimators=64,
            max_depth=7,
            min_samples_leaf=3,
            random_state=42,
            n_jobs=1,
        )
        try:
            model.fit(np.column_stack((valgus, torso_lean, depth_deficit, drift)), labels)
            return model
        except Exception:
            return None

    def _initialize_landmarker(self) -> None:
        model_path = Path(__file__).with_name("pose_landmarker_lite.task")
        try:
            if not model_path.is_file():
                raise FileNotFoundError(f"Pose model not found: {model_path.name}")
            options = vision.PoseLandmarkerOptions(
                base_options=mp_python.BaseOptions(model_asset_path=str(model_path)),
                running_mode=vision.RunningMode.IMAGE,
                num_poses=1,
                min_pose_detection_confidence=0.45,
                min_pose_presence_confidence=0.45,
                min_tracking_confidence=0.45,
            )
            self._landmarker = vision.PoseLandmarker.create_from_options(options)
        except Exception as exc:
            self.pose_error = str(exc)
            self._landmarker = None

    def reset_baseline(self) -> None:
        with self._lock:
            self.rep_count = 0
            self._standing_hip_y: float | None = None
            self._rep_phase = "up"
            self._current_rep: list[dict[str, float]] = []
            self._rep_history: list[dict[str, float]] = []
            self._fatigue_drift = 0.0

    @staticmethod
    def _point(landmarks: list[Any], index: int) -> tuple[float, float] | None:
        point = landmarks[index]
        if getattr(point, "visibility", 1.0) < 0.25:
            return None
        return float(point.x), float(point.y)

    def _extract_metrics(self, landmarks: list[Any]) -> dict[str, float] | None:
        indices = (11, 12, 23, 24, 25, 26, 27, 28)
        points = {index: self._point(landmarks, index) for index in indices}
        if any(point is None for point in points.values()):
            return None

        left_shoulder, right_shoulder = points[11], points[12]
        left_hip, right_hip = points[23], points[24]
        left_knee, right_knee = points[25], points[26]
        left_ankle, right_ankle = points[27], points[28]
        assert all(point is not None for point in points.values())

        shoulder_mid = (
            (left_shoulder[0] + right_shoulder[0]) / 2,
            (left_shoulder[1] + right_shoulder[1]) / 2,
        )
        hip_mid = ((left_hip[0] + right_hip[0]) / 2, (left_hip[1] + right_hip[1]) / 2)
        knee_mid_y = (left_knee[1] + right_knee[1]) / 2
        hip_width = max(abs(left_hip[0] - right_hip[0]), 0.04)
        torso_height = max(abs(hip_mid[1] - shoulder_mid[1]), 0.08)

        inward_deviations = []
        for hip, knee, ankle in (
            (left_hip, left_knee, left_ankle),
            (right_hip, right_knee, right_ankle),
        ):
            expected_x = (hip[0] + ankle[0]) / 2
            inward_direction = 1.0 if hip[0] < hip_mid[0] else -1.0
            inward_deviations.append(max(0.0, (knee[0] - expected_x) * inward_direction))

        valgus = min(1.0, max(inward_deviations) / hip_width)
        torso_lean = math.degrees(
            math.atan2(abs(shoulder_mid[0] - hip_mid[0]), torso_height)
        )
        squat_depth = (hip_mid[1] - knee_mid_y) / torso_height
        depth_deficit = 0.0
        if squat_depth > 0:
            depth_deficit = max(0.0, min(1.0, (0.18 - squat_depth) / 0.18))

        return {
            "knee_valgus": float(valgus),
            "torso_lean": float(torso_lean),
            "squat_depth": float(squat_depth),
            "depth_deficit": float(depth_deficit),
            "hip_y": float(hip_mid[1]),
            "hip_asymmetry": float(abs(left_hip[1] - right_hip[1]) / torso_height),
            "shoulder_tilt": float(abs(left_shoulder[1] - right_shoulder[1]) / max(abs(left_shoulder[0] - right_shoulder[0]), 0.04)),
        }

    @staticmethod
    def _mean_metrics(samples: list[dict[str, float]]) -> dict[str, float]:
        return {
            key: float(np.mean([sample[key] for sample in samples]))
            for key in ("knee_valgus", "torso_lean", "squat_depth")
        }

    def _update_rep_state(self, metrics: dict[str, float]) -> None:
        hip_y = metrics["hip_y"]
        if self._standing_hip_y is None:
            self._standing_hip_y = hip_y
        elif self._rep_phase == "up" and hip_y < self._standing_hip_y:
            self._standing_hip_y = hip_y

        down_threshold = self._standing_hip_y + 0.065
        if hip_y >= down_threshold:
            self._rep_phase = "down"
            self._current_rep.append(metrics)
        elif self._rep_phase == "down" and hip_y < down_threshold - 0.025:
            self._current_rep.append(metrics)
            self.rep_count += 1
            self._rep_history.append(self._mean_metrics(self._current_rep))
            self._current_rep = []
            self._rep_phase = "up"
            if len(self._rep_history) > 2:
                baseline = self._rep_history[:2]
                current = self._rep_history[-1]
                baseline_vals = self._mean_metrics(baseline)
                changes = (
                    abs(current["knee_valgus"] - baseline_vals["knee_valgus"]) / 0.12,
                    abs(current["torso_lean"] - baseline_vals["torso_lean"]) / 18.0,
                    abs(current["squat_depth"] - baseline_vals["squat_depth"]) / 0.18,
                )
                self._fatigue_drift = float(min(1.0, np.mean(changes)))

    def _predict_risk(self, metrics: dict[str, float]) -> tuple[str, int]:
        depth_deficit = metrics["depth_deficit"] if self._rep_phase == "down" else 0.0
        if self._model is None:
            severity = (
                0.52 * (metrics["knee_valgus"] / 0.20)
                + 0.34 * (min(metrics["torso_lean"], 90.0) / 40.0)
                + 0.08 * depth_deficit
                + 0.18 * self._fatigue_drift
            )
            score = int(round(min(100.0, severity * 45.0)))
            level = "SAFE" if score < 35 else "MODERATE" if score < 65 else "HIGH RISK"
            return level, score
        features = np.array(
            [[
                metrics["knee_valgus"],
                min(metrics["torso_lean"], 90.0),
                depth_deficit,
                self._fatigue_drift,
            ]],
            dtype=float,
        )
        probabilities = self._model.predict_proba(features)[0]
        class_values = np.array([15.0, 50.0, 85.0])
        score = int(round(float(np.dot(probabilities, class_values))))
        level = "SAFE" if score < 35 else "MODERATE" if score < 65 else "HIGH RISK"
        return level, score

    @staticmethod
    def _feedback(metrics: dict[str, float], risk_level: str) -> tuple[str, str]:
        if metrics["knee_valgus"] >= 0.10:
            key = "knee"
        elif metrics["torso_lean"] >= 32:
            key = "torso"
        elif metrics["depth_deficit"] >= 0.55:
            key = "depth"
        elif metrics.get("hip_asymmetry", 0.0) >= 0.18:
            key = "hip_shift"
        elif metrics.get("shoulder_tilt", 0.0) >= 0.18:
            key = "shoulder_drop"
        elif risk_level == "HIGH RISK":
            key = "high_risk"
        elif risk_level == "MODERATE":
            key = "moderate"
        else:
            key = "safe"
        return key, _localized_feedback(key)["en-IN"]

    @classmethod
    def _focus_points(cls, landmarks: list[Any], names: tuple[str, ...]) -> list[dict[str, Any]]:
        points = []
        for name in names:
            landmark = landmarks[cls.LANDMARK_INDICES[name]]
            points.append(
                {
                    "name": name,
                    "x": round(float(landmark.x), 5),
                    "y": round(float(landmark.y), 5),
                    "z": round(float(getattr(landmark, "z", 0.0)), 5),
                    "visibility": round(float(getattr(landmark, "visibility", 1.0)), 3),
                }
            )
        return points

    @classmethod
    def _issue_metadata(
        cls,
        metrics: dict[str, float],
        risk_level: str,
        feedback_key: str,
        fatigue_drift: float,
        landmarks: list[Any],
    ) -> dict[str, Any]:
        if feedback_key == "knee":
            zone = "KNEES"
        elif feedback_key == "torso":
            zone = "LOWER_BACK_TORSO"
        elif feedback_key == "depth":
            zone = "HIPS"
        elif feedback_key == "hip_shift":
            zone = "HIP_SHIFT"
        elif feedback_key == "shoulder_drop":
            zone = "SHOULDERS"
        elif fatigue_drift >= 35:
            zone = "FATIGUE_DRIFT"
        elif feedback_key == "high_risk":
            knee_severity = metrics["knee_valgus"] / 0.20
            torso_severity = metrics["torso_lean"] / 40.0
            zone = "KNEES" if knee_severity >= torso_severity else "LOWER_BACK_TORSO"
        else:
            zone = "NONE"

        details = {
            "KNEES": (
                "Knee Valgus (Inward Cave)",
                "Increased stress on knee ligaments and joint tracking under load.",
                "Track knees over mid-foot and keep your feet planted.",
                ("left_hip", "left_knee", "left_ankle", "right_hip", "right_knee", "right_ankle"),
            ),
            "LOWER_BACK_TORSO": (
                "Forward Torso Lean",
                "Excessive forward lean can increase strain on the lower back.",
                "Brace your core and keep your chest tall over your hips.",
                ("left_shoulder", "right_shoulder", "left_hip", "right_hip"),
            ),
            "HIPS": (
                "Squat Depth / Hip Position",
                "Losing hip control can shift load unevenly through the hips and knees.",
                "Sit your hips back and lower with control while keeping your feet planted.",
                ("left_hip", "right_hip", "left_knee", "right_knee", "left_ankle", "right_ankle"),
            ),
            "HIP_SHIFT": (
                "Hip Shift / Asymmetry",
                "Uneven hip loading can shift strain toward one hip or knee.",
                "Keep both hips level and distribute your weight evenly through both feet.",
                ("left_hip", "right_hip", "left_knee", "right_knee"),
            ),
            "SHOULDERS": (
                "Shoulder Drop / Upper-Body Tilt",
                "A persistent shoulder drop can load the trunk and back unevenly.",
                "Level your shoulders, brace your core, and keep your spine tall.",
                ("left_shoulder", "right_shoulder", "left_hip", "right_hip"),
            ),
            "FATIGUE_DRIFT": (
                "Fatigue Form Drift",
                "Fatigue can reduce control and make knee or torso alignment harder to maintain.",
                "Take a short rest, then resume only when your form feels controlled.",
                ("left_shoulder", "right_shoulder", "left_hip", "right_hip", "left_knee", "right_knee"),
            ),
            "NONE": (
                "No Localized Issue Detected",
                "No single joint problem is currently isolated; continue to monitor your form.",
                "Keep a steady tempo and track your knees over your mid-foot.",
                (),
            ),
        }
        title, consequence, cue, focus_names = details[zone]
        mistake_landmarks = cls._focus_points(landmarks, focus_names) if zone != "NONE" else []
        return {
            "issue_zone": zone,
            "issue_title": title,
            "mistake_label": title if zone != "NONE" else "",
            "consequence_text": consequence,
            "correct_cue": cue,
            "focus_landmarks": mistake_landmarks,
            "mistake_landmarks": mistake_landmarks,
        }

    @classmethod
    def _full_pose_payload(cls, landmarks: list[Any]) -> dict[str, Any]:
        return {
            "pose_landmarks": [
                {
                    "name": name,
                    "x": round(float(point.x), 5),
                    "y": round(float(point.y), 5),
                    "z": round(float(getattr(point, "z", 0.0)), 5),
                    "visibility": round(float(getattr(point, "visibility", 1.0)), 3),
                }
                for name, point in zip(POSE_LANDMARK_NAMES, landmarks)
            ],
            "pose_connections": POSE_CONNECTIONS,
        }

    def analyze_frame(self, frame: np.ndarray) -> dict[str, Any]:
        with self._lock:
            if self._landmarker is None:
                return self._no_pose_result("Pose model is unavailable; check backend/pose_landmarker_lite.task.")

            try:
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
                result = self._landmarker.detect(image)
                if not result.pose_landmarks:
                    return self._no_pose_result("Step back until your full body is visible, then retry.")
                metrics = self._extract_metrics(result.pose_landmarks[0])
                if metrics is None:
                    return self._no_pose_result("Show your hips, knees, and ankles clearly to analyze form.")

                self._update_rep_state(metrics)
                risk_level, risk_score = self._predict_risk(metrics)
                feedback_key, feedback = self._feedback(metrics, risk_level)
                if feedback_key in ("hip_shift", "shoulder_drop") and risk_level == "SAFE":
                    risk_level = "MODERATE"
                    risk_score = max(risk_score, 40)
                issue = self._issue_metadata(
                    metrics,
                    risk_level,
                    feedback_key,
                    round(self._fatigue_drift * 100),
                    result.pose_landmarks[0],
                )
                full_pose = self._full_pose_payload(result.pose_landmarks[0])
                return {
                    "risk_level": risk_level,
                    "risk_score": risk_score,
                    "fatigue_drift": round(self._fatigue_drift * 100),
                    "rep_count": self.rep_count,
                    "feedback_1line": feedback,
                    "feedback_key": feedback_key,
                    "feedback_i18n": _localized_feedback(feedback_key),
                    "fatigue_feedback_i18n": _localized_feedback("fatigue"),
                    **issue,
                    **full_pose,
                    "pose_detected": True,
                    "metrics": {
                        "knee_valgus": round(metrics["knee_valgus"], 3),
                        "torso_lean": round(metrics["torso_lean"], 1),
                        "squat_depth": round(metrics["squat_depth"], 3),
                    },
                }
            except Exception:
                return self._no_pose_result("Pose analysis hiccupped; keep moving and try another frame.")

    def _no_pose_result(self, message: str) -> dict[str, Any]:
        key = "pose_missing"
        if self._landmarker is None:
            key = "pose_unavailable"
        elif "Show your hips" in message:
            key = "pose_unclear"
        elif "hiccupped" in message:
            key = "analysis_retry"
        return {
            "risk_level": "MODERATE",
            "risk_score": 0,
            "fatigue_drift": round(self._fatigue_drift * 100),
            "rep_count": self.rep_count,
            "feedback_1line": _localized_feedback(key)["en-IN"],
            "feedback_key": key,
            "feedback_i18n": _localized_feedback(key),
            "fatigue_feedback_i18n": _localized_feedback("fatigue"),
            "issue_zone": "NONE",
            "issue_title": "Pose Not Detected",
            "consequence_text": "A clear full-body view is needed to check form and potential strain.",
            "correct_cue": "Move back until your full body is visible, then try again.",
            "focus_landmarks": [],
            "mistake_label": "",
            "mistake_landmarks": [],
            "pose_landmarks": [],
            "pose_connections": POSE_CONNECTIONS,
            "pose_detected": False,
        }

    def close(self) -> None:
        if self._landmarker is not None:
            self._landmarker.close()