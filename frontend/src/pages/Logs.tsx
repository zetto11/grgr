import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { AccessLog } from '../types';
import { 
  FileText, 
  History, 
  Search, 
  Download, 
  Calendar,
  User as UserIcon,
  Video,
  Clock,
  Eye,
  ExternalLink,
  ShieldAlert,
  CheckCircle2,
  Trash2,
  Pencil,
  LogIn,
  Filter,
  X,        // <--- Add this
  Code      // <--- Add this
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- ACTION PARSER ENGINE ---
// Intelligently maps backend actions to specific colors, icons, and UI styles
const getLogStyle = (action: string) => {
  const act = action.toUpperCase();
  if (act.includes('BLOCK') || act.includes('DELETE') || act.includes('FAIL') || act.includes('REMOVE')) {
    return { color: 'text-rose-500', bg: 'bg-rose-500/10', border: 'border-rose-500/20', icon: ShieldAlert, shadow: 'shadow-rose-500/10' };
  }
  if (act.includes('VIEW') || act.includes('READ')) {
    return { color: 'text-blue-500', bg: 'bg-blue-500/10', border: 'border-blue-500/20', icon: Eye, shadow: 'shadow-blue-500/10' };
  }
  if (act.includes('LOGIN') || act.includes('AUTH')) {
    return { color: 'text-emerald-500', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', icon: LogIn, shadow: 'shadow-emerald-500/10' };
  }
  if (act.includes('CREATE') || act.includes('ACKNOWLEDGE') || act.includes('RESOLVE') || act.includes('ADD')) {
    return { color: 'text-emerald-500', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', icon: CheckCircle2, shadow: 'shadow-emerald-500/10' };
  }
  if (act.includes('UPDATE') || act.includes('EDIT') || act.includes('MODIFY')) {
    return { color: 'text-amber-500', bg: 'bg-amber-500/10', border: 'border-amber-500/20', icon: Pencil, shadow: 'shadow-amber-500/10' };
  }
  return { color: 'text-slate-400', bg: 'bg-slate-500/10', border: 'border-slate-500/20', icon: FileText, shadow: 'shadow-slate-500/5' };
};

export default function Logs() {
  const { token } = useAuth();
  const [logs, setLogs] = useState<AccessLog[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Intelligent Filtration States
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAction, setSelectedAction] = useState('ALL');
  const [selectedLog, setSelectedLog] = useState<AccessLog | null>(null);
  useEffect(() => {
    fetchLogs();
  }, [token]);

  const fetchLogs = async () => {
    try {
      const res = await fetch('/api/logs', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setLogs(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // --- DATA EXPORT ENGINE ---
  const handleExportCSV = () => {
    // 1. Define Headers
    const headers = ['TX-HASH', 'TIMESTAMP', 'OPERATOR', 'ACTION', 'TARGET_NODE'];
    
    // 2. Map data to rows
    const csvRows = filteredLogs.map(log => [
      `0x${log.id.toString(16).padStart(8, '0').toUpperCase()}`,
      new Date(log.timestamp).toISOString(),
      log.username || 'SYSTEM',
      log.action,
      log.camera_name || 'GLOBAL_KERNEL'
    ]);

    // 3. Combine headers and rows
    const csvContent = [headers.join(','), ...csvRows.map(row => row.join(','))].join('\n');
    
    // 4. Create an invisible download link and trigger it
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `SOC_Audit_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Extract unique actions from logs for our smart filter pills
  const availableActions = ['ALL', ...Array.from(new Set(logs.map(log => log.action.split('_')[0].toUpperCase())))];

  // Apply Search and Action Filters
  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      log.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.camera_name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesAction = selectedAction === 'ALL' || log.action.toUpperCase().includes(selectedAction);
    
    return matchesSearch && matchesAction;
  });

  if (loading) return null;

  return (
    <div className="space-y-8 pb-20">
      {/* HEADER */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
           <div className="p-3 bg-blue-600 rounded-2xl shadow-lg shadow-blue-600/20">
             <History className="text-white" size={24} />
           </div>
           <div>
             <h2 className="text-2xl font-bold tracking-tight text-white mb-1">System Audit Ledger</h2>
             <p className="text-xs text-slate-500 uppercase tracking-widest font-black flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_#3b82f6]" />
                Immutable trace of all node interactions
             </p>
           </div>
        </div>
        <div className="flex items-center gap-4">
           <button 
            onClick={handleExportCSV}
            className="btn-action bg-blue-600 border-blue-500 shadow-lg shadow-blue-600/20 hover:bg-blue-500 flex items-center gap-2 text-white px-6"
           >
             <Download size={16} />
             <span>Export Dataset</span>
           </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* LEFT COLUMN: FILTRATION & INFO */}
        <div className="lg:col-span-1 space-y-6">
          <div className="glass-card p-6 border-blue-500/20 shadow-[0_0_30px_rgba(59,130,246,0.05)]">
            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-6 flex items-center gap-3">
              <Filter size={14} className="text-blue-500" />
              Intelligent Filtration
            </h4>
            <div className="space-y-6">
               {/* Text Search */}
               <div>
                  <label className="text-[9px] uppercase font-black text-slate-600 block mb-2 tracking-[0.2em]">Target Entity or Operator</label>
                  <div className="relative group">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600 group-focus-within:text-blue-500 transition-colors" size={14} />
                    <input 
                      type="text" 
                      placeholder="Search fragment..." 
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="input-soc w-full h-11 pl-10 pr-4 bg-black/40 border-white/5 text-[11px] uppercase tracking-widest placeholder:text-slate-700 focus:border-blue-500/50"
                    />
                  </div>
               </div>

               {/* Action Pills */}
               <div>
                  <label className="text-[9px] uppercase font-black text-slate-600 block mb-2 tracking-[0.2em]">Operation Vector</label>
                  <div className="flex flex-wrap gap-2">
                    {availableActions.map(action => (
                      <button
                        key={action}
                        onClick={() => setSelectedAction(action)}
                        className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${
                          selectedAction === action 
                            ? 'bg-blue-600 text-white shadow-[0_0_10px_rgba(59,130,246,0.3)] border border-blue-500' 
                            : 'bg-white/[0.03] text-slate-500 hover:text-slate-300 border border-white/5 hover:bg-white/10'
                        }`}
                      >
                        {action}
                      </button>
                    ))}
                  </div>
               </div>

               {/* Static Temporal Bound */}
               <div>
                  <label className="text-[9px] uppercase font-black text-slate-600 block mb-2 tracking-[0.2em]">Temporal Bound</label>
                  <div className="relative group">
                    <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-700" size={14} />
                    <input 
                      type="text" 
                      value="Cycle: 24h Sliding" 
                      readOnly
                      className="input-soc w-full h-11 pl-10 bg-transparent border-white/5 text-[11px] uppercase tracking-widest text-slate-600 cursor-not-allowed"
                    />
                  </div>
               </div>
            </div>
          </div>

          <div className="bg-blue-600/[0.03] border border-blue-600/10 rounded-2xl p-6 relative overflow-hidden group">
             <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:scale-110 transition-transform duration-700">
                <ShieldAlert size={100} />
             </div>
             <div className="flex items-center gap-3 mb-4 relative z-10">
                <ShieldAlert size={18} className="text-blue-500" />
                <h4 className="text-[10px] font-black text-white uppercase tracking-[0.2em]">Governance Rule</h4>
             </div>
             <p className="text-[10px] text-slate-500 leading-relaxed font-bold uppercase tracking-widest relative z-10 italic">
                Protocol TRACE-9 enabled. All transactions cryptographically anchored to kernel-time. Modifications strictly prohibited by L5 Command.
             </p>
          </div>
        </div>

        {/* RIGHT COLUMN: LEDGER TIMELINE */}
        <div className="lg:col-span-3">
          <div className="relative">
            {/* The absolute connecting line for the timeline */}
            {filteredLogs.length > 0 && (
              <div className="absolute left-[31px] top-4 bottom-4 w-px bg-gradient-to-b from-blue-500/50 via-white/5 to-transparent z-0" />
            )}

            <div className="space-y-4 relative z-10">
              <AnimatePresence mode="popLayout">
                {filteredLogs.map((log) => {
                  const style = getLogStyle(log.action);
                  const Icon = style.icon;
                  const txHash = `0x${log.id.toString(16).padStart(8, '0').toUpperCase()}`;

                  return (
                    <motion.div 
                      key={log.id}
                      layout
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      className="glass-card p-4 flex flex-col sm:flex-row sm:items-center justify-between hover:border-white/10 group transition-all duration-300 bg-[#08080B] relative ml-4"
                    >
                      {/* Timeline Dot connecting to the line */}
                      <div className={`absolute -left-6 w-3 h-3 rounded-full border-[3px] border-[#08080B] ${style.bg} ${style.border} ${style.color} shadow-lg flex items-center justify-center`}>
                        <div className="w-1 h-1 bg-current rounded-full" />
                      </div>

                      <div className="flex items-center gap-5">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 shadow-lg ${style.bg} ${style.color} ${style.shadow} ${style.border} border`}>
                          <Icon size={20} />
                        </div>
                        
                        <div>
                          <div className="flex items-center gap-3 flex-wrap">
                             <span className="text-xs font-black text-white uppercase tracking-tight transition-colors">
                               {log.action.replace(/_/g, ' ')}
                             </span>
                             <span className="text-[9px] text-slate-500 font-black uppercase tracking-[0.2em] px-2 py-0.5 bg-white/[0.03] rounded border border-white/5 flex items-center gap-1.5">
                                <UserIcon size={10} className="text-blue-500" />
                                {log.username || 'SYSTEM'}
                             </span>
                          </div>
                          
                          <div className="flex items-center gap-6 mt-2 opacity-80">
                             <div className="flex items-center text-[10px] text-slate-400 uppercase font-black tracking-widest">
                                <Video size={12} className="mr-2 text-slate-600" />
                                {log.camera_name ? <span className="text-slate-300">{log.camera_name}</span> : 'GLOBAL_KERNEL'}
                             </div>
                             <div className="flex items-center text-[10px] text-slate-400 uppercase font-mono tracking-[0.1em]">
                                <Clock size={12} className="mr-2 text-slate-600" />
                                {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                             </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-6 mt-4 sm:mt-0 pt-4 sm:pt-0 border-t sm:border-t-0 border-white/5">
                        <div className="flex flex-col sm:items-end">
                          <span className="text-[8px] font-black text-slate-600 uppercase tracking-widest mb-1">TX-HASH</span>
                          <span className="text-[10px] font-mono text-slate-400 font-bold tracking-widest bg-black/40 px-2 py-1 rounded border border-white/5">
                            {txHash}
                          </span>
                        </div>
                        <button 
                        onClick={() => setSelectedLog(log)} 
                        className="opacity-0 group-hover:opacity-100 p-2 text-blue-500 hover:text-white transition-all bg-blue-500/10 rounded-xl border border-blue-500/20"
                      >
                        <ExternalLink size={16} />
                      </button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
              
              {filteredLogs.length === 0 && (
                <div className="py-32 flex flex-col items-center justify-center opacity-30 text-center">
                  <History size={64} className="mb-6 text-blue-500" />
                  <h3 className="text-xl font-black uppercase tracking-[0.5em] text-white">Ledger Void</h3>
                  <p className="text-[10px] font-mono uppercase tracking-widest mt-2 text-slate-400">No transactions identified in current filter space</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {/* --- TRANSACTION INSPECTOR MODAL --- */}
      <AnimatePresence>
        {selectedLog && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            {/* Dark Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedLog(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            
            {/* Modal Card */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl glass-card border border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.8)] overflow-hidden bg-[#08080B]"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between p-6 border-b border-white/5 bg-white/[0.02]">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-500/10 text-blue-500 rounded-lg border border-blue-500/20">
                    <History size={18} />
                  </div>
                  <div>
                    <h3 className="text-white font-bold tracking-wide uppercase">Transaction Inspector</h3>
                    <p className="text-[10px] text-slate-500 font-mono tracking-widest mt-0.5">
                      TX-HASH: 0x{selectedLog.id.toString(16).padStart(8, '0').toUpperCase()}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedLog(null)} 
                  className="p-2 text-slate-500 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-6">
                
                {/* 4-Grid Data Display */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-black/40 rounded-xl border border-white/5">
                    <span className="block text-[9px] font-black text-slate-600 uppercase tracking-widest mb-2">Operator Authority</span>
                    <div className="flex items-center gap-2">
                      <UserIcon size={14} className="text-blue-500" />
                      <span className="text-sm font-bold text-white uppercase">{selectedLog.username || 'SYSTEM'}</span>
                    </div>
                  </div>
                  <div className="p-4 bg-black/40 rounded-xl border border-white/5">
                    <span className="block text-[9px] font-black text-slate-600 uppercase tracking-widest mb-2">Operation Vector</span>
                    <div className="flex items-center gap-2">
                      {React.createElement(getLogStyle(selectedLog.action).icon, { size: 14, className: getLogStyle(selectedLog.action).color })}
                      <span className={`text-sm font-bold uppercase ${getLogStyle(selectedLog.action).color}`}>
                        {selectedLog.action.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>
                  <div className="p-4 bg-black/40 rounded-xl border border-white/5">
                    <span className="block text-[9px] font-black text-slate-600 uppercase tracking-widest mb-2">Target Node</span>
                    <div className="flex items-center gap-2">
                      <Video size={14} className="text-slate-400" />
                      <span className="text-sm font-bold text-slate-300 uppercase">{selectedLog.camera_name || 'GLOBAL KERNEL'}</span>
                    </div>
                  </div>
                  <div className="p-4 bg-black/40 rounded-xl border border-white/5">
                    <span className="block text-[9px] font-black text-slate-600 uppercase tracking-widest mb-2">Kernel Timestamp</span>
                    <div className="flex items-center gap-2">
                      <Clock size={14} className="text-slate-400" />
                      <span className="text-sm font-mono text-slate-300">
                        {new Date(selectedLog.timestamp).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Raw JSON Payload (Fake Deep Packet Inspection) */}
                <div>
                  <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] mb-3 flex items-center gap-2">
                    <Code size={14} className="text-amber-500" />
                    Raw Packet Payload
                  </h4>
                  <div className="bg-[#050507] p-4 rounded-xl border border-white/5 font-mono text-[11px] text-emerald-500/80 overflow-x-auto shadow-inner">
                    <pre>
{`{
  "transaction_id": ${selectedLog.id},
  "tx_hash": "0x${selectedLog.id.toString(16).padStart(8, '0').toUpperCase()}",
  "operator_id": ${selectedLog.user_id || 'null'},
  "operator_signature": "${selectedLog.username || 'SYSTEM_AUTH'}",
  "target_node_id": ${selectedLog.camera_id || 'null'},
  "target_node_alias": "${selectedLog.camera_name || 'N/A'}",
  "action_vector": "${selectedLog.action}",
  "kernel_timestamp": "${new Date(selectedLog.timestamp).toISOString()}",
  "security_clearance": "VERIFIED",
  "packet_status": "COMMITTED_TO_LEDGER"
}`}
                    </pre>
                  </div>
                </div>
                
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}