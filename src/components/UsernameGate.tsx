import React, { useState } from 'react';
import { UserProfile } from '../types';
import { Sparkles, ArrowRight, UserPlus, LogIn, RefreshCw } from 'lucide-react';

interface UsernameGateProps {
  onLoginSuccess: (profile: UserProfile) => void;
}

export default function UsernameGate({ onLoginSuccess }: UsernameGateProps) {
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isRegisterMode, setIsRegisterMode] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return;

    const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (cleanUsername.length < 3) {
      setError('Username must be at least 3 alphanumeric characters/underscores.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const userKey = `workbud_user_${cleanUsername}`;
      const existingUserStr = localStorage.getItem(userKey);

      if (isRegisterMode) {
        if (existingUserStr) {
          setError('Username already exists. Try signing in instead!');
          setLoading(false);
          return;
        }

        // Register new user with some mock historical variations for rich predictions!
        const defaultPastData = [
          { category: 'Coding', avgActualVsEstimatedRatio: 1.25, totalHoursSpent: 12, completedTasks: 4 },
          { category: 'Writing', avgActualVsEstimatedRatio: 1.1, totalHoursSpent: 6, completedTasks: 3 },
          { category: 'Research', avgActualVsEstimatedRatio: 1.4, totalHoursSpent: 10, completedTasks: 2 },
          { category: 'Design', avgActualVsEstimatedRatio: 0.95, totalHoursSpent: 8, completedTasks: 3 },
          { category: 'General', avgActualVsEstimatedRatio: 1.15, totalHoursSpent: 15, completedTasks: 6 },
        ];

        const newProfile: UserProfile = {
          id: cleanUsername,
          username: cleanUsername,
          createdAt: Date.now(),
          executionScore: 85,
          focusTimeMinutes: 0,
          completedTasksCount: 0,
          pastData: defaultPastData,
        };

        localStorage.setItem(userKey, JSON.stringify(newProfile));
        
        // Also add to registered users list to search or select for peer invite
        const regUsersKey = 'workbud_all_users';
        const regUsers = JSON.parse(localStorage.getItem(regUsersKey) || '[]');
        if (!regUsers.includes(cleanUsername)) {
          regUsers.push(cleanUsername);
          localStorage.setItem(regUsersKey, JSON.stringify(regUsers));
        }

        // Delay for realism/satisfying click
        await new Promise((resolve) => setTimeout(resolve, 800));
        onLoginSuccess(newProfile);
      } else {
        if (!existingUserStr) {
          setError('Username not found. Check spelling or create a new profile!');
          setLoading(false);
          return;
        }

        // Delay for realism
        await new Promise((resolve) => setTimeout(resolve, 500));
        onLoginSuccess(JSON.parse(existingUserStr));
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An error occurred during local authentication.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="username-gate" className="min-h-screen bg-[#FFFAF3] text-[#111827] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#FFE5BF] rounded-2xl shadow-xl p-8 relative overflow-hidden">
        {/* Decorative corner ambient glow */}
        <div className="absolute -top-12 -right-12 w-32 h-32 bg-[#FFF2DB] rounded-full filter blur-xl opacity-70"></div>
        <div className="absolute -bottom-12 -left-12 w-32 h-32 bg-[#FFE5BF] rounded-full filter blur-xl opacity-70"></div>

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-6 justify-center">
            <div className="w-10 h-10 rounded-xl bg-[#F62440] flex items-center justify-center text-white shadow-md">
              <Sparkles className="w-6 h-6 animate-pulse" />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#111827]">
              Work<span className="text-[#F62440]">Bud</span>
            </h1>
          </div>

          <p className="text-center text-gray-500 mb-8 text-sm max-w-xs mx-auto">
            Your autonomous AI Execution Companion. Plan, predict, and conquer your goals with high-intensity focus.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="username" className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                {isRegisterMode ? 'Choose Username' : 'Enter Your Username'}
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 font-mono text-sm">@</span>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. tanmay, john_doe"
                  disabled={loading}
                  className="w-full pl-8 pr-4 py-3 bg-[#FFFAF3] border border-[#FFE5BF] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#F62440] text-[#111827] font-medium placeholder-gray-400 transition-all text-sm"
                  autoFocus
                />
              </div>
            </div>

            {error && (
              <p className="text-xs text-[#F62440] font-medium bg-red-50 p-2.5 rounded-lg border border-red-100">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !username.trim()}
              className="w-full py-3 bg-[#F62440] text-white font-semibold rounded-xl hover:bg-opacity-95 transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#F62440]/10 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            >
              {loading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : isRegisterMode ? (
                <>
                  <UserPlus className="w-4 h-4" /> Create Profile
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" /> Sign In
                </>
              )}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-[#FFE5BF] text-center">
            <button
              onClick={() => {
                setIsRegisterMode(!isRegisterMode);
                setError('');
              }}
              className="text-xs font-medium text-[#F62440] hover:underline"
            >
              {isRegisterMode
                ? 'Already have an account? Sign In'
                : "New to WorkBud? Create your profile"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
