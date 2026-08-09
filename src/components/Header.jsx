'use client';

import { Users, Shield, Zap, Sparkles, Building2 } from 'lucide-react';

export default function Header({ currentContext, setContext, orgQuota }) {
  const users = [
    { id: 'usr-alice-111', name: 'Alice', role: 'owner', orgId: 'org-a-1111-1111-1111-111111111111', orgName: 'Acme AI Corp (Org A)', badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
    { id: 'usr-bob-222', name: 'Bob', role: 'editor', orgId: 'org-a-1111-1111-1111-111111111111', orgName: 'Acme AI Corp (Org A)', badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/40' },
    { id: 'usr-charlie-333', name: 'Charlie', role: 'viewer', orgId: 'org-a-1111-1111-1111-111111111111', orgName: 'Acme AI Corp (Org A)', badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40' },
    { id: 'usr-tony-444', name: 'Tony', role: 'owner', orgId: 'org-b-2222-2222-2222-222222222222', orgName: 'Stark Industries (Org B)', badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
    { id: 'usr-rhodes-666', name: 'Rhodes', role: 'viewer', orgId: 'org-b-2222-2222-2222-222222222222', orgName: 'Stark Industries (Org B)', badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40' }
  ];

  const currentUser = users.find(u => u.id === currentContext.userId) || users[0];
  const quotaPercentage = orgQuota ? Math.min(100, Math.round((orgQuota.calls_used / orgQuota.calls_allowed) * 100)) : 0;

  return (
    <header className="glass-panel sticky top-0 z-50 border-b border-white/10 px-6 py-4">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Brand & Title */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold bg-gradient-to-r from-white via-slate-200 to-indigo-200 bg-clip-text text-transparent">
                Mini n8n AI Agent Workflow Engine
              </h1>
              <span className="px-2 py-0.5 text-xs font-semibold bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 rounded-full">
                Nhost + Hasura
              </span>
            </div>
            <p className="text-xs text-slate-400">Multi-tenant agent step orchestrator with 2-layer permissions</p>
          </div>
        </div>

        {/* Right side: Quota & User Switcher */}
        <div className="flex items-center gap-4 flex-wrap">
          {/* Org Quota Bar */}
          {orgQuota && (
            <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-slate-900/80 border border-white/10 text-xs">
              <Zap className="w-4 h-4 text-amber-400 animate-pulse" />
              <div>
                <div className="flex items-center justify-between gap-2 font-medium">
                  <span className="text-slate-300">Org Calls Quota</span>
                  <span className="text-white font-bold">{orgQuota.calls_used} / {orgQuota.calls_allowed}</span>
                </div>
                <div className="w-28 h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1">
                  <div 
                    className={`h-full transition-all duration-500 rounded-full ${
                      quotaPercentage > 85 ? 'bg-rose-500' : quotaPercentage > 60 ? 'bg-amber-400' : 'bg-emerald-400'
                    }`} 
                    style={{ width: `${quotaPercentage}%` }} 
                  />
                </div>
              </div>
            </div>
          )}

          {/* User / Org Role Context Switcher */}
          <div className="flex items-center gap-2 bg-slate-900/90 border border-white/10 rounded-xl p-1.5">
            <Building2 className="w-4 h-4 text-indigo-400 ml-2" />
            <select
              value={currentContext.userId}
              onChange={(e) => {
                const selected = users.find(u => u.id === e.target.value);
                if (selected) {
                  setContext({
                    userId: selected.id,
                    orgId: selected.orgId,
                    role: selected.role,
                    orgName: selected.orgName,
                    userName: selected.name
                  });
                }
              }}
              className="bg-slate-800 text-white text-xs rounded-lg px-3 py-1.5 font-medium border border-white/10 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              {users.map(u => (
                <option key={u.id} value={u.id}>
                  {u.orgName} — {u.name} ({u.role.toUpperCase()})
                </option>
              ))}
            </select>

            <span className={`px-2 py-1 text-xs rounded-md border font-semibold uppercase tracking-wider ${currentUser.badgeColor}`}>
              {currentUser.role}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
