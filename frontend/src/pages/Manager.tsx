import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, AlertTriangle, UserMinus, Map as MapIcon, Navigation, Plus, MoreHorizontal } from "lucide-react";

const Manager: React.FC = () => {
  const { data: stats } = useQuery({
    queryKey: ["manager-stats"],
    queryFn: async () => ({
      active_sessions: 8,
      total_defaults: 12,
      refused_today: 5
    })
  });

  const { data: liveEmployees } = useQuery({
    queryKey: ["live-locations"],
    queryFn: async () => [
      { id: "1", name: "Rahul S.", lat: "19.0760", lng: "72.8777", status: "Moving", battery: "84%" },
      { id: "2", name: "Amit P.", lat: "19.0820", lng: "72.8888", status: "Idle", battery: "42%" },
    ]
  });

  return (
    <div className="flex w-full flex-col min-h-screen bg-slate-50 dark:bg-slate-950 pb-20 text-slate-900 dark:text-slate-50">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-6 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Route Manager</h1>
          <p className="text-sm text-slate-500">Fleet Oversight • Mumbai South</p>
        </div>
        <button className="h-10 w-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400">
          <Plus size={24} />
        </button>
      </div>

      {/* Top Stats */}
      <div className="grid grid-cols-3 gap-3 p-4">
        {[
          { label: "Active", val: stats?.active_sessions, icon: Activity, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-900/20" },
          { label: "Defaults", val: stats?.total_defaults, icon: UserMinus, color: "text-red-500", bg: "bg-red-50 dark:bg-red-900/20" },
          { label: "Refused", val: stats?.refused_today, icon: AlertTriangle, color: "text-amber-500", bg: "bg-amber-50 dark:bg-amber-900/20" },
        ].map((item, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col items-center">
            <div className={`p-2 rounded-xl ${item.bg} ${item.color} mb-2`}>
              <item.icon size={18} />
            </div>
            <p className="text-lg font-bold">{item.val}</p>
            <p className="text-[10px] uppercase font-bold text-slate-400">{item.label}</p>
          </div>
        ))}
      </div>

      {/* Live Map Placeholder */}
      <div className="px-4 mb-6">
        <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest px-1 mb-3">Live Fleet Status</h2>
        <div className="relative aspect-video w-full rounded-2xl bg-slate-200 dark:bg-slate-800 flex items-center justify-center overflow-hidden border border-slate-300 dark:border-slate-700">
          <div className="absolute inset-0 opacity-20 bg-[url('https://www.google.com/maps/vt/pb=!1m4!1m3!1i12!2i2856!3i1856!2m3!1e0!2sm!3i633059434!3m8!2sen!3sin!5e1105!12m4!1e68!2m2!1sset!2sRoadmap!4e0!5m1!5f2!23i1301875')] bg-cover"></div>
          <MapIcon size={48} className="text-slate-400 dark:text-slate-600 relative z-10 animate-pulse" />
          
          {/* Mock Markers */}
          <div className="absolute top-1/4 left-1/3 h-4 w-4 rounded-full bg-blue-500 border-2 border-white shadow-xl z-20"></div>
          <div className="absolute bottom-1/3 right-1/4 h-4 w-4 rounded-full bg-green-500 border-2 border-white shadow-xl z-20"></div>
        </div>
      </div>

      {/* Employee List */}
      <div className="px-4 space-y-3">
        <div className="flex justify-between items-center px-1">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Employee Pings</h2>
          <button className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Expand All</button>
        </div>
        
        {liveEmployees?.map((emp) => (
          <div key={emp.id} className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={`p-2 rounded-full ${emp.status === "Moving" ? "bg-green-100 dark:bg-green-900/20 text-green-600" : "bg-slate-100 dark:bg-slate-800 text-slate-400"}`}>
                <Navigation size={18} />
              </div>
              <div>
                <h3 className="font-bold text-sm">{emp.name}</h3>
                <p className="text-[10px] text-slate-500">Battery: {emp.battery} • {emp.status}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button className="h-8 w-8 rounded-full bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                <Navigation size={14} />
              </button>
              <button className="h-8 w-8 rounded-full bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                <MoreHorizontal size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Footer Button */}
      <div className="fixed bottom-0 left-0 right-0 p-4">
        <button className="w-full max-w-sm mx-auto flex items-center justify-center gap-2 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 py-4 font-bold text-sm shadow-2xl active:scale-95 transition-all">
          <Plus size={18} />
          Assign New Session
        </button>
      </div>
    </div>
  );
};

export default Manager;
