import React, { useState } from 'react';

interface ProductivityHeatmapProps {
  completedDates: { [dateStr: string]: number }; // key: YYYY-MM-DD -> count of completions
  username: string;
}

export default function ProductivityHeatmap({ completedDates = {}, username }: ProductivityHeatmapProps) {
  const [selectedDay, setSelectedDay] = useState<{ dateStr: string; count: number } | null>(null);

  // Generate date array for the last 365 days (ending today)
  const today = new Date();
  const dateList: { dateStr: string; date: Date }[] = [];
  
  for (let i = 364; i >= 0; i--) {
    const d = new Date();
    d.setDate(today.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    dateList.push({ dateStr, date: d });
  }

  // Group dates by week (7 days each)
  const weeks: { dateStr: string; date: Date }[][] = [];
  let currentWeek: { dateStr: string; date: Date }[] = [];

  // Align start of first week
  const firstDateDay = dateList[0].date.getDay();
  for (let j = 0; j < firstDateDay; j++) {
    // Fill previous days with null or placeholder to align columns
    currentWeek.push({ dateStr: '', date: new Date(0) });
  }

  dateList.forEach((item) => {
    currentWeek.push(item);
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  });
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) {
      currentWeek.push({ dateStr: '', date: new Date(0) });
    }
    weeks.push(currentWeek);
  }

  const getIntensityClass = (count: number) => {
    if (count === 0) return 'bg-gray-100 dark:bg-[#1E293B] hover:ring-2 hover:ring-gray-300 dark:hover:ring-slate-700';
    if (count <= 2) return 'bg-[#FFCCD3] dark:bg-[#45121B] hover:ring-2 hover:ring-[#F62440]';
    if (count <= 4) return 'bg-[#FFA4B2] dark:bg-[#781B28] hover:ring-2 hover:ring-[#F62440]';
    if (count <= 6) return 'bg-[#F62440] dark:bg-[#A91E30] hover:ring-2 hover:ring-[#F62440]';
    return 'bg-[#B10920] dark:bg-[#E51E3D] hover:ring-2 hover:ring-[#F62440]';
  };

  return (
    <div id="productivity-heatmap" className="p-6 bg-white dark:bg-[#0F172A] border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div className="space-y-1">
          <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">Annual Productivity Heatmap</h3>
          <p className="text-xs text-gray-400 dark:text-slate-400">Inspecting execution frequency over the last 365 days.</p>
        </div>
        
        {/* Color Legend */}
        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-gray-400 dark:text-slate-400">
          <span>Less</span>
          <div className="w-2.5 h-2.5 rounded bg-gray-100 dark:bg-[#1E293B]"></div>
          <div className="w-2.5 h-2.5 rounded bg-[#FFCCD3] dark:bg-[#45121B]"></div>
          <div className="w-2.5 h-2.5 rounded bg-[#FFA4B2] dark:bg-[#781B28]"></div>
          <div className="w-2.5 h-2.5 rounded bg-[#F62440] dark:bg-[#A91E30]"></div>
          <div className="w-2.5 h-2.5 rounded bg-[#B10920] dark:bg-[#E51E3D]"></div>
          <span>More</span>
        </div>
      </div>

      {/* Heatmap Grid Container */}
      <div className="relative overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-gray-200">
        <div className="flex gap-1 min-w-[620px] select-none">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1">
              {week.map((day, dIdx) => {
                if (!day.dateStr) {
                  return <div key={dIdx} className="w-3 h-3 bg-transparent"></div>;
                }
                const completions = completedDates[day.dateStr] || 0;
                const isSelected = selectedDay?.dateStr === day.dateStr;

                return (
                  <div
                    key={dIdx}
                    onClick={() => setSelectedDay({ dateStr: day.dateStr, count: completions })}
                    className={`w-3 h-3 rounded-sm cursor-pointer transition-all ${getIntensityClass(completions)} ${
                      isSelected ? 'ring-2 ring-[#F62440] scale-125 z-10' : ''
                    }`}
                    title={`${day.dateStr}: ${completions} completions`}
                  ></div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Selected Day Stats */}
      <div className="p-4 bg-[#FFFAF3] dark:bg-slate-900 border border-[#FFE5BF] dark:border-slate-800 rounded-xl">
        {selectedDay ? (
          <div className="flex justify-between items-center">
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase text-amber-500 dark:text-amber-400 tracking-wider">
                Daily Execution Statistics
              </span>
              <h4 className="text-xs font-bold text-gray-800 dark:text-gray-200">
                {new Date(selectedDay.dateStr).toLocaleDateString(undefined, {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </h4>
            </div>
            <div className="text-right">
              <div className="text-xl font-black text-[#F62440]">
                {selectedDay.count} <span className="text-xs font-bold text-gray-400">Steps</span>
              </div>
              <p className="text-[9px] text-gray-400 dark:text-slate-500">Completed Focus Subtasks</p>
            </div>
          </div>
        ) : (
          <div className="text-center py-2 text-xs text-gray-400 dark:text-slate-500">
            Click any cell in the heatmap to inspect day-level execution achievements!
          </div>
        )}
      </div>
    </div>
  );
}
