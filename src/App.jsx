import { useState, useRef } from 'react';
import axios from 'axios';
import RecordRTC from 'recordrtc';
import './App.css';
import maxLogo from './assets/max-logo.svg';

function App() {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('record');
  const [selectedFileName, setSelectedFileName] = useState('');
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const blobToBase64 = (blob) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result;
        if (typeof result === 'string') {
          const base64 = result.split(',')[1];
          resolve(base64);
        } else {
          reject(new Error('Unsupported audio content.'));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read audio data.'));
      reader.readAsDataURL(blob);
    });

  const extractErrorMessage = (err, fallback) => {
    if (axios.isAxiosError(err)) {
      return err.response?.data?.error?.message || err.message || fallback;
    }
    return fallback;
  };

  const convertBlobToBase64 = async (blob) => {
    const base64 = await blobToBase64(blob);
    return { base64, format: 'wav', mimeType: 'audio/wav' };
  };

  const startRecording = async () => {
    try {
      setError('');
      setTranscript('');
      setSelectedFileName('');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const recorder = new RecordRTC(stream, {
        type: 'audio',
        mimeType: 'audio/webm',
      });

      recorderRef.current = recorder;
      recorder.startRecording();
      setIsRecording(true);
    } catch (err) {
      setError('Error accessing microphone.');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current) {
      recorderRef.current.stopRecording(async () => {
        const blob = recorderRef.current.getBlob();
        await processAudio(blob);
        if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
        setIsRecording(false);
      });
    }
  };

  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;
    if (!file.type.match('audio.*')) {
      setError('Please upload an audio file.');
      return;
    }
    setError('');
    setTranscript('');
    setSelectedFileName(file.name);
    processAudio(file);
  };

  const processAudio = async (blob) => {
    try {
      setIsLoading(true);
      const { base64, format, mimeType } = await convertBlobToBase64(blob);
      const text = await transcribeAudio(base64, { format, mimeType });
      setTranscript(text || 'No transcript received.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Error processing audio.'));
    } finally {
      setIsLoading(false);
    }
  };

  const transcribeAudio = async (base64Audio, meta) => {
    const { format, mimeType } = meta;
    const response = await axios.post(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'input_text', text: 'Transcribe this audio to text.' },
              {
                type: 'input_audio',
                input_audio: { data: base64Audio, format, mime_type: mimeType },
              },
            ],
          },
        ],
      },
      {
        headers: {
          Authorization: `Bearer ${import.meta.env.VITE_OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );
    const content = response.data?.choices?.[0]?.message?.content;
    return Array.isArray(content)
      ? content.map(c => c.text || c).join(' ')
      : content || '';
  };

  return (
    <div className="app">
      <header className="app-header glass">
        <div className="logo-group">
          <img src={maxLogo} alt="Max Logo" className="logo" />
          <div>
            <h1 className="brand">Audio Transcribe</h1>
            <p className="subtitle">Turn voice into text instantly</p>
          </div>
        </div>
        <div className="header-actions">
          <span className="tag">Powered by Max</span>
          <a href="https://github.com/" target="_blank" rel="noreferrer" className="github-link">
            GitHub
          </a>
        </div>
      </header>

      <main className="main-content">
        <section className="hero">
          <h2>Transcribe audio effortlessly</h2>
          <p>Record or upload your audio files and get clean, accurate transcripts instantly.</p>
          <div className="mode-switch">
            <button
              className={`mode-btn ${mode === 'record' ? 'active' : ''}`}
              onClick={() => setMode('record')}
            >
              🎙 Record
            </button>
            <button
              className={`mode-btn ${mode === 'upload' ? 'active' : ''}`}
              onClick={() => setMode('upload')}
            >
              📁 Upload
            </button>
          </div>
        </section>

        <section className="interaction">
          {isLoading ? (
            <div className="loader">Processing audio...</div>
          ) : mode === 'record' ? (
            <button
              className={`primary-btn ${isRecording ? 'stop' : ''}`}
              onClick={isRecording ? stopRecording : startRecording}
            >
              {isRecording ? 'Stop Recording' : 'Start Recording'}
            </button>
          ) : (
            <div>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept="audio/*"
                hidden
              />
              <button className="primary-btn" onClick={() => fileInputRef.current.click()}>
                Choose Audio File
              </button>
              {selectedFileName && <p className="file-name">{selectedFileName}</p>}
            </div>
          )}
          {error && <p className="error">{error}</p>}
        </section>

        <section className="transcript">
          <h3>Transcript</h3>
          <div className="transcript-box">
            {transcript || 'Your transcribed text will appear here.'}
          </div>
        </section>

        <section className="features">
          <h3>Why creators love Audio Transcribe</h3>
          <div className="feature-grid">
            <div className="feature-card">
              <h4>⚡ Instant results</h4>
              <p>Get accurate transcripts in seconds with blazing-fast processing.</p>
            </div>
            <div className="feature-card">
              <h4>🎧 Flexible inputs</h4>
              <p>Switch between live recording and uploads for podcasts or meetings.</p>
            </div>
            <div className="feature-card">
              <h4>📝 Ready to share</h4>
              <p>Copy and edit clean text transcripts for any workflow.</p>
            </div>
          </div>
        </section>

        <section className="workflow">
          <h3>How it works</h3>
          <ol>
            <li><strong>Capture:</strong> Record or upload your audio.</li>
            <li><strong>Transcribe:</strong> Max’s AI converts speech into text.</li>
            <li><strong>Use:</strong> Copy or export your transcript easily.</li>
          </ol>
        </section>

        <section className="testimonial">
          <p>“Audio Transcribe helped us generate meeting notes in minutes. Fast and flawless.”</p>
          <span>— Sarah Kapoor, WaveLabs</span>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-content">
          <span>© {new Date().getFullYear()} Audio Transcribe — Built by Max</span>
          <a href="https://github.com/" target="_blank" rel="noreferrer">GitHub</a>
        </div>
      </footer>
    </div>
  );
}

export default App;
