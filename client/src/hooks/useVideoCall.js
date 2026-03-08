import { useState, useCallback, useEffect, useRef } from 'react';
import * as ws from '../lib/ws';

export function useVideoCall(roomId, userId) {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [callState, setCallState] = useState('idle'); // 'idle', 'receiving', 'calling', 'connected'
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [incomingIsVideo, setIncomingIsVideo] = useState(true);

  const pcRef = useRef(null);
  const callStateRef = useRef(callState);
  const localStreamRef = useRef(localStream);

  // Keep refs in sync
  useEffect(() => { callStateRef.current = callState; }, [callState]);
  useEffect(() => { localStreamRef.current = localStream; }, [localStream]);

  const cleanupCall = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
    }
    setLocalStream(null);
    setRemoteStream(null);
    setCallState('idle');
    setIsVideoEnabled(true);
    setIsAudioEnabled(true);
  }, []);

  const createPeerConnection = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
    }

    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        ws.send({
          type: 'webrtc-video-ice-candidate',
          roomId,
          payload: event.candidate
        });
      }
    };

    pc.ontrack = (event) => {
      console.log('[VideoCall] Got remote track', event.streams);
      setRemoteStream(event.streams[0]);
    };

    pc.oniceconnectionstatechange = () => {
      console.log('[VideoCall] ICE state:', pc.iceConnectionState);
      if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
        cleanupCall();
      }
    };

    pcRef.current = pc;
    return pc;
  }, [roomId, cleanupCall]);

  const getMediaStream = useCallback(async (video = true) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      console.warn('[VideoCall] getUserMedia is not supported in this browser/context (likely HTTP). Proceeding without media devices.');
      setIsVideoEnabled(false);
      setIsAudioEnabled(false);
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video, audio: true });
      setLocalStream(stream);
      setIsVideoEnabled(video);
      setIsAudioEnabled(true);
      return stream;
    } catch (err) {
      console.error('[VideoCall] Failed to get media:', err);
      if (video) {
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
          setLocalStream(audioStream);
          setIsVideoEnabled(false);
          setIsAudioEnabled(true);
          return audioStream;
        } catch (audioErr) {
          console.error('[VideoCall] Failed to get audio:', audioErr);
        }
      }
      setIsVideoEnabled(false);
      setIsAudioEnabled(false);
      return null;
    }
  }, []);

  // Caller: get media, create offer, send it immediately
  const initiateCall = useCallback(async (video = true) => {
    console.log('[VideoCall] Initiating call, video:', video);
    const stream = await getMediaStream(video);

    setCallState('calling');

    const pc = createPeerConnection();
    if (stream) {
      stream.getTracks().forEach(track => pc.addTrack(track, stream));
    } else {
      // Fallback for headless testing or insecure contexts (HTTP)
      pc.addTransceiver('audio', { direction: 'recvonly' });
      if (video) pc.addTransceiver('video', { direction: 'recvonly' });
    }

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    // Send the offer directly — the receiver will see it as an incoming call
    ws.send({
      type: 'webrtc-video-offer',
      roomId,
      payload: { sdp: offer, video }
    });
  }, [roomId, createPeerConnection, getMediaStream]);

  // Receiver: accept call, create answer
  const acceptCall = useCallback(async () => {
    console.log('[VideoCall] Accepting call');
    const stream = await getMediaStream(incomingIsVideo);

    const pc = pcRef.current;
    if (!pc) return;

    if (stream) {
      stream.getTracks().forEach(track => pc.addTrack(track, stream));
    } else {
      pc.addTransceiver('audio', { direction: 'recvonly' });
      if (incomingIsVideo) pc.addTransceiver('video', { direction: 'recvonly' });
    }

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    ws.send({
      type: 'webrtc-video-answer',
      roomId,
      payload: answer
    });

    setCallState('connected');
  }, [roomId, getMediaStream, incomingIsVideo]);

  const declineCall = useCallback(() => {
    ws.send({
      type: 'webrtc-video-call-decline',
      roomId,
      payload: {}
    });
    cleanupCall();
  }, [roomId, cleanupCall]);

  const endCall = useCallback(() => {
    ws.send({
      type: 'webrtc-video-call-end',
      roomId,
      payload: {}
    });
    cleanupCall();
  }, [roomId, cleanupCall]);

  const toggleVideo = useCallback(() => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoEnabled(videoTrack.enabled);
      }
    }
  }, []);

  const toggleAudio = useCallback(() => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsAudioEnabled(audioTrack.enabled);
      }
    }
  }, []);

  // WebSocket event listeners
  useEffect(() => {
    // Receiver gets the offer → show incoming call UI and set remote description
    const unsubOffer = ws.on('webrtc-video-offer', async (msg) => {
      if (msg.from === userId) return;
      console.log('[VideoCall] Received offer from', msg.from);

      // Create peer connection and set the remote offer
      const pc = createPeerConnection();
      await pc.setRemoteDescription(new RTCSessionDescription(msg.payload.sdp || msg.payload));

      setIncomingIsVideo(msg.payload.video !== false);
      setCallState('receiving');
    });

    // Caller gets the answer
    const unsubAnswer = ws.on('webrtc-video-answer', async (msg) => {
      if (msg.from === userId) return;
      console.log('[VideoCall] Received answer');
      const pc = pcRef.current;
      if (pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
        setCallState('connected');
      }
    });

    const unsubDecline = ws.on('webrtc-video-call-decline', (msg) => {
      if (msg.from === userId) return;
      console.log('[VideoCall] Call declined');
      cleanupCall();
    });

    const unsubEnd = ws.on('webrtc-video-call-end', (msg) => {
      if (msg.from === userId) return;
      console.log('[VideoCall] Call ended by peer');
      cleanupCall();
    });

    const unsubIce = ws.on('webrtc-video-ice-candidate', async (msg) => {
      if (msg.from === userId) return;
      const pc = pcRef.current;
      if (pc && pc.remoteDescription) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(msg.payload));
        } catch (err) {
          console.warn('[VideoCall] Failed to add ICE candidate:', err);
        }
      }
    });

    return () => {
      unsubOffer();
      unsubAnswer();
      unsubDecline();
      unsubEnd();
      unsubIce();
    };
  }, [userId, roomId, createPeerConnection, cleanupCall]);

  // Clean up on unmount
  useEffect(() => {
    return () => { cleanupCall(); };
  }, [cleanupCall]);

  return {
    localStream,
    remoteStream,
    callState,
    initiateCall,
    acceptCall,
    declineCall,
    endCall,
    toggleVideo,
    toggleAudio,
    isVideoEnabled,
    isAudioEnabled,
    incomingIsVideo
  };
}
