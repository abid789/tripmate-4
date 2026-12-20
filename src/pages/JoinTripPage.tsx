import React, { useState } from 'react';
import { Check, Cloud, Copy, KeyRound, LogIn, LogOut, Plus, ShieldCheck, Users } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import { Avatar } from '../components/ui/Avatar';
import { bnMemberName, bnMemberTagline } from '../lib/i18nBn';
import { Badge } from '../components/ui/Badge';
import { signInWithEmail, signInWithGoogle, signUpWithEmail } from '../services/firebase';
import type { MemberId } from '../types/tripmate';

export function JoinTripPage() {
  const {
    state,
    activeMemberId,
    setActiveMemberId,
    enterApp,
    isCloudConfigured,
    syncMode,
    authUser,
    signOutUser,
    createCloudTripRoom,
    joinTripRoomByCode,
    pushToast
  } = useTrip();

  const [inviteInput, setInviteInput] = useState(state.trip.inviteCode);
  const [selectedSlot, setSelectedSlot] = useState<MemberId>(activeMemberId);
  const [roomName, setRoomName] = useState(state.trip.name);
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const inviteLink = `${window.location.origin}/?join=${state.trip.inviteCode}`;

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      pushToast({ title: 'Invite link copied!', description: inviteLink, tone: 'success' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      pushToast({ title: 'Copy failed', description: inviteLink, tone: 'warning' });
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (authTab === 'signin') {
        await signInWithEmail(email, password);
        pushToast({ title: 'Signed in to Firebase!', tone: 'success' });
      } else {
        await signUpWithEmail(email, password, displayName || 'Traveler');
        pushToast({ title: 'Account created!', tone: 'success' });
      }
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      pushToast({ title: 'Signed in with Google!', tone: 'success' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await joinTripRoomByCode(inviteInput, selectedSlot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join trip room');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = async () => {
    setError(null);
    setBusy(true);
    try {
      await createCloudTripRoom(roomName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create cloud room');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <div
        className={`glass-card rounded-3xl p-5 border ${
          syncMode === 'cloud' ? 'border-emerald-400/30' : 'border-cyan-400/25'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`rounded-2xl p-3 ${
                syncMode === 'cloud' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-cyan-500/15 text-cyan-300'
              }`}
            >
              {syncMode === 'cloud' ? <Cloud className="h-6 w-6" /> : <ShieldCheck className="h-6 w-6" />}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-lg font-bold text-[#18211E]">
                  প্রাইভেট ট্রিপ রুম অ্যাক্সেস
                </h2>
                <Badge tone={syncMode === 'cloud' ? 'emerald' : 'cyan'}>
                  {syncMode === 'cloud' ? 'লাইভ ক্লাউড সিঙ্ক চালু' : 'লোকাল মোড'}
                </Badge>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-slate-300 max-w-2xl">
                {syncMode === 'cloud'
                  ? 'Supabase লাইভ ক্লাউড সিঙ্ক সক্রিয় আছে! এই ইনভাইট লিংকটি বন্ধুদের সাথে শেয়ার করলেই ৪টি ফোনেই রিয়েল-টাইম আপডেট হবে।'
                  : isCloudConfigured
                  ? 'ক্লাউড কনফিগারেশন পাওয়া গেছে। নেট অন থাকলেই অটোমেটিক লাইভ রুমে যুক্ত হবে।'
                  : 'এখন লোকাল মোডে চলছে। ক্লাউড কী যুক্ত করলে সব ফোনে রিয়েল-টাইম সিঙ্ক হবে।'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-white/[0.06] border border-white/12 px-3.5 py-2 text-center">
              <p className="text-[10px] text-slate-400">রুম কোড</p>
              <p className="font-mono text-sm font-bold text-cyan-300 tracking-wider">{state.trip.inviteCode}</p>
            </div>
            <button
              onClick={copyInvite}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.07] hover:bg-white/[0.12] px-3.5 py-3 text-xs font-semibold text-[#18211E] cursor-pointer transition"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              {copied ? 'কপি হয়েছে' : 'লিংক কপি'}
            </button>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Join Room / Pick Member Identity */}
        <form onSubmit={handleJoin} className="glass-card rounded-3xl p-5 space-y-5">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-cyan-300" />
            <h3 className="font-display text-base font-bold text-[#18211E]">Join Trip Room</h3>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Invitation Code</label>
            <input
              type="text"
              value={inviteInput}
              onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
              placeholder="TM4-COXS"
              className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-4 py-3 font-mono text-sm tracking-widest text-[#18211E] focus:outline-none focus:border-cyan-400/60"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">Select Your Member Profile</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {state.members.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedSlot(m.id)}
                  className={`flex flex-col items-center gap-2 rounded-2xl border p-3 transition cursor-pointer ${
                    selectedSlot === m.id
                      ? 'border-cyan-400/60 bg-cyan-500/18 shadow-lg shadow-cyan-500/10'
                      : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                  }`}
                >
                  <Avatar member={m} size="md" showOnline />
                  <div className="text-center">
                    <p className="text-sm font-bold text-[#18211E]">{bnMemberName(m.id, m.name)}</p>
                    <p className="text-[10px] text-slate-400">{bnMemberTagline(m.id, m.tagline)}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 gradient-accent-btn rounded-xl py-3 px-4 text-sm font-bold text-white cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Joining...' : `Enter as ${state.members.find((m) => m.id === selectedSlot)?.name}`}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveMemberId(selectedSlot);
                enterApp('home');
              }}
              className="rounded-xl border border-white/15 bg-white/[0.05] px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-white/[0.1] cursor-pointer"
            >
              Go Home
            </button>
          </div>
        </form>

        {/* Cloud Authentication / Create Room */}
        <div className="glass-card rounded-3xl p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <KeyRound className="h-5 w-5 text-violet-300" />
              <h3 className="font-display text-base font-bold text-[#18211E]">Firebase Authentication</h3>
            </div>
            {authUser && (
              <button
                onClick={signOutUser}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            )}
          </div>

          {!isCloudConfigured ? (
            <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4 space-y-2.5 text-xs text-amber-100">
              <p className="font-semibold text-amber-200">Firebase keys not added yet (.env)</p>
              <p className="text-amber-100/85 leading-relaxed">
                For security, authentication is never faked with just an invite code. To enable real cross-device sync for Abid, Fardin, Neha &amp; Mimma:
              </p>
              <ol className="list-decimal list-inside space-y-1 text-amber-100/80">
                <li>Copy <code className="bg-[#F8F7F3] px-1.5 py-0.5 rounded">.env.example</code> to <code className="bg-[#F8F7F3] px-1.5 py-0.5 rounded">.env</code>.</li>
                <li>Add your free Firebase Spark Web app config values.</li>
                <li>Enable Email/Password (or Google) in Firebase Auth &amp; deploy <code className="bg-[#F8F7F3] px-1.5 py-0.5 rounded">firestore.rules</code>.</li>
                <li>Restart the dev server or rebuild for Hosting.</li>
              </ol>
              <p className="pt-1 text-cyan-200 font-medium">
                Tip: In Local Mode, open 4 separate tabs to test live multi-session sync via BroadcastChannel!
              </p>
            </div>
          ) : authUser ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4">
                <p className="text-xs text-emerald-300 font-semibold">Authenticated User</p>
                <p className="mt-1 text-sm font-bold text-[#18211E]">{authUser.displayName || authUser.email}</p>
                <p className="font-mono text-[11px] text-slate-400 mt-0.5">UID: {authUser.uid}</p>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-slate-300">Create New Private Cloud Room</label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3.5 py-2.5 text-sm text-[#18211E] focus:outline-none focus:border-cyan-400/60"
                />
                <button
                  onClick={handleCreateRoom}
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-2.5 text-sm font-bold text-slate-950 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  Create &amp; Seed Cloud Room (৳34,500)
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <div className="rounded-xl bg-white/[0.04] p-1 flex border border-white/10">
                <button
                  type="button"
                  onClick={() => setAuthTab('signin')}
                  className={`flex-1 rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                    authTab === 'signin' ? 'bg-violet-500/30 text-[#18211E]' : 'text-slate-400'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab('signup')}
                  className={`flex-1 rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                    authTab === 'signup' ? 'bg-violet-500/30 text-[#18211E]' : 'text-slate-400'
                  }`}
                >
                  Create Account
                </button>
              </div>
              {authTab === 'signup' && (
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your Name (e.g., Abid)"
                  className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3.5 py-2.5 text-sm text-[#18211E]"
                />
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3.5 py-2.5 text-sm text-[#18211E]"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 chars)"
                className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3.5 py-2.5 text-sm text-[#18211E]"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl gradient-accent-btn py-2.5 text-sm font-bold text-white cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                {authTab === 'signin' ? 'Sign In' : 'Sign Up'}
              </button>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={busy}
                className="w-full rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.1] py-2.5 text-xs font-semibold text-[#18211E] cursor-pointer"
              >
                Continue with Google
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
