# VideoMind AI

A private, local-first AI video studio frontend built with React and Vite.

## What is included

- Chat-style creative workspace
- Image, video, and audio file selection
- Workflow shortcuts for image-to-video, text-to-video, editing, and subtitles
- Responsive dark interface
- GitHub Pages deployment workflow

**Important:** This repository currently contains the frontend interface. Actual AI generation and video processing are not connected yet. Those require a backend and a compatible GPU/model runtime. GitHub Pages hosts static frontend files only; it does not run Python, FFmpeg, ComfyUI, or AI models.

## Run locally (optional)

Install Node.js, then run:

```bash
npm install
npm run dev
```

## Deploy to GitHub Pages

1. Create a new GitHub repository named `VideoMind-AI` (or another name).
2. Upload the contents of this folder to the repository root. Do not upload the enclosing ZIP.
3. Open **Settings → Pages** in the repository.
4. Under **Build and deployment**, choose **GitHub Actions**.
5. Open the **Actions** tab and allow the workflow to run.
6. When it succeeds, GitHub will show the published Pages URL under Settings → Pages.

The included workflow builds the Vite app and deploys it to GitHub Pages automatically whenever you push to the `main` branch.

## Privacy

The frontend does not include analytics, account sign-in, or external AI API calls. Uploaded files are only selected in the browser in this starter interface; they are not uploaded to a server.
