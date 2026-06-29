import React, { useState, useEffect } from 'react';
import { Task, UserProfile } from '../types';
import { AlertTriangle, Clock, Activity, Lightbulb, Bell, X, Compass, ChevronRight, Play } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface NotificationAgentProps {
  tasks: Task[];
  currentUser: UserProfile;
  onLaunchFocus: (task: Task) => void;
  onNavigateTab: (tab: 'home' | 'all-tasks' | 'plans' | 'panic' | 'challenges' | 'profile') => void;
}

interface NotificationItem {
  id: string;
  type: 'risk' | 'urgency' | 'inactivity' | 'insight';
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  severity: 'high' | 'medium' | 'info';
}

export default function NotificationAgent({ tasks, currentUser, onLaunchFocus, onNavigateTab }: NotificationAgentProps) {
  const [activeNotifications, setActiveNotifications] = useState<NotificationItem[]>([]);

  // Periodically evaluate tasks and productivity to generate proactive advice/warnings
  useEffect(() => {
    if (!currentUser || tasks.length === 0) return;

    const generateProactiveNotifications = () => {
      const notifications: NotificationItem[] = [];

      // 1. Check for Low Completion Probability on critical high priority / red-alert tasks
      const riskyTask = tasks.find(t => 
        t.status !== 'completed' && 
        (t.priority === 'red-alert' || t.priority === 'high') &&
        t.criticReview && 
        t.criticReview.probability < 50
      );
      if (riskyTask) {
        notifications.push({
          id: `risk_${riskyTask.id}`,
          type: 'risk',
          title: '🚨 CRITICAL: Risk of Slip',
          message: `"${riskyTask.title}" is flagged as critical priority but has a completion probability of only ${riskyTask.criticReview?.probability}%. We predict a high risk of deadline slip!`,
          actionLabel: 'Launch Sprint',
          severity: 'high',
          onAction: () => onLaunchFocus(riskyTask)
        });
      }

      // 2. Check for upcoming deadlines (extremely close, e.g., less than 24 hours / 1 day)
      const now = Date.now();
      const nearDeadlineTask = tasks.find(t => {
        if (t.status === 'completed') return false;
        const deadlineTime = new Date(t.deadline).getTime();
        const diffDays = (deadlineTime - now) / (1000 * 60 * 60 * 24);
        return diffDays > 0 && diffDays < 1; // within 24 hours
      });

      if (nearDeadlineTask) {
        notifications.push({
          id: `deadline_${nearDeadlineTask.id}`,
          type: 'urgency',
          title: '⏳ Critical Deadline Near (<24h)',
          message: `Goal "${nearDeadlineTask.title}" is due in less than 24 hours! Trigger high-intensity Pomodoro sprints immediately.`,
          actionLabel: 'Sprint Now',
          severity: 'high',
          onAction: () => onLaunchFocus(nearDeadlineTask)
        });
      }

      // 3. Removed general productivity insights & inactivity prompts to avoid alert fatigue.
      // We only focus on the absolute most critical alerts.

      // Take a maximum of 1 active alert at a time to prevent overlay clutter
      setActiveNotifications(notifications.slice(0, 1));
    };

    // Run first inspection shortly after load, then every 45 seconds
    const firstTimeout = setTimeout(generateProactiveNotifications, 4000);
    const interval = setInterval(generateProactiveNotifications, 45000);

    return () => {
      clearTimeout(firstTimeout);
      clearInterval(interval);
    };
  }, [tasks, currentUser, onLaunchFocus, onNavigateTab]);

  const removeNotification = (id: string) => {
    setActiveNotifications(prev => prev.filter(n => n.id !== id));
  };

  if (activeNotifications.length === 0) return null;

  return (
    <div id="proactive-notification-hub" className="fixed bottom-6 right-6 z-50 flex flex-col gap-3.5 max-w-sm w-full p-4 pointer-events-none">
      <AnimatePresence>
        {activeNotifications.map((notif) => {
          const getColors = () => {
            switch (notif.severity) {
              case 'high':
                return {
                  bg: 'bg-red-50 dark:bg-[#251012]',
                  border: 'border-red-200 dark:border-red-900',
                  icon: 'text-[#F62440]',
                  btn: 'bg-[#F62440] hover:bg-opacity-95 text-white shadow-md shadow-[#F62440]/10'
                };
              case 'medium':
                return {
                  bg: 'bg-amber-50 dark:bg-[#201509]',
                  border: 'border-amber-200 dark:border-amber-900',
                  icon: 'text-amber-500',
                  btn: 'bg-amber-500 hover:bg-opacity-95 text-white shadow-md shadow-amber-500/10'
                };
              default:
                return {
                  bg: 'bg-blue-50 dark:bg-[#0C1524]',
                  border: 'border-blue-200 dark:border-blue-900',
                  icon: 'text-blue-500',
                  btn: 'bg-blue-500 hover:bg-opacity-95 text-white shadow-md shadow-blue-500/10'
                };
            }
          };

          const col = getColors();

          return (
            <motion.div
              key={notif.id}
              initial={{ opacity: 0, y: 30, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8, x: 100 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              className={`pointer-events-auto p-4 rounded-2xl border ${col.bg} ${col.border} shadow-2xl relative flex gap-3 overflow-hidden`}
            >
              <div className="flex-shrink-0 mt-0.5">
                {notif.type === 'risk' && <AlertTriangle className={`w-5 h-5 ${col.icon}`} />}
                {notif.type === 'urgency' && <Clock className={`w-5 h-5 ${col.icon}`} />}
                {notif.type === 'insight' && <Lightbulb className={`w-5 h-5 ${col.icon}`} />}
                {notif.type === 'inactivity' && <Activity className={`w-5 h-5 ${col.icon}`} />}
              </div>

              <div className="flex-1 space-y-2">
                <div className="pr-4">
                  <h4 className="text-xs font-black text-gray-800 dark:text-gray-100 uppercase tracking-wide">
                    {notif.title}
                  </h4>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {notif.message}
                  </p>
                </div>

                {notif.actionLabel && notif.onAction && (
                  <button
                    onClick={() => {
                      notif.onAction?.();
                      removeNotification(notif.id);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all ${col.btn}`}
                  >
                    <Play className="w-3 h-3 fill-current" /> {notif.actionLabel}
                  </button>
                )}
              </div>

              <button
                onClick={() => removeNotification(notif.id)}
                className="absolute top-3 right-3 text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 transition-all"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
