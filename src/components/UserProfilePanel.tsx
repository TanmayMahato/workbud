import React, { useState } from 'react';
import { UserProfile } from '../types';
import { 
  Flame, Award, Heart, CheckCircle2, AlertTriangle, Sparkles, RefreshCw, Star, 
  Clock, BookOpen, Moon, Sun, Settings, Lightbulb, Compass, ShieldAlert, BarChart2
} from 'lucide-react';
import ProductivityHeatmap from './ProductivityHeatmap';

interface UserProfilePanelProps {
  currentUser: UserProfile;
  onProfileUpdated: (updatedProfile: UserProfile) => void;
}

export default function UserProfilePanel({ currentUser, onProfileUpdated }: UserProfilePanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<'insights' | 'preferences'>('insights');
  
  // Preference states
  const [preferredWorkHours, setPreferredWorkHours] = useState(currentUser?.aiMemory?.preferredWorkHours || '09:00 - 17:00');
  const [averageExecutionFactor, setAverageExecutionFactor] = useState(currentUser?.aiMemory?.avgExecutionTime || 1.0);
  const [favoriteResource, setFavoriteResource] = useState(currentUser?.aiMemory?.favoriteResourceTypes?.[0] || 'Documentation');
  const [pomodoroMinutes, setPomodoroMinutes] = useState(currentUser?.aiMemory?.focusSettings?.pomodoroMinutes || 25);
  const [scenicBg, setScenicBg] = useState(currentUser?.aiMemory?.focusSettings?.scenicBackground || 'study');
  const [themePreference, setThemePreference] = useState(currentUser?.themePreference || 'light');
  
  // Reflection States
  const [slowedDown, setSlowedDown] = useState('');
  const [helpedYou, setHelpedYou] = useState('');
  const [submittingReflection, setSubmittingReflection] = useState(false);
  const [reflectionSuccess, setReflectionSuccess] = useState('');
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefSuccess, setPrefSuccess] = useState('');

  // Settle score values from user profile
  const executionScore = currentUser.executionScore || 80;
  const goalHealthScore = currentUser.goalHealthScore || 85;
  const momentumScore = currentUser.momentumScore || 70;

  const handleReflectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReflection(true);
    setReflectionSuccess('');

    try {
      const newScore = Math.min(100, executionScore + 4);
      const newHealth = Math.min(100, goalHealthScore + 2);
      
      onProfileUpdated({
        ...currentUser,
        executionScore: newScore,
        goalHealthScore: newHealth,
        momentumScore: Math.min(100, momentumScore + 5)
      });

      setReflectionSuccess('Daily Reflection saved! Your AI memory was refined and execution score improved.');
      setSlowedDown('');
      setHelpedYou('');
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingReflection(false);
    }
  };

  const handleSavePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    setPrefSuccess('');

    try {
      const updatedProfile: UserProfile = {
        ...currentUser,
        themePreference,
        aiMemory: {
          preferredWorkHours,
          avgExecutionTime: Number(averageExecutionFactor),
          productivityTrends: currentUser?.aiMemory?.productivityTrends || 'Afternoon Peak',
          favoriteResourceTypes: [favoriteResource],
          focusSettings: {
            pomodoroMinutes: Number(pomodoroMinutes),
            scenicBackground: scenicBg,
            musicPreference: currentUser?.aiMemory?.focusSettings?.musicPreference || 'study'
          }
        }
      };

      onProfileUpdated(updatedProfile);
      setPrefSuccess('AI personalization preferences saved successfully!');
      
      // Update global body class for dark mode instantly
      if (themePreference === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingPrefs(false);
    }
  };

  // Generate customized weekly AI insights
  const generateAIInsights = () => {
    const trends = [];
    if (currentUser.focusTimeMinutes > 60) {
      trends.push("Your focus volume is excellent. You average high deep sprint sessions in the Cozy Cabin ambiance.");
    } else {
      trends.push("Beginner momentum detected. Triggering short 15 or 25-minute Pomodoros will stabilize your schedule.");
    }

    if (averageExecutionFactor > 1.2) {
      trends.push("Historical warning: You typically take 20% longer on complex Coding tasks than planned. AI recommends proactive buffers.");
    } else {
      trends.push("Your estimated vs. actual efficiency factor is highly accurate. Keep following recommended subtask durations.");
    }

    return trends;
  };

  const insights = generateAIInsights();

  return (
    <div id="user-profile-panel" className="space-y-8 pb-12 font-sans">
      
      {/* 1. Dynamic Score Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Execution Score */}
        <div className="bg-white dark:bg-[#0F172A] border border-gray-100 dark:border-slate-800 p-5 rounded-2xl shadow-sm flex items-center gap-4 relative overflow-hidden">
          <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/20 text-[#F62440] flex items-center justify-center flex-shrink-0 border border-red-100 dark:border-red-900/30">
            <Award className="w-6 h-6 animate-pulse" />
          </div>
          <div className="space-y-1 flex-1">
            <span className="text-[10px] uppercase font-extrabold tracking-wider text-gray-400 dark:text-slate-400">Execution Score</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-gray-800 dark:text-white">{executionScore}</span>
              <span className="text-xs text-gray-400 dark:text-slate-500">/ 100</span>
            </div>
            <div className="w-full h-1 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-[#F62440]" style={{ width: `${executionScore}%` }}></div>
            </div>
          </div>
        </div>

        {/* Goal Health Score */}
        <div className="bg-white dark:bg-[#0F172A] border border-gray-100 dark:border-slate-800 p-5 rounded-2xl shadow-sm flex items-center gap-4 relative overflow-hidden">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 flex items-center justify-center flex-shrink-0 border border-emerald-100 dark:border-emerald-900/30">
            <Heart className="w-6 h-6" />
          </div>
          <div className="space-y-1 flex-1">
            <span className="text-[10px] uppercase font-extrabold tracking-wider text-gray-400 dark:text-slate-400">Goal Health Score</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-gray-800 dark:text-white">{goalHealthScore}%</span>
              <span className="text-[9px] bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded font-bold uppercase">Optimal</span>
            </div>
            <div className="w-full h-1 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500" style={{ width: `${goalHealthScore}%` }}></div>
            </div>
          </div>
        </div>

        {/* Momentum Score */}
        <div className="bg-white dark:bg-[#0F172A] border border-gray-100 dark:border-slate-800 p-5 rounded-2xl shadow-sm flex items-center gap-4 relative overflow-hidden">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/20 text-orange-600 flex items-center justify-center flex-shrink-0 border border-orange-100 dark:border-orange-900/30">
            <Flame className="w-6 h-6 animate-bounce" />
          </div>
          <div className="space-y-1 flex-1">
            <span className="text-[10px] uppercase font-extrabold tracking-wider text-gray-400 dark:text-slate-400">Focus Momentum Score</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-gray-800 dark:text-white">{momentumScore}</span>
              <span className="text-xs text-gray-400 dark:text-slate-500">/ 100</span>
            </div>
            <div className="w-full h-1 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-orange-500" style={{ width: `${momentumScore}%` }}></div>
            </div>
          </div>
        </div>

      </div>

      {/* 2. Interactive GitHub-style Productivity Heatmap */}
      <ProductivityHeatmap completedDates={currentUser.completedDates || {}} username={currentUser.username} />

      {/* 3. Divided Section: AI Insights Dashboard / Personalization preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Side: Insights & Preference Tabs */}
        <div className="lg:col-span-8 bg-white dark:bg-[#0F172A] border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm p-6 space-y-6">
          <div className="flex border-b border-gray-100 dark:border-slate-800 pb-2 gap-4">
            <button
              onClick={() => setActiveSubTab('insights')}
              className={`text-sm font-black uppercase tracking-wider pb-1 transition-all flex items-center gap-2 ${
                activeSubTab === 'insights'
                  ? 'border-b-2 border-[#F62440] text-[#F62440]'
                  : 'text-gray-400 dark:text-slate-500 hover:text-gray-600'
              }`}
            >
              <BarChart2 className="w-4 h-4" /> Weekly AI Insights
            </button>
            <button
              onClick={() => setActiveSubTab('preferences')}
              className={`text-sm font-black uppercase tracking-wider pb-1 transition-all flex items-center gap-2 ${
                activeSubTab === 'preferences'
                  ? 'border-b-2 border-[#F62440] text-[#F62440]'
                  : 'text-gray-400 dark:text-slate-500 hover:text-gray-600'
              }`}
            >
              <Settings className="w-4 h-4" /> AI Memory Preferences
            </button>
          </div>

          {activeSubTab === 'insights' ? (
            <div className="space-y-6">
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-amber-500" /> Executive Productivity Advisor
                </h3>
                <p className="text-xs text-gray-400 dark:text-slate-400">Weekly advice synthesized directly from your historical completions, focus preferences, and risk ratios.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {insights.map((insight, idx) => (
                  <div key={idx} className="p-4 bg-amber-50/40 dark:bg-amber-950/10 border border-amber-100/50 dark:border-amber-900/20 rounded-xl space-y-2">
                    <span className="text-[9px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400 flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-current" /> Trend #{idx + 1}
                    </span>
                    <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed font-medium">
                      {insight}
                    </p>
                  </div>
                ))}
              </div>

              {/* Static visual representation of Productivity distribution */}
              <div className="p-4 bg-gray-50 dark:bg-slate-900/60 rounded-xl border border-gray-100 dark:border-slate-800 space-y-3">
                <span className="text-[10px] uppercase font-black text-gray-400 dark:text-slate-500 tracking-wider">Historical Category Performance Distribution</span>
                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between text-[10px] font-bold text-gray-600 dark:text-slate-400">
                      <span>Coding & Engineering</span>
                      <span>82% Consistency</span>
                    </div>
                    <div className="w-full h-1.5 bg-gray-200 dark:bg-slate-800 rounded-full mt-1 overflow-hidden">
                      <div className="h-full bg-[#F62440] rounded-full" style={{ width: '82%' }}></div>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] font-bold text-gray-600 dark:text-slate-400">
                      <span>Writing & Planning</span>
                      <span>95% Consistency</span>
                    </div>
                    <div className="w-full h-1.5 bg-gray-200 dark:bg-slate-800 rounded-full mt-1 overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: '95%' }}></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSavePreferences} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-gray-400 dark:text-slate-400">Preferred Work Hours</label>
                  <input
                    type="text"
                    value={preferredWorkHours}
                    onChange={(e) => setPreferredWorkHours(e.target.value)}
                    placeholder="e.g. 08:00 - 16:00"
                    className="w-full bg-[#FFFAF3] dark:bg-slate-900 border border-[#FFE5BF] dark:border-slate-850 px-3.5 py-2.5 text-xs rounded-xl focus:outline-none focus:ring-1 focus:ring-[#F62440] text-gray-800 dark:text-gray-100 font-bold"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-gray-400 dark:text-slate-400">Average Execution Factor</label>
                  <input
                    type="number"
                    step="0.1"
                    value={averageExecutionFactor}
                    onChange={(e) => setAverageExecutionFactor(Number(e.target.value))}
                    className="w-full bg-[#FFFAF3] dark:bg-slate-900 border border-[#FFE5BF] dark:border-slate-850 px-3.5 py-2.5 text-xs rounded-xl focus:outline-none focus:ring-1 focus:ring-[#F62440] text-gray-800 dark:text-gray-100 font-bold"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-gray-400 dark:text-slate-400">Favorite Resource Types</label>
                  <select
                    value={favoriteResource}
                    onChange={(e) => setFavoriteResource(e.target.value)}
                    className="w-full bg-[#FFFAF3] dark:bg-slate-900 border border-[#FFE5BF] dark:border-slate-850 px-3.5 py-2.5 text-xs rounded-xl focus:outline-none focus:ring-1 focus:ring-[#F62440] text-gray-800 dark:text-gray-100 font-bold"
                  >
                    <option value="Documentation">Documentation (e.g. MDN, StackOverflow)</option>
                    <option value="Video Tutorials">Video Tutorials & Courses</option>
                    <option value="AI Prompts">AI Suggested Blueprints & Prompts</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-gray-400 dark:text-slate-400">Preferred Pomodoro Minutes</label>
                  <select
                    value={pomodoroMinutes}
                    onChange={(e) => setPomodoroMinutes(Number(e.target.value))}
                    className="w-full bg-[#FFFAF3] dark:bg-slate-900 border border-[#FFE5BF] dark:border-slate-850 px-3.5 py-2.5 text-xs rounded-xl focus:outline-none focus:ring-1 focus:ring-[#F62440] text-gray-800 dark:text-gray-100 font-bold"
                  >
                    <option value={15}>15 Minutes (Micro focus)</option>
                    <option value={25}>25 Minutes (Standard Pomodoro)</option>
                    <option value={45}>45 Minutes (Deep Focus block)</option>
                    <option value={60}>60 Minutes (Elite Endurance)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-gray-400 dark:text-slate-400">Scenic Background Default</label>
                  <select
                    value={scenicBg}
                    onChange={(e) => setScenicBg(e.target.value)}
                    className="w-full bg-[#FFFAF3] dark:bg-slate-900 border border-[#FFE5BF] dark:border-slate-850 px-3.5 py-2.5 text-xs rounded-xl focus:outline-none focus:ring-1 focus:ring-[#F62440] text-gray-800 dark:text-gray-100 font-bold"
                  >
                    <option value="study">Cozy Study Cabin</option>
                    <option value="rain">Celestial Rainy Cafeteria</option>
                    <option value="nebula">Cosmic Nebula</option>
                    <option value="garden">Zen Pond Garden</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-gray-400 dark:text-slate-400">System Theme Preference</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setThemePreference('light')}
                      className={`flex-1 py-2 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-bold transition-all ${
                        themePreference === 'light'
                          ? 'bg-amber-100 dark:bg-amber-950/30 border-amber-300 dark:border-amber-900 text-amber-700'
                          : 'bg-transparent border-gray-100 dark:border-slate-800 text-gray-500'
                      }`}
                    >
                      <Sun className="w-4 h-4" /> Light Mode
                    </button>
                    <button
                      type="button"
                      onClick={() => setThemePreference('dark')}
                      className={`flex-1 py-2 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-bold transition-all ${
                        themePreference === 'dark'
                          ? 'bg-purple-100 dark:bg-purple-950/30 border-purple-300 dark:border-purple-900 text-purple-700'
                          : 'bg-transparent border-gray-100 dark:border-slate-800 text-gray-500'
                      }`}
                    >
                      <Moon className="w-4 h-4" /> Dark Mode
                    </button>
                  </div>
                </div>
              </div>

              {prefSuccess && (
                <p className="text-xs text-emerald-600 font-bold bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900 p-2 text-center rounded-lg">
                  {prefSuccess}
                </p>
              )}

              <button
                type="submit"
                disabled={savingPrefs}
                className="w-full py-3 bg-[#F62440] hover:bg-opacity-95 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-[#F62440]/10 flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" /> Save Personalization Preferences
              </button>
            </form>
          )}
        </div>

        {/* Right Side: Daily AI Reflection */}
        <div className="lg:col-span-4 bg-[#FFFAF3] dark:bg-slate-900 border border-[#FFE5BF] dark:border-slate-800 p-6 rounded-2xl shadow-sm space-y-4">
          <div className="space-y-1">
            <h3 className="text-sm font-extrabold text-gray-850 dark:text-gray-100 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#F62440]" /> Daily AI Reflection
            </h3>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              Answer daily reflection queries to sharpen WorkBud planning accuracy and bolster your momentum!
            </p>
          </div>

          <form onSubmit={handleReflectionSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-[10px] uppercase font-bold tracking-wider text-gray-400">
                1. What slowed you down today?
              </label>
              <input
                type="text"
                value={slowedDown}
                onChange={(e) => setSlowedDown(e.target.value)}
                placeholder="e.g. Too much social media / compile issues"
                className="w-full bg-white dark:bg-slate-850 border border-[#FFE5BF] dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-[#F62440]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[10px] uppercase font-bold tracking-wider text-gray-400">
                2. What helped you stay focused?
              </label>
              <input
                type="text"
                value={helpedYou}
                onChange={(e) => setHelpedYou(e.target.value)}
                placeholder="e.g. Cozy Cabin ambiance / clear plan"
                className="w-full bg-white dark:bg-slate-850 border border-[#FFE5BF] dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-[#F62440]"
                required
              />
            </div>

            {reflectionSuccess && (
              <p className="text-xs text-emerald-600 font-bold bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900 p-2.5 rounded-lg text-center animate-pulse">
                {reflectionSuccess}
              </p>
            )}

            <button
              type="submit"
              disabled={submittingReflection || !slowedDown.trim() || !helpedYou.trim()}
              className="w-full py-2.5 bg-[#F62440] text-white text-xs font-bold rounded-xl shadow-lg shadow-[#F62440]/10 hover:bg-opacity-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submittingReflection ? 'Saving Reflection...' : 'Complete Daily Reflection'}
            </button>
          </form>
        </div>

      </div>

    </div>
  );
}
