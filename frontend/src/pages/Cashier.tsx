import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Wallet, CheckCircle2, History, IndianRupee, User, ArrowRightLeft, ShieldCheck } from "lucide-react";

interface EmployeeCash {
  id: string;
  name: string;
  emp_id: string;
  expected_amount: number;
}

const Cashier: React.FC = () => {
  const [activeTab, setActiveTab] = useState<"verify" | "pending">("verify");
  const [physicalCash, setPhysicalCash] = useState("");

  const { data: returningEmployees } = useQuery({
    queryKey: ["returning-employees"],
    queryFn: async () => [
      { id: "1", name: "Rahul Sharma", emp_id: "EMP101", expected_amount: 15450 },
      { id: "2", name: "Amit Patel", emp_id: "EMP105", expected_amount: 8200 },
      { id: "3", name: "Suresh Kumar", emp_id: "EMP109", expected_amount: 12100 },
    ] as EmployeeCash[]
  });

  return (
    <div className="flex w-full flex-col min-h-screen bg-slate-50 dark:bg-slate-950 pb-10 text-slate-900 dark:text-slate-50">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <h1 className="text-2xl font-bold">Cashier Desk</h1>
        <p className="text-sm text-slate-500">Terminal #01 • Session: Morning</p>
      </div>

      {/* Tabs */}
      <div className="flex p-1 bg-slate-200/50 dark:bg-slate-800/50 m-4 rounded-xl">
        <button
          onClick={() => setActiveTab("verify")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-bold rounded-lg transition-all ${
            activeTab === "verify" 
              ? "bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400" 
              : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          }`}
        >
          <ShieldCheck size={18} />
          Verify Cash
        </button>
        <button
          onClick={() => setActiveTab("pending")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-bold rounded-lg transition-all ${
            activeTab === "pending" 
              ? "bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400" 
              : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          }`}
        >
          <History size={18} />
          Pending Entries
        </button>
      </div>

      {activeTab === "verify" ? (
        <div className="px-4 space-y-4">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest px-1">Returning Employees</h2>
          {returningEmployees?.map((emp) => (
            <div key={emp.id} className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500">
                    <User size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white">{emp.name}</h3>
                    <p className="text-xs text-slate-500 font-mono">{emp.emp_id}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400 uppercase font-bold">Expected</p>
                  <p className="text-lg font-bold text-blue-600 dark:text-blue-400">₹ {emp.expected_amount.toLocaleString()}</p>
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <label className="text-xs font-bold text-slate-500">Actual Physical Cash</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
                    <input
                      type="number"
                      placeholder="Enter amount"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 dark:bg-slate-800 pl-8 pr-4 py-3 text-sm font-bold focus:border-blue-500 focus:outline-none dark:border-slate-700"
                    />
                  </div>
                  <button className="bg-green-600 hover:bg-green-700 text-white px-6 rounded-xl font-bold text-sm shadow-lg shadow-green-500/20 active:scale-95 transition-all">
                    Verify
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center p-12 text-center">
          <div className="h-16 w-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4 text-slate-400">
            <ArrowRightLeft size={32} />
          </div>
          <h3 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-sm">No Pending Transfers</h3>
          <p className="text-slate-500 text-sm mt-1 max-w-[200px]">All collection entries have been verified or posted.</p>
        </div>
      )}
    </div>
  );
};

export default Cashier;
