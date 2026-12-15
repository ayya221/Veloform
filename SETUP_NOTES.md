# VeloForm

## Backend setup (Windows PowerShell)

From the project root in PowerShell:

```powershell
py -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r backend\requirements.txt
```

If PowerShell blocks activation for this terminal, run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned` and activate again.

## Offline pose model

The MediaPipe Pose Landmarker Lite model file `pose_landmarker_lite.task` should be stored directly in `backend\`:

```text
backend\pose_landmarker_lite.task
```

Keep the model file local so pose tracking does not need to fetch it over venue Wi-Fi at runtime. If the automatic download is blocked, download the official MediaPipe Pose Landmarker Lite model in a browser on another network and copy it to this path.

## Verify Python packages

With the backend virtual environment activated, run:

```powershell
python -c "import cv2, mediapipe, sklearn, flask, flask_cors, numpy, joblib; print('Python package imports OK')"
```

## Run the demo

Open two PowerShell terminals from the project root. In the first, start the Flask API with the root virtual environment:

```powershell
.\venv\Scripts\Activate.ps1
python backend\app.py
```

In the second, serve the zero-build frontend on port 5173:

```powershell
cd frontend
py -m http.server 5173
```

Open `http://localhost:5173` in a browser. Allow webcam access, or upload a recorded squat video. The frontend is plain HTML, CSS, and JavaScript and requires no npm packages or build step. Flask listens on `http://127.0.0.1:5000`; check `http://127.0.0.1:5000/health` if the dashboard reports that analysis is disconnected.

Use **Reset baseline** between demo runs. Fatigue drift compares completed reps with the first two completed reps in the current run. If the local pose model cannot initialize, Flask remains available and reports that pose detection is unavailable instead of exiting.

## Optional ElevenLabs voice

The `/api/tts` endpoint uses ElevenLabs when `ELEVENLABS_API_KEY` is set in the same PowerShell session before starting Flask. `ELEVENLABS_VOICE_ID` is optional; when omitted, the configured default multilingual voice is used. If the key is absent or ElevenLabs fails, the endpoint falls back to gTTS.

```powershell
$env:ELEVENLABS_API_KEY = "YOUR_ELEVENLABS_API_KEY"
# Optional: set this to a voice ID available in your ElevenLabs account.
$env:ELEVENLABS_VOICE_ID = "YOUR_ELEVENLABS_VOICE_ID"
python backend\app.py
```
