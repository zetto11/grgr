import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { User as UserType, Shield, UserPlus, Trash2, Key, Users as UsersIcon, Search, ShieldCheck, X, AlertTriangle } from 'lucide-react';
import { User } from '../types';
import { motion, AnimatePresence } from 'motion/react';

export default function AccessManagement() {
  const { token } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // --- MODAL STATES ---
  const [showProvisionModal, setShowProvisionModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState<User | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState<User | null>(null);

  // --- FORM STATES ---
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState({ username: '', password: '', role: 'operator' });

  // --- SECURITY DIRECTIVES STATE (Persisted to LocalStorage) ---
  const [directives, setDirectives] = useState([
    { id: 'remote_control', label: 'Remote Node Control', enabled: true },
    { id: 'live_inspection', label: 'Live Data Inspection', enabled: true },
    { id: 'audit_export', label: 'Audit Export Policy', enabled: false },
    { id: 'system_lockdown', label: 'System Lockdown', enabled: false }
  ]);

  useEffect(() => {
    fetchUsers();
    // Load saved directives if they exist
    const savedDirectives = localStorage.getItem('soc_security_directives');
    if (savedDirectives) setDirectives(JSON.parse(savedDirectives));
  }, [token]);

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/users', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch users:", err);
    } finally {
      setLoading(false);
    }
  };

  // --- API HANDLERS ---
  const handleProvisionUser = async () => {
    setFormError('');
    if (!formData.username || !formData.password) return setFormError('Username and Password are required.');
    
    try {
      // 👉 CHANGED BACK TO /api/users
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to provision user');
      
      setShowProvisionModal(false);
      setFormData({ username: '', password: '', role: 'operator' });
      fetchUsers();
    } catch (err: any) {
      setFormError(err.message);
    }
  };

  const handleEditUser = async () => {
    setFormError('');
    if (!showEditModal) return;
    
    try {
      const res = await fetch(`/api/users/${showEditModal.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ role: formData.role, password: formData.password || undefined }) // Only send password if changed
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to modify clearance');
      
      setShowEditModal(null);
      setFormData({ username: '', password: '', role: 'operator' });
      fetchUsers();
    } catch (err: any) {
      setFormError(err.message);
    }
  };

  const handleDeleteUser = async () => {
    setFormError('');
    if (!showDeleteModal) return;
    
    try {
      const res = await fetch(`/api/users/${showDeleteModal.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to revoke access');
      
      setShowDeleteModal(null);
      fetchUsers();
    } catch (err: any) {
      setFormError(err.message);
    }
  };

  // --- UI HANDLERS ---
  const toggleDirective = (id: string) => {
    const updated = directives.map(d => d.id === id ? { ...d, enabled: !d.enabled } : d);
    setDirectives(updated);
    localStorage.setItem('soc_security_directives', JSON.stringify(updated));
  };

  const openEditModal = (user: User) => {
    setFormData({ username: user.username, password: '', role: user.role });
    setShowEditModal(user);
  };

  // --- FILTRATION & CATEGORIZATION ---
  const filteredUsers = users.filter(u => u.username.toLowerCase().includes(searchQuery.toLowerCase()));
  
  // Group users dynamically by their clearance level
  const groupedUsers = {
    admin: filteredUsers.filter(u => u.role === 'admin'),
    operator: filteredUsers.filter(u => u.role === 'operator'),
    viewer: filteredUsers.filter(u => u.role === 'viewer' || (!['admin', 'operator'].includes(u.role)))
  };

  if (loading) return null;

  return (
    <div className="space-y-8 pb-20">
      {/* HEADER */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
           <div className="p-3 bg-blue-600 rounded-2xl shadow-lg shadow-blue-600/20">
             <Shield className="text-white" size={24} />
           </div>
           <div>
             <h2 className="text-2xl font-bold tracking-tight text-white mb-1">Credential Authority</h2>
             <p className="text-xs text-slate-500 uppercase tracking-widest font-black flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_#3b82f6]" />
                Global personnel hierarchy management Active
             </p>
           </div>
        </div>
        <button 
          onClick={() => { setFormError(''); setFormData({ username: '', password: '', role: 'operator' }); setShowProvisionModal(true); }}
          className="btn-action bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-600/20 hover:bg-blue-500 flex items-center gap-2 px-6"
        >
          <UserPlus size={16} />
          <span>Provision Node Access</span>
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* LEFT COLUMN: USER LIST */}
        <div className="lg:col-span-2">
          <div className="glass-card overflow-hidden bg-brand-bg/50 backdrop-blur-2xl">
            {/* Search Bar */}
            <div className="p-5 border-b border-white/5 flex flex-col sm:flex-row sm:items-center justify-between bg-white/[0.02] gap-4">
               <div className="flex items-center gap-3 text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">
                  <UsersIcon size={16} className="text-blue-500" />
                  <span>Authorized Personnel</span>
               </div>
               <div className="relative group w-full sm:w-auto">
                  <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-700 group-focus-within:text-blue-500 transition-colors" />
                  <input 
                    type="text" 
                    placeholder="FILTER IDENTIFIER..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="input-soc w-full sm:w-64 h-10 pl-10 pr-4 bg-transparent border-white/5 text-[10px] font-black tracking-widest uppercase" 
                  />
               </div>
            </div>
            
            <div className="divide-y divide-white/5 max-h-[600px] overflow-y-auto custom-scrollbar">
               {/* CATEGORIZED RENDER ENGINE */}
               {(Object.keys(groupedUsers) as Array<keyof typeof groupedUsers>).map(roleGroup => {
                 const group = groupedUsers[roleGroup];
                 if (group.length === 0) return null;

                 return (
                   <div key={roleGroup}>
                     {/* Category Header */}
                     <div className="px-6 py-3 bg-white/[0.01] border-b border-white/5 flex items-center gap-3">
                       <div className={`w-2 h-2 rounded-full ${roleGroup === 'admin' ? 'bg-rose-500' : roleGroup === 'operator' ? 'bg-blue-500' : 'bg-slate-500'}`} />
                       <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                         {roleGroup === 'admin' ? 'Clearance Level 5 (Command)' : roleGroup === 'operator' ? 'Clearance Level 2 (Tactical)' : 'Clearance Level 1 (Monitor)'}
                       </span>
                     </div>

                     {/* Users in Category */}
                     {group.map((user) => (
                       <motion.div 
                         layout
                         key={user.id} 
                         className="p-6 flex flex-col sm:flex-row sm:items-center justify-between hover:bg-white/[0.02] transition-all group gap-4"
                       >
                          <div className="flex items-center gap-6">
                             <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black text-lg shadow-lg transition-transform ${
                               user.role === 'admin' ? 'bg-rose-500/10 text-rose-500 shadow-rose-500/10 border border-rose-500/20' : 
                               user.role === 'operator' ? 'bg-blue-600/10 text-blue-400 shadow-blue-500/10 border border-blue-600/20' :
                               'bg-white/[0.03] text-slate-500 border border-white/5'
                             }`}>
                               {user.username[0].toUpperCase()}
                             </div>
                             <div>
                                <p className="text-sm font-black text-white uppercase tracking-tight">{user.username}</p>
                                <div className="flex flex-wrap items-center gap-4 mt-1.5">
                                   <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest border ${
                                     user.role === 'admin' ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' : 
                                     user.role === 'operator' ? 'bg-blue-600/10 text-blue-400 border-blue-600/20' :
                                     'bg-black/40 text-slate-500 border-white/5'
                                   }`}>
                                     ROLE: {user.role.toUpperCase()}
                                   </span>
                                   <span className="text-[10px] text-slate-600 font-mono font-bold tracking-widest">ID: 0x{user.id.toString(16).padStart(4, '0').toUpperCase()}</span>
                                </div>
                             </div>
                          </div>
                          
                          {/* Action Buttons */}
                          <div className="flex items-center gap-3 self-end sm:self-auto sm:opacity-0 sm:group-hover:opacity-100 transition-all sm:translate-x-4 sm:group-hover:translate-x-0">
                             <button onClick={() => openEditModal(user)} title="Modify Clearance" className="p-3 text-slate-500 hover:text-amber-500 bg-white/5 rounded-xl border border-white/10 hover:bg-amber-500/10 hover:border-amber-500/30 transition-all">
                               <Key size={16} />
                             </button>
                             <button onClick={() => { setFormError(''); setShowDeleteModal(user); }} title="Revoke Access" className="p-3 text-slate-500 hover:text-rose-500 bg-white/5 rounded-xl border border-white/10 hover:bg-rose-500/20 hover:border-rose-500/30 transition-all">
                               <Trash2 size={16} />
                             </button>
                          </div>
                       </motion.div>
                     ))}
                   </div>
                 );
               })}
               
               {filteredUsers.length === 0 && (
                 <div className="p-12 text-center">
                    <Shield size={48} className="mx-auto text-slate-700 mb-4" />
                    <p className="text-xs font-black text-slate-500 uppercase tracking-widest">No personnel found matching designation</p>
                 </div>
               )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: SECURITY DIRECTIVES */}
        <div className="space-y-8">
           <div className="glass-card p-8 border-emerald-500/20 shadow-[0_0_30px_rgba(16,185,129,0.05)]">
              <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] mb-8 flex items-center gap-3">
                <ShieldCheck className="text-emerald-500" size={16} />
                Global Security Directives
              </h3>
              <div className="space-y-6">
                 {directives.map((dir) => (
                   <div key={dir.id} onClick={() => toggleDirective(dir.id)} className="flex items-center justify-between group cursor-pointer">
                      <span className={`text-[11px] font-black uppercase tracking-widest transition-colors ${dir.enabled ? 'text-white' : 'text-slate-600 group-hover:text-slate-400'}`}>
                        {dir.label}
                      </span>
                      <div className={`w-10 h-5 rounded-full relative transition-all ${dir.enabled ? 'bg-emerald-600 shadow-[0_0_10px_rgba(16,185,129,0.4)]' : 'bg-black border border-white/10'}`}>
                         <div className={`absolute top-1 w-3 h-3 bg-white rounded-full shadow-sm transition-all ${dir.enabled ? 'left-6' : 'left-1 opacity-20'}`} />
                      </div>
                   </div>
                 ))}
              </div>
           </div>

           <div className="bg-blue-600/[0.03] border border-blue-600/10 rounded-3xl p-8 relative overflow-hidden group">
              <div className="absolute -right-6 -bottom-6 opacity-5 group-hover:scale-110 transition-transform duration-1000">
                 <Shield size={120} />
              </div>
              <h3 className="text-base font-black text-white uppercase tracking-tight mb-4 relative z-10">Clearance Notice</h3>
              <p className="text-[11px] text-slate-400 leading-relaxed font-bold uppercase tracking-widest relative z-10 italic">
                Operational status: Administrative Override active. Metadata capture protocol initialized for all hierarchy changes. Violations will trigger TRACE-9 protocol.
              </p>
              <div className="mt-8 pt-8 border-t border-blue-600/10 flex items-center gap-3 text-[10px] font-black text-blue-500 uppercase tracking-[0.2em] relative z-10">
                <ShieldCheck size={16} />
                Sector-A Root Privileges Active
              </div>
           </div>
        </div>
      </div>

      {/* --- PROVISION USER MODAL --- */}
      <AnimatePresence>
        {showProvisionModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowProvisionModal(false)} className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative w-full max-w-md glass-card bg-[#08080B] border border-blue-500/30 shadow-[0_0_40px_rgba(59,130,246,0.15)] overflow-hidden">
              <div className="p-5 border-b border-white/5 flex justify-between items-center bg-blue-500/5">
                <div className="flex items-center gap-3 text-blue-500">
                  <UserPlus size={18} />
                  <h3 className="font-bold tracking-wide uppercase text-white text-sm">Provision New Identity</h3>
                </div>
                <button onClick={() => setShowProvisionModal(false)} className="text-slate-500 hover:text-white"><X size={18} /></button>
              </div>
              <div className="p-6 space-y-4">
                {formError && <p className="text-[10px] font-mono text-rose-500 bg-rose-500/10 p-2 rounded border border-rose-500/20">{formError}</p>}
                <div>
                  <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] mb-2 block">Network Identifier (Username)</label>
                  <input type="text" value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})} className="input-soc w-full" placeholder="Enter operator alias..." />
                </div>
                <div>
                  <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] mb-2 block">Cryptographic Key (Password)</label>
                  <input type="password" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} className="input-soc w-full font-mono tracking-widest" placeholder="••••••••" />
                </div>
                <div>
                  <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] mb-2 block">Clearance Level</label>
                  <select value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})} className="w-full bg-black/50 border border-white/10 rounded-xl text-white px-4 py-3 focus:outline-none focus:border-blue-500/50 appearance-none uppercase text-xs font-bold tracking-widest">
                    <option value="viewer">Level 1 - Viewer</option>
                    <option value="operator">Level 2 - Operator</option>
                    <option value="admin">Level 5 - Command (Admin)</option>
                  </select>
                </div>
                <div className="pt-4 flex justify-end gap-3">
                  <button onClick={() => setShowProvisionModal(false)} className="btn-action">Cancel</button>
                  <button onClick={handleProvisionUser} className="btn-action bg-blue-600 text-white border-blue-500 hover:bg-blue-500">Authorize Node</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- EDIT CLEARANCE MODAL --- */}
      <AnimatePresence>
        {showEditModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowEditModal(null)} className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative w-full max-w-md glass-card bg-[#08080B] border border-amber-500/30 shadow-[0_0_40px_rgba(245,158,11,0.1)] overflow-hidden">
              <div className="p-5 border-b border-white/5 flex justify-between items-center bg-amber-500/5">
                <div className="flex items-center gap-3 text-amber-500">
                  <Key size={18} />
                  <h3 className="font-bold tracking-wide uppercase text-white text-sm">Modify Clearance Protocol</h3>
                </div>
                <button onClick={() => setShowEditModal(null)} className="text-slate-500 hover:text-white"><X size={18} /></button>
              </div>
              <div className="p-6 space-y-4">
                {formError && <p className="text-[10px] font-mono text-rose-500 bg-rose-500/10 p-2 rounded border border-rose-500/20">{formError}</p>}
                <div>
                  <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] mb-2 block">Target Entity</label>
                  <input type="text" value={formData.username} disabled className="input-soc w-full opacity-50 cursor-not-allowed" />
                </div>
                <div>
                  <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] mb-2 block">New Cryptographic Key (Leave blank to keep)</label>
                  <input type="password" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} className="input-soc w-full font-mono tracking-widest" placeholder="••••••••" />
                </div>
                <div>
                  <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] mb-2 block">Adjust Clearance Level</label>
                  <select value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})} className="w-full bg-black/50 border border-white/10 rounded-xl text-white px-4 py-3 focus:outline-none focus:border-amber-500/50 appearance-none uppercase text-xs font-bold tracking-widest">
                    <option value="viewer">Level 1 - Viewer</option>
                    <option value="operator">Level 2 - Operator</option>
                    <option value="admin">Level 5 - Command (Admin)</option>
                  </select>
                </div>
                <div className="pt-4 flex justify-end gap-3">
                  <button onClick={() => setShowEditModal(null)} className="btn-action">Abort</button>
                  <button onClick={handleEditUser} className="btn-action bg-amber-600 text-white border-amber-500 hover:bg-amber-500">Commit Changes</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- REVOKE ACCESS MODAL (DELETE) --- */}
      <AnimatePresence>
        {showDeleteModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowDeleteModal(null)} className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative w-full max-w-sm glass-card bg-[#08080B] border border-rose-500/30 shadow-[0_0_40px_rgba(244,63,94,0.15)] overflow-hidden text-center">
              <div className="p-8">
                <div className="w-16 h-16 bg-rose-500/10 border border-rose-500/20 rounded-full flex items-center justify-center mx-auto mb-6 text-rose-500">
                  <AlertTriangle size={32} />
                </div>
                <h3 className="text-lg font-black tracking-tight uppercase text-white mb-2">Revoke Authorization?</h3>
                <p className="text-xs text-slate-400 font-medium mb-6 px-4">
                  This will permanently terminate <span className="text-white font-bold">{showDeleteModal.username}'s</span> access to the core network. This action is irreversible.
                </p>
                {formError && <p className="text-[10px] font-mono text-rose-500 bg-rose-500/10 p-2 rounded border border-rose-500/20 mb-4">{formError}</p>}
                <div className="flex justify-center gap-3">
                  <button onClick={() => setShowDeleteModal(null)} className="btn-action">Cancel</button>
                  <button onClick={handleDeleteUser} className="btn-action bg-rose-600 text-white border-rose-500 hover:bg-rose-500">Purge Entity</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}