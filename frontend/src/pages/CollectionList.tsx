import React from "react";
import { useQuery } from "@tanstack/react-query";
import api from "../lib/api";
import { Wallet, MapPin, Search, ChevronRight, CheckCircle2, AlertCircle } from "lucide-react";

interface CollectionItem {
  id: string;
  customer_name: string;
  loan_id: string;
  due_amount: number;
  status: "PENDING" | "COLLECTED" | "REFUSED";
  area: string;
}

const CollectionList: React.FC = () => {
  // Mocking active session data until real hooks are implemented
  const { data: session, isLoading } = useQuery({
    queryKey: ["active-session"],
    queryFn: async () => {
      // return api.get("/collection/active-session");
      // Mocking for demo:
      return {
        id: "sess_1",
        route_name: "Route A - Central Market",
        session_type: "MORNING",
        items: [
          { id: "1", customer_name: "John Doe", loan_id: "LA001", due_amount: 500, status: "PENDING", area: "Sector 4" },
          { id: "2", customer_name: "Alice Smith", loan_id: "LA005", due_amount: 1200, status: "COLLECTED", area: "Sector 2" },
          { id: "3", customer_name: "Bob Wilson", loan_id: "LA012", due_amount: 300, status: "REFUSED", area: "Sector 4" },
          { id: "4", customer_name: "Charlie Brown", loan_id: "LA020", due_amount: 450, status: "PENDING", area: "Market Block" },
        ] as CollectionItem[]
      };
    }
  });

  if (isLoading) return <div className="flex h-screen items-center justify-center">Loading session...</div>;

  return (
    <div className="flex w-full flex-col min-h-screen bg-slate-50 dark:bg-slate-950 pb-20">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">{session?.route_name}</h1>
        <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="rounded-full bg-primary-100 dark:bg-primary-900/40 px-2 py-0.5 text-primary-700 dark:text-primary-300 font-medium">
            {session?.session_type}
          </span>
          <span>•</span>
          <span>{session?.items.length} Customers Today</span>
        </div>
      </div>

      {/* Search Bar */}
      <div className="p-4">
        <div className="relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search customer or area..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-3 text-sm text-slate-900 focus:border-primary-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-3 px-4 mb-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold mb-1">Collected</p>
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-green-500"></div>
            <p className="text-lg font-bold text-slate-900 dark:text-white">₹ 1,200</p>
          </div>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold mb-1">Remaining</p>
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-amber-500"></div>
            <p className="text-lg font-bold text-slate-900 dark:text-white">₹ 950</p>
          </div>
        </div>
      </div>

      {/* Customer List */}
      <div className="flex flex-col gap-0.5 mt-2">
        <h2 className="px-5 py-2 text-xs font-bold text-slate-400 uppercase tracking-widest">Customer Queue</h2>
        {session?.items.map((item) => (
          <div 
            key={item.id} 
            className="flex items-center justify-between bg-white px-5 py-4 dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 active:bg-slate-50 dark:active:bg-slate-800 transition-colors"
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-white">{item.customer_name}</span>
                {item.status === "COLLECTED" && <CheckCircle2 size={14} className="text-green-500" />}
                {item.status === "REFUSED" && <AlertCircle size={14} className="text-red-500" />}
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <div className="flex items-center gap-1 font-mono text-primary-600 dark:text-primary-400">
                  <Wallet size={12} />
                  <span>{item.loan_id}</span>
                </div>
                <div className="flex items-center gap-1">
                  <MapPin size={12} />
                  <span>{item.area}</span>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-bold text-slate-900 dark:text-white">₹ {item.due_amount}</p>
                <p className={`text-[10px] font-bold ${item.status === "COLLECTED" ? "text-green-500" : item.status === "REFUSED" ? "text-red-500" : "text-amber-500"}`}>
                  {item.status}
                </p>
              </div>
              <ChevronRight size={20} className="text-slate-300 dark:text-slate-700" />
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Nav Placeholder */}
      <div className="fixed bottom-0 left-0 right-0 flex justify-center p-4">
        <button className="flex items-center justify-center gap-2 rounded-full bg-primary-600 px-8 py-4 text-sm font-bold text-white shadow-2xl shadow-primary-500/40 active:scale-95 transition-transform w-[90%] max-w-sm">
          Start Geo-Ping Session
        </button>
      </div>
    </div>
  );
};

export default CollectionList;
