# VideoMind AI — Local Backend (Step 6)

This is a local FastAPI backend starter. It provides a health check and a real video-trimming endpoint powered by FFmpeg.

## Requirements
- Windows 10/11
- Python 3.11 or newer
- FFmpeg installed and available in PATH

## Start
1. Install FFmpeg from https://www.gyan.dev/ffmpeg/builds/ (choose a current release essentials build), extract it, and add its `bin` folder to Windows PATH.
2. Double-click `start-backend.bat`.
3. Wait until Uvicorn says it is running on `http://127.0.0.1:8000`.
4. Open http://127.0.0.1:8000/api/health

A healthy response should include `"status":"ok"` and `"ffmpeg_available":true`.

## API docs
Open http://127.0.0.1:8000/docs

## Important
- This backend runs on your own laptop. It is not hosted by GitHub Pages.
- Do not expose port 8000 to the public internet.
- Uploaded videos are processed locally and temporary input files are deleted after processing.
- The frontend still needs a follow-up integration step to call this backend.
- AI image-to-video generation is not included yet; it requires a compatible GPU/model runtime.
