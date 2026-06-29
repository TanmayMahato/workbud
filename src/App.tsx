import React, { useState, useEffect } from 'react';
import { Task, UserProfile, MultiTaskPlan } from './types';
import UsernameGate from './components/UsernameGate';
import TaskNotionPage from './components/TaskNotionPage';
import MultiTaskPlanner from './components/MultiTaskPlanner';
import PanicDashboard from './components/PanicDashboard';
import FocusScreen from './components/FocusScreen';
import ChallengeRoom from './components/ChallengeRoom';
import UserProfilePanel from './components/UserProfilePanel';
import NotificationAgent from './components/NotificationAgent';
import { 
  Sparkles, Calendar, Clock, Play, Plus, LogOut, CheckCircle, Flame, 
  BookOpen, ShieldAlert, Users, Award, ClipboardCheck, LayoutDashboard, 
  ListTodo, Info, ArrowRight, RefreshCw, Star, Sun, Moon, AlertTriangle
} from 'lucide-react';

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [savedPlans, setSavedPlans] = useState<MultiTaskPlan[]>([]);
  const [activeTab, setActiveTab] = useState<'home' | 'all-tasks' | 'plans' | 'panic' | 'challenges' | 'profile'>('home');
  
  // Selected task for Notion Slide-out
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  
  // Active Immersive Focus task
  const [activeFocusTask, setActiveFocusTask] = useState<Task | null>(null);
  const [activeFocusMode, setActiveFocusMode] = useState<'standard' | 'panic'>('standard');

  // Daily AI Brief state
  const [dailyBrief, setDailyBrief] = useState('Welcome back! Setting up your WorkBud companion...');
  const [loadingBrief, setLoadingBrief] = useState(false);

  // New task form state
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState('Coding');
  const [newTaskPriority, setNewTaskPriority] = useState<'low' | 'high' | 'red-alert'>('low');
  const [newTaskDeadline, setNewTaskDeadline] = useState(new Date().toISOString().substring(0, 10));
  const [newTaskHours, setNewTaskHours] = useState(2);
  const [creatingTask, setCreatingTask] = useState(false);

  // 1. Initial Load from Local Storage
  useEffect(() => {
    if (!currentUser) return;

    // Load tasks
    const localTasksStr = localStorage.getItem(`workbud_tasks_${currentUser.username}`);
    const initialTasks: Task[] = localTasksStr ? JSON.parse(localTasksStr) : [];
    
    // Sort tasks: red-alert first, then high, then low. Within that, newest first
    const priorityWeight = { 'red-alert': 3, 'high': 2, 'low': 1 };
    initialTasks.sort((a, b) => {
      const diff = priorityWeight[b.priority] - priorityWeight[a.priority];
      if (diff !== 0) return diff;
      return b.createdAt - a.createdAt;
    });
    setTasks(initialTasks);

    // Load saved MultiTask Plans
    const localPlansStr = localStorage.getItem(`workbud_plans_${currentUser.username}`);
    const initialPlans: MultiTaskPlan[] = localPlansStr ? JSON.parse(localPlansStr) : [];
    initialPlans.sort((a, b) => b.createdAt - a.createdAt);
    setSavedPlans(initialPlans);

  }, [currentUser?.username]);

  // Theme Sync effect
  useEffect(() => {
    if (currentUser) {
      if (currentUser.themePreference === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }
  }, [currentUser?.themePreference]);

  // 2. Persistent Save to Local Storage on Change
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(`workbud_tasks_${currentUser.username}`, JSON.stringify(tasks));
    }
  }, [tasks, currentUser?.username]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(`workbud_plans_${currentUser.username}`, JSON.stringify(savedPlans));
    }
  }, [savedPlans, currentUser?.username]);

  // 3. Fetch daily AI brief when tasks change
  useEffect(() => {
    if (!currentUser || tasks.length === 0) return;

    const fetchDailyBrief = async () => {
      setLoadingBrief(true);
      try {
        const response = await fetch('/api/daily-brief', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: currentUser.username,
            tasks: tasks.filter(t => t.status !== 'completed')
          })
        });
        const data = await response.json();
        if (data.brief) {
          setDailyBrief(data.brief);
        }
      } catch (err) {
        console.error('Failed to fetch daily brief:', err);
      } finally {
        setLoadingBrief(false);
      }
    };

    fetchDailyBrief();
  }, [currentUser?.username, tasks.length]);

  // Handle selected task detail updates
  useEffect(() => {
    if (selectedTask) {
      const currentRealTask = tasks.find(t => t.id === selectedTask.id);
      if (currentRealTask) {
        setSelectedTask(currentRealTask);
      }
    }
    if (activeFocusTask) {
      const currentRealTask = tasks.find(t => t.id === activeFocusTask.id);
      if (currentRealTask) {
        setActiveFocusTask(currentRealTask);
      }
    }
  }, [tasks]);

  // 4. Create a New Task with Predictive Risk & AI subtask decomposition
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || !currentUser) return;

    setCreatingTask(true);
    try {
      const createdTaskId = `task_${Math.random().toString(36).substring(2, 9)}`;
      const initialTask: Task = {
        id: createdTaskId,
        title: newTaskTitle.trim(),
        description: newTaskDesc.trim(),
        category: newTaskCategory,
        priority: newTaskPriority,
        deadline: new Date(newTaskDeadline).toISOString(),
        createdAt: Date.now(),
        estimatedHours: Number(newTaskHours),
        status: 'pending',
        subtasks: [],
        ownerId: currentUser.username,
        collaborators: []
      };

      // Add to state instantly for zero-latency response
      setTasks(prev => [initialTask, ...prev]);

      // Close Form and reset values
      setShowAddTask(false);
      setNewTaskTitle('');
      setNewTaskDesc('');
      setNewTaskPriority('low');
      setNewTaskHours(2);

      // Step B: Trigger Predictive AI Risk check in background
      const userPastPerformance = currentUser.pastData.find(p => p.category === newTaskCategory);
      
      const riskResponse = await fetch('/api/task-risk-predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskTitle: initialTask.title,
          taskDescription: initialTask.description,
          category: initialTask.category,
          priority: initialTask.priority,
          deadline: initialTask.deadline,
          pastCategoryData: userPastPerformance
        })
      });

      const riskData = await riskResponse.json();

      // Step C: Trigger Subtask decomposition & resource search in background
      const planResponse = await fetch('/api/task-plan-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskTitle: initialTask.title,
          taskDescription: initialTask.description,
          category: initialTask.category,
          estimatedHours: riskData.estimatedHours || initialTask.estimatedHours
        })
      });

      const planData = await planResponse.json();

      // Step D: Update task in state with complete AI predictions
      const finalSubtasks = (planData.subtasks || []).map((s: any) => ({
        id: Math.random().toString(36).substring(2, 9),
        name: s.name,
        description: s.description || '',
        estimatedMinutes: s.estimatedMinutes || 30,
        completed: false
      }));

      setTasks(prev => prev.map(t => {
        if (t.id === createdTaskId) {
          return {
            ...t,
            estimatedHours: riskData.estimatedHours || initialTask.estimatedHours,
            criticReview: {
              canFinish: riskData.completionProbability >= 60,
              probability: riskData.completionProbability || 80,
              reasons: riskData.riskFactors || [],
              alternatives: (riskData.advice || []).join('. ')
            },
            subtasks: finalSubtasks,
            resources: planData.resources || []
          };
        }
        return t;
      }));
    } catch (err) {
      console.error('Failed to create AI task:', err);
    } finally {
      setCreatingTask(false);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setTasks([]);
    setSavedPlans([]);
  };

  if (!currentUser) {
    return <UsernameGate onLoginSuccess={(profile) => setCurrentUser(profile)} />;
  }

  // Segment tasks
  const pendingTasks = tasks.filter(t => t.status !== 'completed');
  const completedTasks = tasks.filter(t => t.status === 'completed');

  // Red alerts: priority red-alert and status not completed
  const redAlertTasks = pendingTasks.filter(t => t.priority === 'red-alert');
  const highPriorityTasks = pendingTasks.filter(t => t.priority === 'high');

  // Today's scheduled tasks: deadline is today
  const todayTasks = pendingTasks.filter(t => {
    const d = new Date(t.deadline);
    const today = new Date();
    return d.getDate() === today.getDate() && 
           d.getMonth() === today.getMonth() && 
           d.getFullYear() === today.getFullYear();
  });

  return (
    <div id="app-root" className="min-h-screen bg-[#FFFAF3] dark:bg-slate-950 text-[#111827] dark:text-slate-100 font-sans transition-colors duration-200">
      
      {/* Immersive Focus Overlay */}
      {activeFocusTask && (
        <FocusScreen
          task={activeFocusTask}
          focusMode={activeFocusMode}
          onTaskUpdated={(t) => {
            setTasks(prev => prev.map(pt => pt.id === t.id ? t : pt));
          }}
          onExit={() => setActiveFocusTask(null)}
          currentUser={currentUser}
          onUserProfileUpdated={(updated) => {
            setCurrentUser(updated);
            localStorage.setItem(`workbud_profile_${updated.username}`, JSON.stringify(updated));
          }}
        />
      )}

      {/* Proactive Notification Agent */}
      <NotificationAgent
        tasks={tasks}
        currentUser={currentUser}
        onLaunchFocus={(t) => {
          setActiveFocusTask(t);
          setActiveFocusMode('standard');
        }}
        onNavigateTab={(tab) => setActiveTab(tab)}
      />

      {/* Main Top Header */}
      <header className="sticky top-0 z-30 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-[#FFE5BF] dark:border-slate-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#F62440] flex items-center justify-center text-white shadow-md shadow-[#F62440]/10">
            <Sparkles className="w-5 h-5" />
          </div>
          <span className="font-extrabold text-lg tracking-tight dark:text-white">WorkBud</span>
        </div>

        {/* User Badge / Actions */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-[#FFFAF3] dark:bg-slate-900 border border-[#FFE5BF] dark:border-slate-800 px-3.5 py-1.5 rounded-xl text-xs font-semibold dark:text-slate-200">
            <div className="w-5 h-5 rounded bg-[#F62440] text-white flex items-center justify-center font-extrabold text-[10px]">
              {currentUser.username[0].toUpperCase()}
            </div>
            <span>@{currentUser.username}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse ml-1"></span>
          </div>

          {/* System Theme toggle */}
          <button
            onClick={() => {
              const newTheme = currentUser.themePreference === 'dark' ? 'light' : 'dark';
              const updated = { ...currentUser, themePreference: newTheme };
              setCurrentUser(updated);
              localStorage.setItem(`workbud_profile_${updated.username}`, JSON.stringify(updated));
            }}
            title={`Switch to ${currentUser.themePreference === 'dark' ? 'Light' : 'Dark'} Mode`}
            className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-500 hover:text-amber-500 rounded-xl border border-transparent transition-all"
          >
            {currentUser.themePreference === 'dark' ? <Sun className="w-4 h-4 text-amber-400 animate-spin-slow" /> : <Moon className="w-4 h-4 text-slate-500" />}
          </button>

          <button
            onClick={handleLogout}
            title="Sign Out"
            className="p-2 hover:bg-red-50 dark:hover:bg-red-950/20 text-gray-400 hover:text-[#F62440] rounded-xl border border-transparent hover:border-red-100 dark:hover:border-red-900/30 transition-all"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Primary Workspace Grid */}
      <main className="max-w-7xl mx-auto p-6 md:p-8 grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* Navigation Sidebar */}
        <aside className="space-y-6">
          <div className="bg-white border border-[#FFE5BF] p-4 rounded-2xl shadow-sm space-y-1">
            {[
              { id: 'home', label: 'Home Workspace', icon: LayoutDashboard },
              { id: 'all-tasks', label: 'All Tasks Index', icon: ListTodo },
              { id: 'plans', label: 'AI Saved Schedules', icon: Calendar },
              { id: 'panic', label: 'Panic & Rescue', icon: ShieldAlert, alert: redAlertTasks.length > 0 },
              { id: 'challenges', label: 'Co-Work Arena', icon: Users },
              { id: 'profile', label: 'Profile & Reflections', icon: Award }
            ].map(tab => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`w-full flex items-center justify-between px-4 py-3 text-xs font-bold rounded-xl transition-all ${
                    activeTab === tab.id 
                      ? 'bg-red-50/70 text-[#F62440]' 
                      : 'text-gray-400 hover:text-gray-700 hover:bg-[#FFFAF3]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                  </div>
                  {tab.alert && (
                    <span className="w-2 h-2 rounded-full bg-[#F62440] animate-ping"></span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Quick Creator Button */}
          <button
            onClick={() => setShowAddTask(true)}
            className="w-full py-3.5 bg-[#F62440] text-white font-bold rounded-2xl shadow-lg shadow-[#F62440]/15 hover:bg-opacity-95 transition-all flex items-center justify-center gap-2 text-xs"
          >
            <Plus className="w-4.5 h-4.5" /> Add Task Goal
          </button>
        </aside>

        {/* Center Main Workspace */}
        <section className="lg:col-span-3 space-y-8">
          
          {/* TAB: Home */}
          {activeTab === 'home' && (
            <div className="space-y-8">
              
              {/* AI Daily Briefing widget */}
              <div className="bg-white border border-[#FFE5BF] p-5 rounded-2xl shadow-sm relative overflow-hidden flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-red-50 text-[#F62440] border border-red-100 flex items-center justify-center flex-shrink-0 animate-pulse">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="space-y-0.5 flex-1">
                  <span className="text-[9px] uppercase font-bold tracking-wider text-gray-400">Personalized AI Brief</span>
                  {loadingBrief ? (
                    <div className="flex items-center gap-1.5 text-xs text-gray-400">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Orchestrating timeline constraints...
                    </div>
                  ) : (
                    <p className="text-xs font-medium text-gray-700 leading-relaxed whitespace-pre-line">
                      {dailyBrief}
                    </p>
                  )}
                </div>
              </div>

              {/* CENTER SECTION REQUIRED: Dynamic AI Planner */}
              <MultiTaskPlanner 
                tasks={tasks} 
                currentUser={currentUser} 
                onPlanCreated={() => setActiveTab('plans')}
              />

              {/* Task priorities layout split */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Left Column: Scheduled Today & Red Alerts */}
                <div className="space-y-4">
                  <h3 className="text-xs font-black uppercase tracking-wider text-gray-400">Today's Schedule</h3>
                  
                  {todayTasks.length === 0 ? (
                    <div className="p-5 bg-white border border-gray-100 rounded-2xl text-center text-xs text-gray-400">
                      No tasks scheduled for today. Focus on buffer build!
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {todayTasks.map(t => (
                        <div 
                          key={t.id} 
                          onClick={() => setSelectedTask(t)}
                          className="p-4 bg-white border border-gray-100 hover:border-[#FFE5BF] rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer flex items-center justify-between"
                        >
                          <div className="space-y-1">
                            <h4 className="text-xs font-bold text-gray-800">{t.title}</h4>
                            <span className="text-[9px] font-semibold text-gray-400 uppercase">{t.category}</span>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveFocusTask(t);
                            }}
                            className="p-2 bg-red-50 hover:bg-[#F62440] text-[#F62440] hover:text-white rounded-lg transition-all"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Red Alert tasks */}
                  {redAlertTasks.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-black uppercase tracking-wider text-[#F62440] flex items-center gap-1.5 mt-2">
                        <ShieldAlert className="w-4 h-4 animate-bounce" /> Active Red Alerts
                      </h3>
                      <div className="space-y-2.5">
                        {redAlertTasks.map(t => (
                          <div 
                            key={t.id}
                            onClick={() => setSelectedTask(t)}
                            className="p-4 bg-red-50/50 border-2 border-red-100 rounded-xl hover:shadow-md transition-all cursor-pointer flex items-center justify-between"
                          >
                            <div className="space-y-0.5">
                              <h4 className="text-xs font-black text-gray-800">{t.title}</h4>
                              <p className="text-[9px] text-red-500 font-bold uppercase">ASAP PLANNING REQUIRED</p>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveFocusTask(t);
                              }}
                              className="p-2 bg-[#F62440] text-white rounded-lg hover:bg-red-700 transition-all shadow shadow-red-300"
                            >
                              <Play className="w-3.5 h-3.5 fill-white" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Column: High Priority Backlog */}
                <div className="space-y-4">
                  <h3 className="text-xs font-black uppercase tracking-wider text-gray-400">High Priority Backlog</h3>
                  
                  {highPriorityTasks.length === 0 ? (
                    <div className="p-5 bg-white border border-gray-100 rounded-2xl text-center text-xs text-gray-400">
                      Safe workspace. No outstanding high-priority objectives.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {highPriorityTasks.map(t => (
                        <div 
                          key={t.id}
                          onClick={() => setSelectedTask(t)}
                          className="p-4 bg-white border border-gray-100 hover:border-[#FFE5BF] rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer flex items-center justify-between"
                        >
                          <div className="space-y-1">
                            <h4 className="text-xs font-bold text-gray-800">{t.title}</h4>
                            <div className="flex gap-2">
                              <span className="text-[9px] font-semibold text-gray-400 uppercase">{t.category}</span>
                              <span className="text-[9px] text-[#F62440] font-bold">Probability: {t.criticReview?.probability || 80}%</span>
                            </div>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveFocusTask(t);
                            }}
                            className="p-2 bg-red-50 hover:bg-[#F62440] text-[#F62440] hover:text-white rounded-lg transition-all"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>

            </div>
          )}

          {/* TAB: All Tasks Index */}
          {activeTab === 'all-tasks' && (
            <div className="space-y-8">
              
              {/* Dynamic AI Planner at Center */}
              <MultiTaskPlanner 
                tasks={tasks} 
                currentUser={currentUser} 
                onPlanCreated={() => setActiveTab('plans')}
              />

              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-xs font-black uppercase tracking-wider text-gray-400">Current Tasks</h3>
                  <button
                    onClick={() => setShowAddTask(true)}
                    className="text-xs text-[#F62440] font-bold hover:underline flex items-center gap-1 bg-red-50 px-3 py-1.5 rounded-lg border border-red-100"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Task Goal
                  </button>
                </div>

                {pendingTasks.length === 0 ? (
                  <div className="text-center py-16 bg-white border border-[#FFE5BF] rounded-2xl shadow-sm space-y-3">
                    <ListTodo className="w-12 h-12 text-gray-300 mx-auto" />
                    <h4 className="text-sm font-bold">No active task goals found</h4>
                    <button
                      onClick={() => setShowAddTask(true)}
                      className="px-4 py-2 bg-[#F62440] text-white text-xs font-bold rounded-xl"
                    >
                      Create First Task
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {pendingTasks.map(t => {
                      const doneSubs = t.subtasks.filter(s => s.completed).length;
                      const totalSubs = t.subtasks.length;
                      const progress = totalSubs > 0 ? Math.round((doneSubs / totalSubs) * 100) : 0;

                      return (
                        <div 
                          key={t.id}
                          onClick={() => setSelectedTask(t)}
                          className="bg-white border border-gray-100 hover:border-[#FFE5BF] p-5 rounded-2xl shadow-sm hover:shadow-md transition-all cursor-pointer space-y-4 relative overflow-hidden"
                        >
                          <div className="flex justify-between items-start gap-4">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className={`w-2 h-2 rounded-full ${
                                  t.priority === 'red-alert' ? 'bg-[#F62440] animate-ping' :
                                  t.priority === 'high' ? 'bg-orange-500' : 'bg-gray-300'
                                }`}></span>
                                <h4 className="text-xs font-black text-gray-800 line-clamp-1">{t.title}</h4>
                              </div>
                              <p className="text-[10px] text-gray-400 line-clamp-2">{t.description || 'No description.'}</p>
                            </div>
                            <span className="text-[9px] font-bold text-gray-400 bg-gray-50 px-2 py-0.5 rounded uppercase flex-shrink-0">
                              {t.category}
                            </span>
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-[8px] font-bold text-gray-400 uppercase">
                              <span>Plan Progress</span>
                              <span>{progress}%</span>
                            </div>
                            <div className="h-1 w-full bg-red-100/10 rounded-full overflow-hidden">
                              <div className="h-full bg-[#F62440]" style={{ width: `${progress}%` }}></div>
                            </div>
                          </div>

                          <div className="flex justify-between items-center text-[10px] text-gray-400 font-semibold pt-1 border-t border-gray-50">
                            <span>Deadline: {new Date(t.deadline).toLocaleDateString()}</span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveFocusTask(t);
                              }}
                              className="px-2.5 py-1 bg-red-50 hover:bg-[#F62440] text-[#F62440] hover:text-white rounded-lg text-[10px] font-bold transition-all"
                            >
                              Sprint Focus
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Completed Tasks Log */}
              {completedTasks.length > 0 && (
                <div className="space-y-4 pt-4 border-t border-gray-100">
                  <h3 className="text-xs font-black uppercase tracking-wider text-gray-400">Completed Archive</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {completedTasks.map(t => (
                      <div 
                        key={t.id} 
                        onClick={() => setSelectedTask(t)}
                        className="p-4 bg-emerald-50/20 border border-emerald-100 rounded-2xl flex items-center justify-between cursor-pointer"
                      >
                        <div className="space-y-0.5">
                          <h4 className="text-xs font-bold text-gray-700 line-through">{t.title}</h4>
                          <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Completed Archive</span>
                        </div>
                        <CheckCircle className="w-5 h-5 text-emerald-500 fill-emerald-100" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          )}

          {/* TAB: Saved AI Schedules */}
          {activeTab === 'plans' && (
            <div className="space-y-8 animate-in fade-in duration-300">
              
              {/* TODAY'S ACTIVE SCHEDULE SECTION */}
              <div className="space-y-4">
                <div className="flex justify-between items-center pb-2 border-b border-gray-150 dark:border-slate-800">
                  <div className="space-y-0.5">
                    <h3 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-1.5">
                      <span className="flex h-2 w-2 rounded-full bg-red-500 animate-ping"></span>
                      📅 Today's Active Execution Schedule
                    </h3>
                    <p className="text-xs text-gray-400 dark:text-slate-500">Your high-priority tactical checklist locked for today's session.</p>
                  </div>
                </div>

                {tasks.filter(t => t.scheduledForToday).length === 0 ? (
                  <div className="text-center py-10 px-4 bg-white dark:bg-slate-900 border border-dashed border-gray-200 dark:border-slate-800 rounded-2xl text-xs text-gray-400 dark:text-slate-500 space-y-2.5">
                    <p className="max-w-md mx-auto">No tasks are currently scheduled for today's execution. Open any task from your All Tasks Index and click "Schedule Today" to add them here!</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {tasks.filter(t => t.scheduledForToday).map(task => {
                      const completedSubtasks = task.subtasks.filter(s => s.completed).length;
                      return (
                        <div key={task.id} className="bg-white dark:bg-slate-900 border border-gray-150 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm hover:shadow-md transition-all">
                          <div className="flex justify-between items-start">
                            <div className="space-y-1">
                              <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md ${
                                task.priority === 'red-alert' 
                                  ? 'bg-red-50 dark:bg-red-950/20 text-red-500' 
                                  : task.priority === 'high' 
                                  ? 'bg-amber-50 dark:bg-amber-950/20 text-amber-500' 
                                  : 'bg-gray-100 dark:bg-slate-800 text-gray-500'
                              }`}>
                                {task.priority}
                              </span>
                              <h4 className="text-sm font-extrabold text-gray-900 dark:text-slate-100">{task.title}</h4>
                            </div>
                            
                            {/* Remove from schedule */}
                            <button
                              type="button"
                              onClick={() => {
                                const updated = { ...task, scheduledForToday: false };
                                setTasks(prev => {
                                  const nextTasks = prev.map(pt => pt.id === task.id ? updated : pt);
                                  localStorage.setItem(`workbud_tasks_${currentUser!.username}`, JSON.stringify(nextTasks));
                                  return nextTasks;
                                });
                              }}
                              className="text-[10px] font-bold text-red-500 hover:text-red-600 bg-red-50 dark:bg-red-950/20 px-2.5 py-1 rounded-lg"
                              title="Remove from Today's Schedule"
                            >
                              Remove
                            </button>
                          </div>

                          <p className="text-xs text-gray-400 dark:text-slate-500 line-clamp-2">{task.description}</p>

                          {/* Task GCal & Launch Buttons */}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                const title = `[WorkBud Task] ${task.title}`;
                                const details = `Task: ${task.title}\nCategory: ${task.category}\nEstimated Time: ${task.estimatedHours} hours\nDescription: ${task.description}`;
                                const deadlineDate = task.deadline ? new Date(task.deadline) : new Date();
                                const startStr = deadlineDate.toISOString().replace(/-|:|\.\d\d\d/g, "");
                                const durationMs = task.estimatedHours * 60 * 60 * 1000;
                                const endDate = new Date(deadlineDate.getTime() + durationMs);
                                const endStr = endDate.toISOString().replace(/-|:|\.\d\d\d/g, "");
                                const dates = `${startStr}/${endStr}`;
                                const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&details=${encodeURIComponent(details)}&dates=${dates}`;
                                window.open(url, '_blank');
                                
                                const updated = { ...task, calendarAdded: true };
                                setTasks(prev => {
                                  const nextTasks = prev.map(pt => pt.id === task.id ? updated : pt);
                                  localStorage.setItem(`workbud_tasks_${currentUser!.username}`, JSON.stringify(nextTasks));
                                  return nextTasks;
                                });
                              }}
                              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1.5 transition-all ${
                                task.calendarAdded
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-50 text-gray-700 dark:text-slate-200'
                              }`}
                            >
                              <Calendar className="w-3 h-3 text-red-500 animate-pulse" />
                              <span>{task.calendarAdded ? '✓ Task in GCal' : 'Task to GCal'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setActiveFocusTask(task);
                                setActiveFocusMode('standard');
                              }}
                              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-850 dark:bg-slate-800 dark:hover:bg-slate-700 text-white rounded-lg text-[10px] font-bold flex items-center gap-1.5 ml-auto"
                            >
                              <Play className="w-3 h-3 fill-white" />
                              <span>Standard Mode</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setActiveFocusTask(task);
                                setActiveFocusMode('panic');
                              }}
                              className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[10px] font-bold flex items-center gap-1.5"
                            >
                              <AlertTriangle className="w-3 h-3 text-white" />
                              <span>Panic Mode</span>
                            </button>
                          </div>

                          {/* Subtasks checklist */}
                          <div className="space-y-2 pt-2 border-t border-gray-50 dark:border-slate-800">
                            <span className="text-[9px] uppercase font-bold text-gray-400 dark:text-slate-500 block">Subtasks ({completedSubtasks}/{task.subtasks.length})</span>
                            <div className="space-y-1.5 max-h-[150px] overflow-y-auto pr-1">
                              {task.subtasks.map(sub => (
                                <div key={sub.id} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-slate-950/40 rounded-xl border border-gray-100 dark:border-slate-800/40 text-[11px]">
                                  <span className={`font-semibold line-clamp-1 ${sub.completed ? 'text-gray-400 line-through' : 'text-gray-700 dark:text-slate-300'}`}>
                                    {sub.name}
                                  </span>

                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[9px] font-mono text-gray-400">{sub.estimatedMinutes}m</span>
                                    
                                    <button
                                      type="button"
                                      title="Add Subtask to Google Calendar"
                                      onClick={() => {
                                        const title = `[WorkBud Subtask] ${sub.name} (${task.title})`;
                                        const details = `Subtask: ${sub.name}\nEstimated Time: ${sub.estimatedMinutes} mins\nParent Task: ${task.title}\nDescription: ${task.description || ''}`;
                                        const deadlineDate = task.deadline ? new Date(task.deadline) : new Date();
                                        const startStr = deadlineDate.toISOString().replace(/-|:|\.\d\d\d/g, "");
                                        const durationMs = sub.estimatedMinutes * 60 * 1000;
                                        const endDate = new Date(deadlineDate.getTime() + durationMs);
                                        const endStr = endDate.toISOString().replace(/-|:|\.\d\d\d/g, "");
                                        const dates = `${startStr}/${endStr}`;
                                        const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&details=${encodeURIComponent(details)}&dates=${dates}`;
                                        window.open(url, '_blank');

                                        const updatedSubtasks = task.subtasks.map(s => s.id === sub.id ? { ...s, calendarAdded: true } : s);
                                        const updatedTask = { ...task, subtasks: updatedSubtasks };
                                        setTasks(prev => {
                                          const nextTasks = prev.map(pt => pt.id === task.id ? updatedTask : pt);
                                          localStorage.setItem(`workbud_tasks_${currentUser!.username}`, JSON.stringify(nextTasks));
                                          return nextTasks;
                                        });
                                      }}
                                      className={`p-1 rounded-lg border transition-all ${
                                        sub.calendarAdded
                                          ? 'bg-blue-500/10 border-blue-500/20 text-blue-500'
                                          : 'bg-white dark:bg-slate-800 hover:bg-red-50 border-gray-100 dark:border-slate-700 text-[#ea4335]'
                                      }`}
                                    >
                                      <Calendar className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-1 pt-4 border-t border-gray-100 dark:border-slate-800">
                <h3 className="text-xs font-extrabold text-gray-900 dark:text-white">Saved Dynamic AI schedules</h3>
                <p className="text-xs text-gray-400">All historical segmented multi-day execution plans built by the AI Planner.</p>
              </div>

              {savedPlans.length === 0 ? (
                <div className="text-center py-16 bg-white border border-gray-100 rounded-2xl text-xs text-gray-400">
                  No saved timetables found. Build and save a schedule from the Home page Dynamic AI Planner!
                </div>
              ) : (
                <div className="space-y-6">
                  {savedPlans.map(plan => (
                    <div key={plan.id} className="bg-white border border-[#FFE5BF] p-6 rounded-2xl shadow-sm space-y-4">
                      <div className="flex justify-between items-center pb-3 border-b border-gray-50">
                        <div className="space-y-0.5">
                          <h4 className="text-xs font-black text-gray-800">Unified {plan.plannedDays}-Day Plan</h4>
                          <span className="text-[9px] font-mono text-gray-400">Created {new Date(plan.createdAt).toLocaleString()}</span>
                        </div>
                        <span className="text-[10px] font-bold text-[#F62440] bg-red-50 px-2.5 py-1 rounded-full uppercase">
                          Active Timeline
                        </span>
                      </div>

                      {/* Segments table */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {plan.segments.map((seg, idx) => (
                          <div key={idx} className="bg-[#FFFAF3] p-3 border border-[#FFE5BF]/50 rounded-xl space-y-1">
                            <span className="text-[8px] bg-red-50 text-[#F62440] font-bold uppercase tracking-wider px-1 rounded">
                              {seg.timeSlot}
                            </span>
                            <p className="text-xs font-black text-gray-800">{seg.subtaskName}</p>
                            <p className="text-[9px] text-gray-400 font-semibold">{seg.taskTitle}</p>
                          </div>
                        ))}
                      </div>

                      {plan.notes && (
                        <div className="p-3 bg-gray-50 rounded-xl text-[10px] text-gray-500 italic">
                          <strong>Planner Notes:</strong> {plan.notes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: Panic Dashboard */}
          {activeTab === 'panic' && (
            <PanicDashboard 
              tasks={tasks} 
              currentUser={currentUser} 
              onSelectTaskToExecute={(t) => setActiveFocusTask(t)}
            />
          )}

          {/* TAB: Challenges / Arena */}
          {activeTab === 'challenges' && (
            <ChallengeRoom 
              tasks={tasks} 
              currentUser={currentUser}
              onTaskUpdated={(t) => {
                setTasks(prev => prev.map(pt => pt.id === t.id ? t : pt));
              }}
              onLaunchFocus={(t) => setActiveFocusTask(t)}
              onTaskCreated={(t) => {
                setTasks(prev => {
                  if (prev.some(x => x.id === t.id)) return prev.map(x => x.id === t.id ? t : x);
                  return [t, ...prev];
                });
              }}
            />
          )}

          {/* TAB: Profile & Reflection */}
          {activeTab === 'profile' && (
            <UserProfilePanel 
              currentUser={currentUser}
              onProfileUpdated={(updatedProfile) => {
                setCurrentUser(updatedProfile);
                localStorage.setItem(`workbud_profile_${updatedProfile.username}`, JSON.stringify(updatedProfile));
              }}
            />
          )}

        </section>

      </main>

      {/* Notion Task Detail Slide-out Sheet */}
      {selectedTask && (
        <TaskNotionPage
          task={selectedTask}
          currentUser={currentUser}
          onClose={() => setSelectedTask(null)}
          onTaskUpdated={(t) => {
            setTasks(prev => prev.map(pt => pt.id === t.id ? t : pt));
          }}
          onLaunchFocus={(t, mode) => {
            setActiveFocusTask(t);
            setActiveFocusMode(mode);
            setSelectedTask(null); // Auto close the detail sheet for immersive focus
          }}
        />
      )}

      {/* Add Task Modal overlay */}
      {showAddTask && (
        <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#FFE5BF] rounded-2xl shadow-2xl p-6 w-full max-w-md space-y-4 animate-in zoom-in duration-200">
            <h2 className="text-lg font-black text-gray-900 flex items-center gap-1.5">
              <Plus className="w-5 h-5 text-[#F62440]" /> Add Task Goal
            </h2>

            <form onSubmit={handleCreateTask} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-[10px] uppercase font-bold tracking-wider text-gray-400">Task Title</label>
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="e.g. Build landing page"
                  className="w-full bg-[#FFFAF3] border border-[#FFE5BF] rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#F62440]"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] uppercase font-bold tracking-wider text-gray-400">Description</label>
                <textarea
                  value={newTaskDesc}
                  onChange={(e) => setNewTaskDesc(e.target.value)}
                  placeholder="Detailed goals and guidelines..."
                  rows={2}
                  className="w-full bg-[#FFFAF3] border border-[#FFE5BF] rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#F62440]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] uppercase font-bold tracking-wider text-gray-400">Category</label>
                  <select
                    value={newTaskCategory}
                    onChange={(e) => setNewTaskCategory(e.target.value)}
                    className="w-full bg-[#FFFAF3] border border-[#FFE5BF] rounded-xl px-3.5 py-2 text-xs focus:outline-none"
                  >
                    <option value="Coding">Coding</option>
                    <option value="Writing">Writing</option>
                    <option value="Research">Research</option>
                    <option value="Design">Design</option>
                    <option value="General">General</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] uppercase font-bold tracking-wider text-gray-400">Priority</label>
                  <select
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value as any)}
                    className="w-full bg-[#FFFAF3] border border-[#FFE5BF] rounded-xl px-3.5 py-2 text-xs focus:outline-none"
                  >
                    <option value="low">Low Priority</option>
                    <option value="high">High Priority</option>
                    <option value="red-alert">Red Alert 🚨</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] uppercase font-bold tracking-wider text-gray-400">Deadline</label>
                  <input
                    type="date"
                    value={newTaskDeadline}
                    onChange={(e) => setNewTaskDeadline(e.target.value)}
                    className="w-full bg-[#FFFAF3] border border-[#FFE5BF] rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#F62440]"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] uppercase font-bold tracking-wider text-gray-400">Expected Hours</label>
                  <input
                    type="number"
                    value={newTaskHours}
                    onChange={(e) => setNewTaskHours(Number(e.target.value))}
                    min={1}
                    className="w-full bg-[#FFFAF3] border border-[#FFE5BF] rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#F62440]"
                    required
                  />
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddTask(false)}
                  className="flex-1 py-2 border border-gray-100 hover:bg-gray-50 text-xs font-bold rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingTask}
                  className="flex-1 py-2 bg-[#F62440] text-white text-xs font-bold rounded-xl hover:bg-opacity-95 shadow transition-all flex items-center justify-center gap-1"
                >
                  {creatingTask ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Analyzing Goal...
                    </>
                  ) : (
                    'Add Goal'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
