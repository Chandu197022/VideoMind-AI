
from pathlib import Path
import shutil
import subprocess
import uuid
import logging

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

# Logging configuration
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s"
)

logger = logging.getLogger("videomind")

# Storage directories
BASE_DIR = Path(__file__).resolve().parent.parent
UPLOAD_DIR = BASE_DIR / "storage" / "uploads"
OUTPUT_DIR = BASE_DIR / "storage" / "outputs"

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# FastAPI application
app = FastAPI(
    title="VideoMind AI Cloud Engine",
    version="0.3.0"
)

# CORS configuration
ALLOWED_ORIGINS = [
    "https://videomind-ai-roan.vercel.app",
    "https://chandu197022.github.io",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Locate FFmpeg
def ffmpeg_path():
    path = shutil.which("ffmpeg")

    if not path:
        logger.error("[FFMPEG] FFmpeg is unavailable")

        raise HTTPException(
            status_code=503,
            detail="FFmpeg is unavailable on the server."
        )

    logger.info("[FFMPEG] Found FFmpeg: %s", path)
    return path


# Generate unique output filename
def safe_output_path(suffix=".mp4"):
    return OUTPUT_DIR / f"{uuid.uuid4().hex}{suffix}"


# Root endpoint
@app.get("/")
def root():
    return {
        "name": "VideoMind AI Cloud Engine",
        "status": "running"
    }


# Health endpoint
@app.get("/api/health")
def health():
    ffmpeg = shutil.which("ffmpeg")

    return {
        "status": "ok",
        "ffmpeg_available": bool(ffmpeg),
        "message": "VideoMind AI cloud backend is running."
    }


# Video trimming endpoint
@app.post("/api/trim")
async def trim_video(
    file: UploadFile = File(...),
    start_seconds: float = Form(...),
    duration_seconds: float = Form(...),
):
    input_path = None
    output_path = None

    logger.info("[TRIM] Request received")

    try:
        # Validate uploaded file
        if not file.filename:
            raise HTTPException(
                status_code=400,
                detail="Please select a video file."
            )

        logger.info("[TRIM] Filename: %s", file.filename)

        if start_seconds < 0 or duration_seconds <= 0:
            raise HTTPException(
                status_code=400,
                detail="Start time must be zero or greater and duration must be positive."
            )

        allowed_formats = {
            ".mp4", ".mov", ".mkv", ".webm", ".avi"
        }

        extension = Path(file.filename).suffix.lower()

        if extension not in allowed_formats:
            raise HTTPException(
                status_code=400,
                detail="Unsupported video format."
            )

        logger.info(
            "[TRIM] Start: %s seconds | Duration: %s seconds",
            start_seconds,
            duration_seconds
        )

        # Locate FFmpeg
        ffmpeg = ffmpeg_path()

        # Create unique file paths
        input_path = UPLOAD_DIR / f"{uuid.uuid4().hex}{extension}"
        output_path = safe_output_path(".mp4")

        # Save uploaded video
        logger.info("[TRIM] Upload saving started")

        with input_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        file_size = input_path.stat().st_size

        logger.info(
            "[TRIM] Upload saved successfully: %s bytes",
            file_size
        )

        if file_size == 0:
            raise HTTPException(
                status_code=400,
                detail="Uploaded video is empty."
            )

        # FFmpeg command
        command = [
            ffmpeg,
            "-y",
            "-ss", str(start_seconds),
            "-i", str(input_path),
            "-t", str(duration_seconds),
            "-c:v", "libx264",
            "-preset", "veryfast",
            "-c:a", "aac",
            "-movflags", "+faststart",
            str(output_path),
        ]

        logger.info("[TRIM] FFmpeg processing started")

        # Run FFmpeg
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            timeout=900
        )

        logger.info(
            "[TRIM] FFmpeg finished with exit code: %s",
            result.returncode
        )

        # Check FFmpeg result
        if result.returncode != 0 or not output_path.exists():
            detail = (
                result.stderr[-1800:]
                if result.stderr
                else "FFmpeg could not process this video."
            )

            logger.error("[TRIM] FFmpeg failed: %s", detail)

            raise HTTPException(
                status_code=422,
                detail=detail
            )

        output_size = output_path.stat().st_size

        logger.info(
            "[TRIM] Processing successful. Output size: %s bytes",
            output_size
        )

        # Return processed video
        logger.info("[TRIM] Sending processed video to client")

        return FileResponse(
            output_path,
            media_type="video/mp4",
            filename="videomind-trimmed.mp4",
            background=BackgroundTask(
                lambda: output_path.unlink(missing_ok=True)
            )
        )

    except subprocess.TimeoutExpired:
        logger.error("[TRIM] FFmpeg processing timed out")

        if output_path:
            output_path.unlink(missing_ok=True)

        raise HTTPException(
            status_code=408,
            detail="Video processing timed out."
        )

    except HTTPException:
        raise

    except Exception:
        logger.exception("[TRIM] Unexpected processing error")

        if output_path:
            output_path.unlink(missing_ok=True)

        raise HTTPException(
            status_code=500,
            detail="An unexpected video processing error occurred."
        )

    finally:
        if input_path:
            input_path.unlink(missing_ok=True)

        await file.close()

        logger.info("[TRIM] Request cleanup completed")
