import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Copy,
  Download,
  Languages,
  Loader2,
  Mic,
  MicOff,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface LanguageOption {
  code: string;
  label: string;
}

const TARGET_LANGUAGES: LanguageOption[] = [
  { code: 'es', label: 'Spanish' },
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'ar', label: 'Arabic' },
  { code: 'ur', label: 'Urdu' },
  { code: 'hi', label: 'Hindi' },
  { code: 'zh-CN', label: 'Chinese (Simplified)' },
  { code: 'zh-TW', label: 'Chinese (Traditional)' },
  { code: 'ja', label: 'Japanese' },
  { code: 'ko', label: 'Korean' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'it', label: 'Italian' },
  { code: 'ru', label: 'Russian' },
  { code: 'tr', label: 'Turkish' },
  { code: 'nl', label: 'Dutch' },
  { code: 'pl', label: 'Polish' },
  { code: 'sv', label: 'Swedish' },
  { code: 'da', label: 'Danish' },
  { code: 'fi', label: 'Finnish' },
  { code: 'no', label: 'Norwegian' },
  { code: 'el', label: 'Greek' },
  { code: 'he', label: 'Hebrew' },
  { code: 'fa', label: 'Persian' },
  { code: 'bn', label: 'Bengali' },
  { code: 'pa', label: 'Punjabi' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'mr', label: 'Marathi' },
  { code: 'gu', label: 'Gujarati' },
  { code: 'th', label: 'Thai' },
  { code: 'vi', label: 'Vietnamese' },
  { code: 'id', label: 'Indonesian' },
  { code: 'ms', label: 'Malay' },
  { code: 'tl', label: 'Filipino (Tagalog)' },
  { code: 'uk', label: 'Ukrainian' },
  { code: 'cs', label: 'Czech' },
  { code: 'ro', label: 'Romanian' },
  { code: 'hu', label: 'Hungarian' },
  { code: 'sk', label: 'Slovak' },
  { code: 'bg', label: 'Bulgarian' },
  { code: 'hr', label: 'Croatian' },
  { code: 'sr', label: 'Serbian' },
  { code: 'ca', label: 'Catalan' },
  { code: 'sw', label: 'Swahili' },
  { code: 'am', label: 'Amharic' },
  { code: 'af', label: 'Afrikaans' },
  { code: 'az', label: 'Azerbaijani' },
  { code: 'ka', label: 'Georgian' },
  { code: 'hy', label: 'Armenian' },
  { code: 'kk', label: 'Kazakh' },
  { code: 'uz', label: 'Uzbek' },
  { code: 'si', label: 'Sinhala' },
  { code: 'ne', label: 'Nepali' },
  { code: 'my', label: 'Burmese' },
  { code: 'km', label: 'Khmer' },
  { code: 'lo', label: 'Lao' },
  { code: 'mn', label: 'Mongolian' },
  { code: 'sq', label: 'Albanian' },
  { code: 'bs', label: 'Bosnian' },
  { code: 'et', label: 'Estonian' },
  { code: 'lv', label: 'Latvian' },
  { code: 'lt', label: 'Lithuanian' },
  { code: 'sl', label: 'Slovenian' },
  { code: 'mk', label: 'Macedonian' },
  { code: 'is', label: 'Icelandic' },
  { code: 'ga', label: 'Irish' },
  { code: 'cy', label: 'Welsh' },
  { code: 'eu', label: 'Basque' },
  { code: 'gl', label: 'Galician' },
  { code: 'zu', label: 'Zulu' },
  { code: 'yo', label: 'Yoruba' },
];

const PRESET_VOICES = [
  { id: '', label: 'Mirror Speaker Voice' },
  { id: 'Kore', label: 'Kore' },
  { id: 'Puck', label: 'Puck' },
  { id: 'Charon', label: 'Charon' },
  { id: 'Fenrir', label: 'Fenrir' },
  { id: 'Zephyr', label: 'Zephyr' },
  { id: 'Aoede', label: 'Aoede' },
  { id: 'Leda', label: 'Leda' },
  { id: 'Orus', label: 'Orus' },
  { id: 'Sadachbia', label: 'Sadachbia' },
  { id: 'Sulafat', label: 'Sulafat' },
];

