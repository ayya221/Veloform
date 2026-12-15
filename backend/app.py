from __future__ import annotations

import base64
import binascii
import json
import os
from functools import lru_cache
from io import BytesIO
from urllib.request import Request, urlopen

import cv2
import numpy as np
from flask import Flask, Response, jsonify, request
from flask_cors import CORS

if __package__:
    from .risk_engine import RiskEngine, SUPPORTED_LANGUAGES
else:
    from risk_engine import RiskEngine, SUPPORTED_LANGUAGES


app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024
CORS(app)
engine = RiskEngine()
TTS_LANGUAGES = {"en": "en", "ta": "ta", "ml": "ml", "te": "te", "hi": "hi"}
DEFAULT_ELEVENLABS_VOICE_ID = "21m00Tcm4TlvDq8ikWAM"


@lru_cache(maxsize=96)
def _synthesize_speech(text: str, language: str) -> tuple[bytes, str]:
    api_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if api_key:
        voice_id = os.environ.get("ELEVENLABS_VOICE_ID", "").strip() or DEFAULT_ELEVENLABS_VOICE_ID
        endpoint = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}?output_format=mp3_44100_128"
        payload = json.dumps(
            {
                "text": text,
                "model_id": "eleven_multilingual_v2",
                "voice_settings": {"stability": 0.45, "similarity_boost": 0.75},
            }
        ).encode("utf-8")
        request = Request(
            endpoint,
            data=payload,
            headers={
                "Accept": "audio/mpeg",
                "Content-Type": "application/json",
                "xi-api-key": api_key,
            },
            method="POST",
        )
        try:
            with urlopen(request, timeout=8) as response:
                audio = response.read()
                content_type = response.headers.get_content_type()
            if not audio or content_type != "audio/mpeg":
                raise ValueError("ElevenLabs returned an empty or non-MP3 response")
            return audio, "ElevenLabs"
        except Exception as exc:
            app.logger.warning(
                "ElevenLabs TTS failed for %s; using gTTS fallback (%s)",
                language,
                type(exc).__name__,
            )

    from gtts import gTTS

    audio = BytesIO()
    gTTS(text=text, lang=language, slow=False, timeout=(3, 8)).write_to_fp(audio)
    return audio.getvalue(), "gTTS"


def _read_frame() -> np.ndarray | None:
    if "frame" in request.files:
        encoded = request.files["frame"].read()
    elif request.mimetype in ("application/octet-stream", "image/jpeg", "image/png", "image/webp"):
        encoded = request.get_data(cache=False)
    else:
        payload = request.get_json(silent=True) or {}
        image_data = payload.get("image") or payload.get("image_base64") or payload.get("frame")
        if not isinstance(image_data, str):
            return None
        if "," in image_data:
            image_data = image_data.split(",", 1)[1]
        try:
            encoded = base64.b64decode(image_data, validate=True)
        except (binascii.Error, ValueError):
            return None
    if not encoded:
        return None
    image = cv2.imdecode(np.frombuffer(encoded, dtype=np.uint8), cv2.IMREAD_COLOR)
    return image


@app.get("/health")
def health():
    return jsonify(
        {
            "status": "ok",
            "pose_available": engine._landmarker is not None,
            "pose_error": engine.pose_error,
            "classifier_available": engine._model is not None,
            "classifier_error": engine.model_error,
            "supported_alert_languages": SUPPORTED_LANGUAGES,
        }
    )


@app.post("/api/reset-baseline")
def reset_baseline():
    engine.reset_baseline()
    return jsonify({"status": "ok", "rep_count": 0, "fatigue_drift": 0})


@app.post("/api/tts")
def generate_speech():
    payload = request.get_json(silent=True) or {}
    text = payload.get("text")
    language = payload.get("lang")
    if not isinstance(text, str) or not text.strip() or len(text) > 400:
        return jsonify({"error": "Provide text between 1 and 400 characters."}), 400
    if language not in TTS_LANGUAGES:
        return jsonify({"error": "Supported TTS languages are en, ta, ml, te, and hi."}), 400
    try:
        audio, provider = _synthesize_speech(text.strip(), TTS_LANGUAGES[language])
    except ImportError:
        return jsonify({"error": "Server speech fallback is unavailable; install gTTS."}), 503
    except Exception:
        app.logger.warning("Server TTS synthesis failed for language %s", language)
        return jsonify({"error": "Speech generation failed; check the network and retry."}), 502
    return Response(
        audio,
        mimetype="audio/mpeg",
        headers={"Cache-Control": "private, max-age=86400", "X-TTS-Provider": provider},
    )


@app.post("/api/analyze-frame")
def analyze_frame():
    frame = _read_frame()
    if frame is None:
        return jsonify({"error": "Send a valid image frame as base64 or multipart form data."}), 400
    result = engine.analyze_frame(frame)
    result.setdefault("issue_zone", "NONE")
    result.setdefault("issue_title", "No Localized Issue Detected")
    result.setdefault("consequence_text", "No specific issue is currently isolated; continue to monitor your form.")
    result.setdefault("correct_cue", "Keep a steady tempo and track your knees over your mid-foot.")
    result.setdefault("focus_landmarks", [])
    result.setdefault("mistake_label", "")
    result.setdefault("mistake_landmarks", [])
    result.setdefault("pose_landmarks", [])
    result.setdefault("pose_connections", [])
    return jsonify(result)


@app.errorhandler(413)
def request_too_large(_error):
    return jsonify({"error": "Frame payload is too large; send a smaller image."}), 413


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, threaded=True)