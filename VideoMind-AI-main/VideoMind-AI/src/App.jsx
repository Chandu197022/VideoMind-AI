
import { useEffect, useRef, useState } from 'react'
import {
  Aperture, ArrowUp, AudioLines, Bot, Check, ChevronDown, CircleHelp,
  Clapperboard, Clock3, Download, Film, FolderOpen, ImagePlus, Layers3,
  Menu, MoreHorizontal, Plus, Scissors, Settings2, Sparkles,
  Subtitles, Upload, Video, WandSparkles, X
} from 'lucide-react'

const API_BASE = 'https://videomind-ai-engine.onrender.com'

const suggestions = [
  { icon: ImagePlus, title: 'Animate an image', detail: 'Turn a still image into a moving clip' },
  { icon: Clapperboard, title: 'Create a video', detail: 'Start with a text prompt' },
  { icon: Subtitles, title: 'Add subtitles', detail: 'Make spoken content easier to follow' },
  { icon: Scissors, title: 'Edit a video', detail: 'Trim, join, or transform a clip' },
]

export default function App() {
  const [prompt, setPrompt] = useState('')
  const [messages, setMessages] = useState([])
  const [active, setActive] = useState('Create')
  const [file, setFile] = useState(null)
  const [notice, setNotice] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)

  // Cloud backend connection
  const [backendStatus, setBackendStatus] = useState('checking')

  // Video trimming
  const [startTime, setStartTime] = useState('0')
  const [duration, setDuration] = useState('10')
  const [processing, setProcessing] = useState(false)
  const [outputUrl, setOutputUrl] = useState('')
  const [outputName, setOutputName] = useState('trimmed-video.mp4')

  const fileRef = useRef(null)

  // Check Render backend connection
  async function checkBackend() {
    setBackendStatus('checking')

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 30000)

    try {
      const response = await fetch(`${API_BASE}/api/health`, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      })

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`)
      }

      const data = await response.json()

      if (data.status !== 'ok') {
        throw new Error('Health check failed')
      }

      setBackendStatus('connected')
    } catch (error) {
      console.error('VideoMind backend connection failed:', error)
      setBackendStatus('disconnected')
    } finally {
      clearTimeout(timeout)
    }
  }

  // Initial connection and automatic reconnection
  useEffect(() => {
    checkBackend()

    const interval = setInterval(() => {
      checkBackend()
    }, 60000)

    return () => clearInterval(interval)
  }, [])

  // Release generated video URL
  useEffect(() => {
    return () => {
      if (outputUrl) URL.revokeObjectURL(outputUrl)
    }
  }, [outputUrl])

  function chooseFile(e) {
    const selected = e.target.files?.[0]

    if (selected) {
      setFile(selected)
      setOutputUrl('')

      if (!selected.type.startsWith('video/')) {
        setNotice('Please select a video file for video trimming.')
      } else {
        setNotice(`${selected.name} selected successfully.`)
      }
    }
  }

  function removeFile() {
    setFile(null)
    setOutputUrl('')

    if (fileRef.current) {
      fileRef.current.value = ''
    }
  }

  // Video trimming using Render FFmpeg backend
  async function trimVideo() {
    if (!file || !file.type.startsWith('video/')) {
      setNotice('Please upload a video file first.')
      return
    }

    const start = Number(startTime)
    const length = Number(duration)

    if (!Number.isFinite(start) || start < 0) {
      setNotice('Enter a valid start time.')
      return
    }

    if (!Number.isFinite(length) || length <= 0) {
      setNotice('Duration must be greater than zero.')
      return
    }

    if (backendStatus !== 'connected') {
      setNotice('Cloud engine is not connected. Please check the connection and try again.')
      checkBackend()
      return
    }

    setProcessing(true)
    setNotice('Uploading and processing your video with FFmpeg...')
    setOutputUrl('')

    try {
      const formData = new FormData()

      formData.append('file', file)
      formData.append('start_seconds', String(start))
      formData.append('duration_seconds', String(length))

      const response = await fetch(`${API_BASE}/api/trim`, {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        let errorMessage = `Video processing failed (${response.status}).`

        try {
          const errorData = await response.json()
          errorMessage = errorData.detail || errorMessage
        } catch {
          // Use default error
        }

        throw new Error(errorMessage)
      }

      const videoBlob = await response.blob()

      if (!videoBlob.size) {
        throw new Error('The backend returned an empty video.')
      }

      const videoUrl = URL.createObjectURL(videoBlob)

      setOutputUrl(videoUrl)
      setOutputName('videomind-trimmed.mp4')
      setNotice('Video trimmed successfully! Preview or download your video.')

    } catch (error) {
      console.error('Video trimming error:', error)

      setNotice(
        `Processing error: ${error.message}. Please check your video and backend connection.`
      )
    } finally {
      setProcessing(false)
    }
  }

  function sendMessage(value = prompt) {
    const clean = value.trim()

    if (!clean && !file) return

    setMessages(prev => [
      ...prev,
      {
        role: 'user',
        text: clean || `Uploaded: ${file.name}`
      }
    ])

    setPrompt('')

    setNotice(
      'Your request is captured. Video trimming is available in the Video editor workspace. AI generation and chat engines are not connected yet.'
    )
  }

  function newProject() {
    setMessages([])
    setPrompt('')
    removeFile()
    setNotice('')
    setActive('Create')
  }

  const isVideo = file?.type.startsWith('video/')
  const showEditor = active === 'Video editor' || isVideo

  return (
    <div className="app-shell">

      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>

        <div className="brand">
          <div className="brand-mark"><Aperture size={21}/></div>

          <div>
            <strong>VideoMind</strong>
            <span>AI STUDIO</span>
          </div>

          <button
            className="icon-button mobile-close"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={18}/>
          </button>
        </div>

        <button className="new-project" onClick={newProject}>
          <Plus size={17}/> New project
        </button>

        <div className="nav-label">WORKSPACE</div>

        {[
          ['Create', Sparkles],
          ['Video editor', Film],
          ['Image to video', ImagePlus],
          ['Text to video', WandSparkles],
          ['Audio & voice', AudioLines],
          ['Subtitles', Subtitles]
        ].map(([label, Icon]) => (
          <button
            key={label}
            className={`nav-item ${active === label ? 'selected' : ''}`}
            onClick={() => {
              setActive(label)

              setNotice(
                label === 'Video editor'
                  ? 'Upload a video below to trim it using the cloud FFmpeg engine.'
                  : `${label} workspace selected. More processing features will be added step by step.`
              )

              setMenuOpen(false)
            }}
          >
            <Icon size={17}/>
            <span>{label}</span>

            {label === 'Image to video' && (
              <span className="soon">AI</span>
            )}
          </button>
        ))}

        <div className="nav-label projects-label">LIBRARY</div>

        <button
          className="nav-item"
          onClick={() => setNotice('Saved projects will appear here once project storage is connected.')}
        >
          <FolderOpen size={17}/>
          <span>My projects</span>
        </button>

        <button
          className="nav-item"
          onClick={() => setNotice('Recent generations will appear here after the generation engine is connected.')}
        >
          <Clock3 size={17}/>
          <span>Recent</span>
        </button>

        <div className="sidebar-bottom">

          <div className="local-card">
            <span className={`status-dot ${backendStatus === 'connected' ? 'online' : ''}`}/>

            <div>
              <strong>
                {backendStatus === 'connected'
                  ? 'Engine connected'
                  : backendStatus === 'checking'
                    ? 'Connecting engine'
                    : 'Engine offline'}
              </strong>

              <small>Cloud backend · Render</small>
            </div>
          </div>

          <button
            className="nav-item"
            onClick={() => setNotice('Settings will be added in a later build.')}
          >
            <Settings2 size={17}/>
            <span>Settings</span>
          </button>

          <button
            className="nav-item"
            onClick={() => setNotice('Help and setup instructions will be added as we build each feature.')}
          >
            <CircleHelp size={17}/>
            <span>Help & setup</span>
          </button>

          <div className="profile">
            <div className="avatar">V</div>

            <div>
              <strong>My workspace</strong>
              <small>Personal edition</small>
            </div>

            <MoreHorizontal size={18} className="muted"/>
          </div>

        </div>
      </aside>

      <main className="main">

        <header className="topbar">

          <div className="top-left">

            <button
              className="icon-button menu-toggle"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={20}/>
            </button>

            <span className="crumb">Workspace</span>
            <span className="slash">/</span>
            <strong>{active}</strong>

          </div>

          <div className="top-actions">

            <div className="local-pill">
              <span className={`status-dot ${backendStatus === 'connected' ? 'online' : ''}`}/>

              {backendStatus === 'connected'
                ? 'Engine connected'
                : backendStatus === 'checking'
                  ? 'Checking engine'
                  : 'Engine offline'}
            </div>

            <button
              className="icon-button"
              title="Check backend connection"
              onClick={checkBackend}
            >
              <Settings2 size={18}/>
            </button>

          </div>
        </header>

        <section className="content">

          <div className="welcome">

            <div className="eyebrow">
              <Sparkles size={14}/> YOUR PERSONAL CREATIVE STUDIO
            </div>

            <h1>What do you want to <span>create?</span></h1>

            <p>
              Describe your idea. VideoMind will help turn it into a video.
            </p>

          </div>

          <div className="composer-wrap">

            {messages.length > 0 && (

              <div className="conversation">

                {messages.map((m, i) => (
                  <div className="message user-message" key={i}>
                    <div className="message-avatar">You</div>
                    <p>{m.text}</p>
                  </div>
                ))}

                <div className="assistant-note">
                  <div className="assistant-avatar"><Bot size={17}/></div>

                  <p>
                    Thanks! Your request is captured. Use the Video editor workspace to trim a video.
                  </p>
                </div>

              </div>
            )}

            <div className="composer">

              {file && (

                <div className="file-chip">
                  <Film size={14}/>
                  <span>{file.name}</span>

                  <button onClick={removeFile} aria-label="Remove file">
                    <X size={14}/>
                  </button>
                </div>

              )}

              <textarea
                value={prompt}
                onChange={e => setPrompt(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    sendMessage()
                  }
                }}
                placeholder="Describe the video you want to create or edit..."
                rows={3}
              />

              <div className="composer-footer">

                <div className="composer-tools">

                  <button
                    className="tool-button"
                    onClick={() => fileRef.current?.click()}
                  >
                    <Upload size={16}/>
                    <span>Upload</span>
                  </button>

                  <input
                    ref={fileRef}
                    type="file"
                    accept="video/*"
                    hidden
                    onChange={chooseFile}
                  />

                  <button
                    className="tool-button"
                    onClick={() => fileRef.current?.click()}
                  >
                    <Layers3 size={16}/>
                    <span>Media</span>
                  </button>

                  <button
                    className="model-select"
                    onClick={() => setNotice('Model selection will appear after we configure free AI model options.')}
                  >
                    Auto mode <ChevronDown size={14}/>
                  </button>

                </div>

                <button
                  className="send-button"
                  onClick={() => sendMessage()}
                  disabled={!prompt.trim() && !file}
                  aria-label="Send prompt"
                >
                  <ArrowUp size={18}/>
                </button>

              </div>

            </div>

            <div className="composer-hint">
              Press <kbd>Enter</kbd> to send · <kbd>Shift + Enter</kbd> for a new line
            </div>

          </div>

          {/* VIDEO EDITOR */}

          {showEditor && (

            <div className="video-editor-panel">

              <div className="section-heading">

                <div>
                  <h2><Scissors size={19}/> Video trimming studio</h2>
                  <p>Trim your video using the cloud FFmpeg engine.</p>
                </div>

                <span className="beta-tag">CLOUD ENGINE</span>

              </div>

              <div className="backend-info">

                <span className={`status-dot ${backendStatus === 'connected' ? 'online' : ''}`}/>

                <span>
                  {backendStatus === 'connected'
                    ? 'Your cloud video engine is connected.'
                    : backendStatus === 'checking'
                      ? 'Connecting to your cloud video engine...'
                      : 'Cloud engine is unavailable. Check your connection.'}
                </span>

                <button className="tool-button" onClick={checkBackend}>
                  Check again
                </button>

              </div>

              {!isVideo ? (

                <div className="video-upload-area">

                  <Video size={30}/>

                  <strong>Upload a video to get started</strong>

                  <p>Select an MP4 or another supported video file.</p>

                  <button
                    className="tool-button"
                    onClick={() => fileRef.current?.click()}
                  >
                    <Upload size={16}/> Choose video
                  </button>

                </div>

              ) : (

                <div className="trim-controls">

                  <div className="selected-video">

                    <Film size={19}/>

                    <div>
                      <strong>{file.name}</strong>
                      <small>{(file.size / (1024 * 1024)).toFixed(2)} MB</small>
                    </div>

                    <button className="tool-button" onClick={removeFile}>
                      Remove
                    </button>

                  </div>

                  <div className="trim-inputs">

                    <label>
                      Start time (seconds)

                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={startTime}
                        onChange={e => setStartTime(e.target.value)}
                      />
                    </label>

                    <label>
                      Duration (seconds)

                      <input
                        type="number"
                        min="0.1"
                        step="0.1"
                        value={duration}
                        onChange={e => setDuration(e.target.value)}
                      />
                    </label>

                  </div>

                  <button
                    className="trim-button"
                    onClick={trimVideo}
                    disabled={processing || backendStatus !== 'connected'}
                  >
                    {processing
                      ? 'Processing video...'
                      : <><Scissors size={17}/> Trim video</>}
                  </button>

                  {outputUrl && (

                    <div className="trim-result">

                      <div className="result-heading">
                        <Check size={18}/> Your trimmed video is ready
                      </div>

                      <video
                        src={outputUrl}
                        controls
                        className="video-preview"
                      />

                      <a
                        className="download-button"
                        href={outputUrl}
                        download={outputName}
                      >
                        <Download size={17}/> Download MP4
                      </a>

                    </div>

                  )}

                </div>

              )}

            </div>

          )}

          {notice && (

            <div className="notice">

              <div>
                <Sparkles size={16}/>
                <span>{notice}</span>
              </div>

              <button
                onClick={() => setNotice('')}
                aria-label="Dismiss"
              >
                <X size={15}/>
              </button>

            </div>

          )}

          <div className="section-heading">

            <div>
              <h2>Start with a workflow</h2>
              <p>Choose a creative task to get started.</p>
            </div>

            <span className="beta-tag">PERSONAL BETA</span>

          </div>

          <div className="workflow-grid">

            {suggestions.map(({ icon: Icon, title, detail }) => (

              <button
                className="workflow-card"
                key={title}
                onClick={() => {

                  if (title === 'Edit a video') {
                    setActive('Video editor')
                  }

                  setPrompt(
                    title === 'Animate an image'
                      ? 'Animate this image with natural, cinematic movement.'
                      : title === 'Create a video'
                        ? 'Create a video about '
                        : title === 'Add subtitles'
                          ? 'Add accurate subtitles to this video.'
                          : 'Help me edit this video.'
                  )

                  setNotice(`${title}: add your details in the prompt above.`)

                }}
              >

                <div className="workflow-icon">
                  <Icon size={19}/>
                </div>

                <strong>{title}</strong>
                <span>{detail}</span>

                <ArrowUp className="card-arrow" size={16}/>

              </button>

            ))}

          </div>

          <div className="bottom-tip">

            <div className="tip-icon">
              <Bot size={18}/>
            </div>

            <div>
              <strong>Built for your ideas, not subscriptions.</strong>

              <p>
                This is your private VideoMind workspace. Video trimming uses your cloud FFmpeg engine. AI generation and chat features will be connected step by step using free and open-source tools.
              </p>
            </div>

          </div>

          <footer>
            <span>VIDEOMIND AI</span>
            <span>Private creative workspace · Free & open-source foundation</span>
          </footer>

        </section>

      </main>

    </div>
  )
}