interface TranscriptEntry {
  id: string;
  side: 'input' | 'output';
  text: string;
  timestamp: string;
}

type ConnectionState = 'idle' | 'connecting' | 'live' | 'error';

function float32ToPcm16Base64(samples: Float32Array, inputRate: number, targetRate = 16000): string {
  let processed = samples;
  if (Math.abs(inputRate - targetRate) > 100) {
    const ratio = inputRate / targetRate;
    const outLength = Math.max(1, Math.floor(samples.length / ratio));
    const resampled = new Float32Array(outLength);
    for (let i = 0; i < outLength; i += 1) {
      const idx = i * ratio;
      const left = Math.floor(idx);
      const right = Math.min(samples.length - 1, left + 1);
      const frac = idx - left;
      resampled[i] = samples[left] * (1 - frac) + samples[right] * frac;
    }
    processed = resampled;
  }

  const buffer = new ArrayBuffer(processed.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < processed.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, processed[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const byteLen = binary.length;
  const bytes = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(byteLen / 2);
  const view = new DataView(bytes.buffer);
  const floats = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    floats[i] = view.getInt16(i * 2, true) / 32768;
  }
  return floats;
}

export function LiveTranslatePage() {
  const [targetLang, setTargetLang] = useState('es');
  const [voiceName, setVoiceName] = useState('');
  const [echoTarget, setEchoTarget] = useState(false);
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);
  const [connState, setConnState] = useState<ConnectionState>('idle');
  const [micMuted, setMicMuted] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [entries, setEntries] = useState<TranscriptEntry[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const meterRafRef = useRef<number | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const micMutedRef = useRef(micMuted);
  const speakerMutedRef = useRef(speakerMuted);
  const sessionReadyRef = useRef(false);

  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);

  useEffect(() => {
    speakerMutedRef.current = speakerMuted;
  }, [speakerMuted]);

  useEffect(() => {
    fetch('/api/live-translate/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean } | null) => {
        if (data && typeof data.configured === 'boolean') {
          setServerConfigured(data.configured);
        }
      })
      .catch(() => {
        setServerConfigured(false);
      });
  }, []);

  const stopPlaybackQueue = useCallback(() => {
    activeSourcesRef.current.forEach((node) => {
      try {
        node.stop();
      } catch {
        // Already ended
      }
    });
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  }, []);

  const playPcm24kChunk = useCallback((base64Audio: string) => {
    if (speakerMutedRef.current) return;
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const floats = base64Pcm16ToFloat32(base64Audio);
    if (floats.length === 0) return;

    const buffer = ctx.createBuffer(1, floats.length, 24000);
    buffer.copyToChannel(new Float32Array(floats), 0);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.015, nextStartTimeRef.current);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.add(src);
    src.onended = () => {
      activeSourcesRef.current.delete(src);
    };
    src.start(startAt);
  }, []);

  const appendTranscript = useCallback((side: 'input' | 'output', chunk: string) => {
    const clean = chunk.trim();
    if (!clean) return;
    setEntries((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.side === side && Date.now() - Date.parse(last.timestamp) < 6000) {
        const merged =
          last.text.endsWith('-') || /^[.,!?;:]/.test(clean)
            ? `${last.text}${clean}`
            : `${last.text} ${clean}`;
        return [...prev.slice(0, -1), { ...last, text: merged, timestamp: new Date().toISOString() }];
      }
      return [
        ...prev.slice(-119),
        {
          id: `${side}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          side,
          text: clean,
          timestamp: new Date().toISOString(),
        },
      ];
    });
  }, []);

  const stopSession = useCallback(() => {
    sessionReadyRef.current = false;
    if (meterRafRef.current !== null) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    setMicLevel(0);

    stopPlaybackQueue();

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      sourceNodeRef.current = null;
    }
    analyserRef.current = null;

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'stop' }));
        }
        ws.close();
      } catch {
        // Ignore
      }
    }

    setConnState((prev) => (prev === 'error' ? 'error' : 'idle'));
  }, [stopPlaybackQueue]);

  useEffect(() => {
    return () => {
      stopSession();
    };
  }, [stopSession]);

  const startSession = async () => {
    setErrorMsg('');
    setConnState('connecting');
    sessionReadyRef.current = false;

    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Microphone capture is not supported in this browser.');
      setConnState('error');
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Microphone permission denied: ${err.message}`
          : 'Please allow microphone access to start live translation.'
      );
      setConnState('error');
      return;
    }

    mediaStreamRef.current = stream;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    const inputCtx = new AudioCtx({ sampleRate: 16000 });
    const outputCtx = new AudioCtx({ sampleRate: 24000 });
    inputCtxRef.current = inputCtx;
    outputCtxRef.current = outputCtx;
    nextStartTimeRef.current = 0;

    if (inputCtx.state === 'suspended') await inputCtx.resume();
    if (outputCtx.state === 'suspended') await outputCtx.resume();

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/api/live-translate`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'start',
          targetLanguageCode: targetLang,
          echoTargetLanguage: echoTarget,
          ...(voiceName ? { voiceName } : {}),
        })
      );
    };

    ws.onmessage = (event) => {
      let msg: { type?: string; data?: string; text?: string; message?: string };
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }

      if (msg.type === 'ready') {
        sessionReadyRef.current = true;
        setConnState('live');
        return;
      }
      if (msg.type === 'audio' && msg.data) {
        playPcm24kChunk(msg.data);
        return;
      }
      if (msg.type === 'inputTranscript' && msg.text) {
        appendTranscript('input', msg.text);
        return;
      }
      if (msg.type === 'outputTranscript' && msg.text) {
        appendTranscript('output', msg.text);
        return;
      }
      if (msg.type === 'interrupted') {
        stopPlaybackQueue();
        return;
      }
      if (msg.type === 'error') {
        setErrorMsg(msg.message || 'Live translation encountered a server error.');
        setConnState('error');
        stopSession();
        return;
      }
      if (msg.type === 'closed') {
        stopSession();
      }
    };

    ws.onerror = () => {
      setErrorMsg('WebSocket connection to Live Translation failed.');
      setConnState('error');
      stopSession();
    };

    ws.onclose = () => {
      if (wsRef.current === ws) {
        stopSession();
      }
    };

    // Wire 16kHz PCM mic capture
    const source = inputCtx.createMediaStreamSource(stream);
    const analyser = inputCtx.createAnalyser();
    analyser.fftSize = 256;
    const processor = inputCtx.createScriptProcessor(4096, 1, 1);

    sourceNodeRef.current = source;
    analyserRef.current = analyser;
    processorRef.current = processor;

    source.connect(analyser);
    source.connect(processor);
    // Route processor through muted gain so Safari/Chrome fires onaudioprocess without mic feedback
    const silentGain = inputCtx.createGain();
    silentGain.gain.value = 0;
    processor.connect(silentGain);
    silentGain.connect(inputCtx.destination);

    processor.onaudioprocess = (audioEvent) => {
      if (!sessionReadyRef.current || micMutedRef.current) return;
      const activeWs = wsRef.current;
      if (!activeWs || activeWs.readyState !== WebSocket.OPEN) return;
      const samples = audioEvent.inputBuffer.getChannelData(0);
      const base64 = float32ToPcm16Base64(samples, inputCtx.sampleRate, 16000);
      activeWs.send(JSON.stringify({ type: 'audio', data: base64 }));
    };

    const freqData = new Uint8Array(analyser.frequencyBinCount);
    const updateMeter = () => {
      if (!analyserRef.current) return;
      analyserRef.current.getByteTimeDomainData(freqData);
      let peak = 0;
      for (let i = 0; i < freqData.length; i += 1) {
        const amp = Math.abs(freqData[i] - 128) / 128;
        if (amp > peak) peak = amp;
      }
      setMicLevel(micMutedRef.current ? 0 : Math.min(1, peak * 2.2));
      meterRafRef.current = requestAnimationFrame(updateMeter);
    };
    meterRafRef.current = requestAnimationFrame(updateMeter);
  };

  const handleCopyTranscript = async () => {
    const text = entries
      .map((e) => `[${e.side === 'input' ? 'Speaker' : `Translated (${targetLang})`}] ${e.text}`)
      .join('\n');
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadTranscript = () => {
    const text = entries
      .map((e) => `[${new Date(e.timestamp).toLocaleTimeString()}] ${e.side === 'input' ? 'Speaker' : targetLang.toUpperCase()}: ${e.text}`)
      .join('\n');
    if (!text) return;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexora-translation-${targetLang}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const inputEntries = entries.filter((e) => e.side === 'input');
  const outputEntries = entries.filter((e) => e.side === 'output');
  const activeLanguageLabel =
    TARGET_LANGUAGES.find((l) => l.code === targetLang)?.label ?? targetLang;
  const isLiveOrConnecting = connState === 'live' || connState === 'connecting';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header Controls Card */}
      <section className="rounded-xl border border-[#E2E8F2] bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] flex items-center justify-center shrink-0">
              <Languages className="w-5 h-5 text-[#2563EB]" />
            </div>
            <div>
              <h2 className="font-display text-[19px] font-semibold text-[#0B1220]">
                Real-Time Speech-to-Speech Translation
              </h2>
              <p className="text-[13px] text-[#64748B] mt-0.5">
                Speak naturally in any language and hear instant translated audio across 70+ languages.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isLiveOrConnecting ? (
              <button
                type="button"
                onClick={stopSession}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1220] text-white text-[13px] font-semibold hover:bg-[#1E293B] transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop Session</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startSession()}
                disabled={serverConfigured === false}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2563EB] text-white text-[13px] font-semibold hover:bg-[#1D4ED8] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                <span>Start Live Translation</span>
              </button>
            )}
          </div>
        </div>

        {/* Configuration Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-[#EEF2F8]">
          <label className="block space-y-1.5">
            <span className="text-[12px] font-medium text-[#334155]">Translate Speech Into</span>
            <select
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              disabled={isLiveOrConnecting}
              className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] bg-white text-[13px] text-[#0B1220] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:opacity-60"
            >
              {TARGET_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-[12px] font-medium text-[#334155]">Output Voice</span>
            <select
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              disabled={isLiveOrConnecting}
              className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] bg-white text-[13px] text-[#0B1220] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:opacity-60"
            >
              {PRESET_VOICES.map((voice) => (
                <option key={voice.id || 'mirror'} value={voice.id}>
                  {voice.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2.5 h-10 mt-auto px-3 rounded-lg border border-[#E2E8F2] bg-[#F8FAFC] cursor-pointer">
            <input
              type="checkbox"
              checked={echoTarget}
              onChange={(e) => setEchoTarget(e.target.checked)}
              disabled={isLiveOrConnecting}
              className="rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
            />
            <span className="text-[12.5px] text-[#334155]">Echo target language</span>
          </label>

          {/* Audio Controls */}
          <div className="flex items-center gap-2 mt-auto">
            <button
              type="button"
              onClick={() => setMicMuted((m) => !m)}
              className={`flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-lg border text-[12.5px] font-medium transition-colors cursor-pointer ${
                micMuted
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : 'border-[#CBD5E1] bg-white text-[#0B1220] hover:bg-[#F8FAFC]'
              }`}
            >
              {micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{micMuted ? 'Muted' : 'Mic On'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSpeakerMuted((m) => !m)}
              className={`flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-lg border text-[12.5px] font-medium transition-colors cursor-pointer ${
                speakerMuted
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-[#CBD5E1] bg-white text-[#0B1220] hover:bg-[#F8FAFC]'
              }`}
            >
              {speakerMuted ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
              <span>{speakerMuted ? 'Audio Off' : 'Audio On'}</span>
            </button>
          </div>
        </div>

        {/* Live Session Status & Real Signal Meter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2.5 text-[12.5px]">
            {connState === 'connecting' && (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                <span className="font-medium text-[#2563EB]">
                  Connecting live stream to Gemini...
                </span>
              </>
            )}
            {connState === 'live' && (
              <>
                <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] shrink-0" />
                <span className="font-medium text-[#0B1220]">
                  Live translating to {activeLanguageLabel}
                </span>
                <span className="text-[#64748B]">·</span>
                <span className="text-[#64748B] tabular-nums">16 kHz in / 24 kHz out</span>
              </>
            )}
            {connState === 'idle' && (
              <span className="text-[#64748B]">
                Ready · Click Start Live Translation and allow microphone access.
              </span>
            )}
            {connState === 'error' && (
              <span className="text-red-600 font-medium">Session stopped</span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-52">
            <span className="text-[11px] text-[#64748B] whitespace-nowrap">Mic level</span>
            <div className="flex-1 h-2 rounded-full bg-[#EEF2F8] overflow-hidden">
              <div
                className="h-full bg-[#2563EB] transition-[transform] duration-75 origin-left"
                style={{ transform: `scaleX(${connState === 'live' ? Math.max(0.02, micLevel) : 0})` }}
              />
            </div>
          </div>
        </div>

        {serverConfigured === false && (
          <div
            role="alert"
            className="flex items-start gap-2.5 px-4 py-3 rounded-lg border border-amber-200 bg-amber-50 text-[13px] text-amber-900"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Live Translation requires the server Gemini API key in Settings &gt; Secrets before starting a session.
            </span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 px-4 py-3 rounded-lg border border-red-200 bg-red-50 text-[13px] text-red-700"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Two-Column Live Transcript Panels */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[14px] font-semibold text-[#0B1220]">Live Transcript</h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={entries.length === 0}
              onClick={() => void handleCopyTranscript()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-[12px] font-medium text-[#0B1220] hover:bg-[#F8FAFC] disabled:opacity-45 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              disabled={entries.length === 0}
              onClick={handleDownloadTranscript}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-[12px] font-medium text-[#0B1220] hover:bg-[#F8FAFC] disabled:opacity-45 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Download TXT</span>
            </button>
            <button
              type="button"
              disabled={entries.length === 0}
              onClick={() => setEntries([])}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-[12px] font-medium text-[#64748B] hover:text-red-600 hover:border-red-200 hover:bg-red-50 disabled:opacity-45 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Spoken Input Column */}
          <div className="rounded-xl border border-[#E2E8F2] bg-white overflow-hidden flex flex-col min-h-[280px]">
            <div className="px-4 py-3 border-b border-[#EEF2F8] bg-[#F8FAFC] flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-[#0B1220]">Spoken Input</span>
              <span className="text-[11.5px] text-[#64748B]">Auto-detected</span>
            </div>
            <div className="p-4 flex-1 space-y-3 overflow-y-auto max-h-[380px]">
              {inputEntries.length === 0 ? (
                <p className="text-[13px] text-[#94A3B8] py-8 text-center">
                  Your recognized speech appears here in real time.
                </p>
              ) : (
                inputEntries.map((item) => (
                  <div key={item.id} className="space-y-1">
                    <p className="text-[11px] text-[#94A3B8] tabular-nums">
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </p>
                    <p className="text-[14px] leading-relaxed text-[#0B1220]">{item.text}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Translated Output Column */}
          <div className="rounded-xl border border-[#BFDBFE] bg-[#F8FBFF] overflow-hidden flex flex-col min-h-[280px]">
            <div className="px-4 py-3 border-b border-[#DBEAFE] bg-[#EFF6FF] flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-[#1E3A8A]">
                Translated Output
              </span>
              <span className="text-[11.5px] font-medium text-[#2563EB]">
                {activeLanguageLabel}
              </span>
            </div>
            <div className="p-4 flex-1 space-y-3 overflow-y-auto max-h-[380px]">
              {outputEntries.length === 0 ? (
                <p className="text-[13px] text-[#64748B] py-8 text-center">
                  Translated speech and text stream here automatically.
                </p>
              ) : (
                outputEntries.map((item) => (
                  <div key={item.id} className="space-y-1">
                    <p className="text-[11px] text-[#60A5FA] tabular-nums">
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </p>
                    <p className="text-[14.5px] leading-relaxed font-medium text-[#0B1220]">
                      {item.text}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
