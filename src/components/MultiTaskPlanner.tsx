import React, { useState } from 'react';
import { Task, UserProfile, MultiTaskPlan } from '../types';
import { 
  Sparkles, Calendar, Clock, ArrowRight, Save, ClipboardList, Send, CheckCircle, RefreshCw, AlertCircle
} from 'lucide-react';
import { getAccessToken, googleSignIn } from '../firebaseConfig';

interface MultiTaskPlannerProps {
  tasks: Task[];
  currentUser: UserProfile;
  onPlanCreated?: (plan: MultiTaskPlan) => void;
}

export default function MultiTaskPlanner({ tasks, currentUser, onPlanCreated }: MultiTaskPlannerProps) {
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [daysToPlan, setDaysToPlan] = useState(2);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState<MultiTaskPlan | null>(null);
  const [successMsg, setSuccessMsg] = useState('');
  
  // Google Calendar integration states
  const [syncingCalendar, setSyncingCalendar] = useState(false);
  const [calendarSyncSuccess, setCalendarSyncSuccess] = useState('');
  const [calendarSyncError, setCalendarSyncError] = useState('');
  const [confirmSyncDialog, setConfirmSyncDialog] = useState(false);

  const pendingTasks = tasks.filter(t => t.status !== 'completed');

  const handleToggleTask = (taskId: string) => {
    setSelectedTaskIds(prev => 
      prev.includes(taskId) 
        ? prev.filter(id => id !== taskId) 
        : [...prev, taskId]
    );
  };

  const handleGeneratePlan = async () => {
    if (selectedTaskIds.length === 0) return;
    setLoadingSchedule(true);
    setSuccessMsg('');
    setCalendarSyncSuccess('');
    setCalendarSyncError('');
    try {
      const selectedTasks = tasks.filter(t => selectedTaskIds.includes(t.id));
      
      const response = await fetch('/api/multi-task-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tasks: selectedTasks,
          daysToPlan,
          pastData: currentUser.pastData
        })
      });

      const data = await response.json();
      if (data.segments) {
        const newPlan: MultiTaskPlan = {
          id: Math.random().toString(36).substring(2, 9),
          taskIds: selectedTaskIds,
          plannedDays: daysToPlan,
          startDate: new Date().toISOString(),
          endDate: new Date(Date.now() + daysToPlan * 24 * 60 * 60 * 1000).toISOString(),
          segments: data.segments,
          notes: data.notes || '',
          createdAt: Date.now()
        };
        setGeneratedPlan(newPlan);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSchedule(false);
    }
  };

  const savePlanToFirestore = async () => {
    if (!generatedPlan) return;
    try {
      setSuccessMsg('Plan saved successfully in your WorkBud Workspace!');
      if (onPlanCreated) onPlanCreated({ ...generatedPlan, userId: currentUser.username } as any);
    } catch (err) {
      console.error(err);
    }
  };

  // Google Calendar Integration flow
  const handleExportToGoogleCalendar = async () => {
    if (!generatedPlan) return;
    
    setCalendarSyncSuccess('');
    setCalendarSyncError('');
    setSyncingCalendar(true);

    try {
      // 1. Retrieve cached OAuth Access Token
      let accessToken = await getAccessToken();

      // 2. If no token, trigger interactive sign-in popup to get access token & prompt user
      if (!accessToken) {
        const result = await googleSignIn();
        if (result) {
          accessToken = result.accessToken;
        }
      }

      if (!accessToken) {
        throw new Error('Google Authentication required to synchronize calendar events.');
      }

      // 3. Sync events to user's Google Calendar with permission
      const baseDate = new Date(generatedPlan.startDate);
      let successCount = 0;

      for (const seg of generatedPlan.segments) {
        // Parse "Day X" index
        const match = seg.timeSlot.match(/Day (\d+)/i);
        const dayOffset = match ? parseInt(match[1], 10) - 1 : 0;
        const eventDate = new Date(baseDate.getTime() + dayOffset * 24 * 60 * 60 * 1000);

        // Map slot period to precise hours
        let hourStart = 9; // Morning
        if (seg.timeSlot.toLowerCase().includes('afternoon')) {
          hourStart = 14;
        } else if (seg.timeSlot.toLowerCase().includes('evening')) {
          hourStart = 18;
        }

        eventDate.setHours(hourStart, 0, 0, 0);
        const eventEnd = new Date(eventDate.getTime() + (seg.estimatedMinutes || 60) * 60 * 1000);

        // Construct Event Resource JSON
        const eventBody = {
          summary: `WorkBud Focus: ${seg.subtaskName}`,
          description: `Consolidated task sprint scheduled dynamically.\nTask: ${seg.taskTitle}\nPlanner notes: ${generatedPlan.notes}`,
          start: {
            dateTime: eventDate.toISOString(),
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
          },
          end: {
            dateTime: eventEnd.toISOString(),
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
          },
          colorId: '5' // Banana color accent
        };

        // Call Google Calendar API endpoint
        const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(eventBody)
        });

        if (res.ok) {
          successCount++;
        } else {
          console.error('Failed to export calendar segment:', await res.text());
        }
      }

      setCalendarSyncSuccess(`Successfully exported ${successCount} planned segments as events to your Google Calendar!`);
      setConfirmSyncDialog(false);
    } catch (err: any) {
      console.error(err);
      setCalendarSyncError(err.message || 'Google Calendar synchronization failed. Please check permissions.');
    } finally {
      setSyncingCalendar(false);
    }
  };

  return (
    <div id="multi-task-planner" className="bg-white dark:bg-[#0F172A] border border-[#FFE5BF] dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-6 relative overflow-hidden">
      
      {/* Visual Accent */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-[#FFFAF3] dark:bg-slate-900 rounded-bl-full -z-10"></div>

      <div className="space-y-1">
        <h2 className="text-lg font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
          <Calendar className="w-5 h-5 text-[#F62440]" /> Dynamic AI Planner
        </h2>
        <p className="text-xs text-gray-400 dark:text-slate-400">
          Select multiple tasks and let our Planner Agent build a consolidated, personalized schedule incorporating your historical pace.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Left Side: Tasks Selection */}
        <div className="space-y-4">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider dark:text-slate-400">1. Select Target Tasks</p>
          {pendingTasks.length === 0 ? (
            <p className="text-xs text-gray-400 italic">No pending tasks found. Add tasks to start planning.</p>
          ) : (
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {pendingTasks.map(task => (
                <button
                  key={task.id}
                  onClick={() => handleToggleTask(task.id)}
                  className={`w-full flex items-start gap-3 p-3 rounded-xl border text-left transition-all ${
                    selectedTaskIds.includes(task.id)
                      ? 'border-[#F62440] bg-red-50/25 dark:bg-red-950/20 shadow-sm'
                      : 'border-gray-100 dark:border-slate-800 hover:border-gray-200 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className={`w-4 h-4 rounded mt-0.5 border flex items-center justify-center flex-shrink-0 ${
                    selectedTaskIds.includes(task.id) 
                      ? 'bg-[#F62440] border-[#F62440] text-white' 
                      : 'border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800'
                  }`}>
                    {selectedTaskIds.includes(task.id) && <span className="text-[10px] font-bold">✓</span>}
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-bold text-gray-800 dark:text-gray-100">{task.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[9px] bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 px-1.5 py-0.5 rounded text-gray-400 uppercase font-semibold">
                        {task.category}
                      </span>
                      <span className="text-[9px] font-mono text-gray-400 dark:text-slate-500">
                        {task.subtasks.length} Subtasks
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Timeframe selector */}
          <div className="pt-2">
            <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 dark:text-slate-400">
              2. Choose Target Frame
            </label>
            <div className="flex items-center gap-3">
              <select
                value={daysToPlan}
                onChange={(e) => setDaysToPlan(Number(e.target.value))}
                className="bg-[#FFFAF3] dark:bg-slate-900 border border-[#FFE5BF] dark:border-slate-800 rounded-xl px-4 py-2.5 text-xs text-gray-700 dark:text-gray-200 font-bold focus:outline-none focus:ring-1 focus:ring-[#F62440]"
              >
                <option value={1}>1 Day (Sprint)</option>
                <option value={2}>2 Days (Standard)</option>
                <option value={3}>3 Days (Milestone)</option>
                <option value={5}>5 Days (Week Goal)</option>
                <option value={7}>7 Days (Cycle)</option>
              </select>
              
              <button
                onClick={handleGeneratePlan}
                disabled={loadingSchedule || selectedTaskIds.length === 0}
                className="flex-1 py-2.5 bg-[#F62440] text-white text-xs font-bold rounded-xl shadow-lg shadow-[#F62440]/10 hover:bg-opacity-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Sparkles className="w-4 h-4" />
                {loadingSchedule ? 'Structuring Plan...' : 'Generate Plan'}
              </button>
            </div>
          </div>
        </div>

        {/* Right Side: Generated AI Plan */}
        <div className="border border-[#FFE5BF] dark:border-slate-800 rounded-2xl bg-[#FFFAF3]/30 dark:bg-slate-900/40 p-5 space-y-4">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider dark:text-slate-400">3. AI Segmented Schedule</p>
          
          {!generatedPlan ? (
            <div className="flex flex-col items-center justify-center h-48 text-center text-gray-400 dark:text-slate-500">
              <ClipboardList className="w-8 h-8 text-gray-300 dark:text-slate-700 mb-2" />
              <p className="text-xs">Select tasks and hit generate to view your daily segment schedules!</p>
            </div>
          ) : (
            <div className="space-y-4 animate-in fade-in duration-300">
              <div className="max-h-56 overflow-y-auto space-y-2.5 pr-1 font-sans">
                {generatedPlan.segments.map((seg, i) => (
                  <div key={i} className="bg-white dark:bg-slate-900 p-3 border border-gray-100 dark:border-slate-850 rounded-xl shadow-sm flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <span className="text-[8px] bg-red-50 dark:bg-red-950/20 text-[#F62440] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded">
                        {seg.timeSlot}
                      </span>
                      <p className="text-xs font-extrabold text-gray-800 dark:text-gray-100 mt-1">{seg.subtaskName}</p>
                      <p className="text-[10px] text-gray-400 dark:text-slate-400 font-semibold">{seg.taskTitle}</p>
                    </div>
                    <span className="text-[9px] font-mono bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-slate-400 border border-gray-100 dark:border-slate-700 px-1.5 py-0.5 rounded">
                      {seg.estimatedMinutes}m
                    </span>
                  </div>
                ))}
              </div>

              {generatedPlan.notes && (
                <div className="p-3 bg-white dark:bg-slate-900 border border-[#FFE5BF] dark:border-slate-800 rounded-xl text-[10px] text-gray-500 leading-relaxed italic">
                  <strong>Planner Notes:</strong> {generatedPlan.notes}
                </div>
              )}

              {successMsg && (
                <p className="text-xs text-emerald-600 font-bold bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900 p-2 rounded-lg text-center">
                  {successMsg}
                </p>
              )}

              {calendarSyncSuccess && (
                <p className="text-xs text-emerald-600 font-bold bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900 p-2 rounded-lg text-center flex items-center justify-center gap-1">
                  <CheckCircle className="w-4 h-4 text-emerald-500" /> {calendarSyncSuccess}
                </p>
              )}

              {calendarSyncError && (
                <p className="text-xs text-[#F62440] font-bold bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900 p-2 rounded-lg text-center flex items-center justify-center gap-1">
                  <AlertCircle className="w-4 h-4" /> {calendarSyncError}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={savePlanToFirestore}
                  className="py-2.5 bg-emerald-600 text-white text-xs font-bold rounded-xl shadow-md hover:bg-emerald-700 transition-all flex items-center justify-center gap-1.5"
                >
                  <Save className="w-4 h-4" /> Save Local Plan
                </button>

                <button
                  onClick={() => setConfirmSyncDialog(true)}
                  disabled={syncingCalendar}
                  className="py-2.5 bg-amber-500 text-slate-950 text-xs font-black rounded-xl shadow-md hover:bg-amber-600 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {syncingCalendar ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Exporting...
                    </>
                  ) : (
                    <>
                      <Calendar className="w-4 h-4 text-slate-950" /> Sync Calendar
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Google Calendar User Confirmation Modal Dialog */}
      {confirmSyncDialog && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="space-y-1.5 text-center">
              <div className="w-12 h-12 bg-amber-100 dark:bg-amber-950/50 rounded-full flex items-center justify-center mx-auto text-amber-500">
                <Calendar className="w-6 h-6" />
              </div>
              <h3 className="text-base font-black text-gray-900 dark:text-white">Export Plan to Google Calendar?</h3>
              <p className="text-xs text-gray-500 dark:text-slate-400">
                With your permission, this will schedule {generatedPlan?.segments.length} planned segments as events directly on your Google Calendar starting on {generatedPlan ? new Date(generatedPlan.startDate).toLocaleDateString() : ''}.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setConfirmSyncDialog(false)}
                className="flex-1 py-2.5 bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 text-xs font-bold text-gray-800 dark:text-gray-200 rounded-xl transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleExportToGoogleCalendar}
                className="flex-1 py-2.5 bg-amber-500 text-slate-950 font-black text-xs rounded-xl hover:bg-opacity-95 transition-all flex items-center justify-center gap-1.5"
              >
                Confirm Export
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
