import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageCircle, Plus, Hash, ArrowRight, Clock } from 'lucide-react';
import { useUser } from '../context/UserContext';
import { v4 as uuidv4 } from 'uuid';

export default function ChatList() {
  const { user } = useUser();
  const navigate = useNavigate();
  const [roomId, setRoomId] = useState('');
  const [recentChats, setRecentChats] = useState([]);

  useEffect(() => {
    if (!user) return;
    try {
      const storedChats = localStorage.getItem(`recentChats_${user.id}`);
      if (storedChats) {
        setRecentChats(JSON.parse(storedChats));
      }
    } catch (err) {
      console.error('Failed to load recent chats', err);
    }
  }, [user]);

  const handleJoinRoom = (e) => {
    e.preventDefault();
    if (roomId.trim()) {
      navigateToRoom(roomId.trim());
    }
  };

  const handleCreateRoom = () => {
    const newRoomId = uuidv4().slice(0, 8); // Short ID for easier sharing
    navigateToRoom(newRoomId);
  };

  const navigateToRoom = (id) => {
    // Save to recents before navigating
    try {
      const updatedChats = [
        { id, timestamp: Date.now() },
        ...recentChats.filter(chat => chat.id !== id)
      ].slice(0, 10); // Keep last 10
      localStorage.setItem(`recentChats_${user?.id || 'guest'}`, JSON.stringify(updatedChats));
    } catch (err) {
      console.error('Failed to save recent chats', err);
    }
    navigate(`/chat/${id}`);
  };

  return (
    <div className="flex flex-col h-full animate-fade-in space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white mb-1">Chats</h2>
          <p className="text-zinc-500 text-sm">End-to-end encrypted messaging</p>
        </div>
        <button
          onClick={handleCreateRoom}
          className="p-3 rounded-full gradient-bg text-white hover:opacity-90 transition-all shadow-lg"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Join Room Form */}
      <div className="glass p-5 rounded-2xl border border-white/5 space-y-4">
        <h3 className="text-sm font-medium text-white flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-accent-fuchsia" />
          Join Existing Room
        </h3>
        <form onSubmit={handleJoinRoom} className="flex gap-2">
          <input
            type="text"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            placeholder="Enter Room Code (e.g. a1b2c3d4)"
            className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm placeholder:text-zinc-600 focus:outline-none focus:border-accent-violet/50 focus:ring-1 focus:ring-accent-violet/30 transition-all"
          />
          <button
            type="submit"
            disabled={!roomId.trim()}
            className="px-5 rounded-xl bg-white/10 text-white hover:bg-white/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Recent Chats */}
      <div className="space-y-3">
        <h3 className="text-sm font-medium text-white flex items-center gap-2 pl-2">
          <Clock className="w-4 h-4 text-zinc-500" />
          Recent Rooms
        </h3>
        {recentChats.length === 0 ? (
          <div className="glass p-8 rounded-2xl border border-white/5 flex flex-col items-center justify-center text-center">
            <MessageCircle className="w-10 h-10 text-zinc-700 mb-3 animate-float" />
            <p className="text-zinc-400 text-sm">No recent chats.</p>
            <p className="text-zinc-600 text-xs mt-1">Start a private room to securely message someone.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {recentChats.map((chat) => (
              <button
                key={chat.id}
                onClick={() => navigateToRoom(chat.id)}
                className="w-full glass p-4 rounded-2xl border border-white/5 flex items-center justify-between hover:bg-white/5 transition-all text-left group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-white/10 transition-colors">
                    <Hash className="w-5 h-5 text-accent-violet" />
                  </div>
                  <div>
                    <h4 className="text-white font-medium mb-0.5">Room {chat.id}</h4>
                    <p className="text-zinc-500 text-xs flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(chat.timestamp).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-zinc-600 group-hover:text-white transition-colors" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
