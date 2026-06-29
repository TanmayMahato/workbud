import React from 'react';
import { Task, UserProfile } from '../types';
import { 
  AlertTriangle, ShieldAlert, Sparkles, Flame, Play, Timer, ListTodo, HelpCircle 
} from 'lucide-react';

interface PanicDashboardProps {
  tasks: Task[];
  currentUser: UserProfile;
  onSelectTaskToExecute: (task: Task) => void;
}

export default function PanicDashboard({ tasks, currentUser, onSelectTaskToExecute }: PanicDashboardProps) {
  // Panic tasks are: Red Alert priority OR deadline is in the past / next 24 hours, and status is not completed.
  const panicTasks = tasks.filter(t => {
    if (t.status === 'completed') return false;
    
    const isRedAlert = t.priority === 'red-alert';
    const isHighAndClose = t.priority === 'high' && (new Date(t.deadline).getTime() - Date.now() < 24 * 60 * 60 * 1000);
    const isOverdue = new Date(t.deadline).getTime() < Date.now();

    return isRedAlert || isHighAndClose || isOverdue;
  });

  return (
    <div id="panic-dashboard" className="space-y-6">
      
      {/* Banner */}
      <div className="p-6 bg-[#F62440] text-white rounded-2xl shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative overflow-hidden">
        {/* Animated warning background lines */}
        <div className="absolute inset-0 bg-gradient-to-r from-red-600 to-[#F62440] opacity-90 -z-10"></div>
        <div className="absolute top-0 right-0 translate-x-12 -translate-y-12 w-64 h-64 bg-white/5 rounded-full filter blur-3xl"></div>

        <div className="space-y-1 relative z-10">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 animate-pulse text-amber-300" />
            <h1 className="text-xl font-black uppercase tracking-wider">Panic & Rescue Workspace</h1>
          </div>
          <p className="text-xs text-red-100 max-w-xl">
            Extreme execution mode activated. The Panic Engine isolates red-alerts, compresses your work buffer, and delivers high-intensity planning to beat the clock.
          </p>
        </div>

        <div className="bg-white/10 px-4 py-2.5 rounded-xl border border-white/10 text-center flex-shrink-0">
          <span className="text-[10px] uppercase font-bold tracking-widest text-red-200 block">Critical Backlog</span>
          <span className="text-2xl font-black text-amber-300">{panicTasks.length} Tasks</span>
        </div>
      </div>

      {panicTasks.length === 0 ? (
        <div className="text-center py-16 bg-white border border-[#FFE5BF] rounded-2xl shadow-sm space-y-3">
          <ShieldAlert className="w-12 h-12 text-emerald-500 mx-auto" />
          <h2 className="text-sm font-bold text-gray-800">No Critical Bottlenecks Found!</h2>
          <p className="text-xs text-gray-400 max-w-xs mx-auto">
            All your high-priority schedules are currently running within safe buffers. Great execution hygiene!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Main List: Critical Tasks */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">Isolated High-Risk Tasks</h3>
            
            <div className="space-y-3">
              {panicTasks.map(task => {
                const totalSubtasks = task.subtasks.length;
                const completedSubtasks = task.subtasks.filter(s => s.completed).length;
                const remainingMinutes = task.subtasks.filter(s => !s.completed).reduce((sum, s) => sum + s.estimatedMinutes, 0);
                const hrsLeft = Math.max(0, Math.round((new Date(task.deadline).getTime() - Date.now()) / (1000 * 60 * 60) * 10) / 10);

                return (
                  <div key={task.id} className="bg-white border-2 border-red-100 rounded-2xl shadow-sm p-5 space-y-4 hover:shadow-md transition-all relative overflow-hidden">
                    {/* Corner badge */}
                    <div className="absolute top-0 right-0 bg-[#F62440] text-white font-extrabold text-[8px] uppercase tracking-widest px-3 py-1 rounded-bl-xl animate-pulse">
                      Rescue Mode
                    </div>

                    <div className="space-y-1 pr-16">
                      <h4 className="text-sm font-extrabold text-gray-900 leading-snug">{task.title}</h4>
                      <p className="text-xs text-gray-400 line-clamp-2">{task.description}</p>
                    </div>

                    <div className="grid grid-cols-3 gap-3 pt-1 border-t border-gray-50 text-[10px] text-gray-500 font-semibold">
                      <div className="space-y-0.5">
                        <span className="text-gray-400 uppercase tracking-wider block">Time Remaining</span>
                        <span className="text-xs font-extrabold text-[#F62440]">{hrsLeft} Hours</span>
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-gray-400 uppercase tracking-wider block">Subtask Backlog</span>
                        <span className="text-xs font-extrabold text-gray-800">{completedSubtasks}/{totalSubtasks} Completed</span>
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-gray-400 uppercase tracking-wider block">Work Budget</span>
                        <span className="text-xs font-extrabold text-[#F62440]">{remainingMinutes} Min</span>
                      </div>
                    </div>

                    {/* Compressed Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] font-bold text-gray-400 uppercase">
                        <span>ASAP Plan Progress</span>
                        <span>{totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-red-50 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-red-500 to-[#F62440] rounded-full"
                          style={{ width: `${totalSubtasks > 0 ? (completedSubtasks / totalSubtasks) * 100 : 0}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* Execution CTA */}
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        onClick={() => onSelectTaskToExecute(task)}
                        className="px-4 py-2 bg-[#F62440] text-white text-xs font-bold rounded-xl shadow-lg shadow-[#F62440]/15 flex items-center gap-1 hover:bg-opacity-95 transition-all"
                      >
                        <Play className="w-3.5 h-3.5 fill-white" /> Start High-Intensity Focus
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Side: Panic Guidelines & Ambiance Launcher */}
          <div className="space-y-6">
            <div className="bg-white border border-[#FFE5BF] p-5 rounded-2xl shadow-sm space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1">
                <Timer className="w-4 h-4 text-[#F62440]" /> High-Intensity Principles
              </h3>
              <ul className="space-y-3 text-[11px] text-gray-500">
                <li className="flex gap-2 items-start">
                  <span className="text-[#F62440] font-extrabold">1.</span>
                  <div>
                    <strong>Compress Times by 30%:</strong> Remove all unnecessary research or administrative overhead. Jump straight to writing/building.
                  </div>
                </li>
                <li className="flex gap-2 items-start">
                  <span className="text-[#F62440] font-extrabold">2.</span>
                  <div>
                    <strong>25-minute Pomodoro:</strong> Strictly separate active sprints from recovery blocks. No notifications.
                  </div>
                </li>
                <li className="flex gap-2 items-start">
                  <span className="text-[#F62440] font-extrabold">3.</span>
                  <div>
                    <strong>Subtask Sequencing:</strong> Tackle the smallest, easiest subtask first to gain instant psychological momentum.
                  </div>
                </li>
              </ul>
            </div>

            {/* Quick Stats Panel */}
            <div className="bg-gradient-to-br from-[#111827] to-[#1f2937] text-white p-5 rounded-2xl shadow-xl space-y-3 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#F62440] rounded-full filter blur-3xl opacity-25"></div>
              <p className="text-[10px] uppercase font-bold tracking-widest text-red-400">Critic's Warning Alert</p>
              <h4 className="text-xs font-extrabold">"Deadlines closing soon will severely hurt your momentum and Goal Health."</h4>
              <p className="text-[10px] text-gray-400 leading-relaxed">
                WorkBud Critic warns that having over 2 active red-alert tasks drops your execution rating. Launch focus modes right away.
              </p>
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
