import React, { useState } from 'react';
import { Task, SubTask, UserProfile } from '../types';
import { 
  X, CheckCircle, Clock, Sparkles, Search, AlertTriangle, 
  RotateCcw, ShieldCheck, ListTodo, Plus, Trash2, Users, Flame, BookOpen, Play,
  Calendar
} from 'lucide-react';

interface TaskNotionPageProps {
  task: Task;
  currentUser: UserProfile;
  onClose: () => void;
  onTaskUpdated: (updatedTask: Task) => void;
  onLaunchFocus?: (task: Task, mode: 'standard' | 'panic') => void;
}

function generateGoogleCalendarUrl(task: Task, subtask?: SubTask) {
  const title = subtask 
    ? `[WorkBud Subtask] ${subtask.name} (${task.title})` 
    : `[WorkBud Task] ${task.title}`;
  const details = subtask 
    ? `Subtask: ${subtask.name}\nEstimated Time: ${subtask.estimatedMinutes} mins\nParent Task: ${task.title}\nDescription: ${task.description || ''}` 
    : `Task: ${task.title}\nCategory: ${task.category}\nEstimated Time: ${task.estimatedHours} hours\nDescription: ${task.description || ''}`;
  
  // Format Date for Google Calendar Template
  const deadlineDate = task.deadline ? new Date(task.deadline) : new Date();
  const startStr = deadlineDate.toISOString().replace(/-|:|\.\d\d\d/g, "");
  const durationMs = subtask 
    ? (subtask.estimatedMinutes * 60 * 1000) 
    : (task.estimatedHours * 60 * 60 * 1000);
  const endDate = new Date(deadlineDate.getTime() + durationMs);
  const endStr = endDate.toISOString().replace(/-|:|\.\d\d\d/g, "");
  
  const dates = `${startStr}/${endStr}`;
  
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&details=${encodeURIComponent(details)}&dates=${dates}`;
}

export default function TaskNotionPage({ task, currentUser, onClose, onTaskUpdated, onLaunchFocus }: TaskNotionPageProps) {
  const [activeTab, setActiveTab] = useState<'planning' | 'critic' | 'resources' | 'collab'>('planning');
  const [newSubtaskName, setNewSubtaskName] = useState('');
  const [newSubtaskMinutes, setNewSubtaskMinutes] = useState(30);
  const [friendUsername, setFriendUsername] = useState('');
  
  // States for AI integrations
  const [loadingAIPlan, setLoadingAIPlan] = useState(false);
  const [loadingAICritic, setLoadingAICritic] = useState(false);
  const [loadingReplan, setLoadingReplan] = useState(false);
  const [replanReason, setReplanReason] = useState('');
  const [replanOpen, setReplanOpen] = useState(false);
  const [resourceQuery, setResourceQuery] = useState(task.title);
  const [searchingResources, setSearchingResources] = useState(false);

  // Firestore status checks
  const isOwner = task.ownerId === currentUser.username;
  const isCollaborator = task.collaborators?.includes(currentUser.username) || isOwner;

  // Local-first write function
  const updateTaskInFirestore = async (updatedFields: Partial<Task>) => {
    try {
      const updated = { ...task, ...updatedFields };
      onTaskUpdated(updated);
    } catch (err) {
      console.error('Failed to update task:', err);
    }
  };

  // Toggle Subtask completion
  const handleToggleSubtask = async (subtaskId: string) => {
    const updatedSubtasks = task.subtasks.map(sub => {
      if (sub.id === subtaskId) {
        const completed = !sub.completed;
        return {
          ...sub,
          completed,
          completedAt: completed ? Date.now() : undefined
        };
      }
      return sub;
    });

    // Check if all are completed, if so, complete parent task too!
    const allDone = updatedSubtasks.every(s => s.completed);
    const updatedStatus = allDone ? 'completed' : task.status;

    await updateTaskInFirestore({ 
      subtasks: updatedSubtasks,
      status: updatedStatus
    });
  };

  // Add subtask manually
  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubtaskName.trim()) return;

    const newSub: SubTask = {
      id: Math.random().toString(36).substring(2, 9),
      name: newSubtaskName.trim(),
      estimatedMinutes: Number(newSubtaskMinutes),
      completed: false
    };

    const updatedSubtasks = [...task.subtasks, newSub];
    await updateTaskInFirestore({ subtasks: updatedSubtasks });
    setNewSubtaskName('');
  };

  // Delete Subtask
  const handleDeleteSubtask = async (subtaskId: string) => {
    const updatedSubtasks = task.subtasks.filter(s => s.id !== subtaskId);
    await updateTaskInFirestore({ subtasks: updatedSubtasks });
  };

  // Generate AI Subtask list (Planning Agent)
  const generateAIPlan = async () => {
    setLoadingAIPlan(true);
    try {
      const response = await fetch('/api/task-plan-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskTitle: task.title,
          taskDescription: task.description,
          category: task.category,
          estimatedHours: task.estimatedHours
        })
      });
      const data = await response.json();
      if (data.subtasks) {
        const parsedSubtasks: SubTask[] = data.subtasks.map((s: any) => ({
          id: Math.random().toString(36).substring(2, 9),
          name: s.name,
          description: s.description || '',
          estimatedMinutes: s.estimatedMinutes || 30,
          completed: false
        }));

        await updateTaskInFirestore({
          subtasks: parsedSubtasks,
          aiPlanGenerated: true,
          resources: data.resources || []
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAIPlan(false);
    }
  };

  // Critic Agent assessment
  const runCriticAgent = async () => {
    setLoadingAICritic(true);
    try {
      const totalEstimatedMinutes = task.subtasks.reduce((sum, s) => sum + s.estimatedMinutes, 0);
      const userPast = currentUser.pastData.find(p => p.category === task.category);

      const response = await fetch('/api/critic-judge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskTitle: task.title,
          taskDescription: task.description,
          deadline: task.deadline,
          priority: task.priority,
          totalEstimatedMinutes,
          pastCategoryData: userPast
        })
      });
      const data = await response.json();
      await updateTaskInFirestore({
        criticReview: {
          canFinish: data.canFinish,
          probability: data.probability,
          reasons: data.reasons || [],
          alternatives: data.alternatives || ''
        }
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAICritic(false);
    }
  };

  // Search grounded resources
  const searchResources = async () => {
    if (!resourceQuery.trim()) return;
    setSearchingResources(true);
    try {
      const response = await fetch('/api/task-plan-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskTitle: resourceQuery,
          taskDescription: task.description,
          category: task.category,
          estimatedHours: task.estimatedHours
        })
      });
      const data = await response.json();
      if (data.resources) {
        await updateTaskInFirestore({
          resources: data.resources
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSearchingResources(false);
    }
  };

  // Re-plan Task if missed/failing (Recovery Agent)
  const handleReplan = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingReplan(true);
    try {
      const response = await fetch('/api/replan-task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskTitle: task.title,
          subtasks: task.subtasks,
          reason: replanReason
        })
      });
      const data = await response.json();
      if (data.replannedSubtasks) {
        const updatedSubtasks = task.subtasks.map(orig => {
          const replanned = data.replannedSubtasks.find((r: any) => r.id === orig.id || r.name === orig.name);
          if (replanned) {
            return {
              ...orig,
              estimatedMinutes: replanned.estimatedMinutes
            };
          }
          return orig;
        });

        await updateTaskInFirestore({
          subtasks: updatedSubtasks,
          replannedCount: (task.replannedCount || 0) + 1,
          lastReplannedAt: Date.now()
        });
        setReplanOpen(false);
        setReplanReason('');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingReplan(false);
    }
  };

  // Invite a Friend to join task
  const handleInviteFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendUsername.trim()) return;
    const cleanFriend = friendUsername.trim().toLowerCase();

    try {
      const friendKey = `workbud_user_${cleanFriend}`;
      const friendProfileStr = localStorage.getItem(friendKey);

      if (!friendProfileStr) {
        alert(`Friend username @${cleanFriend} not found! They must register in WorkBud first.`);
        return;
      }

      const collaborators = task.collaborators || [];
      if (collaborators.includes(cleanFriend) || task.ownerId === cleanFriend) {
        alert(`@${cleanFriend} is already participating in this task.`);
        return;
      }

      const newCollabs = [...collaborators, cleanFriend];
      
      const session = task.collabSession || {
        isActive: true,
        userProgress: {}
      };

      session.isActive = true;
      if (!session.userProgress[currentUser.username]) {
        session.userProgress[currentUser.username] = {
          completedSubtasks: task.subtasks.filter(s => s.completed).length,
          focusTimeSeconds: 0,
          lastActiveAt: Date.now(),
          isFinished: false
        };
      }
      session.userProgress[cleanFriend] = {
        completedSubtasks: 0,
        focusTimeSeconds: 0,
        lastActiveAt: Date.now(),
        isFinished: false
      };

      await updateTaskInFirestore({
        collaborators: newCollabs,
        collabSession: session
      });

      setFriendUsername('');
      alert(`Success! Invited @${cleanFriend} to co-work! Open comparative dashboard.`);
    } catch (err) {
      console.error(err);
    }
  };

  const totalTime = task.subtasks.reduce((sum, s) => sum + s.estimatedMinutes, 0);
  const completedCount = task.subtasks.filter(s => s.completed).length;
  const progressPercent = task.subtasks.length > 0 ? Math.round((completedCount / task.subtasks.length) * 100) : 0;

  return (
    <div id={`notion-modal-${task.id}`} className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 md:p-6 transition-all overflow-hidden">
      <div className="w-full max-w-6xl h-[92vh] bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-3xl shadow-2xl flex flex-col animate-in zoom-in-95 duration-200 overflow-hidden">
        
        {/* Full-Page Window Header */}
        <div className="p-6 border-b border-gray-100 dark:border-slate-800 bg-gray-50/50 dark:bg-slate-900/60 flex flex-wrap gap-4 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-red-400"></div>
            <div className="w-2.5 h-2.5 rounded-full bg-yellow-400"></div>
            <div className="w-2.5 h-2.5 rounded-full bg-green-400"></div>
            <span className="text-[11px] font-mono font-bold tracking-widest text-gray-400 uppercase ml-1">Task Workspace Window</span>
            <span className={`px-2.5 py-0.5 text-[10px] font-extrabold rounded-full uppercase tracking-wider ${
              task.priority === 'red-alert' ? 'bg-red-100 dark:bg-red-950/40 text-[#F62440] border border-red-200 dark:border-red-900/40 animate-pulse' :
              task.priority === 'high' ? 'bg-orange-100 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400'
            }`}>
              {task.priority}
            </span>
            <span className="text-[10px] font-bold text-gray-400 dark:text-slate-400 bg-gray-100 dark:bg-slate-800 px-2 py-0.5 rounded">
              {task.category}
            </span>
            {task.replannedCount && (
              <span className="text-[10px] font-medium bg-purple-100 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 px-2 py-0.5 rounded flex items-center gap-1">
                <RotateCcw className="w-3 h-3" /> Replanned x{task.replannedCount}
              </span>
            )}
          </div>
          <button 
            type="button"
            onClick={onClose} 
            className="p-1.5 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg text-gray-400 dark:text-slate-500 hover:text-gray-700 dark:hover:text-slate-200 transition-all flex items-center gap-1 text-xs font-bold"
          >
            <X className="w-4 h-4" /> Close
          </button>
        </div>

        {/* Dual-Pane Body */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-gray-100 dark:divide-slate-800">
          
          {/* LEFT PANEL: Task Details, Focus Launcher & Active Steps */}
          <div className="w-full lg:w-[50%] p-6 md:p-8 overflow-y-auto space-y-6">
            
            {/* Title & Description */}
            <div className="space-y-2">
              <h1 className="text-2xl font-extrabold text-gray-900 dark:text-white tracking-tight leading-tight">
                {task.title}
              </h1>
              <p className="text-gray-500 dark:text-slate-400 text-xs leading-relaxed whitespace-pre-wrap bg-gray-50/50 dark:bg-slate-950/40 p-4 rounded-xl border border-gray-100/50 dark:border-slate-800/40">
                {task.description || "No description provided."}
              </p>
            </div>

            {/* Quick Stats Block */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#FFFAF3] dark:bg-amber-950/10 border border-[#FFE5BF] dark:border-amber-900/30 p-3 rounded-xl">
              <div className="space-y-0.5">
                <span className="text-[9px] uppercase font-bold tracking-wider text-gray-400 dark:text-slate-500 block">Deadline</span>
                <span className="text-xs font-bold text-gray-700 dark:text-slate-300">
                  {new Date(task.deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </span>
              </div>
              <div className="space-y-0.5">
                <span className="text-[9px] uppercase font-bold tracking-wider text-gray-400 dark:text-slate-500 block">Duration</span>
                <span className="text-xs font-bold text-gray-700 dark:text-slate-300">{task.estimatedHours} Hours</span>
              </div>
              <div className="space-y-0.5">
                <span className="text-[9px] uppercase font-bold tracking-wider text-gray-400 dark:text-slate-500 block">Progress</span>
                <span className="text-xs font-extrabold text-[#F62440]">{completedCount} / {task.subtasks.length}</span>
              </div>
              <div className="space-y-0.5">
                <span className="text-[9px] uppercase font-bold tracking-wider text-gray-400 dark:text-slate-500 block">Allocated</span>
                <span className="text-xs font-bold text-gray-700 dark:text-slate-300">{totalTime} Min</span>
              </div>
            </div>

            {/* Scheduling & Google Calendar Integration Hub */}
            <div className="bg-[#FFFAF3] dark:bg-slate-900 border border-[#FFE5BF] dark:border-slate-800 p-4 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1 text-left">
                <h4 className="text-xs font-extrabold text-gray-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#F62440]" /> Workspace Scheduling Hub
                </h4>
                <p className="text-[10px] text-gray-400">Lock this task to your active daily schedule or add to Google Calendar.</p>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                {/* 1. Schedule for Today Button */}
                <button
                  type="button"
                  onClick={async () => {
                    await updateTaskInFirestore({ scheduledForToday: !task.scheduledForToday });
                  }}
                  className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1.5 ${
                    task.scheduledForToday
                      ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/10 hover:bg-emerald-600'
                      : 'bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-50 text-gray-700 dark:text-slate-200'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{task.scheduledForToday ? '✓ Scheduled' : 'Schedule Today'}</span>
                </button>

                {/* 2. Google Calendar Button */}
                <button
                  type="button"
                  onClick={() => {
                    window.open(generateGoogleCalendarUrl(task), '_blank');
                    updateTaskInFirestore({ calendarAdded: true });
                  }}
                  className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1.5 ${
                    task.calendarAdded
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/10'
                      : 'bg-[#ea4335] hover:bg-[#d63a2e] text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{task.calendarAdded ? '✓ Added to GCal' : 'Export GCal'}</span>
                </button>
              </div>
            </div>

            {/* HIGHLY VISIBLE FOCUS MODE LAUNCHER CARD */}
            {onLaunchFocus && (
              <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-[#1e293b] to-slate-800 border border-[#FFE5BF] dark:border-slate-700 rounded-2xl p-6 text-white shadow-xl group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full transform translate-x-12 -translate-y-12 filter blur-2xl group-hover:scale-125 transition-all duration-1000"></div>
                <div className="relative z-10 space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="bg-[#F62440]/25 text-[#F62440] dark:text-red-400 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center gap-1 border border-[#F62440]/20">
                      <Sparkles className="w-3 h-3 text-red-500 animate-pulse" /> RECOMMENDED WORKSPACE
                    </span>
                  </div>
                  <div>
                    <h3 className="text-lg font-black tracking-tight text-white">Choose Focus Entry Strategy</h3>
                    <p className="text-xs text-slate-300 mt-1 leading-normal max-w-md">
                      Enter the workspace in either standard steady-pace mode, or trigger tactical AI task compression for quick rescue.
                    </p>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                    {/* STANDARD MODE BUTTON */}
                    <button
                      type="button"
                      onClick={() => onLaunchFocus(task, 'standard')}
                      className="px-4 py-3 bg-white hover:bg-slate-100 text-slate-900 font-bold uppercase tracking-wider text-[11px] rounded-xl shadow-md transition-all flex items-center justify-center gap-2 border border-slate-200"
                    >
                      <Clock className="w-4 h-4 text-emerald-500" />
                      <span>Standard Mode</span>
                    </button>
                    
                    {/* PANIC MODE BUTTON */}
                    <button
                      type="button"
                      onClick={() => onLaunchFocus(task, 'panic')}
                      className="px-4 py-3 bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white font-bold uppercase tracking-wider text-[11px] rounded-xl shadow-md shadow-red-600/15 transition-all flex items-center justify-center gap-2 border border-red-500/30"
                    >
                      <AlertTriangle className="w-4 h-4 text-amber-300 animate-pulse" />
                      <span>Panic Mode Rescue</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Execution Steps & Manual Adder */}
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-xs uppercase font-extrabold tracking-wider text-gray-500 dark:text-slate-400 flex items-center gap-1.5">
                  <ListTodo className="w-4 h-4 text-[#F62440]" /> Active Subtask Steps
                </h3>
                {task.subtasks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setReplanOpen(!replanOpen)}
                    className="text-[10px] font-bold text-[#F62440] hover:underline flex items-center gap-1 bg-red-50 dark:bg-red-950/20 px-2 py-1 rounded border border-red-100 dark:border-red-900/30"
                  >
                    <RotateCcw className="w-3 h-3" /> Re-plan Remaining Steps
                  </button>
                )}
              </div>

              {/* Recovery Replanning Drawer */}
              {replanOpen && (
                <form onSubmit={handleReplan} className="bg-purple-50/50 dark:bg-purple-950/10 border border-purple-100 dark:border-purple-900/30 p-4 rounded-xl space-y-3">
                  <div className="flex items-center gap-2 text-purple-700 dark:text-purple-400 font-bold text-xs">
                    <RotateCcw className="w-4 h-4" /> Recovery Agent Adaptive Replanning
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400">
                    Describe any delays or distractions. We'll automatically recalculate outstanding minutes with a buffer.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={replanReason}
                      onChange={(e) => setReplanReason(e.target.value)}
                      placeholder="e.g. Env setup was difficult / got distracted"
                      className="flex-1 px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-purple-100 dark:border-purple-900/30 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-purple-400"
                      required
                    />
                    <button
                      type="submit"
                      disabled={loadingReplan}
                      className="px-4 py-2 bg-purple-600 text-white text-xs font-bold rounded-lg hover:bg-purple-700 transition-all disabled:opacity-50"
                    >
                      {loadingReplan ? 'Recalculating...' : 'Re-plan'}
                    </button>
                  </div>
                </form>
              )}

              {/* Progress Bar */}
              {task.subtasks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[10px] font-bold text-gray-400 dark:text-slate-500">
                    <span>Task Completeness</span>
                    <span>{progressPercent}%</span>
                  </div>
                  <div className="w-full h-2 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-[#F62440] to-orange-500 transition-all duration-500"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Subtask list */}
              {task.subtasks.length === 0 ? (
                <div className="text-center py-8 border border-dashed border-gray-100 dark:border-slate-800 rounded-2xl space-y-3 bg-gray-50/20 dark:bg-slate-900/20">
                  <ListTodo className="w-8 h-8 text-gray-300 dark:text-slate-700 mx-auto" />
                  <p className="text-xs font-medium text-gray-400 dark:text-slate-500">No subtasks added yet. Let our AI Agent plan for you!</p>
                  <button
                    type="button"
                    onClick={generateAIPlan}
                    disabled={loadingAIPlan}
                    className="px-4 py-2 bg-[#F62440] text-white text-xs font-bold rounded-xl shadow hover:bg-opacity-95 transition-all flex items-center gap-1.5 mx-auto"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {loadingAIPlan ? 'Analyzing Task...' : 'Auto-Generate Steps'}
                  </button>
                </div>
              ) : (
                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {task.subtasks.map(sub => (
                    <div 
                      key={sub.id} 
                      className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                        sub.completed 
                          ? 'bg-emerald-50/20 dark:bg-emerald-950/10 border-emerald-100/50 dark:border-emerald-900/30 text-gray-400 dark:text-slate-500 line-through' 
                          : 'bg-white dark:bg-slate-900 border-gray-100 dark:border-slate-800 text-gray-800 dark:text-slate-200 hover:border-gray-200 dark:hover:border-slate-700'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSubtask(sub.id)}
                        className="flex items-center gap-3 text-left flex-1"
                      >
                        <CheckCircle className={`w-4.5 h-4.5 flex-shrink-0 transition-all ${
                          sub.completed ? 'text-emerald-500 fill-emerald-100 dark:fill-emerald-950/30' : 'text-gray-300 dark:text-slate-700'
                        }`} />
                        <div>
                          <p className="text-xs font-bold leading-tight">{sub.name}</p>
                        </div>
                      </button>

                      <div className="flex items-center gap-2 pl-2">
                        <span className="text-[9px] font-mono font-semibold px-2 py-0.5 bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded text-gray-500 dark:text-slate-400">
                          {sub.estimatedMinutes}m
                        </span>
                        
                        <button
                          type="button"
                          title="Add Subtask to Google Calendar"
                          onClick={() => {
                            window.open(generateGoogleCalendarUrl(task, sub), '_blank');
                            const updatedSubtasks = task.subtasks.map(s => s.id === sub.id ? { ...s, calendarAdded: true } : s);
                            updateTaskInFirestore({ subtasks: updatedSubtasks });
                          }}
                          className={`p-1.5 rounded-lg border transition-all ${
                            sub.calendarAdded
                              ? 'bg-blue-500/10 border-blue-500/20 text-blue-500'
                              : 'bg-gray-50 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/20 border-gray-100 dark:border-slate-700 hover:border-red-200 dark:hover:border-red-900/30 text-[#ea4335]'
                          }`}
                        >
                          <Calendar className="w-3 h-3" />
                        </button>

                        {isCollaborator && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSubtask(sub.id)}
                            className="p-1 hover:bg-red-50 dark:hover:bg-red-950/20 text-gray-300 dark:text-slate-700 hover:text-[#F62440] dark:hover:text-red-400 rounded transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Add Custom Subtask Form */}
              <form onSubmit={handleAddSubtask} className="flex gap-2 items-center bg-gray-50 dark:bg-slate-950 p-2.5 rounded-xl border border-gray-100 dark:border-slate-800">
                <input
                  type="text"
                  value={newSubtaskName}
                  onChange={(e) => setNewSubtaskName(e.target.value)}
                  placeholder="Add manual step..."
                  className="flex-1 bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-lg px-3 py-1.5 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#F62440]"
                />
                <div className="w-20">
                  <select
                    value={newSubtaskMinutes}
                    onChange={(e) => setNewSubtaskMinutes(Number(e.target.value))}
                    className="w-full bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-lg px-1.5 py-1.5 text-xs text-gray-800 dark:text-slate-300 focus:outline-none"
                  >
                    <option value={15}>15 m</option>
                    <option value={30}>30 m</option>
                    <option value={45}>45 m</option>
                    <option value={60}>1 h</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={!newSubtaskName.trim()}
                  className="p-1.5 bg-[#F62440] text-white rounded-lg hover:bg-[#d01e33] transition-all disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>

          {/* RIGHT PANEL: AI Assistants Tab Section */}
          <div className="w-full lg:w-[50%] flex flex-col overflow-hidden bg-slate-50/40 dark:bg-slate-950/40">
            
            {/* Tabs Bar */}
            <div className="flex border-b border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 pt-2 gap-1 overflow-x-auto">
              {[
                { id: 'planning', label: 'Decomposition', icon: Clock },
                { id: 'critic', label: 'AI Risk Critic', icon: AlertTriangle },
                { id: 'resources', label: 'Grounded Help', icon: Search },
                { id: 'collab', label: 'Friends Co-Work', icon: Users }
              ].map(tab => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`flex items-center gap-1.5 px-3 py-3 text-xs font-bold rounded-t-xl border-b-2 transition-all whitespace-nowrap ${
                      activeTab === tab.id 
                        ? 'border-[#F62440] text-[#F62440] bg-red-50/10 dark:bg-red-950/10' 
                        : 'border-transparent text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Scrollable Tab Panel Container */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              
              {/* TAB: Planning & Decomposition details */}
              {activeTab === 'planning' && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <div>
                      <h3 className="text-sm uppercase font-extrabold tracking-wider text-gray-500 dark:text-slate-400">Step Decomposition Plan</h3>
                      <p className="text-[11px] text-gray-400 dark:text-slate-500 mt-0.5">Estimated timelines and milestone splits generated by the Planning Agent.</p>
                    </div>
                    <button
                      type="button"
                      onClick={generateAIPlan}
                      disabled={loadingAIPlan}
                      className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800 text-[#F62440] text-[11px] font-bold rounded-lg shadow-sm transition-all flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3 animate-spin-hover" />
                      {loadingAIPlan ? 'Building...' : 'Regenerate Plan'}
                    </button>
                  </div>

                  {task.subtasks.length === 0 ? (
                    <div className="text-center py-12 border border-dashed border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 rounded-2xl">
                      <Clock className="w-8 h-8 text-gray-300 dark:text-slate-700 mx-auto mb-2" />
                      <p className="text-xs text-gray-400 dark:text-slate-500">Auto-generate the step decomposition above.</p>
                    </div>
                  ) : (
                    <div className="border border-gray-100 dark:border-slate-800 rounded-2xl overflow-hidden divide-y divide-gray-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                      <div className="bg-gray-50/50 dark:bg-slate-950/50 px-4 py-2.5 grid grid-cols-12 text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-slate-500">
                        <div className="col-span-8">Sub-Part Target</div>
                        <div className="col-span-4 text-right">Time Allocated</div>
                      </div>
                      {task.subtasks.map((sub, index) => (
                        <div key={sub.id} className="px-4 py-3 grid grid-cols-12 items-center text-xs text-gray-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-gray-50/30 dark:hover:bg-slate-800/30">
                          <div className="col-span-8 flex items-center gap-3">
                            <span className="w-5 h-5 rounded-full bg-[#FFE5BF] dark:bg-amber-950/40 text-[#F62440] font-mono text-[10px] font-extrabold flex items-center justify-center flex-shrink-0">
                              {index + 1}
                            </span>
                            <div>
                              <p className="font-bold leading-tight">{sub.name}</p>
                              {sub.description && <p className="text-[10px] text-gray-400 dark:text-slate-500 mt-0.5">{sub.description}</p>}
                            </div>
                          </div>
                          <div className="col-span-4 text-right font-mono font-bold text-gray-500 dark:text-slate-400">
                            {sub.estimatedMinutes} Mins
                          </div>
                        </div>
                      ))}
                      <div className="bg-gray-50/50 dark:bg-slate-950/40 px-4 py-3 grid grid-cols-12 items-center text-xs font-bold text-gray-800 dark:text-slate-200">
                        <div className="col-span-8">Total Work Budget</div>
                        <div className="col-span-4 text-right font-mono text-[#F62440]">
                          {totalTime} Minutes (~{Math.round(totalTime / 60 * 10) / 10}h)
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB: Critic Assessment */}
              {activeTab === 'critic' && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <div>
                      <h3 className="text-sm uppercase font-extrabold tracking-wider text-gray-500 dark:text-slate-400">AI Critic Timeline Assessment</h3>
                      <p className="text-[11px] text-gray-400 dark:text-slate-500 mt-0.5">Calculates schedule realism, risk thresholds, and warns you of potential conflicts.</p>
                    </div>
                    <button
                      type="button"
                      onClick={runCriticAgent}
                      disabled={loadingAICritic}
                      className="px-3 py-1.5 bg-[#F62440] text-white text-[11px] font-bold rounded-lg shadow transition-all flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      {loadingAICritic ? 'Critiquing...' : 'Evaluate Feasibility'}
                    </button>
                  </div>

                  {task.criticReview ? (
                    <div className="space-y-4 animate-in fade-in duration-300">
                      <div className={`p-4 rounded-2xl border flex items-start gap-3.5 ${
                        task.criticReview.canFinish 
                          ? 'bg-emerald-50/30 dark:bg-emerald-950/10 border-emerald-100/50 dark:border-emerald-900/30' 
                          : 'bg-red-50/30 dark:bg-red-950/10 border-red-100/50 dark:border-red-900/30'
                      }`}>
                        {task.criticReview.canFinish ? (
                          <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 flex-shrink-0">
                            <ShieldCheck className="w-4 h-4" />
                          </div>
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-900/30 flex items-center justify-center text-[#F62440] flex-shrink-0">
                            <AlertTriangle className="w-4 h-4 animate-bounce" />
                          </div>
                        )}
                        <div className="space-y-0.5">
                          <p className="text-xs font-bold text-gray-900 dark:text-slate-100">
                            {task.criticReview.canFinish 
                              ? 'Timeline Cleared: Feasible' 
                              : 'Warning: Completion Conflict Risk!'}
                          </p>
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span className="text-gray-400 dark:text-slate-500 uppercase font-bold text-[9px]">Calculated Odds:</span>
                            <span className={`font-mono font-extrabold ${
                              task.criticReview.probability >= 70 ? 'text-emerald-600' :
                              task.criticReview.probability >= 45 ? 'text-orange-500' : 'text-[#F62440]'
                            }`}>
                              {task.criticReview.probability}% Chance
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-[10px] uppercase font-bold tracking-wider text-gray-400 dark:text-slate-500">Risks Identified</p>
                        <ul className="space-y-1 bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-gray-100 dark:border-slate-800">
                          {task.criticReview.reasons.map((reason, i) => (
                            <li key={i} className="text-xs text-gray-600 dark:text-slate-300 flex items-start gap-1.5">
                              <span className="text-[#F62440] font-bold">•</span>
                              <span>{reason}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="bg-gray-50 dark:bg-slate-900 p-4 rounded-xl border border-gray-100 dark:border-slate-800 space-y-1">
                        <p className="text-[10px] uppercase font-bold tracking-wider text-gray-400 dark:text-slate-500">Rescue Advice</p>
                        <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                          {task.criticReview.alternatives}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-12 border border-dashed border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 rounded-2xl">
                      <AlertTriangle className="w-8 h-8 text-gray-300 dark:text-slate-700 mx-auto mb-2" />
                      <p className="text-xs text-gray-400 dark:text-slate-500">Trigger the AI Critic Agent to audit your deadline realism.</p>
                    </div>
                  )}
                </div>
              )}

              {/* TAB: Resources (Google Search Grounding!) */}
              {activeTab === 'resources' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm uppercase font-extrabold tracking-wider text-gray-500 dark:text-slate-400">Search-Grounded Documentation</h3>
                    <p className="text-[11px] text-gray-400 dark:text-slate-500 mt-0.5">Sourced in real-time via search to find active libraries, guides, and tutorials.</p>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={resourceQuery}
                      onChange={(e) => setResourceQuery(e.target.value)}
                      placeholder="Search topics (e.g. React custom hooks)..."
                      className="flex-1 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-xs text-gray-950 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#F62440]"
                    />
                    <button
                      type="button"
                      onClick={searchResources}
                      disabled={searchingResources || !resourceQuery.trim()}
                      className="px-4 py-2 bg-[#F62440] text-white text-xs font-bold rounded-xl shadow flex items-center gap-1 disabled:opacity-40"
                    >
                      <Search className="w-4 h-4" />
                      {searchingResources ? 'Sourcing...' : 'Search'}
                    </button>
                  </div>

                  {(!task.resources || task.resources.length === 0) ? (
                    <div className="text-center py-12 border border-dashed border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 rounded-2xl">
                      <Search className="w-8 h-8 text-gray-300 dark:text-slate-700 mx-auto mb-2" />
                      <p className="text-xs text-gray-400 dark:text-slate-500">Search above to load grounded external reference links.</p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
                      {task.resources.map((res, i) => (
                        <a
                          key={i}
                          href={res.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block p-4 bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-xl shadow-sm hover:border-[#FFE5BF] dark:hover:border-amber-900/50 transition-all group"
                        >
                          <div className="flex justify-between items-start">
                            <h4 className="text-xs font-bold text-gray-800 dark:text-slate-200 group-hover:text-[#F62440] transition-all flex items-center gap-1.5">
                              {res.title}
                              <span className="text-[9px] bg-red-50 dark:bg-red-950/40 text-[#F62440] px-1.5 py-0.5 rounded uppercase font-semibold">Grounded</span>
                            </h4>
                          </div>
                          <p className="text-[10px] text-gray-400 dark:text-slate-500 mt-1 line-clamp-2">
                            {res.snippet}
                          </p>
                          <span className="text-[9px] font-semibold text-[#F62440] mt-1.5 block underline group-hover:no-underline font-mono">
                            {res.url}
                          </span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB: Friend Invite & Comparative Session */}
              {activeTab === 'collab' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm uppercase font-extrabold tracking-wider text-gray-500 dark:text-slate-400">Collaborator Workspace</h3>
                    <p className="text-[11px] text-gray-400 dark:text-slate-500 mt-0.5">Invite friends by username to launch comparative progress trackers side-by-side.</p>
                  </div>

                  <form onSubmit={handleInviteFriend} className="flex gap-2 items-center bg-[#FFFAF3] dark:bg-amber-950/10 border border-[#FFE5BF] dark:border-amber-900/30 p-3 rounded-xl">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-mono text-xs">@</span>
                      <input
                        type="text"
                        value={friendUsername}
                        onChange={(e) => setFriendUsername(e.target.value)}
                        placeholder="Friend's WorkBud username..."
                        className="w-full bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-xl pl-7 pr-3 py-2 text-xs text-gray-950 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#F62440]"
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={!friendUsername.trim()}
                      className="px-4 py-2 bg-[#F62440] text-white text-xs font-bold rounded-xl shadow flex items-center gap-1"
                    >
                      <Users className="w-4 h-4" /> Invite
                    </button>
                  </form>

                  <div className="space-y-3">
                    <p className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider">Workspace Participants</p>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between p-3 bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-xl">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 font-extrabold flex items-center justify-center text-xs">
                            {task.ownerId[0].toUpperCase()}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-gray-800 dark:text-slate-200">@{task.ownerId}</p>
                            <span className="text-[10px] text-gray-400">Creator / Task Leader</span>
                          </div>
                        </div>
                        <span className="text-[9px] font-bold text-orange-600 bg-orange-50 dark:bg-orange-950/30 px-2 py-0.5 rounded-full">Owner</span>
                      </div>

                      {task.collaborators?.map(collab => (
                        <div key={collab} className="flex items-center justify-between p-3 bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-xl">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded bg-red-100 dark:bg-red-900/30 text-[#F62440] font-extrabold flex items-center justify-center text-xs">
                              {collab[0].toUpperCase()}
                            </div>
                            <div>
                              <p className="text-xs font-bold text-gray-800 dark:text-slate-200">@{collab}</p>
                              <span className="text-[10px] text-gray-400">Collaborating</span>
                            </div>
                          </div>
                          <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-full">Co-Worker</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {task.collabSession?.isActive && (
                    <div className="bg-gradient-to-br from-indigo-50/50 to-purple-50/30 dark:from-indigo-950/10 dark:to-purple-950/10 border border-indigo-100 dark:border-indigo-900/30 p-4 rounded-xl space-y-3">
                      <div className="flex items-center gap-1 text-indigo-800 dark:text-indigo-400 font-extrabold text-[10px] uppercase tracking-wider">
                        <Flame className="w-3.5 h-3.5 text-[#F62440] animate-bounce" /> Co-Working Performance Stream
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {Object.entries(task.collabSession.userProgress).map(([user, data]) => (
                          <div key={user} className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-indigo-50 dark:border-indigo-950/20 space-y-1">
                            <div className="flex justify-between items-center border-b border-gray-50 dark:border-slate-800 pb-1">
                              <span className="text-xs font-bold text-gray-800 dark:text-slate-200">@{user}</span>
                              <span className="text-[9px] text-emerald-500 font-bold uppercase">Online</span>
                            </div>
                            <div className="flex justify-between text-[10px] text-gray-500">
                              <span>Completed:</span>
                              <span className="font-bold text-gray-800 dark:text-slate-200">{data.completedSubtasks}</span>
                            </div>
                            <div className="flex justify-between text-[10px] text-gray-500">
                              <span>Focus Duration:</span>
                              <span className="font-bold text-gray-800 dark:text-slate-200">{Math.floor(data.focusTimeSeconds / 60)}m</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
