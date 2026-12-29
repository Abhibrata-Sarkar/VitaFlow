import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { consultationsApi } from '../../services/api';
import type { ConsultationSignalMessage, TranscriptEntry, User } from '../../types';
import { generateConnectionId } from './rtcConfig';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

interface UseLiveTranscriptionOptions {
  appointmentId: string | undefined;
  callActive: boolean;
  isMuted: boolean;
  isDoctor: boolean;
  currentUser: User | null;
}

const SUPPORTED_LANGS = ['en-IN', 'en-US', 'en-GB', 'hi-IN'] as const;

export const SPEECH_LANG_OPTIONS = [
  { value: 'en-IN', label: 'EN-IN' },
  { value: 'en-US', label: 'EN-US' },
  { value: 'en-GB', label: 'EN-GB' },
  { value: 'hi-IN', label: 'HI-IN' },
] as const;

function detectInitialSpeechLang(): string {
  if (typeof navigator !== 'undefined' && navigator.language) {
    if ((SUPPORTED_LANGS as readonly string[]).includes(navigator.language)) {
      return navigator.language;
    }
    const lower = navigator.language.toLowerCase();
    if (lower.startsWith('hi')) return 'hi-IN';
    if (lower.startsWith('en-gb')) return 'en-GB';
    if (lower.startsWith('en-in')) return 'en-IN';
  }
  return 'en-IN';
}

