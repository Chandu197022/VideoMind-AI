from pathlib import Path
import shutil
import subprocess
import uuid

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOAD_DIR = BASE_DIR / "storage" / "uploads"
OUTPUT_DIR = BASE_DIR / "storage" / "outputs"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="VideoMind AI Local Engine", version="0.1.0")

# Allow the deployed GitHub Pages frontend and local development frontend.
# Add your exact GitHub Pages origin here if your repository name differs.
ALLOWED_ORIGINS = [
    "https://*.github.io",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://github.io", "https://chandu197022.github.io"],
    allow_origin_regex=r"https://[a-zA-Z0-9-]+\.github\.io",
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

def ffmpeg_path():
    path = shutil.which("ffmpeg")
    if not path:
        raise HTTPException(
            status_code=503,
            detail="FFmpeg was not found. Install FFmpeg and make sure it is available in PATH.",
        )
    return path

def safe_output_path(suffix=".mp4"):
    return OUTPUT_DIR / f"{uuid.uuid4().hex}{suffix}"

@app.get("/")
def root():
    return {"name": "VideoMind AI Local Engine", "status": "running"}

@app.get("/api/health")
def health():
    ffmpeg = shutil.which("ffmpeg")
    return {
        "status": "ok",
        "ffmpeg_available": bool(ffmpeg),
        "message": "Local backend is running.",
    }

@app.post("/api/trim")
async def trim_video(
    file: UploadFile = File(...),
    start_seconds: float = Form(...),
    duration_seconds: float = Form(...),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Please select a video file.")
    if start_seconds < 0 or duration_seconds <= 0:
        raise HTTPException(status_code=400, detail="Start must be zero or greater and duration must be positive.")

    allowed = {".mp4", ".mov", ".mkv", ".webm", ".avi"}
    extension = Path(file.filename).suffix.lower()
    if extension not in allowed:
        raise HTTPException(status_code=400, detail="Unsupported video format.")

    ffmpeg = ffmpeg_path()
    input_path = UPLOAD_DIR / f"{uuid.uuid4().hex}{extension}"
    output_path = safe_output_path(".mp4")

    try:
        with input_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        command = [
            ffmpeg, "-y", "-ss", str(start_seconds),
            "-i", str(input_path), "-t", str(duration_seconds),
            "-c:v", "libx264", "-preset", "veryfast",
            "-c:a", "aac", "-movflags", "+faststart",
            str(output_path),
        ]
        result = subprocess.run(command, capture_output=True, text=True, timeout=900)
        if result.returncode != 0 or not output_path.exists():
            detail = result.stderr[-1800:] if result.stderr else "FFmpeg could not process this video."
            raise HTTPException(status_code=422, detail=detail)

        return FileResponse(
            output_path,
            media_type="video/mp4",
            filename="videomind-trimmed.mp4",
            background=BackgroundTask(lambda: output_path.unlink(missing_ok=True)),
        )
    except subprocess.TimeoutExpired:
        output_path.unlink(missing_ok=True)
        raise HTTPException(status_code=408, detail="Video processing timed out.")
    finally:
        input_path.unlink(missing_ok=True)
        await file.close()
