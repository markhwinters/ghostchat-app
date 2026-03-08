import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User as UserIcon, Briefcase, Edit3, Trash2, Save, LogOut, Shield, Ghost, Sparkles } from 'lucide-react';
import { useUser } from '../context/UserContext';
import { updateUser, deleteUser } from '../lib/api';
import GlassCard from '../components/GlassCard';
import CountdownBadge from '../components/CountdownBadge';

export default function Profile() {
  const { user, logout, refreshUser } = useUser();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    displayName: user?.displayName || '',
  });
  const [saving, setSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateUser(user.id, {
        displayName: form.displayName,
      });
      await refreshUser();
      setEditing(false);
    } catch (err) {
      console.error('Update failed:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteUser(user.id);
      logout();
      navigate('/');
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Profile header card */}
      <GlassCard className="text-center relative overflow-hidden">
        {/* Background gradient */}
        <div className="absolute inset-0 bg-linear-to-b from-accent-violet/5 to-transparent pointer-events-none" />

        <div className="relative z-10">
          <div className="w-20 h-20 mx-auto rounded-full gradient-bg flex items-center justify-center text-white text-3xl font-bold mb-4 shadow-lg shadow-accent-violet/20">
            {user?.displayName?.[0]?.toUpperCase() || '?'}
          </div>

          {editing ? (
            <input
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              className="text-xl font-bold text-white text-center bg-white/5 border border-white/10 rounded-xl px-4 py-2 w-full max-w-xs mx-auto focus:outline-none focus:border-accent-violet/50 transition-all"
            />
          ) : (
            <h2 className="text-2xl font-bold text-white">{user?.displayName}</h2>
          )}


          <div className="mt-4">
            <CountdownBadge expiresAt={user?.expiresAt} />
          </div>
        </div>
      </GlassCard>


      {/* Actions */}
      <div className="space-y-3">
        {editing ? (
          <div className="flex gap-3">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 gradient-bg text-white font-medium py-3 rounded-xl hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              onClick={() => {
                setEditing(false);
                setForm({ displayName: user?.displayName || '' });
              }}
              className="px-5 rounded-xl glass glass-hover text-zinc-400 hover:text-white transition-all"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            id="edit-profile-btn"
            onClick={() => setEditing(true)}
            className="w-full glass glass-hover text-white font-medium py-3 rounded-xl transition-all flex items-center justify-center gap-2"
          >
            <Edit3 className="w-4 h-4" />
            Edit Profile
          </button>
        )}

        <button
          onClick={handleDelete}
          className="w-full glass glass-hover text-zinc-400 hover:text-white font-medium py-3 rounded-xl transition-all flex items-center justify-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          Leave Session
        </button>

        {/* Self-destruct */}
        {!showDeleteConfirm ? (
          <button
            id="self-destruct-btn"
            onClick={() => setShowDeleteConfirm(true)}
            className="w-full bg-danger/10 border border-danger/20 text-danger font-medium py-3 rounded-xl hover:bg-danger/20 transition-all flex items-center justify-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            Self-Destruct
          </button>
        ) : (
          <GlassCard className="border-danger/30 text-center">
            <Ghost className="w-8 h-8 text-danger mx-auto mb-2" />
            <p className="text-sm text-zinc-300 mb-4">
              This will permanently delete your session and all chats. Are you sure?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 glass glass-hover text-zinc-400 py-2.5 rounded-xl transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 bg-danger text-white font-medium py-2.5 rounded-xl hover:bg-danger/90 transition-all"
              >
                Confirm Delete
              </button>
            </div>
          </GlassCard>
        )}
      </div>
    </div>
  );
}