export function useLiveTranscription({
  appointmentId,
  callActive,
  isMuted,
  isDoctor,
  currentUser,
}: UseLiveTranscriptionOptions) {
  const [transcriptEntries, setTranscriptEntries] = useState<TranscriptEntry[]>([]);
  const [isTranscribing, setIsTranscribing] = useState(true);
  const [interimSpeech, setInterimSpeech] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [speechLang, setSpeechLang] = useState<string>(detectInitialSpeechLang);
  const [transcriptCopied, setTranscriptCopied] = useState(false);
  const [latestPeerCaption, setLatestPeerCaption] = useState<{
    speaker: string;
    text: string;
  } | null>(null);
  const [latestSelfCaption, setLatestSelfCaption] = useState<string | null>(null);
  const [manualTranscriptInput, setManualTranscriptInput] = useState('');

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const peerCaptionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selfCaptionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Refs for mutable values read inside Web Speech callbacks and signaling handlers
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const isDoctorRef = useRef(isDoctor);
  isDoctorRef.current = isDoctor;
  const appointmentIdRef = useRef(appointmentId);
  appointmentIdRef.current = appointmentId;

  // Cleanup peer caption timer on unmount
  useEffect(() => {
    return () => {
      if (peerCaptionTimerRef.current !== null) {
        clearTimeout(peerCaptionTimerRef.current);
        peerCaptionTimerRef.current = null;
      }
      if (selfCaptionTimerRef.current !== null) {
        clearTimeout(selfCaptionTimerRef.current);
        selfCaptionTimerRef.current = null;
      }
    };
  }, []);

  // Ingest incoming TRANSCRIPT_CHUNK signals (deduplicated strictly by entry ID)
  const ingestTranscriptSignal = useCallback(
    (sig: ConsultationSignalMessage, showCaption: boolean) => {
      const sigTs =
        typeof sig.timestamp === 'number' && sig.timestamp > 0 ? sig.timestamp : Date.now();
      const ownUserId = currentUserRef.current?.id;

      try {
        const chunk = JSON.parse(sig.payload) as TranscriptEntry;
        if (chunk && chunk.text) {
          const tsMs = typeof chunk.timestampMs === 'number' ? chunk.timestampMs : sigTs;
          const entryId = chunk.id || `tr_${sig.senderId}_${sig.timestamp}`;
          const normalized: TranscriptEntry = {
            ...chunk,
            id: entryId,
            timestampMs: tsMs,
          };
          setTranscriptEntries((prev) =>
            prev.some((p) => p.id === entryId)
              ? prev
              : [...prev, normalized].sort((a, b) => (a.timestampMs ?? 0) - (b.timestampMs ?? 0)),
          );
          const isFromSelf = Boolean(sig.senderId && ownUserId && sig.senderId === ownUserId);
          if (showCaption && !isFromSelf) {
            if (peerCaptionTimerRef.current !== null) {
              clearTimeout(peerCaptionTimerRef.current);
            }
            setLatestPeerCaption({ speaker: chunk.speaker, text: chunk.text });
            peerCaptionTimerRef.current = setTimeout(() => {
              setLatestPeerCaption(null);
              peerCaptionTimerRef.current = null;
            }, 4500);
          }
        }
      } catch (err) {
        console.warn('Error parsing incoming TRANSCRIPT_CHUNK:', err);
      }
    },
    [],
  );

  // Real-time Speech-to-Text Transcription via Web Speech API (with fatal-error loop guard)
  useEffect(() => {
    const win =
      typeof window !== 'undefined'
        ? (window as unknown as {
            SpeechRecognition?: SpeechRecognitionCtor;
            webkitSpeechRecognition?: SpeechRecognitionCtor;
          })
        : null;
    const SpeechRecognitionClass = win?.SpeechRecognition || win?.webkitSpeechRecognition || null;

    if (!SpeechRecognitionClass) {
      setSpeechSupported(false);
      return;
    }

    if (!callActive || isMuted || !isTranscribing) {
      setInterimSpeech('');
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      return;
    }

    let recognition: SpeechRecognitionInstanceLike | null = null;
    let isStopped = false;
    let fatalSpeechError = false;
    let consecutiveErrorCount = 0;
    let restartTimer: ReturnType<typeof setTimeout> | null = null;
    setSpeechNotice(null);

    try {
      recognition = new SpeechRecognitionClass();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = speechLang;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        consecutiveErrorCount = 0;
        setSpeechNotice(null);
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const res = event.results[i];
          const text = res[0].transcript;
          if (res.isFinal) {
            const cleanText = text.trim();
            if (cleanText) {
              const user = currentUserRef.current;
              const doc = isDoctorRef.current;
              const apptId = appointmentIdRef.current;
              const speakerName = user?.fullName || (doc ? 'Doctor' : 'Patient');
              const role = doc ? 'DOCTOR' : 'PATIENT';
              const nowMs = Date.now();
              const timeStr = new Date(nowMs).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });
              const newEntry: TranscriptEntry = {
                id: `tr_${generateConnectionId()}`,
                speaker: speakerName,
                senderRole: role,
                text: cleanText,
                time: timeStr,
                timestampMs: nowMs,
                isSpeech: true,
              };

              setTranscriptEntries((prev) => [...prev, newEntry]);
              setInterimSpeech('');
              if (selfCaptionTimerRef.current !== null) {
                clearTimeout(selfCaptionTimerRef.current);
              }
              setLatestSelfCaption(cleanText);
              selfCaptionTimerRef.current = setTimeout(() => {
                setLatestSelfCaption(null);
                selfCaptionTimerRef.current = null;
              }, 3200);

              if (apptId) {
                consultationsApi
                  .sendSignal(apptId, {
                    type: 'TRANSCRIPT_CHUNK',
                    payload: JSON.stringify(newEntry),
                  })
                  .catch(console.warn);
              }
            }
          } else {
            interim += text;
          }
        }
        setInterimSpeech(interim);
      };

      recognition.onerror = (e: SpeechRecognitionErrorEventLike) => {
        const errCode = e?.error;
        if (errCode === 'no-speech' || errCode === 'aborted') {
          return;
        }
        console.warn('SpeechRecognition notice:', errCode);

        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          fatalSpeechError = true;
          setInterimSpeech('');
          setSpeechNotice('Microphone permission for speech-to-text was denied.');
          setIsTranscribing(false);
          return;
        }
        if (errCode === 'audio-capture') {
          fatalSpeechError = true;
          setInterimSpeech('');
          setSpeechNotice('No active microphone detected for live speech-to-text.');
          setIsTranscribing(false);
          return;
        }
        if (errCode === 'network' || errCode === 'language-not-supported') {
          fatalSpeechError = true;
          setInterimSpeech('');
          setSpeechNotice(`Speech recognition paused (${errCode}). Resume or type lines below.`);
          setIsTranscribing(false);
          return;
        }

        consecutiveErrorCount += 1;
        if (consecutiveErrorCount >= 3) {
          fatalSpeechError = true;
          setInterimSpeech('');
          setSpeechNotice(
            'Speech recognition stopped after repeated errors. You can resume or type lines below.',
          );
          setIsTranscribing(false);
        }
      };

      recognition.onend = () => {
        if (!isStopped && !fatalSpeechError && callActive && !isMuted && isTranscribing) {
          restartTimer = setTimeout(() => {
            restartTimer = null;
            if (!isStopped && !fatalSpeechError) {
              try {
                recognition?.start();
              } catch {
                fatalSpeechError = true;
                setIsTranscribing(false);
              }
            }
          }, 300);
        }
      };

      recognition.start();
      recognitionRef.current = recognition;
    } catch (err) {
      console.warn('Speech recognition start skipped or blocked:', err);
      setSpeechNotice(
        'Click Resume or type spoken lines manually if microphone capture is unavailable.',
      );
      setIsTranscribing(false);
    }

    return () => {
      isStopped = true;
      if (restartTimer !== null) {
        clearTimeout(restartTimer);
        restartTimer = null;
      }
      if (selfCaptionTimerRef.current !== null) {
        clearTimeout(selfCaptionTimerRef.current);
        selfCaptionTimerRef.current = null;
      }
      if (recognition) {
        try {
          recognition.stop();
        } catch {
          // ignore
        }
      }
    };
  }, [callActive, isMuted, isTranscribing, speechLang]);

  const handleCopyTranscript = useCallback(() => {
    const text = transcriptEntries
      .map((e) => `[${e.time}] ${e.speaker} (${e.senderRole}): ${e.text}`)
      .join('\n');
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setTranscriptCopied(true);
    setTimeout(() => setTranscriptCopied(false), 2200);
  }, [transcriptEntries]);

  const transcriptWordCount = useMemo(
    () =>
      transcriptEntries.reduce(
        (sum, entry) => sum + entry.text.trim().split(/\s+/).filter(Boolean).length,
        0,
      ),
    [transcriptEntries],
  );

  const handleAddTranscriptEntry = useCallback(
    (spokenText?: string) => {
      const text = (spokenText || manualTranscriptInput).trim();
      const apptId = appointmentIdRef.current;
      if (!text || !apptId) return;

      const user = currentUserRef.current;
      const doc = isDoctorRef.current;
      const speakerName = user?.fullName || (doc ? 'Doctor' : 'Patient');
      const role = doc ? 'DOCTOR' : 'PATIENT';
      const nowMs = Date.now();
      const timeStr = new Date(nowMs).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });

      const newEntry: TranscriptEntry = {
        id: `tr_${generateConnectionId()}`,
        speaker: speakerName,
        senderRole: role,
        text,
        time: timeStr,
        timestampMs: nowMs,
        isSpeech: true,
      };

      setTranscriptEntries((prev) => [...prev, newEntry]);
      if (!spokenText) setManualTranscriptInput('');

      consultationsApi
        .sendSignal(apptId, {
          type: 'TRANSCRIPT_CHUNK',
          payload: JSON.stringify(newEntry),
        })
        .catch(console.warn);
    },
    [manualTranscriptInput],
  );

  const toggleTranscribing = useCallback(() => {
    setSpeechNotice(null);
    setIsTranscribing((prev) => !prev);
  }, []);

  return {
    transcriptEntries,
    isTranscribing,
    toggleTranscribing,
    interimSpeech,
    setInterimSpeech,
    speechSupported,
    speechNotice,
    speechLang,
    setSpeechLang,
    transcriptCopied,
    latestPeerCaption,
    latestSelfCaption,
    manualTranscriptInput,
    setManualTranscriptInput,
    transcriptWordCount,
    handleCopyTranscript,
    handleAddTranscriptEntry,
    ingestTranscriptSignal,
  };
}
