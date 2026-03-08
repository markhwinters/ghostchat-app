import { useState, useEffect, useRef } from 'react';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, Minimize2, Maximize2 } from 'lucide-react';

export default function VideoCall({ 
  callState, 
  localStream, 
  remoteStream, 
  onAccept, 
  onDecline, 
  onEnd,
  onToggleVideo,
  onToggleAudio,
  isVideoEnabled,
  isAudioEnabled,
  incomingIsVideo
}) {
  const [isMinimized, setIsMinimized] = useState(false);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  if (callState === 'idle') return null;

  if (callState === 'receiving') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
        <div className="glass p-8 rounded-3xl flex flex-col items-center gap-6 animate-slide-up w-full max-w-sm border border-white/10">
          <div className="w-24 h-24 rounded-full gradient-bg flex items-center justify-center animate-pulse shadow-[0_0_30px_rgba(255,255,255,0.2)]">
            {incomingIsVideo ? (
              <Video className="w-10 h-10 text-white animate-bounce" />
            ) : (
              <Phone className="w-10 h-10 text-white animate-bounce" />
            )}
          </div>
          <div className="text-center">
            <h3 className="text-2xl font-bold text-white mb-2">
              Incoming {incomingIsVideo ? 'Video' : 'Voice'} Call
            </h3>
            <p className="text-zinc-400">Someone wants to connect</p>
          </div>
          <div className="flex gap-4 w-full justify-center mt-2">
            <button
              onClick={onDecline}
              className="group p-4 rounded-full bg-red-500/20 text-red-500 hover:bg-red-500 hover:text-white transition-all border border-red-500/50 hover:border-red-500 active:scale-95"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
            <button
              onClick={() => onAccept(incomingIsVideo)}
              className="group p-4 rounded-full bg-green-500/20 text-green-500 hover:bg-green-500 hover:text-white transition-all border border-green-500/50 hover:border-green-500 active:scale-95"
            >
              {incomingIsVideo ? <Video className="w-6 h-6" /> : <Phone className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`fixed z-50 animate-fade-in transition-all duration-300 ${
      isMinimized 
        ? 'bottom-24 right-4 w-72 h-80 rounded-2xl overflow-hidden shadow-2xl border border-white/20' 
        : 'inset-0 bg-black flex flex-col'
    }`}>
      {/* Remote Video (Full Screen / Containerized) */}
      <div className="flex-1 relative bg-zinc-900 h-full w-full">
        {remoteStream ? (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-full border-4 border-white/10 border-t-accent-violet animate-spin mb-4" />
            <p className="text-white font-medium text-lg">Connecting...</p>
            <p className="text-zinc-500 text-sm mt-1">Waiting for video stream</p>
          </div>
        )}

        {/* Local Video (PiP) */}
        <div className="absolute top-safe right-4 mt-4 w-32 h-48 bg-zinc-900 rounded-xl overflow-hidden shadow-2xl border border-white/10 z-10">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${!isVideoEnabled && 'hidden'}`}
          />
          {!isVideoEnabled && (
            <div className="w-full h-full flex items-center justify-center bg-zinc-800">
              <VideoOff className="w-8 h-8 text-zinc-600" />
            </div>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className={`absolute left-1/2 -translate-x-1/2 flex items-center glass rounded-full z-10 shadow-2xl border border-white/10 ${
        isMinimized ? 'bottom-4 px-4 py-2 gap-3 scale-75' : 'bottom-10 px-8 py-4 gap-6'
      }`}>
        <button
          onClick={onToggleAudio}
          className={`rounded-full transition-all active:scale-95 ${
            isMinimized ? 'p-2' : 'p-4'
          } ${isAudioEnabled ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-white text-zinc-900 hover:opacity-90'}`}
        >
          {isAudioEnabled ? <Mic className={`w-5 h-5`} /> : <MicOff className={`w-5 h-5`} />}
        </button>
        <button
          onClick={onEnd}
          className={`rounded-full bg-red-500 text-white hover:bg-red-600 transition-all shadow-lg shadow-red-500/20 active:scale-95 ${
            isMinimized ? 'p-3' : 'p-5'
          }`}
        >
          <PhoneOff className={`w-6 h-6`} />
        </button>
        <button
          onClick={onToggleVideo}
          className={`rounded-full transition-all active:scale-95 ${
            isMinimized ? 'p-2' : 'p-4'
          } ${isVideoEnabled ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-white text-zinc-900 hover:opacity-90'}`}
        >
          {isVideoEnabled ? <Video className={`w-5 h-5`} /> : <VideoOff className={`w-5 h-5`} />}
        </button>
      </div>

      {/* Top right controls (Minimize) */}
      <button 
        onClick={() => setIsMinimized(!isMinimized)}
        className="absolute top-4 right-4 z-50 p-2 rounded-xl bg-black/40 text-white hover:bg-black/60 transition-colors backdrop-blur-md"
      >
        {isMinimized ? <Maximize2 className="w-5 h-5" /> : <Minimize2 className="w-5 h-5" />}
      </button>
    </div>
  );
}
