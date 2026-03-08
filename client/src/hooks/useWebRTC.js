import { useState, useCallback, useEffect, useRef } from 'react';
import * as ws from '../lib/ws';

export function useWebRTC(roomId, userId, { onTransferStart, onTransferComplete, onFileReceived } = {}) {
  const [transferProgress, setTransferProgress] = useState(0);
  const [incomingFile, setIncomingFile] = useState(null);
  
  const pcRef = useRef(null);
  const dcRef = useRef(null);
  const pendingFile = useRef(null);
  const fileBuffer = useRef([]);
  const incomingMetadataRef = useRef(null);

  const onTransferStartRef = useRef(onTransferStart);
  const onTransferCompleteRef = useRef(onTransferComplete);
  const onFileReceivedRef = useRef(onFileReceived);

  useEffect(() => {
    onTransferStartRef.current = onTransferStart;
    onTransferCompleteRef.current = onTransferComplete;
    onFileReceivedRef.current = onFileReceived;
  }, [onTransferStart, onTransferComplete, onFileReceived]);

  const sendFileRef = useRef(null);

  const setupDataChannel = useCallback((channel) => {
    channel.onopen = () => {
      console.log('[WebRTC File] Data channel open');
      if (pendingFile.current) {
        const file = pendingFile.current;
        pendingFile.current = null;
        sendFileRef.current?.(file);
      }
    };
    channel.onclose = () => console.log('[WebRTC File] Data channel closed');
    channel.onmessage = (event) => {
      if (typeof event.data === 'string') {
        const msg = JSON.parse(event.data);
        if (msg.type === 'file-start') {
          console.log('[WebRTC File] Receiving file:', msg.fileInfo.name);
          incomingMetadataRef.current = msg.fileInfo;
          setIncomingFile(msg.fileInfo);
          fileBuffer.current = [];
          setTransferProgress(0);
        } else if (msg.type === 'file-end') {
          const fileInfo = incomingMetadataRef.current || {};
          console.log('[WebRTC File] File receive complete:', fileInfo.name);
          
          const blob = new Blob(fileBuffer.current, { type: fileInfo.type || 'application/octet-stream' });
          const url = URL.createObjectURL(blob);
          const completedFile = { ...fileInfo, url, completed: true };
          
          setIncomingFile(completedFile);
          setTransferProgress(100);
          onFileReceivedRef.current?.(completedFile);
          incomingMetadataRef.current = null;
        }
      } else {
        fileBuffer.current.push(event.data);
      }
    };
    dcRef.current = channel;
  }, []);

  const setupPeerConnection = useCallback(() => {
    if (pcRef.current) pcRef.current.close();
    
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        ws.sendICECandidate(roomId, event.candidate);
      }
    };

    pc.ondatachannel = (event) => {
      setupDataChannel(event.channel);
    };

    pcRef.current = pc;
    return pc;
  }, [roomId, setupDataChannel]);

  const initCall = useCallback(async () => {
    const pc = setupPeerConnection();
    const channel = pc.createDataChannel('fileTransfer');
    setupDataChannel(channel);

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    ws.sendWebRTCOffer(roomId, offer);
  }, [roomId, setupPeerConnection, setupDataChannel]);

  const sendFileStable = useCallback(async (file) => {
    const channel = dcRef.current;
    if (!channel || channel.readyState !== 'open') {
      console.log('[WebRTC File] Initiating P2P connection for file transfer...');
      pendingFile.current = file;
      await initCall();
      return; 
    }

    console.log(`[WebRTC File] Sending file: ${file.name} (${file.size} bytes)`);
    onTransferStartRef.current?.({ name: file.name, size: file.size, type: file.type });

    channel.send(JSON.stringify({ 
      type: 'file-start', 
      fileInfo: { name: file.name, size: file.size, type: file.type } 
    }));

    const chunkSize = 16384;
    const reader = new FileReader();
    let offset = 0;

    reader.onload = (e) => {
      if (dcRef.current?.readyState !== 'open') return;
      dcRef.current.send(e.target.result);
      offset += e.target.result.byteLength;
      
      const progress = Math.round((offset / file.size) * 100);
      setTransferProgress(progress);

      if (offset < file.size) {
        readSlice(offset);
      } else {
        dcRef.current.send(JSON.stringify({ type: 'file-end' }));
        console.log('[WebRTC File] File transfer complete');
        onTransferCompleteRef.current?.({ name: file.name, size: file.size, type: file.type, url: URL.createObjectURL(file) });
        pendingFile.current = null;
      }
    };

    const readSlice = (o) => {
      const slice = file.slice(o, o + chunkSize);
      reader.readAsArrayBuffer(slice);
    };

    readSlice(0);
  }, [initCall]);

  useEffect(() => {
    sendFileRef.current = sendFileStable;
  }, [sendFileStable]);

  useEffect(() => {
    const unsubOffer = ws.on('webrtc-offer', async (msg) => {
      if (msg.from === userId) return;
      console.log('[WebRTC File] Received offer');
      const pc = setupPeerConnection();
      await pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      ws.sendWebRTCAnswer(roomId, answer);
    });

    const unsubAnswer = ws.on('webrtc-answer', async (msg) => {
      if (msg.from === userId) return;
      console.log('[WebRTC File] Received answer');
      if (pcRef.current) {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg.payload));
      }
    });

    const unsubIce = ws.on('webrtc-ice-candidate', async (msg) => {
      if (msg.from === userId) return;
      if (pcRef.current && pcRef.current.remoteDescription) {
        try {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(msg.payload));
        } catch (err) {
          console.warn('[WebRTC File] Failed to add ICE candidate', err);
        }
      }
    });

    return () => {
      unsubOffer();
      unsubAnswer();
      unsubIce();
    };
  }, [roomId, userId, setupPeerConnection]);

  // Clean up
  useEffect(() => {
    return () => {
      if (pcRef.current) pcRef.current.close();
    };
  }, []);

  return { sendFile: sendFileStable, transferProgress, incomingFile, setIncomingFile };
}
