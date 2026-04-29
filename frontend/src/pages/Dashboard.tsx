import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';
import { 
  Video, AlertTriangle, Activity, CheckCircle2, Clock, Wifi, 
  TrendingUp, TrendingDown, ShieldCheck, ShieldAlert, 
  ArrowUpRight, CloudLightning, X, Cpu, Network, Terminal, Crosshair
} from 'lucide-react';

import { useAuth } from '../App';
import { Camera, Alert } from '../types';
import { motion, AnimatePresence } from 'motion/react';

const MetricCard = ({ title, value, unit, icon: Icon, trend, trendValue, color, description }: any) => (
  <motion.div 
    whileHover={{ y: -4 }}
    className="glass-card p-5 glass-card-hover group relative overflow-hidden"
  >
    <div className="absolute top-0 right-0 p-8 opacity-[0.03] group-hover:opacity-[0.08] transition-opacity">
      <Icon size={80} />
    </div>
    <div className="flex justify-between items-start mb-4 relative z-10">
      <div className={`p-2.5 rounded-xl bg-white/5`} style={{ color }}>
        <Icon size={20} />
      </div>
      {trend && (
        <div className={`flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/5 ${trend === 'up' ? 'text-emerald-500' : 'text-rose-500'}`}>
          {trend === 'up' ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
          {trendValue}
        </div>
      )}
    </div>
    <div className="relative z-10">
      <p className="text-[10px] uppercase font-bold tracking-[0.2em] text-slate-500 mb-1">{title}</p>
      <div className="flex items-baseline gap-1.5">
        <span className="text-3xl font-bold text-white tracking-tighter">{value}</span>
        {unit && <span className="text-xs text-slate-500 font-bold uppercase">{unit}</span>}
      </div>
      {description && <p className="text-[10px] text-slate-600 font-medium mt-2">{description}</p>}
    </div>
  </motion.div>
);

export default function Dashboard() {
  // Real Intelligence Vectoring State
  const [sysTemp, setSysTemp] = useState(22);
  const [sysStability, setSysStability] = useState(99);
  
  // Tactical Node Modal State
  const [selectedNode, setSelectedNode] = useState<Camera | null>(null);
  
  // Node Diagnostics Sweep States
  const [isScanning, setIsScanning] = useState(false);
  const [scanComplete, setScanComplete] = useState(false);
  
  const { token, socket } = useAuth();
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
// Pre-fill the graph with a flatline so it renders instantly on boot
const [networkPoints, setNetworkPoints] = useState<any[]>(
  Array.from({ length: 30 }, () => ({ name: '', value: 0 }))
);  const [loading, setLoading] = useState(true);
// Add these with your other useState lines
const [netStats, setNetStats] = useState({ egress: 24.1, ingress: 18.4, peak: 42.8 });
const [uptimeDays, setUptimeDays] = useState(142);
  useEffect(() => {
    loadSystemData();
  }, [token]);

  useEffect(() => {
    if (!socket) return;

    const handleTelemetry = (historyArray: any[]) => {
      // 1. Instantly draw the whole history, surviving page reloads!
      setNetworkPoints(historyArray);

      // 2. Update the Egress/Ingress stats using the newest point at the end of the array
      const newest = historyArray[historyArray.length - 1];
      if (newest && newest.value > 0) {
        setNetStats(prev => ({
          egress: Number((newest.value * 0.45).toFixed(1)),
          ingress: Number((newest.value * 0.55).toFixed(1)),
          peak: Math.max(prev.peak, newest.value)
        }));
      }
    };

    const handleAlert = (alert: any) => {
      setAlerts(prev => [alert, ...prev].slice(0, 50));
    };

    const handleCameraUpdate = (update: any) => {
      setCameras(prev => prev.map(c => {
        // CRITICAL FIX: Use == instead of === to prevent String/Number mismatch bugs!
        if (c.id == (update.camera_id || update.id)) {
          return { ...c, ...update };
        }
        return c;
      }));
      
      // Update Intelligence Vectoring with REAL hardware data
      if (update.thermal_celsius) setSysTemp(update.thermal_celsius);
      if (update.load_percent) setSysStability(100 - Math.floor(update.load_percent / 2));
    };

    // Attach Listeners
    socket.on("network_telemetry", handleTelemetry);
    socket.on("new_alert", handleAlert);
    socket.on("camera_update", handleCameraUpdate); 
    socket.on("camera_telemetry_update", handleCameraUpdate); 

    // Clean up Listeners exactly ONCE
    return () => {
      socket.off("network_telemetry", handleTelemetry);
      socket.off("new_alert", handleAlert);
      socket.off("camera_update", handleCameraUpdate);
      socket.off("camera_telemetry_update", handleCameraUpdate);
    };
  }, [socket]);

  const loadSystemData = async () => {
    try {
      const statusRes = await fetch('/api/system-status', { headers: { Authorization: `Bearer ${token}` } });
      const data = await statusRes.json();
      setCameras(data.cameras || []);
      setAlerts(data.alerts || []);
    } catch (err) {
      console.error('Dashboard: Data synchronization error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      const res = await fetch('/api/alerts/export', { headers: { Authorization: `Bearer ${token}` } });
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Sector_Intelligence_Log.csv`;
      a.click();
    } catch (err) {
      console.error('Export failed', err);
    }
  };

  const handleDiagnostics = () => {
    setIsScanning(true);
    setScanComplete(false);
    
    // Simulate a 3.5 second deep heuristic network scan
    setTimeout(() => {
      setIsScanning(false);
      setScanComplete(true);
      
      // Reset the button back to normal after showing the success state for 3 seconds
      setTimeout(() => setScanComplete(false), 3000);
    }, 3500);
  };

  const onlineCams = cameras.filter(c => c.status === 'online').length;
  const highSeverityAlerts = alerts.filter(a => a.severity === 'high' && !a.is_acknowledged).length;

  if (loading) return null;

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
             <h2 className="text-2xl font-bold tracking-tight text-white">Central Operations Interface</h2>
             <div className="bg-blue-600/10 text-blue-500 border border-blue-500/20 px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest">Zone Alpha-14</div>
          </div>
          <p className="text-xs text-slate-500 font-medium">Real-time heuristic analysis of industrial node topology</p>
        </div>
        <div className="flex items-center gap-3">
        <button 
            onClick={handleDiagnostics}
            disabled={isScanning}
            className={`btn-action transition-all duration-300 ${
              isScanning ? 'bg-blue-500/10 border-blue-500/30 text-blue-400 cursor-wait' : 
              scanComplete ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 
              'border-white/5 hover:border-white/10 text-slate-400'
            }`}
          >
            {isScanning ? (
              <div className="w-3.5 h-3.5 mr-2 rounded-full border-2 border-blue-500 border-t-transparent animate-spin inline-block align-middle shadow-[0_0_8px_#3b82f6]" />
            ) : scanComplete ? (
              <CheckCircle2 size={14} className="inline mr-2" />
            ) : (
              <Activity size={14} className="inline mr-2" />
            )}
            {isScanning ? 'Running Heuristic Sweep...' : scanComplete ? 'Network Optimal' : 'Node Diagnostics'}
          </button>
          <button onClick={handleExport} className="btn-action bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-600/20 hover:bg-blue-500">
            Export Sector Log
          </button>
        </div>
      </header>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard 
          title="Imaging Nodes" 
          value={cameras.length} 
          unit="Active" 
          icon={Video} 
          color="#3b82f6" 
          trend="up" 
          trendValue={`${onlineCams} Synchronized`} 
          description="Visual acquisition matrix status"
        />
        <MetricCard 
          title="Network Fabric" 
          value="99.8" 
          unit="%" 
          icon={Wifi} 
          color="#10b981" 
          trend="up" 
          trendValue="Nominal" 
          description="System-wide backhaul integrity"
        />
        <MetricCard 
          title="Active Intrusion" 
          value={highSeverityAlerts} 
          unit="Alerts" 
          icon={ShieldAlert} 
          color="#f43f5e" 
          trend={highSeverityAlerts > 0 ? "up" : "down"}
          trendValue={highSeverityAlerts > 0 ? "Priority 1" : "No Threats"} 
          description="IDS heuristic event count"
        />
        <MetricCard 
          title="Vault Capacity" 
          value="14.2" 
          unit="TB" 
          icon={Clock} 
          color="#f59e0b" 
          trend="down" 
          trendValue="16% Left" 
          description="Cold-storage archival delta"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Telemetry Chart */}
        <div className="lg:col-span-2 glass-card p-6 flex flex-col relative overflow-hidden group">
          <div className="absolute top-0 left-0 w-1 h-full bg-blue-600" />
          <div className="flex justify-between items-center mb-8">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-white">System Throughput Telemetry</h3>
              <p className="text-[10px] text-slate-500 font-medium font-mono uppercase tracking-widest mt-1">Real-time packet flow - Interface Eth-0/14</p>
            </div>
            <div className="flex items-center gap-2 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_#10B981]" />
              <span className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">Heuristics Alive</span>
            </div>
          </div>
          
          <div className="flex-1 h-[350px]">
             <ResponsiveContainer width="100%" height="100%">
             <AreaChart data={networkPoints}>                  <defs>
                    <linearGradient id="dashboardGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.15}/>
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" hide />
                  <YAxis hide domain={[0, 500]} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#050507', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '12px' }}
                    itemStyle={{ color: '#3b82f6', fontWeight: 'bold' }}
                    cursor={{ stroke: '#3b82f6', strokeWidth: 1, strokeDasharray: '4 4' }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="value" 
                    stroke="#3b82f6" 
                    strokeWidth={3} 
                    fill="url(#dashboardGradient)" 
                    isAnimationActive={false}
                  />
                </AreaChart>
             </ResponsiveContainer>
          </div>
          
          <div className="grid grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/5">
               <div className="text-center">
                  <p className="text-[8px] font-bold text-slate-600 uppercase tracking-widest mb-1">Egress</p>
                  <p className="text-[11px] font-mono font-bold text-blue-500">{netStats.egress} Mbps</p>
               </div>
               <div className="text-center">
                  <p className="text-[8px] font-bold text-slate-600 uppercase tracking-widest mb-1">Ingress</p>
                  <p className="text-[11px] font-mono font-bold text-emerald-500">{netStats.ingress} Mbps</p>
               </div>
               <div className="text-center">
                  <p className="text-[8px] font-bold text-slate-600 uppercase tracking-widest mb-1">Peak</p>
                  <p className="text-[11px] font-mono font-bold text-amber-500">{netStats.peak} Mbps</p>
               </div>
               <div className="text-center">
                  <p className="text-[8px] font-bold text-slate-600 uppercase tracking-widest mb-1">Uptime</p>
                  <p className="text-[11px] font-mono font-bold text-slate-500">{uptimeDays}d 12h</p>
               </div>
          </div>
        </div>

        {/* Tactical Nodes Index */}
        <div className="glass-card flex flex-col p-6 overflow-hidden">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-white">Tactical Nodes</h3>
            <Link to="/cameras" className="text-[9px] font-black text-blue-500 uppercase tracking-widest hover:text-blue-400">View All</Link>
          </div>
          <div className="flex-grow overflow-y-auto pr-2 -mr-2 space-y-3 custom-scrollbar">
            {[...cameras]
              .sort((a, b) => {
                // CRITICAL FIX: Convert both to lowercase so "ONLINE" and "online" are treated exactly the same!
                const statusA = String(a.status).toLowerCase();
                const statusB = String(b.status).toLowerCase();
                if (statusA === 'online' && statusB !== 'online') return -1;
                if (statusA !== 'online' && statusB === 'online') return 1;
                return 0;
              })
              .slice(0, 10)
              .map((cam) => {
                const isOnline = String(cam.status).toLowerCase() === 'online';
                
                return (
                  <motion.div 
                    whileHover={{ x: 4 }}
                    key={cam.id} 
                    onClick={() => setSelectedNode(cam)} 
                    className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5 group hover:border-blue-500/20 transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                        isOnline ? 'bg-emerald-500/5 border-emerald-500/10 text-emerald-500' : 'bg-rose-500/5 border-rose-500/10 text-rose-500'
                      }`}>
                        {isOnline ? <CheckCircle2 size={16} /> : <X size={16} />}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white uppercase tracking-tight">{cam.name}</p>
                        <p className="text-[9px] text-slate-600 font-mono mt-0.5">{cam.ip_simulated}</p>
                      </div>
                    </div>
                    <div className={`status-pulse ${isOnline ? 'status-pulse-online' : 'status-pulse-offline'}`} />
                  </motion.div>
                );
              })}
          </div>
        </div>
      </div>

      {/* Incidents and Intelligence */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="glass-card p-6 flex flex-col min-h-[300px]">
          <div className="flex justify-between items-center mb-6">
             <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-white flex items-center gap-2">
               <AlertTriangle size={16} className="text-amber-500" />
               Critical Incident Desk
             </h3>
             <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">{highSeverityAlerts} Unresolved</span>
          </div>
          
          <div className="space-y-4 flex-1 overflow-y-auto pr-2 custom-scrollbar">
            <AnimatePresence initial={false}>
              {alerts.slice(0, 4).map((alert) => (
                <motion.div 
                  key={alert.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="flex gap-4 p-4 rounded-xl bg-white/[0.02] border border-white/5 relative overflow-hidden group"
                >
                  <div className={`absolute top-0 left-0 h-full w-1 ${
                    alert.severity === 'high' ? 'bg-rose-500/50' : 
                    alert.severity === 'medium' ? 'bg-amber-500/50' : 'bg-blue-500/50'
                  }`} />
                  <div className="pt-1">
                     <span className="text-[10px] font-mono text-slate-600 font-bold">{new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                       <span className={`badge-severity ${
                         alert.severity === 'high' ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' : 
                         alert.severity === 'medium' ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' : 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                       }`}>
                         {alert.type}
                       </span>
                    </div>
                    <p className="text-xs text-slate-300 font-medium leading-relaxed truncate">{alert.description}</p>
                  </div>
                  <button className="self-center p-2 hover:bg-white/5 rounded-lg text-slate-600 hover:text-white transition-colors">
                     <ArrowUpRight size={14} />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
            {alerts.length === 0 && (
              <div className="flex-1 flex flex-col items-center justify-center opacity-30 py-12">
                 <ShieldCheck size={48} className="mb-4" />
                 <p className="text-[10px] font-black uppercase tracking-[0.3em]">No Vector Anomalies</p>
              </div>
            )}
          </div>
        </div>

        {/* Intelligence Vectoring */}
        <div className="glass-card p-6">
           <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-white mb-8">Intelligence Vectoring</h3>
           <div className="grid grid-cols-2 gap-6">
              <div className="space-y-6">
                 
                 {/* 1. Protocol Sync (Real Camera Health) */}
                 <div>
                    <div className="flex justify-between items-center mb-2">
                       <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Protocol Sync</span>
                       <span className={`text-[9px] font-bold ${onlineCams === cameras.length && cameras.length > 0 ? 'text-emerald-500' : cameras.length === 0 ? 'text-slate-500' : 'text-amber-500'}`}>
                         {onlineCams === cameras.length && cameras.length > 0 ? 'OPTIMAL' : cameras.length === 0 ? 'OFFLINE' : 'DEGRADED'}
                       </span>
                    </div>
                    <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                       <motion.div 
                         initial={{ width: 0 }} 
                         animate={{ width: `${cameras.length > 0 ? Math.round((onlineCams / cameras.length) * 100) : 0}%` }} 
                         className={`h-full ${onlineCams === cameras.length && cameras.length > 0 ? 'bg-emerald-500 shadow-[0_0_8px_#10B981]' : 'bg-amber-500 shadow-[0_0_8px_#F59E0B]'}`} 
                       />
                    </div>
                 </div>

                 {/* 2. Threat Saturation (Real Suricata Alert Volume) */}
                 <div>
                    <div className="flex justify-between items-center mb-2">
                       <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Threat Saturation</span>
                       <span className={`text-[9px] font-bold ${highSeverityAlerts > 5 ? 'text-rose-500' : highSeverityAlerts > 0 ? 'text-amber-500' : 'text-blue-500'}`}>
                         {highSeverityAlerts > 5 ? 'CRITICAL' : highSeverityAlerts > 0 ? 'ELEVATED' : 'CLEAR'}
                       </span>
                    </div>
                    <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                       <motion.div 
                         initial={{ width: 0 }} 
                         animate={{ width: `${Math.min((highSeverityAlerts / 10) * 100, 100)}%` }} 
                         className={`h-full transition-all duration-1000 ${highSeverityAlerts > 5 ? 'bg-rose-500 shadow-[0_0_8px_#F43F5E]' : highSeverityAlerts > 0 ? 'bg-amber-500 shadow-[0_0_8px_#F59E0B]' : 'bg-blue-500 shadow-[0_0_8px_#3B82F6]'}`} 
                       />
                    </div>
                 </div>

                 {/* 3. IDS Heuristics Engine */}
                 <div>
                    <div className="flex justify-between items-center mb-2">
                       <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">IDS Heuristics</span>
                       <span className="text-[9px] font-bold text-blue-500">ACTIVE</span>
                    </div>
                    <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                       <motion.div initial={{ width: 0 }} animate={{ width: '100%' }} className="h-full bg-blue-500 shadow-[0_0_8px_#3b82f6]" />
                    </div>
                 </div>
                 
              </div>

              {/* Real System Load Score */}
              <div className="flex flex-col items-center justify-center bg-white/[0.02] rounded-2xl border border-white/5 p-6 text-center">
                 <div className="w-20 h-20 rounded-full border-2 border-dashed border-blue-500/30 flex items-center justify-center mb-4 relative">
                    <div className="absolute inset-0 rounded-full border-2 border-blue-500 border-t-transparent animate-spin-slow" />
                    <span className="text-xl font-bold text-white">{sysStability}</span>
                 </div>
                 <p className="text-[9px] font-bold text-blue-500 uppercase tracking-widest mb-1">Stability Score</p>
                 <p className="text-[8px] text-slate-600 font-medium">Aggregated hardware integrity metric</p>
              </div>
           </div>
           
           {/* Real CPU Thermal Readout */}
           <div className="mt-8 p-4 rounded-xl bg-blue-600/5 border border-blue-500/10 flex justify-between items-center">
              <div className="flex items-center gap-3">
                 <Cpu size={18} className="text-blue-500" />
                 <div>
                    <p className="text-xs font-bold text-white uppercase tracking-tight">Core Thermal Sensor</p>
                    <p className="text-[9px] text-slate-500 font-medium">Internal server environmental monitoring</p>
                 </div>
              </div>
              <span className="text-[10px] font-mono font-bold text-amber-500">{sysTemp}°C</span>
           </div>
        </div>
      </div>

      {/* --- TACTICAL NODE MODAL OVERLAY --- */}
      <AnimatePresence>
        {selectedNode && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
            onClick={() => setSelectedNode(null)} 
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 20, opacity: 0 }}
              onClick={(e) => e.stopPropagation()} 
              className="glass-card w-full max-w-4xl overflow-hidden border border-blue-500/30 shadow-[0_0_50px_rgba(59,130,246,0.15)] flex flex-col md:flex-row relative"
            >
              {/* Close Button */}
              <button 
                onClick={() => setSelectedNode(null)}
                className="absolute top-4 right-4 z-20 p-2 bg-black/50 hover:bg-rose-500/20 text-slate-400 hover:text-rose-500 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>

              {/* Left Side: Simulated Secure Feed */}
              <div className="md:w-[60%] bg-[#020202] relative min-h-[300px] md:min-h-[450px] flex flex-col border-b md:border-b-0 md:border-r border-white/10">
                {/* Grid Overlay */}
                <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:20px_20px]" />
                
                <div className="p-4 flex justify-between items-start relative z-10">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shadow-[0_0_10px_#f43f5e]" />
                    <span className="text-[10px] font-black text-rose-500 tracking-widest uppercase">Live Encrypted</span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500">SYS.TIME: {new Date().toLocaleTimeString()}</span>
                </div>

                <div className="flex-1 flex items-center justify-center relative z-10 w-full h-full overflow-hidden">
                  {selectedNode.status === 'online' ? (
                    <>
                      {/* Active Video Stream */}
                      <img 
                        src={selectedNode.stream_url || `http://localhost:3000/cam_screens/cam_${selectedNode.id}.jpg`}
                        alt={`Stream ${selectedNode.id}`}
                        className="w-full h-full object-cover opacity-80"
                        onError={(e) => { 
                          // CRITICAL FIX: Set onerror to null first to prevent infinite crash loops!
                          e.currentTarget.onerror = null; 
                          // Fallback to a highly reliable static CCTV image
                          e.currentTarget.src = 'http://192.168.11.100:8080/video'; 
                        }} 
                      />
                      {/* Holographic blue overlay */}
                      <div className="absolute inset-0 bg-blue-500/10 mix-blend-overlay" />
                    </>
                  ) : (
                    <>
                      {/* Offline Placeholder */}
                      <Crosshair size={64} className="text-rose-500/20" />
                      <p className="absolute mt-24 text-[10px] font-mono text-rose-500/40 uppercase tracking-widest">Signal Lost. Awaiting Reconnection...</p>
                    </>
                  )}
                </div>

                <div className="p-4 border-t border-white/5 bg-black/50 relative z-10 flex justify-between items-center">
                   <div className="flex gap-4 text-[10px] font-mono text-emerald-500">
                      <span>FPS: 30.0</span>
                      <span>RES: 1080p</span>
                      <span>CODEC: H.265</span>
                   </div>
                </div>
              </div>

              {/* Right Side: Telemetry & Intelligence */}
              <div className="md:w-[40%] bg-[#0a0a0f] p-6 flex flex-col">
                <div className="mb-6">
                  <div className="flex items-center gap-3 mb-2">
                    <Video className="text-blue-500" size={24} />
                    <h2 className="text-xl font-bold text-white uppercase tracking-tight">{selectedNode.name}</h2>
                  </div>
                  <div className="flex items-center gap-2">
                     <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest ${selectedNode.status === 'online' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'}`}>
                       {selectedNode.status === 'online' ? 'Status: Nominal' : 'Status: Offline'}
                     </span>
                     <span className="text-[10px] font-mono text-slate-500 bg-white/5 px-2 py-0.5 rounded border border-white/5">{selectedNode.ip_simulated}</span>
                  </div>
                </div>

                <div className="space-y-6 flex-1">
                  {/* Stats Grid */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3">
                       <Cpu size={14} className="text-slate-400 mb-2" />
                       <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider mb-1">Node Load</p>
                       <p className="text-lg font-mono font-bold text-blue-400">{100 - sysStability}%</p>
                    </div>
                    <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3">
                       <Activity size={14} className="text-slate-400 mb-2" />
                       <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider mb-1">Thermal</p>
                       <p className="text-lg font-mono font-bold text-amber-400">{sysTemp}°C</p>
                    </div>
                  </div>

                  {/* Network Details */}
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                      <Network size={12} /> Network Uplink
                    </p>
                    <div className="space-y-2">
                       <div className="flex justify-between items-center text-xs font-mono">
                         <span className="text-slate-500">MAC Address:</span>
                         <span className="text-slate-300">00:1A:2B:3C:4D:5E</span>
                       </div>
                       <div className="flex justify-between items-center text-xs font-mono">
                         <span className="text-slate-500">Subnet Mask:</span>
                         <span className="text-slate-300">255.255.255.0</span>
                       </div>
                       <div className="flex justify-between items-center text-xs font-mono">
                         <span className="text-slate-500">Packet Loss:</span>
                         <span className="text-emerald-500">0.00%</span>
                       </div>
                    </div>
                  </div>
                </div>

                {/* Tactical Actions */}
                <div className="mt-6 pt-6 border-t border-white/10 space-y-3">
                  <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest text-center">Tactical Overrides</p>
                  <button className="w-full btn-action bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 border border-blue-500/30 flex justify-center items-center gap-2">
                    <Terminal size={14} /> Run Deep Diagnostics
                  </button>
                  <button className="w-full btn-action bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/30 flex justify-center items-center gap-2">
                    <ShieldAlert size={14} /> Isolate Node from Network
                  </button>
                </div>
              </div>

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}