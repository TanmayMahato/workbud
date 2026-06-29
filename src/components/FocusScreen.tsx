import React, { useState, useEffect, useRef } from 'react';
import { Task, SubTask, UserProfile } from '../types';
import { 
  Play, Pause, RotateCcw, Volume2, VolumeX, Compass, Sparkles, Check, CheckCircle,
  HelpCircle, ArrowRight, RefreshCw, Star, Droplets, Moon, Coffee, Award, MessageSquare, AlertTriangle, X,
  Video, Eye, EyeOff, Music, Radio, Plus, Link
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface FocusScreenProps {
  task: Task;
  onTaskUpdated: (updatedTask: Task) => void;
  onExit: () => void;
  currentUser: UserProfile;
  onUserProfileUpdated: (updatedProfile: UserProfile) => void;
  focusMode?: 'standard' | 'panic';
}

export default function FocusScreen({ task, onTaskUpdated, onExit, currentUser, onUserProfileUpdated, focusMode = 'standard' }: FocusScreenProps) {
  // Check if user has specific focus settings from their AI Profile memory, otherwise default
  const defaultPomodoro = focusMode === 'panic' ? 15 : (currentUser?.aiMemory?.focusSettings?.pomodoroMinutes || 25);
  const defaultBg = focusMode === 'panic' ? 'nebula' : (currentUser?.aiMemory?.focusSettings?.scenicBackground || 'study');

  const [minutes, setMinutes] = useState(defaultPomodoro);
  const [seconds, setSeconds] = useState(0);
  const [isActive, setIsActive] = useState(false);
  
  // Scenic ambiance selection
  const [ambiance, setAmbiance] = useState<string>(defaultBg);

  // Custom added YouTube background scenery streams
  const [customSceneries, setCustomSceneries] = useState<{ id: string; name: string; videoId: string }[]>(() => {
    try {
      const saved = localStorage.getItem('customSceneries');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Modal / popup states for adding custom scenery
  const [showAddCustomScenery, setShowAddCustomScenery] = useState(false);
  const [customSceneryUrl, setCustomSceneryUrl] = useState('');
  const [customSceneryName, setCustomSceneryName] = useState('');
  const [customSceneryError, setCustomSceneryError] = useState('');

  // Helper to extract YouTube video ID from various link formats
  const extractYoutubeId = (url: string) => {
    if (!url) return null;
    const trimmed = url.trim();
    if (trimmed.length === 11 && !trimmed.includes('/') && !trimmed.includes('?')) {
      return trimmed;
    }
    const regExp = /^.*(?:(?:youtu\.be\/|v\/|vi\/|u\/\w\/|embed\/|shorts\/)|(?:(?:watch)?\?vi?=|&vi?=))([^#\&\?]*).*/;
    const match = trimmed.match(regExp);
    if (match && match[1] && match[1].length === 11) {
      return match[1];
    }
    try {
      const urlObj = new URL(trimmed);
      if (urlObj.hostname.includes('youtube.com')) {
        const v = urlObj.searchParams.get('v');
        if (v && v.length === 11) return v;
      }
    } catch (e) {
      // ignore
    }
    return null;
  };

  const handleAddCustomScenery = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomSceneryError('');
    
    if (!customSceneryName.trim()) {
      setCustomSceneryError('Please provide a name for your custom scenery.');
      return;
    }
    
    const vId = extractYoutubeId(customSceneryUrl);
    if (!vId) {
      setCustomSceneryError('Invalid YouTube URL or Video ID. Please enter a valid link.');
      return;
    }

    const newId = `custom-${Date.now()}`;
    const newScenery = {
      id: newId,
      name: customSceneryName.trim(),
      videoId: vId
    };

    const updated = [...customSceneries, newScenery];
    setCustomSceneries(updated);
    try {
      localStorage.setItem('customSceneries', JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
    setAmbiance(newId);

    // Save choice in user profile too
    onUserProfileUpdated({
      ...currentUser,
      aiMemory: {
        ...(currentUser.aiMemory || {}),
        focusSettings: {
          scenicBackground: newId,
          musicPreference: currentUser?.aiMemory?.focusSettings?.musicPreference || 'study',
          pomodoroMinutes: defaultPomodoro
        }
      }
    });

    // Reset fields
    setCustomSceneryUrl('');
    setCustomSceneryName('');
    setShowAddCustomScenery(false);
  };
  
  // Panic Mode specific states
  const [panicReanalyzing, setPanicReanalyzing] = useState(focusMode === 'panic');
  const [panicStatus, setPanicStatus] = useState('Initiating Panic Recovery Suite...');
  
  // Custom video background options
  const [videoBgEnabled, setVideoBgEnabled] = useState(true);
  const [videoBgOpacity, setVideoBgOpacity] = useState<number>(30); // percentages: 10, 20, 30, 50, 80, 100
  const [streamAudioPlaying, setStreamAudioPlaying] = useState(true); // Toggle the sound of the YouTube video stream

  // Pure Web Audio Synthesizer sound state
  const [soundPlaying, setSoundPlaying] = useState(false);
  
  // Recovery Agent popup modal state
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [replanReason, setReplanReason] = useState('');
  const [loadingReplan, setLoadingReplan] = useState(false);
  const [replanStrategy, setReplanStrategy] = useState<string | null>(null);

  // Focus reflection state at the end of session
  const [showReflectModal, setShowReflectModal] = useState(false);
  const [focusNotes, setFocusNotes] = useState('');
  const [sessionCompleted, setSessionCompleted] = useState(false);

  // Timer interval reference
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Audio Context and Synth Refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const oscNodesRef = useRef<OscillatorNode[]>([]);
  const noiseNodeRef = useRef<AudioWorkletNode | AudioBufferSourceNode | null>(null);

  const pendingSubtasks = task.subtasks.filter(s => !s.completed);
  const currentSubtask = pendingSubtasks[0] || null;
  const nextSubtasks = pendingSubtasks.slice(1);
  const doneSubtasks = task.subtasks.filter(s => s.completed);

  // Live progress percentage of subtasks
  const liveProgress = task.subtasks.length > 0 
    ? Math.round((doneSubtasks.length / task.subtasks.length) * 100) 
    : 0;

  // Map of scenery to Youtube Video IDs
  // All these have high-quality, free-to-use study background streams with built-in lofi music
  const defaultVideoIds = {
    study: '7vORdFWxIPg',     // study firepace cabin
    rain: 'rt1mRnRp79A',      // Rainy Night cafe
    nebula: 'gEOa793e_dU',    // Cosmic deep space
    garden: 'YUDTlS6Qzbs',    // Zen pond
    lofigirl: '-FlxM_0S2lA',  // classic lofi girl study
    jazz: '7gtIh5dF9Xk'       // Smooth Jazz Lounge & Coffee Shop ambience
  };

  const videoIds = {
    ...defaultVideoIds,
    ...customSceneries.reduce((acc, item) => ({ ...acc, [item.id]: item.videoId }), {} as Record<string, string>)
  };

  const activeVideoId = videoIds[ambiance] || videoIds.study;

  // Panic Mode task compression and re-analysis effect
  useEffect(() => {
    if (focusMode === 'panic') {
      const steps = [
        'Pruning low-value cognitive steps...',
        'Compacting Pomodoro schedule to high-intensity 15m sprints...',
        'Re-calibration complete. Tactical focus initialized!'
      ];
      let stepIdx = 0;
      const interval = setInterval(() => {
        if (stepIdx < steps.length) {
          setPanicStatus(steps[stepIdx]);
          stepIdx++;
        } else {
          clearInterval(interval);
          setPanicReanalyzing(false);
          
          // Compressing remaining subtasks by 40% duration
          const compressedSubtasks = task.subtasks.map(sub => ({
            ...sub,
            estimatedMinutes: Math.max(5, Math.round(sub.estimatedMinutes * 0.6))
          }));

          onTaskUpdated({
            ...task,
            priority: 'red-alert',
            subtasks: compressedSubtasks,
            criticReview: {
              canFinish: true,
              probability: 90,
              reasons: ['Panic compression reanalysis successfully minimized step durations to standard 15-minute quick path.'],
              alternatives: 'Proceed with the condensed schedule.'
            }
          });
        }
      }, 700);
      return () => clearInterval(interval);
    }
  }, [focusMode]);

  // Pomodoro Timer logic
  useEffect(() => {
    if (isActive) {
      timerRef.current = setInterval(() => {
        if (seconds > 0) {
          setSeconds(prev => prev - 1);
        } else if (seconds === 0) {
          if (minutes === 0) {
            setIsActive(false);
            clearInterval(timerRef.current!);
            
            // Increment focus minutes in profile
            const currentFocusTime = currentUser.focusTimeMinutes || 0;
            const updatedProfile = {
              ...currentUser,
              focusTimeMinutes: currentFocusTime + defaultPomodoro,
              momentumScore: Math.min(100, (currentUser.momentumScore || 70) + 15)
            };
            
            // Track completed dates
            const todayStr = new Date().toISOString().split('T')[0];
            const updatedCompletedDates = { ...(currentUser.completedDates || {}) };
            updatedCompletedDates[todayStr] = (updatedCompletedDates[todayStr] || 0) + 1;
            updatedProfile.completedDates = updatedCompletedDates;

            onUserProfileUpdated(updatedProfile);

            setSessionCompleted(true);
            setShowReflectModal(true);
            try {
              if (Notification.permission === 'granted') {
                new Notification("WorkBud Focus Complete!", { body: "Pomodoro block completed. Great work!" });
              }
            } catch (e) {}
          } else {
            setMinutes(prev => prev - 1);
            setSeconds(59);
          }
        }
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive, minutes, seconds]);

  // Audio Synthesizer: Generates ambient lo-fi music loops using pure Web Audio API
  const startSynth = () => {
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }

      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      // Master output gain
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.02, ctx.currentTime); // Safe, low background level
      masterGain.connect(ctx.destination);
      gainNodeRef.current = masterGain;

      if (ambiance === 'study') {
        // Synthesize cozy fireplace crackle + low warm piano chords (A minor 9th / F major 7th loop)
        const chordFreqs = [110, 130.81, 164.81, 196.00, 246.94]; // Am9 chord freqs
        chordFreqs.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const lfo = ctx.createGain();
          
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, ctx.currentTime);
          
          // Modulate volume slowly to create a warm lofi breathing chord pad
          lfo.gain.setValueAtTime(0.1, ctx.currentTime);
          lfo.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 3 + idx);
          lfo.gain.linearRampToValueAtTime(0.1, ctx.currentTime + 6 + idx);
          
          osc.connect(lfo);
          lfo.connect(masterGain);
          osc.start();
          oscNodesRef.current.push(osc);
        });

        // Add fireplaces crackle (white/brown noise modulation)
        const bufferSize = ctx.sampleRate * 2;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          output[i] = Math.random() * 2 - 1;
        }
        const whiteNoise = ctx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;
        
        // Filter white noise to sound like a fireplace rumble
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(400, ctx.currentTime);
        filter.Q.setValueAtTime(0.5, ctx.currentTime);

        whiteNoise.connect(filter);
        filter.connect(masterGain);
        whiteNoise.start();
        noiseNodeRef.current = whiteNoise;

      } else if (ambiance === 'rain') {
        // Celestial rain: White noise bandpass filter + low sine wave hum
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(65.41, ctx.currentTime); // Low C hum
        osc.connect(masterGain);
        osc.start();
        oscNodesRef.current.push(osc);

        const bufferSize = ctx.sampleRate * 2;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          // Pink noise filter approximation for softer rain sound
          const white = Math.random() * 2 - 1;
          output[i] = (lastOut + (0.02 * white)) / 1.02;
          lastOut = output[i];
        }
        const rainSource = ctx.createBufferSource();
        rainSource.buffer = noiseBuffer;
        rainSource.loop = true;

        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.setValueAtTime(800, ctx.currentTime);

        rainSource.connect(lowpass);
        lowpass.connect(masterGain);
        rainSource.start();
        noiseNodeRef.current = rainSource;

      } else {
        // Cosmic Nebulous Healing: Gentle breathing low pitch pads
        const freqs = [73.42, 110.00, 146.83, 220.00]; // Warm resonance in D
        freqs.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
          const gain = ctx.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, ctx.currentTime);

          gain.gain.setValueAtTime(0.04, ctx.currentTime);
          
          if (panner) {
            panner.pan.setValueAtTime(Math.sin(idx * 1.5), ctx.currentTime);
            osc.connect(panner);
            panner.connect(gain);
          } else {
            osc.connect(gain);
          }

          gain.connect(masterGain);
          osc.start();
          oscNodesRef.current.push(osc);
        });
      }

      setSoundPlaying(true);
    } catch (err) {
      console.warn("Failed to initiate audio context", err);
    }
  };

  const stopSynth = () => {
    // Stop oscillators
    oscNodesRef.current.forEach(osc => {
      try { osc.stop(); } catch (e) {}
      try { osc.disconnect(); } catch (e) {}
    });
    oscNodesRef.current = [];

    // Stop noise loops
    if (noiseNodeRef.current) {
      try {
        noiseNodeRef.current.stop();
        noiseNodeRef.current.disconnect();
      } catch (e) {}
      noiseNodeRef.current = null;
    }

    // Disconnect master gain
    if (gainNodeRef.current) {
      try { gainNodeRef.current.disconnect(); } catch (e) {}
      gainNodeRef.current = null;
    }

    setSoundPlaying(false);
  };

  const handleToggleSound = () => {
    if (soundPlaying) {
      stopSynth();
    } else {
      startSynth();
    }
  };

  // Skip subtask
  const handleSkipSubtask = () => {
    if (!currentSubtask) return;
    // Push current task to the back or just skip it
    const updatedSubtasks = [...task.subtasks];
    const subIdx = updatedSubtasks.findIndex(s => s.id === currentSubtask.id);
    if (subIdx !== -1) {
      // Rotate: remove from current slot, push to end
      const [skipped] = updatedSubtasks.splice(subIdx, 1);
      updatedSubtasks.push(skipped);
      
      onTaskUpdated({
        ...task,
        subtasks: updatedSubtasks
      });
    }
  };

  // Complete current subtask
  const handleCompleteCurrentSubtask = () => {
    if (!currentSubtask) return;

    const updatedSubtasks = task.subtasks.map(sub => {
      if (sub.id === currentSubtask.id) {
        return {
          ...sub,
          completed: true,
          completedAt: Date.now()
        };
      }
      return sub;
    });

    const allDone = updatedSubtasks.every(s => s.completed);
    const updatedStatus = allDone ? 'completed' : 'pending';

    // Update in parent state and firestore
    onTaskUpdated({
      ...task,
      subtasks: updatedSubtasks,
      status: updatedStatus
    });

    // Award immediate momentum score
    onUserProfileUpdated({
      ...currentUser,
      momentumScore: Math.min(100, (currentUser.momentumScore || 70) + 8)
    });
  };

  // Trigger Recovery Agent assessment (from focus screen)
  const handleTriggerRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingReplan(true);
    try {
      const response = await fetch('/api/replan-task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskTitle: task.title,
          subtasks: task.subtasks,
          reason: replanReason
        })
      });
      const data = await response.json();
      if (data.replannedSubtasks) {
        // Map the replanned subtasks back
        const updatedSubtasks = task.subtasks.map(orig => {
          const replanned = data.replannedSubtasks.find((r: any) => r.id === orig.id || r.name === orig.name);
          if (replanned) {
            return {
              ...orig,
              estimatedMinutes: replanned.estimatedMinutes
            };
          }
          return orig;
        });

        const updatedTask = {
          ...task,
          subtasks: updatedSubtasks,
          replannedCount: (task.replannedCount || 0) + 1,
          lastReplannedAt: Date.now()
        };

        onTaskUpdated(updatedTask);
        setReplanStrategy(data.strategy);

        // Adjust scores
        onUserProfileUpdated({
          ...currentUser,
          momentumScore: Math.max(0, (currentUser.momentumScore || 70) - 10)
        });
      }
    } catch (err) {
      console.error(err);
      alert('Failed to connect to the AI Recovery Agent. Please try again.');
    } finally {
      setLoadingReplan(false);
    }
  };

  // Background specific dynamic styles
  const getAmbianceStyles = () => {
    switch (ambiance) {
      case 'study':
        return {
          bg: 'bg-gradient-to-br from-[#120F0D] via-[#241712] to-[#0A0807] text-[#FAF6F0]',
          panel: 'bg-amber-950/20 border-amber-900/30 text-amber-100',
          accent: 'text-[#E07A5F]',
          ambientIcon: <Coffee className="w-5 h-5 text-[#E07A5F]" />
        };
      case 'rain':
        return {
          bg: 'bg-gradient-to-br from-[#080E1A] via-[#101F30] to-[#03060C] text-[#F1F5F9]',
          panel: 'bg-slate-900/40 border-slate-800/50 text-slate-100',
          accent: 'text-sky-400',
          ambientIcon: <Droplets className="w-5 h-5 text-sky-400" />
        };
      case 'nebula':
        return {
          bg: 'bg-gradient-to-br from-[#0B071E] via-[#1F0C2B] to-[#05030F] text-[#FDF4FF]',
          panel: 'bg-purple-950/20 border-purple-900/30 text-purple-100',
          accent: 'text-fuchsia-400',
          ambientIcon: <Moon className="w-5 h-5 text-fuchsia-400" />
        };
      case 'garden':
        return {
          bg: 'bg-gradient-to-br from-[#031E12] via-[#0D2D1B] to-[#010906] text-[#ECFDF5]',
          panel: 'bg-emerald-950/20 border-emerald-900/30 text-emerald-100',
          accent: 'text-emerald-400',
          ambientIcon: <Star className="w-5 h-5 text-emerald-400" />
        };
      case 'lofigirl':
        return {
          bg: 'bg-gradient-to-br from-[#161224] via-[#2D1B4E] to-[#0A0714] text-[#FAF9FF]',
          panel: 'bg-indigo-950/20 border-indigo-900/30 text-indigo-100',
          accent: 'text-indigo-400',
          ambientIcon: <Radio className="w-5 h-5 text-indigo-400" />
        };
      case 'jazz':
        return {
          bg: 'bg-gradient-to-br from-[#191310] via-[#301D13] to-[#0C0806] text-[#FFF7F2]',
          panel: 'bg-amber-950/25 border-amber-900/30 text-amber-100',
          accent: 'text-amber-400',
          ambientIcon: <Music className="w-5 h-5 text-amber-400" />
        };
    }
  };

  const style = getAmbianceStyles();

  // Reset clock
  const handleResetTimer = () => {
    setIsActive(false);
    setMinutes(defaultPomodoro);
    setSeconds(0);
  };

  if (panicReanalyzing) {
    return (
      <div id="panic-reanalysis-loading" className="fixed inset-0 z-50 bg-[#0c0d12] flex flex-col items-center justify-center text-white p-6 font-sans">
        <div className="max-w-md w-full space-y-8 text-center">
          <div className="w-16 h-16 bg-red-600/20 border border-red-500 rounded-2xl flex items-center justify-center mx-auto text-red-500 shadow-xl shadow-red-500/15">
            <AlertTriangle className="w-8 h-8 animate-bounce text-red-500" />
          </div>
          <div className="space-y-2">
            <h2 className="text-lg font-black tracking-widest text-red-500 uppercase">TACTICAL RE-ANALYSIS ACTIVE</h2>
            <p className="text-xs text-slate-400 font-medium">WorkBud AI Agent is compressing remaining task structure...</p>
          </div>
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 font-mono text-left text-xs space-y-3 shadow-lg">
            <div className="flex items-center gap-2 text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
              <span className="font-bold">[SYSTEM] Reanalysis engine initiated</span>
            </div>
            <div className="text-slate-300 leading-relaxed pl-3.5 border-l border-slate-800 py-1">
              &gt; {panicStatus}
            </div>
          </div>
          <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
            <div className="bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 h-full animate-pulse rounded-full w-full"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="immersive-focus-workspace" className={`fixed inset-0 z-50 flex flex-col justify-between p-6 transition-all duration-1000 overflow-y-auto ${style.bg}`}>
      
      {/* 📺 Background YouTube Video Loop Backdrop (Tranquil Ambient Study Video) */}
      {videoBgEnabled && activeVideoId && (
        <div 
          className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none z-0 transition-all duration-1000"
          style={{ opacity: videoBgOpacity / 100 }}
        >
          <iframe
            className="absolute top-1/2 left-1/2 w-[105%] h-[105%] -translate-x-1/2 -translate-y-1/2 scale-[1.3] pointer-events-none"
            src={`https://www.youtube.com/embed/${activeVideoId}?autoplay=1&mute=${streamAudioPlaying ? '0' : '1'}&loop=1&playlist=${activeVideoId}&controls=0&showinfo=0&rel=0&modestbranding=1&playsinline=1&enablejsapi=1`}
            allow="autoplay; encrypted-media"
            title="Aesthetic Study Background Stream"
          />
        </div>
      )}

      {/* Floating Sparkle Particles (Alternative overlay design) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute w-72 h-72 rounded-full bg-white/2 filter blur-3xl animate-pulse top-1/4 left-1/3"></div>
        <div className="absolute w-96 h-96 rounded-full bg-white/1 filter blur-3xl animate-pulse bottom-1/3 right-1/4"></div>
      </div>

      {/* Immersive Header Toolbar */}
      <div className="w-full max-w-7xl mx-auto flex flex-col sm:flex-row gap-4 justify-between items-center relative z-10 py-3 border-b border-white/5 bg-black/20 backdrop-blur-md px-6 rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/5 flex items-center justify-center border border-white/10">
            {style.ambientIcon}
          </div>
          <div>
            <h1 className="text-sm font-black tracking-widest uppercase flex items-center gap-1.5">
              WorkBud Focus Suite 
              <span className="text-[9px] bg-[#F62440] text-white px-1.5 py-0.5 rounded font-mono tracking-normal lowercase">v2.0</span>
            </h1>
            <p className="text-[10px] opacity-40 uppercase font-bold tracking-wider">Deep Sprint Focus Workspace</p>
          </div>
        </div>

        {/* Scenic Ambiance and Music Stream Control Center */}
        <div className="flex flex-wrap items-center justify-center gap-4">
          
          {/* Backdrop Select & Video Opacity */}
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl text-xs">
            <span className="text-[10px] uppercase font-bold text-white/40 tracking-wider">Scenery:</span>
            <select
              value={ambiance}
              onChange={(e) => {
                const newBg = e.target.value as any;
                setAmbiance(newBg);
                // Persist scenic choice in user profile
                onUserProfileUpdated({
                  ...currentUser,
                  aiMemory: {
                    ...(currentUser.aiMemory || {}),
                    focusSettings: {
                      scenicBackground: newBg,
                      musicPreference: currentUser?.aiMemory?.focusSettings?.musicPreference || 'study',
                      pomodoroMinutes: defaultPomodoro
                    }
                  }
                });
              }}
              className="bg-transparent text-xs font-bold focus:outline-none cursor-pointer pr-1 text-inherit border-none"
            >
              <option value="study" className="text-slate-900 font-semibold">Study Fireplace Cabin</option>
              <option value="rain" className="text-slate-900 font-semibold">Rainy Night Cafe</option>
              <option value="nebula" className="text-slate-900 font-semibold">Cosmic Deep Space</option>
              <option value="garden" className="text-slate-900 font-semibold">Tranquil Zen Pond</option>
              <option value="lofigirl" className="text-slate-900 font-semibold">Classic Lofi Girl Study</option>
              <option value="jazz" className="text-slate-900 font-semibold">Smooth Jazz Cafe</option>
              {customSceneries.map(scenery => (
                <option key={scenery.id} value={scenery.id} className="text-slate-900 font-semibold">{scenery.name}</option>
              ))}
            </select>
            <button
              onClick={() => setShowAddCustomScenery(true)}
              className="p-1 hover:bg-white/10 rounded transition-all text-white/60 hover:text-white"
              title="Add Custom YouTube Stream"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Video Toggle & Opacity Mixer */}
          <div className="flex items-center gap-2.5 bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl">
            <button
              onClick={() => setVideoBgEnabled(!videoBgEnabled)}
              className="flex items-center gap-1.5 p-1 hover:bg-white/10 rounded transition-all text-white/80"
              title={videoBgEnabled ? "Turn Video Off" : "Turn Video On"}
            >
              {videoBgEnabled ? (
                <>
                  <Video className="w-4 h-4 text-emerald-400" />
                  <span className="text-[10px] font-bold text-emerald-400">Video On</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-4 h-4 opacity-50" />
                  <span className="text-[10px] font-bold text-white/40">Video Off</span>
                </>
              )}
            </button>
            {videoBgEnabled && (
              <div className="flex items-center gap-1 border-l border-white/10 pl-2.5">
                <span className="text-[9px] text-white/40 uppercase">Opacity:</span>
                <select
                  value={videoBgOpacity}
                  onChange={(e) => setVideoBgOpacity(Number(e.target.value))}
                  className="bg-transparent text-[11px] font-bold focus:outline-none cursor-pointer border-none"
                >
                  <option value={10} className="text-slate-900 font-semibold">10%</option>
                  <option value={20} className="text-slate-900 font-semibold">20%</option>
                  <option value={30} className="text-slate-900 font-semibold">30%</option>
                  <option value={50} className="text-slate-900 font-semibold">50%</option>
                  <option value={80} className="text-slate-900 font-semibold">80%</option>
                  <option value={100} className="text-slate-900 font-semibold">100%</option>
                </select>
              </div>
            )}
          </div>

          {/* Sound Mix Controller (Unmute Lofi music or Synthesize White noise) */}
          <div className="flex items-center gap-3 bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl">
            
            {/* YouTube Lofi Stream Sound Toggle */}
            <button
              onClick={() => setStreamAudioPlaying(!streamAudioPlaying)}
              className="flex items-center gap-1.5 text-xs text-white/80 hover:text-white transition-all"
              title="Toggle YouTube Lofi Track Music"
            >
              {streamAudioPlaying ? (
                <>
                  <Music className="w-4 h-4 text-emerald-400 animate-pulse" />
                  <span className="text-[10px] font-bold text-emerald-400">Lofi Music On</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4 opacity-50" />
                  <span className="text-[10px] font-bold text-white/40">Music Muted</span>
                </>
              )}
            </button>

            <span className="text-white/10">|</span>

            {/* Synthesizer White Noise Generator Toggle */}
            <button 
              onClick={handleToggleSound}
              className={`p-1 hover:bg-white/10 rounded transition-all flex items-center gap-1 text-xs`}
              title="Toggle Synthesized White Noise Study Frequency"
            >
              {soundPlaying ? (
                <>
                  <Volume2 className="w-4 h-4 text-amber-400 animate-bounce" />
                  <span className="text-[10px] font-bold text-amber-400">White Noise On</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4 opacity-50" />
                  <span className="text-[10px] font-bold text-white/40">Noise Off</span>
                </>
              )}
            </button>
          </div>

          <button
            onClick={() => setShowRecoveryModal(true)}
            className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5"
          >
            <AlertTriangle className="w-4 h-4 text-amber-400" /> Get Help
          </button>
        </div>
      </div>

      {/* Main Clock Grid */}
      <div className="w-full max-w-7xl mx-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center justify-center relative z-10 py-6">
        
        {/* Left Spacer when Video is Off to perfectly center the clock */}
        {!videoBgEnabled && (
          <div className="lg:col-span-3 hidden lg:block"></div>
        )}

        {/* Left/Center: Pomodoro Circular Timer & Target task */}
        <div className={`${videoBgEnabled ? 'lg:col-span-4' : 'lg:col-span-6'} flex flex-col items-center justify-center space-y-6 text-center py-6`}>
          <div className="space-y-1 bg-black/40 backdrop-blur-md px-6 py-4 rounded-2xl border border-white/5 flex flex-col items-center w-full max-w-md">
            {focusMode === 'panic' && (
              <div className="inline-flex items-center gap-1.5 bg-red-600/20 text-red-400 border border-red-500/30 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider mb-2 animate-pulse">
                <AlertTriangle className="w-3.5 h-3.5 text-red-500" /> TACTICAL PANIC COMPRESSION ACTIVE (15m Sprint)
              </div>
            )}
            <span className={`text-[10px] uppercase font-black tracking-widest ${style.accent}`}>Active Sprint Goal</span>
            <h2 className="text-xl sm:text-2xl font-black text-white line-clamp-1">{task.title}</h2>
            <div className="flex items-center gap-2 justify-center text-[11px] text-white/60">
              <span>Duration: {task.estimatedHours} Hours</span>
              <span>•</span>
              <span className="flex items-center gap-1">
                Risk Score: <strong className={style.accent}>{task.criticReview?.probability || 80}% Probability</strong>
              </span>
            </div>
          </div>

          {/* Big Circular Pomodoro visualizer */}
          <div className="relative flex items-center justify-center">
            <div className="absolute -inset-8 rounded-full border border-white/5 bg-white/1 filter blur-xl animate-pulse"></div>
            <div className="w-64 h-64 sm:w-72 sm:h-72 rounded-full border-2 border-white/10 flex flex-col items-center justify-center relative bg-black/40 backdrop-blur-lg">
              <span className="text-6xl sm:text-7xl font-black font-mono tracking-tight text-white">
                {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
              </span>
              <span className="text-[10px] uppercase font-extrabold tracking-widest opacity-40 mt-2 text-white/80">Focus Interval Block</span>
              
              {/* Audio visualizer bar group */}
              {(soundPlaying || streamAudioPlaying) && (
                <div className="flex items-end gap-1 mt-4 h-5">
                  <div className="w-1 bg-emerald-400 animate-pulse h-3"></div>
                  <div className="w-1 bg-[#F62440] animate-pulse h-5" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-1 bg-amber-400 animate-pulse h-2" style={{ animationDelay: '0.2s' }}></div>
                  <div className="w-1 bg-sky-400 animate-pulse h-4" style={{ animationDelay: '0.3s' }}></div>
                </div>
              )}
            </div>
          </div>

          {/* Play/Pause Controls */}
          <div className="flex items-center gap-4">
            <button
              onClick={handleResetTimer}
              className="p-3.5 bg-white/5 border border-white/10 hover:bg-white/10 rounded-full transition-all text-white/80"
              title="Reset Timer Block"
            >
              <RotateCcw className="w-5 h-5" />
            </button>

            <button
              onClick={() => setIsActive(!isActive)}
              className="px-10 py-4 bg-[#F62440] text-white font-black uppercase tracking-widest rounded-full hover:bg-opacity-95 transition-all shadow-2xl shadow-[#F62440]/30 text-xs flex items-center gap-2"
            >
              {isActive ? (
                <>
                  <Pause className="w-4.5 h-4.5 fill-white" /> Pause Focus
                </>
              ) : (
                <>
                  <Play className="w-4.5 h-4.5 fill-white animate-pulse" /> Trigger Sprint
                </>
              )}
            </button>
          </div>
        </div>

        {/* Center: YouTube Lofi Video stream when video is On */}
        {videoBgEnabled && (
          <div className="lg:col-span-4 h-full flex flex-col justify-center animate-in fade-in zoom-in-95 duration-500">
            <div className="p-4 rounded-2xl border backdrop-blur-md bg-black/40 border-white/5 space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <span className={`text-[10px] uppercase font-black tracking-widest ${style.accent}`}>Live Focus Stream</span>
                <span className="text-[9px] font-mono opacity-50 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-ping"></span> LIVE
                </span>
              </div>
              <div className="relative aspect-video rounded-xl overflow-hidden border border-white/10 bg-slate-950 shadow-inner">
                <iframe
                  className="w-full h-full absolute inset-0 border-0"
                  src={`https://www.youtube.com/embed/${activeVideoId}?autoplay=1&mute=${streamAudioPlaying ? '0' : '1'}&loop=1&playlist=${activeVideoId}&controls=1&showinfo=0&rel=0&modestbranding=1&playsinline=1&enablejsapi=1`}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  title="Aesthetic Focus Video Stream"
                />
              </div>
              <div className="text-center">
                <p className="text-[10px] opacity-40 uppercase tracking-wider font-bold">Use Scenery select in header to switch theme streams</p>
              </div>
            </div>
          </div>
        )}

        {/* Right: Subtask list sidebar */}
        <div className={`${videoBgEnabled ? 'lg:col-span-4' : 'lg:col-span-3'} h-full flex flex-col justify-center`}>
          <div className={`p-6 rounded-2xl border backdrop-blur-md bg-black/40 border-white/5 space-y-6 ${style.panel}`}>
            <div className="space-y-1 border-b border-white/5 pb-4">
              <span className="text-xs font-black uppercase tracking-wider text-white">Focus Step Progression</span>
              <p className="text-[11px] opacity-60">Focus on the highlighted subtask. Check off steps sequentially.</p>
            </div>

            <div className="space-y-4 max-h-[350px] overflow-y-auto pr-1">
              {currentSubtask ? (
                <div className="space-y-3">
                  <div className="p-4 bg-white/5 border border-white/10 rounded-xl space-y-1.5 relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-1 h-full bg-[#F62440]"></div>
                    <span className="text-[9px] uppercase font-bold text-amber-400 tracking-widest">Active Step</span>
                    <h4 className="text-xs font-extrabold text-white">{currentSubtask.name}</h4>
                    <p className="text-[10px] opacity-50">{currentSubtask.description || 'Estimated block: ' + currentSubtask.estimatedMinutes + ' mins'}</p>
                  </div>

                  {nextSubtasks.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[9px] uppercase font-bold opacity-40 tracking-wider text-white/80">Upcoming Steps</span>
                      <div className="space-y-1.5">
                        {nextSubtasks.slice(0, 3).map((sub, sIdx) => (
                          <div key={sub.id} className="p-3 bg-white/2 border border-white/5 rounded-lg flex justify-between items-center text-left">
                            <div>
                              <p className="text-xs font-bold text-white/70">{sub.name}</p>
                            </div>
                            <span className="text-[8px] uppercase font-bold text-white/30 tracking-wider">Step {sIdx + 2}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 bg-emerald-950/20 border border-emerald-900/30 rounded-xl text-center space-y-1.5">
                  <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto" />
                  <h4 className="text-xs font-bold text-emerald-300">All Subtasks Completed!</h4>
                  <p className="text-[10px] text-emerald-400">You've cleared the entire workflow progression checklist. Awesome effort!</p>
                </div>
              )}
            </div>

            {/* Step triggers */}
            {currentSubtask && (
              <div className="flex gap-2.5 pt-2">
                <button
                  onClick={handleSkipSubtask}
                  className="flex-1 py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold rounded-xl transition-all uppercase tracking-wider text-white/80"
                >
                  Skip Step
                </button>
                <button
                  onClick={handleCompleteCurrentSubtask}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 uppercase tracking-wider shadow-lg shadow-emerald-950/40"
                >
                  <Check className="w-4 h-4" /> Finish Step
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer exits */}
      <div className="w-full max-w-7xl mx-auto flex justify-between items-center py-4 border-t border-white/5 relative z-10 text-xs text-white/40 bg-black/10 px-4 rounded-xl">
        <span>Keep execution consistent: Plan → Predict → Execute → Reflect</span>
        <button
          onClick={() => {
            setShowReflectModal(true);
          }}
          className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold rounded-xl transition-all text-white/80"
        >
          End & Reflect Session
        </button>
      </div>

      {/* MODAL 1: Reflection Dialog */}
      {showReflectModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#121520] border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-6 text-white">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-[#F62440]/10 flex items-center justify-center text-[#F62440] mx-auto border border-[#F62440]/20">
                <Award className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-black">Focus Session Reflection</h3>
              <p className="text-xs text-gray-400">Reviewing your performance details builds memory and refines future planning estimates.</p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider">How did your focus session go?</label>
                <textarea
                  value={focusNotes}
                  onChange={(e) => setFocusNotes(e.target.value)}
                  placeholder="Describe your focus efficiency, distractions encountered, or notes about the subtask..."
                  className="w-full h-24 p-3 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-[#F62440]"
                />
              </div>

              {/* Quick statistics */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-950 rounded-xl border border-slate-900 text-center">
                <div>
                  <span className="text-[9px] font-semibold text-gray-400 uppercase">Focus Minutes Added</span>
                  <p className="text-sm font-black text-[#F62440]">{defaultPomodoro} Mins</p>
                </div>
                <div>
                  <span className="text-[9px] font-semibold text-gray-400 uppercase">Current Progress</span>
                  <p className="text-sm font-black text-emerald-400">{liveProgress}% Completed</p>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowReflectModal(false);
                  setShowRecoveryModal(true);
                }}
                className="flex-1 py-2.5 border border-amber-500/20 hover:bg-amber-500/5 text-amber-400 text-xs font-bold rounded-xl transition-all"
              >
                I struggled/Delayed
              </button>
              <button
                onClick={() => {
                  setShowReflectModal(false);
                  stopSynth();
                  onExit();
                }}
                className="flex-1 py-2.5 bg-[#F62440] text-white text-xs font-bold rounded-xl hover:bg-opacity-95 transition-all shadow-md shadow-[#F62440]/10"
              >
                Complete Reflection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Recovery Agent Adaptive Replanning */}
      {showRecoveryModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#11131C] border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-6 max-h-[90vh] overflow-y-auto text-white">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-amber-500 font-bold text-xs">
                  <AlertTriangle className="w-4 h-4 animate-pulse" /> Recovery Agent Adaptive Replanning
                </div>
                <p className="text-xs text-gray-400">If you missed a slot or found a subtask harder than expected, describe what happened. The Recovery Agent will realign estimated times to make it achievable.</p>
              </div>
              <button 
                onClick={() => setShowRecoveryModal(false)}
                className="p-1 hover:bg-slate-800 rounded text-gray-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleTriggerRecovery} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-[10px] uppercase font-bold text-gray-400">Why was there a delay? (e.g. got distracted, code issues)</label>
                <input
                  type="text"
                  value={replanReason}
                  onChange={(e) => setReplanReason(e.target.value)}
                  placeholder="e.g. Spent too much time setting up environment / got distracted"
                  className="w-full px-3 py-2 text-xs bg-slate-900 border border-slate-800 rounded-xl text-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loadingReplan || !replanReason.trim()}
                className="w-full py-2.5 bg-amber-500 text-slate-950 font-black text-xs rounded-xl hover:bg-opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loadingReplan ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Retrieving Recovery Plan...
                  </>
                ) : (
                  'Trigger Recovery'
                )}
              </button>
            </form>

            {replanStrategy && (
              <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-2 text-white">
                <span className="text-[10px] font-black uppercase text-amber-500 tracking-wider">Recovery Strategy Advisor</span>
                <p className="text-xs text-slate-300 leading-relaxed font-serif italic">
                  "{replanStrategy}"
                </p>
                <div className="pt-2 border-t border-white/5">
                  <p className="text-[9px] text-gray-400">✓ Remaining subtasks estimates adjusted automatically.</p>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                onClick={() => {
                  setShowRecoveryModal(false);
                  stopSynth();
                  onExit();
                }}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold rounded-xl transition-all text-white"
              >
                Return to Workspace
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Custom scenery link adder */}
      {showAddCustomScenery && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#121520] border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-6 text-white animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center pb-2 border-b border-white/5">
              <div className="flex items-center gap-2">
                <Video className="w-5 h-5 text-indigo-400" />
                <h3 className="text-sm font-black tracking-wider uppercase text-white">Add Custom Scenery</h3>
              </div>
              <button 
                onClick={() => {
                  setShowAddCustomScenery(false);
                  setCustomSceneryError('');
                }}
                className="p-1.5 hover:bg-white/5 rounded text-gray-400 hover:text-white transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-white/60 leading-relaxed">
              Paste any YouTube video or livestream link (e.g. ambient study beats, nature streams, café sounds) to use as your customized background scenery.
            </p>

            <form onSubmit={handleAddCustomScenery} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-[10px] uppercase font-bold text-white/40 tracking-wider">Scenery Title / Name</label>
                <input
                  type="text"
                  value={customSceneryName}
                  onChange={(e) => setCustomSceneryName(e.target.value)}
                  placeholder="e.g. Tokyo Rainy Jazz Cafe"
                  className="w-full px-3 py-2 text-xs bg-slate-900 border border-slate-800 rounded-xl text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 placeholder-white/20"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] uppercase font-bold text-white/40 tracking-wider">YouTube Video Link or ID</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-white/30">
                    <Link className="w-3.5 h-3.5" />
                  </div>
                  <input
                    type="text"
                    value={customSceneryUrl}
                    onChange={(e) => setCustomSceneryUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-900 border border-slate-800 rounded-xl text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 placeholder-white/20 font-mono"
                    required
                  />
                </div>
              </div>

              {customSceneryError && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-400 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
                  <span>{customSceneryError}</span>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddCustomScenery(false);
                    setCustomSceneryError('');
                  }}
                  className="flex-1 py-2.5 border border-white/10 hover:bg-white/5 text-xs font-bold rounded-xl transition-all text-white/80"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-indigo-950/40"
                >
                  Add Scenery
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
