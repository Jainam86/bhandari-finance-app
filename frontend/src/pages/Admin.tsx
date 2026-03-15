import React from "react";
import { useQuery } from "@tanstack/react-query";
import { PiggyBank, TrendingUp, AlertCircle, CheckCircle, Clock, ShieldCheck, ChevronRight, UserPlus, FileCheck } from "lucide-react";

const Admin: React.FC = () => {
  const { data: dashboard } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: async () => ({
      cash_in_hand: 2548200,
      total_outstanding: 8412500,
      total_defaults: 421000
    })
  });

  const { data: approvals } = useQuery({
    queryKey: ["approvals-queue"],
    queryFn: async () => [
      { id: "1", type: "Loan", name: "Mukesh Ambani", amount: "50,000", date: "2m ago" },
      { id: "2", type: "Customer", name: "Gautam Adani", amount: "N/A", date: "15m ago" },
    ]
  });

  return (
    <div className="flex w-full flex-col min-h-screen bg-slate-50 dark:bg-slate-950 pb-10 text-slate-900 dark:text-slate-50">
      {/* Header */}
      <div className="bg-slate-900 dark:bg-slate-900 p-8 pb-12 rounded-b-[40px] shadow-2xl">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Owner Dashboard</h1>
            <p className="text-slate-400 text-sm">Bhandari Finance Capital</p>
          </div>
          <div className="h-10 w-10 rounded-full bg-white/10 flex items-center justify-center text-white border border-white/20">
            <ShieldCheck size={20} />
          </div>
        </div>
        
        <div className="grid grid-cols-1 gap-4">
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-white/10 text-white shadow-xl">
             <div className="flex justify-between items-center mb-1">
                <span className="text-xs uppercase font-bold tracking-widest text-slate-400">Total Cash in Hand</span>
                <PiggyBank size={16} className="text-slate-400" />
             </div>
             <p className="text-3xl font-black">₹ {dashboard?.cash_in_hand.toLocaleString()}</p>
          </div>
        </div>
      </div>

      <div className="px-5 -mt-8 grid grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-xl border border-slate-200 dark:border-slate-800">
          < TrendingUp size={20} className="text-green-500 mb-2" />
          <p className="text-sm font-bold text-slate-900 dark:text-white">₹ 8.4M</p>
          <p className="text-[10px] uppercase font-bold text-slate-400">Outstanding</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-xl border border-slate-200 dark:border-slate-800">
          < AlertCircle size={20} className="text-red-500 mb-2" />
          <p className="text-sm font-bold text-slate-900 dark:text-white">₹ 421k</p>
          <p className="text-[10px] uppercase font-bold text-slate-400">Defaulted</p>
        </div>
      </div>

      {/* Approvals Section */}
      <div className="p-6 mt-4">
        <div className="flex justify-between items-center mb-4 px-1">
          <h2 className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
            <Clock size={16} />
            Approvals Queue
          </h2>
          <span className="bg-blue-600 text-white text-[10px] font-bold px-2 py-1 rounded-full">{approvals?.length} PENDING</span>
        </div>

        <div className="space-y-4">
          {approvals?.map((item) => (
            <div key={item.id} className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-2xl ${item.type === 'Loan' ? 'bg-amber-50 dark:bg-amber-900/20 text-amber-600' : 'bg-blue-50 dark:bg-blue-900/20 text-blue-600'}`}>
                    {item.type === 'Loan' ? <FileCheck size={20} /> : <UserPlus size={20} />}
                  </div>
                  <div>
                    <h3 className="font-black text-slate-900 dark:text-white">{item.name}</h3>
                    <p className="text-xs text-slate-500">{item.type} • {item.date}</p>
                  </div>
                </div>
                {item.type === 'Loan' && (
                  <div className="text-right">
                    <p className="text-xs text-slate-400 font-bold">Limit</p>
                    <p className="text-sm font-black text-slate-900 dark:text-white">₹ {item.amount}</p>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <button className="flex-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 py-3 rounded-2xl text-xs font-bold active:scale-[0.98] transition-all">Details</button>
                <button className="flex-1 bg-blue-600 text-white py-3 rounded-2xl text-xs font-bold active:scale-[0.98] transition-all shadow-lg shadow-blue-500/20">Approve</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="px-6 space-y-4">
        <h2 className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center gap-2 px-1">
          <Activity size={16} />
          System Pulse
        </h2>
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
           {[
             { msg: "Voucher PV-2526-001 posted", time: "5m ago", status: "success" },
             { msg: "Late penalty applied to LA-422", time: "12m ago", status: "warning" },
             { msg: "Backup completed successfully", time: "1h ago", status: "success" }
           ].map((log, i) => (
             <div key={i} className={`flex items-start gap-3 ${i !== 0 ? 'mt-4 pt-4 border-t border-slate-50 dark:border-slate-800' : ''}`}>
                <div className={`mt-1 h-2 w-2 rounded-full shrink-0 ${log.status === 'success' ? 'bg-green-500' : 'bg-amber-500'}`}></div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{log.msg}</p>
                  <p className="text-[10px] text-slate-500 font-bold">{log.time}</p>
                </div>
                <ChevronRight size={14} className="text-slate-300" />
             </div>
           ))}
        </div>
      </div>
    </div>
  );
};

export default Admin;
