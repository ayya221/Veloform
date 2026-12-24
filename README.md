# VeloForm

VeloForm is a zero-build squat-form demo with live webcam, video, and photo analysis. It uses MediaPipe Pose Landmarker Lite to draw a full-body skeleton, isolates detected form issues, estimates risk and fatigue drift, and provides a correct-form reference guide.

## Quick start

Install the backend packages and run the Flask API:

```powershell
install python -m pip install -r backend\requirements.txt
python backend\app.py
```

In a second terminal, serve the frontend:

```powershell
cd frontend
py -m http.server 5173
```

Open `http://localhost:5173`. See [SETUP_NOTES.md](SETUP_NOTES.md) for virtual-environment setup, the bundled pose model, and optional ElevenLabs configuration.

## Runtime

The frontend is plain HTML, CSS, and JavaScript. The backend exposes `/health`, `/api/reset-baseline`, `/api/analyze-frame`, and `/api/tts`. Browser speech is preferred when a matching voice exists; server TTS uses optional ElevenLabs configuration and falls back to gTTS.
