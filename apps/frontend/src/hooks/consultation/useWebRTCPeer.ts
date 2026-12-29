import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';
import { consultationsApi } from '../../services/api';
import { playNotificationChime } from '../useNotificationChime';
import type { ConsultationSession, ConsultationSignalMessage, User } from '../../types';
import {
  MAX_ICE_RESTART_ATTEMPTS,
  buildRtcConfiguration,
  createFallbackStream,
  generateConnectionId,
  type PeerConnectionStatus,
} from './rtcConfig';

interface UseWebRTCPeerOptions {
  appointmentId: string | undefined;
  callActive: boolean;
  canAcquireMedia: boolean;
  isDoctor: boolean;
  currentUser: User | null;
  localVideoRef: React.RefObject<HTMLVideoElement | null>;
  remoteVideoRef: React.RefObject<HTMLVideoElement | null>;
  onChatSignal: (sig: ConsultationSignalMessage) => void;
  onTranscriptSignal: (sig: ConsultationSignalMessage, showCaption: boolean) => void;
  onSessionEndedByPeer: (session: ConsultationSession) => void;
}

export function useWebRTCPeer({
  appointmentId,
  callActive,
  canAcquireMedia,
  isDoctor,
  currentUser,
  localVideoRef,
  remoteVideoRef,
  onChatSignal,
  onTranscriptSignal,
  onSessionEndedByPeer,
}: UseWebRTCPeerOptions) {
  // Local media state
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [isUsingFallbackVideo, setIsUsingFallbackVideo] = useState(false);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [retryingCamera, setRetryingCamera] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isRemoteAudioMuted, setIsRemoteAudioMuted] = useState(false);

  // Remote peer state
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [peerConnectionStatus, setPeerConnectionStatus] =
    useState<PeerConnectionStatus>('waiting');
  const [peerIsMuted, setPeerIsMuted] = useState(false);
  const [peerIsVideoOff, setPeerIsVideoOff] = useState(false);
  const [peerIsScreenSharing, setPeerIsScreenSharing] = useState(false);
  const [peerIsFallbackVideo, setPeerIsFallbackVideo] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [signalsBootstrapped, setSignalsBootstrapped] = useState(false);
  const [rtcRestartSeq, setRtcRestartSeq] = useState(0);

  // Mutable WebRTC refs (avoid stale closures in listeners/intervals)
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const cameraVideoTrackRef = useRef<MediaStreamTrack | null>(null);
  const makingOfferRef = useRef(false);
  const iceCandidatesQueueRef = useRef<RTCIceCandidateInit[]>([]);
  const pendingOfferRef = useRef<{ sdp: RTCSessionDescriptionInit; connectionId?: string } | null>(
    null,
  );
  const localConnectionIdRef = useRef<string>(generateConnectionId());
  const remoteConnectionIdRef = useRef<string | null>(null);
  const offeredToConnIdRef = useRef<string | null>(null);
  const respondedToDoctorConnIdRef = useRef<string | null>(null);
  const pendingOfferTargetRef = useRef<string | null>(null);
  const peerConnectionStatusRef = useRef<PeerConnectionStatus>('waiting');
  const prevPeerStatusRef = useRef<PeerConnectionStatus>('waiting');
  const iceRestartAttemptsRef = useRef(0);
  const disconnectGraceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isMutedRef = useRef(false);
  const isVideoOffRef = useRef(false);
  const isScreenSharingRef = useRef(false);
  const isFallbackVideoRef = useRef(false);

  const lastSignalTimeRef = useRef(0);
  const processedSignalKeysRef = useRef<Set<string>>(new Set());

  // Callback refs so the 800ms signaling poll never restarts on parent renders
  const onChatSignalRef = useRef(onChatSignal);
  onChatSignalRef.current = onChatSignal;
  const onTranscriptSignalRef = useRef(onTranscriptSignal);
  onTranscriptSignalRef.current = onTranscriptSignal;
  const onSessionEndedByPeerRef = useRef(onSessionEndedByPeer);
  onSessionEndedByPeerRef.current = onSessionEndedByPeer;
  const isDoctorRef = useRef(isDoctor);
  isDoctorRef.current = isDoctor;
  const appointmentIdRef = useRef(appointmentId);
  appointmentIdRef.current = appointmentId;

  const localUserName = currentUser?.fullName || (isDoctor ? 'Doctor' : 'Patient');
  const localUserRoleLabel = isDoctor ? 'Doctor' : 'Patient';

  const updatePeerStatus = useCallback(
    (next: PeerConnectionStatus | ((prev: PeerConnectionStatus) => PeerConnectionStatus)) => {
      setPeerConnectionStatus((prev) => {
        const resolved = typeof next === 'function' ? next(prev) : next;
        peerConnectionStatusRef.current = resolved;
        return resolved;
      });
    },
    [],
  );

  // Chime once when peer genuinely reaches connected state
  useEffect(() => {
    if (peerConnectionStatus === 'connected' && prevPeerStatusRef.current !== 'connected') {
      playNotificationChime();
    }
    prevPeerStatusRef.current = peerConnectionStatus;
  }, [peerConnectionStatus]);

  const clearRemoteMedia = useCallback(() => {
    setHasRemoteStream(false);
    remoteStreamRef.current = null;
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
  }, [remoteVideoRef]);

  const broadcastMediaState = useCallback(
    (
      muted: boolean,
      videoOff: boolean,
      screenSharing: boolean,
      fallbackVideo: boolean = isFallbackVideoRef.current,
    ) => {
      const apptId = appointmentIdRef.current;
      if (!apptId) return;
      consultationsApi
        .sendSignal(apptId, {
          type: 'MEDIA_STATE',
          payload: JSON.stringify({
            isMuted: muted,
            isVideoOff: videoOff,
            isScreenSharing: screenSharing,
            isFallbackVideo: fallbackVideo,
          }),
        })
        .catch(console.warn);
    },
    [],
  );

  const stopScreenShare = useCallback(
    (restoreCamera = true) => {
      const activeScreen = screenStreamRef.current;
      if (activeScreen) {
        activeScreen.getTracks().forEach((track) => {
          track.onended = null;
          track.stop();
        });
        screenStreamRef.current = null;
      }

      isScreenSharingRef.current = false;
      setIsScreenSharing(false);

      if (restoreCamera) {
        const pc = pcRef.current;
        const camTrack = cameraVideoTrackRef.current;
        if (pc && camTrack && pc.signalingState !== 'closed') {
          const sender =
            pc.getSenders().find((s) => s.track?.kind === 'video') ||
            pc.getSenders().find((s) => s.track === null);
          if (sender) {
            sender.replaceTrack(camTrack).catch(console.warn);
          }
        }
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current;
        }
        broadcastMediaState(isMutedRef.current, isVideoOffRef.current, false);
      }
    },
    [broadcastMediaState, localVideoRef],
  );

  const cleanupMediaAndPeer = useCallback(() => {
    stopScreenShare(false);
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
  }, [stopScreenShare]);

  // Acquire best available local media with multi-step fallback chain
  const acquireBestLocalStream = useCallback(async (): Promise<{
    stream: MediaStream;
    isFallbackVideo: boolean;
    reason: string | null;
  }> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return {
        stream: createFallbackStream(localUserName, localUserRoleLabel),
        isFallbackVideo: true,
        reason: 'Camera API unavailable · Avatar mode active',
      };
    }

    const attempts: MediaStreamConstraints[] = [
      { video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true },
      { video: true, audio: true },
    ];

    let lastErr: { name?: string } | null = null;
    for (const constraints of attempts) {
      try {
        const s = await navigator.mediaDevices.getUserMedia(constraints);
        return { stream: s, isFallbackVideo: false, reason: null };
      } catch (err: unknown) {
        lastErr = err as { name?: string };
        if (lastErr?.name === 'NotReadableError' || lastErr?.name === 'AbortError') {
          await new Promise((r) => setTimeout(r, 200));
          try {
            const retried = await navigator.mediaDevices.getUserMedia(constraints);
            return { stream: retried, isFallbackVideo: false, reason: null };
          } catch (retryErr: unknown) {
            lastErr = retryErr as { name?: string };
          }
        }
      }
    }

    const isBusy = lastErr?.name === 'NotReadableError' || lastErr?.name === 'AbortError';
    const isDenied =
      lastErr?.name === 'NotAllowedError' || lastErr?.name === 'PermissionDeniedError';
    try {
      const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true });
      const avatarStream = createFallbackStream(localUserName, localUserRoleLabel, {
        includeSilentAudio: false,
      });
      audioOnly.getAudioTracks().forEach((t) => avatarStream.addTrack(t));
      return {
        stream: avatarStream,
        isFallbackVideo: true,
        reason: isBusy
          ? 'Camera in use by another tab/app · Mic active'
          : isDenied
            ? 'Camera blocked · Mic active'
            : 'Camera unavailable · Mic active',
      };
    } catch {
      return {
        stream: createFallbackStream(localUserName, localUserRoleLabel),
        isFallbackVideo: true,
        reason: isBusy
          ? 'Camera in use by another tab/app · Avatar active'
          : isDenied
            ? 'Camera & mic permission denied · Avatar active'
            : 'Camera & mic unavailable · Avatar active',
      };
    }
  }, [localUserName, localUserRoleLabel]);

  // Request camera & mic once DR-09 consent is granted and room is joinable
  useEffect(() => {
    if (!canAcquireMedia) return;

    let isMounted = true;

    const acquireMedia = async () => {
      const result = await acquireBestLocalStream();
      if (!isMounted) {
        result.stream.getTracks().forEach((t) => t.stop());
        return;
      }
      isFallbackVideoRef.current = result.isFallbackVideo;
      setIsUsingFallbackVideo(result.isFallbackVideo);
      setFallbackReason(result.reason);
      setLocalStream(result.stream);
      localStreamRef.current = result.stream;
      cameraVideoTrackRef.current = result.stream.getVideoTracks()[0] || null;
      broadcastMediaState(
        isMutedRef.current,
        isVideoOffRef.current,
        isScreenSharingRef.current,
        result.isFallbackVideo,
      );
    };

    void acquireMedia();

    return () => {
      isMounted = false;
      stopScreenShare(false);
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }
      cameraVideoTrackRef.current = null;
      setLocalStream(null);
      isFallbackVideoRef.current = false;
      setIsUsingFallbackVideo(false);
      setFallbackReason(null);
    };
  }, [canAcquireMedia, acquireBestLocalStream, stopScreenShare, broadcastMediaState]);

  // Hot-swap camera back into live call via sender.replaceTrack
  const handleRetryCamera = useCallback(async () => {
    if (retryingCamera || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return;
    }
    setRetryingCamera(true);
    try {
      const freshVideoStream = await navigator.mediaDevices.getUserMedia({ video: true });
      const newVideoTrack = freshVideoStream.getVideoTracks()[0];
      if (!newVideoTrack) {
        freshVideoStream.getTracks().forEach((t) => t.stop());
        return;
      }

      const prevStream = localStreamRef.current;
      const oldVideoTracks = prevStream ? prevStream.getVideoTracks() : [];
      const nextStream = new MediaStream([
        ...(prevStream ? prevStream.getAudioTracks() : []),
        newVideoTrack,
      ]);

      const pc = pcRef.current;
      if (pc && pc.signalingState !== 'closed' && !isScreenSharingRef.current) {
        const sender =
          pc.getSenders().find((s) => s.track?.kind === 'video') ||
          pc.getTransceivers().find((t) => t.receiver.track?.kind === 'video')?.sender;
        if (sender) {
          await sender.replaceTrack(newVideoTrack);
        }
      }

      oldVideoTracks.forEach((t) => t.stop());
      localStreamRef.current = nextStream;
      cameraVideoTrackRef.current = newVideoTrack;
      isFallbackVideoRef.current = false;
      setIsUsingFallbackVideo(false);
      setFallbackReason(null);
      setLocalStream(nextStream);
      if (localVideoRef.current && !isScreenSharingRef.current) {
        localVideoRef.current.srcObject = nextStream;
      }
      broadcastMediaState(
        isMutedRef.current,
        isVideoOffRef.current,
        isScreenSharingRef.current,
        false,
      );
    } catch {
      setFallbackReason('Camera is still in use by another tab/app · Mic active');
    } finally {
      setRetryingCamera(false);
    }
  }, [retryingCamera, broadcastMediaState, localVideoRef]);

  // Keep local <video> bound whenever stream or screen-share flips
  useEffect(() => {
    const videoEl = localVideoRef.current;
    const activeStream =
      isScreenSharing && screenStreamRef.current ? screenStreamRef.current : localStream;
    if (videoEl && activeStream && videoEl.srcObject !== activeStream) {
      videoEl.srcObject = activeStream;
    }
  }, [localStream, isScreenSharing, callActive, canAcquireMedia, localVideoRef]);

  // Ensure remote <video> stays bound to remote stream
  useEffect(() => {
    if (hasRemoteStream && remoteStreamRef.current && remoteVideoRef.current) {
      if (remoteVideoRef.current.srcObject !== remoteStreamRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
      }
      remoteVideoRef.current.play().catch((e) => console.warn('remoteVideo play error:', e));
    }
  }, [hasRemoteStream, remoteVideoRef]);

  const createAndSendOffer = useCallback(
    async (iceRestart = false, targetConnectionId?: string) => {
      const pc = pcRef.current;
      const apptId = appointmentIdRef.current;
      if (!pc || !apptId || pc.signalingState === 'closed' || makingOfferRef.current) return;
      const targetConn = targetConnectionId || remoteConnectionIdRef.current || undefined;

      try {
        makingOfferRef.current = true;
        if (iceRestart && pc.signalingState === 'have-local-offer') {
          await pc.setLocalDescription({ type: 'rollback' });
        }
        if (iceRestart && typeof pc.restartIce === 'function') {
          pc.restartIce();
        }
        if (pc.signalingState !== 'stable') return;

        const offer = await pc.createOffer(iceRestart ? { iceRestart: true } : undefined);
        await pc.setLocalDescription(offer);
        if (pc.localDescription) {
          await consultationsApi.sendSignal(apptId, {
            type: 'SDP_OFFER',
            payload: JSON.stringify({
              sdp: pc.localDescription,
              connectionId: localConnectionIdRef.current,
              targetConnectionId: targetConn,
            }),
          });
          updatePeerStatus((prev) => (prev === 'connected' ? 'connected' : 'connecting'));
        }
      } catch (err) {
        console.warn('Error creating/sending SDP offer:', err);
      } finally {
        makingOfferRef.current = false;
      }
    },
    [updatePeerStatus],
  );

  const handleReceiveOffer = useCallback(
    async (sdp: RTCSessionDescriptionInit, senderConnId?: string) => {
      const pc = pcRef.current;
      const apptId = appointmentIdRef.current;
      if (!pc || !apptId || pc.signalingState === 'closed') {
        pendingOfferRef.current = { sdp, connectionId: senderConnId };
        return;
      }
      if (senderConnId) {
        remoteConnectionIdRef.current = senderConnId;
      }

      try {
        if (pc.signalingState !== 'stable') {
          await pc.setLocalDescription({ type: 'rollback' });
        }
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));

        while (iceCandidatesQueueRef.current.length > 0) {
          const c = iceCandidatesQueueRef.current.shift();
          if (c) {
            await pc.addIceCandidate(new RTCIceCandidate(c)).catch(console.warn);
          }
        }

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (pc.localDescription) {
          await consultationsApi.sendSignal(apptId, {
            type: 'SDP_ANSWER',
            payload: JSON.stringify({
              sdp: pc.localDescription,
              connectionId: localConnectionIdRef.current,
              targetConnectionId: senderConnId || remoteConnectionIdRef.current || undefined,
            }),
          });
        }
        updatePeerStatus((prev) => (prev === 'connected' ? 'connected' : 'connecting'));
      } catch (err) {
        console.error('Error handling remote offer:', err);
      }
    },
    [updatePeerStatus],
  );

  const triggerIceRecovery = useCallback(() => {
    const pc = pcRef.current;
    const apptId = appointmentIdRef.current;
    if (!pc || !apptId || pc.signalingState === 'closed') return;
    if (iceRestartAttemptsRef.current >= MAX_ICE_RESTART_ATTEMPTS) {
      setMediaNotice('Connection dropped. Click "Reconnect" to re-establish the call.');
      return;
    }
    iceRestartAttemptsRef.current += 1;
    updatePeerStatus('connecting');
    if (isDoctorRef.current) {
      void createAndSendOffer(true, remoteConnectionIdRef.current || undefined);
    } else {
      consultationsApi
        .sendSignal(apptId, {
          type: 'PEER_READY',
          payload: JSON.stringify({
            role: 'PATIENT',
            connectionId: localConnectionIdRef.current,
            targetConnectionId: remoteConnectionIdRef.current || undefined,
            restartIce: true,
          }),
        })
        .catch(console.warn);
    }
  }, [createAndSendOffer, updatePeerStatus]);

  const handleManualReconnect = useCallback(() => {
    iceRestartAttemptsRef.current = 0;
    iceCandidatesQueueRef.current = [];
    pendingOfferRef.current = null;
    offeredToConnIdRef.current = null;
    setMediaNotice(null);
    clearRemoteMedia();
    updatePeerStatus('connecting');
    if (isDoctorRef.current) {
      pendingOfferTargetRef.current = remoteConnectionIdRef.current;
    } else {
      respondedToDoctorConnIdRef.current = null;
    }
    setRtcRestartSeq((n) => n + 1);
  }, [clearRemoteMedia, updatePeerStatus]);

  // WebRTC PeerConnection initialization (strictly waits for initial signal drain)
  useEffect(() => {
    if (!appointmentId || !callActive || !localStream || !signalsBootstrapped) return;

    if (typeof RTCPeerConnection === 'undefined') {
      setMediaNotice('WebRTC video is not supported in this browser environment.');
      updatePeerStatus('waiting');
      return;
    }

    const connId = generateConnectionId();
    localConnectionIdRef.current = connId;
    offeredToConnIdRef.current = null;

    const pc = new RTCPeerConnection(buildRtcConfiguration());
    pcRef.current = pc;

    localStream.getAudioTracks().forEach((track) => {
      pc.addTrack(track, localStream);
    });
    const activeScreenTrack = screenStreamRef.current?.getVideoTracks()[0];
    const activeVideoTrack =
      isScreenSharingRef.current && activeScreenTrack
        ? activeScreenTrack
        : localStream.getVideoTracks()[0];
    if (activeVideoTrack) {
      const videoStreamOwner =
        isScreenSharingRef.current && screenStreamRef.current
          ? screenStreamRef.current
          : localStream;
      pc.addTrack(activeVideoTrack, videoStreamOwner);
    }

    pc.ontrack = (event: RTCTrackEvent) => {
      let stream = event.streams && event.streams[0];
      if (!stream) {
        if (!remoteStreamRef.current) {
          remoteStreamRef.current = new MediaStream();
        }
        remoteStreamRef.current.addTrack(event.track);
        stream = remoteStreamRef.current;
      } else {
        remoteStreamRef.current = stream;
      }

      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = stream;
        remoteVideoRef.current.play().catch((e) => {
          console.warn('remoteVideo autoplay blocked; retrying muted:', e);
          if (remoteVideoRef.current) {
            remoteVideoRef.current.muted = true;
            setIsRemoteAudioMuted(true);
            remoteVideoRef.current.play().catch(() => {});
          }
        });
      }
      setHasRemoteStream(true);
    };

    pc.onicecandidate = (event: RTCPeerConnectionIceEvent) => {
      if (event.candidate && appointmentIdRef.current) {
        consultationsApi
          .sendSignal(appointmentIdRef.current, {
            type: 'ICE_CANDIDATE',
            payload: JSON.stringify({
              candidate: event.candidate.toJSON(),
              connectionId: connId,
              targetConnectionId: remoteConnectionIdRef.current || undefined,
            }),
          })
          .catch(console.warn);
      }
    };

    const scheduleDisconnectRecovery = () => {
      if (disconnectGraceTimerRef.current !== null) return;
      disconnectGraceTimerRef.current = setTimeout(() => {
        disconnectGraceTimerRef.current = null;
        if (pcRef.current !== pc) return;
        if (
          pc.connectionState === 'disconnected' ||
          pc.connectionState === 'failed' ||
          pc.iceConnectionState === 'disconnected' ||
          pc.iceConnectionState === 'failed'
        ) {
          clearRemoteMedia();
          triggerIceRecovery();
        }
      }, 3000);
    };

    const markIceConnected = () => {
      if (disconnectGraceTimerRef.current !== null) {
        clearTimeout(disconnectGraceTimerRef.current);
        disconnectGraceTimerRef.current = null;
      }
      iceRestartAttemptsRef.current = 0;
      setMediaNotice(null);
      updatePeerStatus('connected');
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      if (state === 'connected') {
        markIceConnected();
      } else if (state === 'connecting') {
        updatePeerStatus((prev) => (prev === 'connected' ? 'connected' : 'connecting'));
      } else if (state === 'disconnected') {
        updatePeerStatus('disconnected');
        scheduleDisconnectRecovery();
      } else if (state === 'failed') {
        if (disconnectGraceTimerRef.current !== null) {
          clearTimeout(disconnectGraceTimerRef.current);
          disconnectGraceTimerRef.current = null;
        }
        updatePeerStatus('failed');
        clearRemoteMedia();
        triggerIceRecovery();
      }
    };

    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      if (state === 'connected' || state === 'completed') {
        markIceConnected();
      } else if (state === 'disconnected') {
        updatePeerStatus('disconnected');
        scheduleDisconnectRecovery();
      } else if (state === 'failed') {
        if (disconnectGraceTimerRef.current !== null) {
          clearTimeout(disconnectGraceTimerRef.current);
          disconnectGraceTimerRef.current = null;
        }
        updatePeerStatus('failed');
        clearRemoteMedia();
        triggerIceRecovery();
      }
    };

    if (pendingOfferRef.current) {
      const pending = pendingOfferRef.current;
      pendingOfferRef.current = null;
      void handleReceiveOffer(pending.sdp, pending.connectionId);
    } else if (isDoctorRef.current && pendingOfferTargetRef.current) {
      const target = pendingOfferTargetRef.current;
      pendingOfferTargetRef.current = null;
      offeredToConnIdRef.current = target;
      void createAndSendOffer(false, target);
    }

    consultationsApi
      .sendSignal(appointmentId, {
        type: 'PEER_READY',
        payload: JSON.stringify({
          role: isDoctorRef.current ? 'DOCTOR' : 'PATIENT',
          connectionId: connId,
        }),
      })
      .catch(console.warn);
    broadcastMediaState(isMutedRef.current, isVideoOffRef.current, isScreenSharingRef.current);

    return () => {
      if (disconnectGraceTimerRef.current !== null) {
        clearTimeout(disconnectGraceTimerRef.current);
        disconnectGraceTimerRef.current = null;
      }
      pc.close();
      if (pcRef.current === pc) {
        pcRef.current = null;
      }
    };
  }, [
    appointmentId,
    callActive,
    localStream,
    signalsBootstrapped,
    rtcRestartSeq,
    remoteVideoRef,
    createAndSendOffer,
    handleReceiveOffer,
    clearRemoteMedia,
    triggerIceRecovery,
    updatePeerStatus,
    broadcastMediaState,
  ]);

  // Periodic PEER_READY heartbeat only while waiting for peer discovery
  useEffect(() => {
    if (
      !appointmentId ||
      !callActive ||
      !localStream ||
      !signalsBootstrapped ||
      peerConnectionStatus !== 'waiting'
    ) {
      return;
    }
    const interval = setInterval(() => {
      consultationsApi
        .sendSignal(appointmentId, {
          type: 'PEER_READY',
          payload: JSON.stringify({
            role: isDoctorRef.current ? 'DOCTOR' : 'PATIENT',
            connectionId: localConnectionIdRef.current,
          }),
        })
        .catch(console.warn);
    }, 2500);
    return () => clearInterval(interval);
  }, [appointmentId, callActive, localStream, signalsBootstrapped, peerConnectionStatus]);

  // 800ms signaling bus poll loop with exact signalsBootstrapped initial drain order
  useEffect(() => {
    if (!appointmentId || !callActive) {
      setSignalsBootstrapped(false);
      return;
    }

    let isMounted = true;
    let isPolling = false;
    let bootstrapped = false;
    setSignalsBootstrapped(false);

    const poll = async () => {
      if (isPolling || !isMounted) return;
      isPolling = true;
      const isInitialDrain = !bootstrapped;

      try {
        if (isInitialDrain) {
          const durableHistory = await consultationsApi
            .getDialogue(appointmentId)
            .catch(() => [] as ConsultationSignalMessage[]);
          if (!isMounted) return;
          for (const histSig of durableHistory) {
            const histKey = `${histSig.type}_${histSig.senderId}_${histSig.timestamp}_${histSig.payload}`;
            processedSignalKeysRef.current.add(histKey);
            if (histSig.timestamp > lastSignalTimeRef.current) {
              lastSignalTimeRef.current = histSig.timestamp;
            }
            if (histSig.type === 'CHAT') {
              onChatSignalRef.current(histSig);
            } else if (histSig.type === 'TRANSCRIPT_CHUNK') {
              onTranscriptSignalRef.current(histSig, false);
            }
          }
        }

        const signals = await consultationsApi.pollSignals(
          appointmentId,
          lastSignalTimeRef.current,
        );
        if (!isMounted) return;

        if (signals && signals.length > 0) {
          for (const sig of signals) {
            const sigKey = `${sig.type}_${sig.senderId}_${sig.timestamp}_${sig.payload}`;
            if (processedSignalKeysRef.current.has(sigKey)) continue;
            processedSignalKeysRef.current.add(sigKey);

            if (sig.timestamp > lastSignalTimeRef.current) {
              lastSignalTimeRef.current = sig.timestamp;
            }

            // Skip stale WebRTC negotiation signals during initial mount/reload drain
            if (
              isInitialDrain &&
              (sig.type === 'PEER_READY' ||
                sig.type === 'SDP_OFFER' ||
                sig.type === 'SDP_ANSWER' ||
                sig.type === 'ICE_CANDIDATE')
            ) {
              continue;
            }

            const pc = pcRef.current;

            switch (sig.type) {
              case 'PEER_READY': {
                let parsed: {
                  role?: string;
                  connectionId?: string;
                  targetConnectionId?: string;
                  restartIce?: boolean;
                } = {};
                try {
                  parsed = JSON.parse(sig.payload);
                } catch {
                  parsed = {};
                }

                if (
                  parsed.targetConnectionId &&
                  parsed.targetConnectionId !== localConnectionIdRef.current
                ) {
                  break;
                }

                const incomingConnId = parsed.connectionId;
                const prevRemoteConnId = remoteConnectionIdRef.current;
                const peerReloaded = Boolean(
                  incomingConnId && prevRemoteConnId && incomingConnId !== prevRemoteConnId,
                );

                if (incomingConnId) {
                  remoteConnectionIdRef.current = incomingConnId;
                }

                updatePeerStatus((prev) => (prev === 'connected' ? 'connected' : 'connecting'));

                if (peerReloaded) {
                  iceCandidatesQueueRef.current = [];
                  pendingOfferRef.current = null;
                  offeredToConnIdRef.current = null;
                  iceRestartAttemptsRef.current = 0;
                  clearRemoteMedia();
                  if (isDoctorRef.current) {
                    pendingOfferTargetRef.current = incomingConnId || null;
                  } else {
                    respondedToDoctorConnIdRef.current = incomingConnId || null;
                  }
                  setRtcRestartSeq((n) => n + 1);
                  break;
                }

                if (isDoctorRef.current) {
                  if (parsed.restartIce) {
                    void createAndSendOffer(
                      true,
                      incomingConnId || remoteConnectionIdRef.current || undefined,
                    );
                  } else if (!incomingConnId || offeredToConnIdRef.current !== incomingConnId) {
                    if (incomingConnId) {
                      offeredToConnIdRef.current = incomingConnId;
                    }
                    void createAndSendOffer(false, incomingConnId || undefined);
                  }
                } else if (
                  incomingConnId &&
                  (respondedToDoctorConnIdRef.current !== incomingConnId || parsed.restartIce)
                ) {
                  respondedToDoctorConnIdRef.current = incomingConnId;
                  consultationsApi
                    .sendSignal(appointmentId, {
                      type: 'PEER_READY',
                      payload: JSON.stringify({
                        role: 'PATIENT',
                        connectionId: localConnectionIdRef.current,
                        targetConnectionId: incomingConnId,
                      }),
                    })
                    .catch(console.warn);
                }
                break;
              }

              case 'SDP_OFFER': {
                try {
                  const parsed = JSON.parse(sig.payload) as {
                    sdp: RTCSessionDescriptionInit;
                    connectionId?: string;
                    targetConnectionId?: string;
                  };
                  if (
                    parsed.targetConnectionId &&
                    parsed.targetConnectionId !== localConnectionIdRef.current
                  ) {
                    break;
                  }
                  const senderConnId = parsed.connectionId;
                  const prevRemoteConnId = remoteConnectionIdRef.current;
                  if (senderConnId && prevRemoteConnId && senderConnId !== prevRemoteConnId) {
                    remoteConnectionIdRef.current = senderConnId;
                    iceCandidatesQueueRef.current = [];
                    pendingOfferRef.current = { sdp: parsed.sdp, connectionId: senderConnId };
                    clearRemoteMedia();
                    setRtcRestartSeq((n) => n + 1);
                    break;
                  }
                  await handleReceiveOffer(parsed.sdp, senderConnId);
                } catch (err) {
                  console.error('Error handling SDP_OFFER:', err);
                }
                break;
              }

              case 'SDP_ANSWER': {
                if (!pc) break;
                try {
                  const parsed = JSON.parse(sig.payload) as {
                    sdp: RTCSessionDescriptionInit;
                    connectionId?: string;
                    targetConnectionId?: string;
                  };
                  if (
                    parsed.targetConnectionId &&
                    parsed.targetConnectionId !== localConnectionIdRef.current
                  ) {
                    break;
                  }
                  if (
                    parsed.connectionId &&
                    remoteConnectionIdRef.current &&
                    parsed.connectionId !== remoteConnectionIdRef.current
                  ) {
                    break;
                  }
                  if (pc.signalingState === 'have-local-offer') {
                    await pc.setRemoteDescription(new RTCSessionDescription(parsed.sdp));
                    while (iceCandidatesQueueRef.current.length > 0) {
                      const candidate = iceCandidatesQueueRef.current.shift();
                      if (candidate) {
                        await pc
                          .addIceCandidate(new RTCIceCandidate(candidate))
                          .catch(console.warn);
                      }
                    }
                    updatePeerStatus((prev) => (prev === 'connected' ? 'connected' : 'connecting'));
                  }
                } catch (err) {
                  console.error('Error handling SDP_ANSWER:', err);
                }
                break;
              }

              case 'ICE_CANDIDATE': {
                try {
                  const parsed = JSON.parse(sig.payload) as {
                    candidate?: RTCIceCandidateInit;
                    connectionId?: string;
                    targetConnectionId?: string;
                  };
                  if (
                    parsed.targetConnectionId &&
                    parsed.targetConnectionId !== localConnectionIdRef.current
                  ) {
                    break;
                  }
                  if (
                    parsed.connectionId &&
                    remoteConnectionIdRef.current &&
                    parsed.connectionId !== remoteConnectionIdRef.current
                  ) {
                    break;
                  }
                  if (parsed.candidate) {
                    if (pc && pc.remoteDescription && pc.remoteDescription.type) {
                      await pc
                        .addIceCandidate(new RTCIceCandidate(parsed.candidate))
                        .catch(console.warn);
                    } else {
                      iceCandidatesQueueRef.current.push(parsed.candidate);
                    }
                  }
                } catch (err) {
                  console.warn('Error adding ICE candidate:', err);
                }
                break;
              }

              case 'MEDIA_STATE': {
                try {
                  const state = JSON.parse(sig.payload);
                  setPeerIsMuted(Boolean(state.isMuted));
                  setPeerIsVideoOff(Boolean(state.isVideoOff));
                  setPeerIsScreenSharing(Boolean(state.isScreenSharing));
                  setPeerIsFallbackVideo(Boolean(state.isFallbackVideo));
                } catch {
                  // ignore malformed state
                }
                break;
              }

              case 'CHAT': {
                onChatSignalRef.current(sig);
                break;
              }

              case 'TRANSCRIPT_CHUNK': {
                onTranscriptSignalRef.current(sig, !isInitialDrain);
                break;
              }

              case 'END_CALL': {
                consultationsApi
                  .getSession(appointmentId)
                  .then((sess) => {
                    cleanupMediaAndPeer();
                    onSessionEndedByPeerRef.current(sess);
                  })
                  .catch(console.warn);
                break;
              }

              default:
                break;
            }
          }
        }

        if (isInitialDrain && isMounted) {
          bootstrapped = true;
          setSignalsBootstrapped(true);
        }
      } catch {
        // Tolerated transient polling network drop; initial drain retries on next tick
      } finally {
        isPolling = false;
      }
    };

    void poll();
    const interval = setInterval(() => {
      void poll();
    }, 800);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [
    appointmentId,
    callActive,
    createAndSendOffer,
    handleReceiveOffer,
    cleanupMediaAndPeer,
    updatePeerStatus,
    clearRemoteMedia,
  ]);

  const toggleMute = useCallback(() => {
    if (!localStreamRef.current) return;
    const nextState = !isMutedRef.current;
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !nextState;
    });
    isMutedRef.current = nextState;
    setIsMuted(nextState);
    broadcastMediaState(nextState, isVideoOffRef.current, isScreenSharingRef.current);
  }, [broadcastMediaState]);

  const toggleVideo = useCallback(() => {
    if (!localStreamRef.current) return;
    const nextState = !isVideoOffRef.current;
    localStreamRef.current.getVideoTracks().forEach((track) => {
      track.enabled = !nextState;
    });
    isVideoOffRef.current = nextState;
    setIsVideoOff(nextState);
    broadcastMediaState(isMutedRef.current, nextState, isScreenSharingRef.current);
  }, [broadcastMediaState]);

  const toggleRemoteAudio = useCallback(() => {
    if (!remoteVideoRef.current) return;
    const nextMuted = !remoteVideoRef.current.muted;
    remoteVideoRef.current.muted = nextMuted;
    setIsRemoteAudioMuted(nextMuted);
  }, [remoteVideoRef]);

  const toggleScreenShare = useCallback(async () => {
    if (isScreenSharingRef.current) {
      stopScreenShare(true);
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getDisplayMedia !== 'function'
    ) {
      setMediaNotice('Screen sharing is not supported in this browser.');
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) {
        displayStream.getTracks().forEach((t) => t.stop());
        return;
      }

      screenStreamRef.current = displayStream;

      const pc = pcRef.current;
      if (pc && pc.signalingState !== 'closed') {
        const sender =
          pc.getSenders().find((s) => s.track?.kind === 'video') ||
          pc.getTransceivers().find((t) => t.receiver.track?.kind === 'video')?.sender;
        if (sender) {
          sender.replaceTrack(screenTrack).catch(console.warn);
        }
      }

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = displayStream;
      }

      isScreenSharingRef.current = true;
      setIsScreenSharing(true);
      setMediaNotice(null);
      broadcastMediaState(isMutedRef.current, isVideoOffRef.current, true);

      screenTrack.onended = () => {
        stopScreenShare(true);
      };
    } catch (err: unknown) {
      const name = (err as { name?: string })?.name;
      if (name !== 'AbortError' && name !== 'NotAllowedError') {
        setMediaNotice('Unable to start screen sharing on this device.');
      }
      console.warn('Screen share cancelled or not allowed:', err);
    }
  }, [stopScreenShare, broadcastMediaState, localVideoRef]);

  return {
    localStream,
    isUsingFallbackVideo,
    fallbackReason,
    retryingCamera,
    handleRetryCamera,
    isMuted,
    isVideoOff,
    isScreenSharing,
    isRemoteAudioMuted,
    hasRemoteStream,
    peerConnectionStatus,
    peerIsMuted,
    peerIsVideoOff,
    peerIsScreenSharing,
    peerIsFallbackVideo,
    mediaNotice,
    setMediaNotice,
    toggleMute,
    toggleVideo,
    toggleRemoteAudio,
    toggleScreenShare,
    handleManualReconnect,
    cleanupMediaAndPeer,
  };
}
