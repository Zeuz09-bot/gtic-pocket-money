'use client';

import { useState } from 'react';
import { ShieldCheck, Bell, DollarSign, Clock, Save, AlertTriangle } from 'lucide-react';

export default function BursarSettingsPage() {
  const [autoApproveLimit, setAutoApproveLimit] = useState('0');
  const [requireDualApproval, setRequireDualApproval] = useState(false);
  const [notifyOnPending, setNotifyOnPending] = useState(true);
  const [dailyLimit, setDailyLimit] = useState('50000');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    // Simulate save — would connect to a settings API
    await new Promise((r) => setTimeout(r, 800));
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <>
      {/* Settings Cards */}
      <div className="glass-panel admin-queue-card">
        <div className="admin-section-title">
          <h2>Approval Workflow</h2>
          <button
            className="admin-btn admin-btn-primary"
            onClick={handleSave}
            disabled={saving}
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : saved ? 'Saved ✓' : 'Save Changes'}</span>
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
          {/* Auto-approve threshold */}
          <div className="admin-metric-card" style={{ gap: '16px' }}>
            <div className="flex items-center gap-3">
              <div className="admin-metric-icon">
                <DollarSign className="w-[18px] h-[18px]" />
              </div>
              <div>
                <div className="text-sm font-medium text-white">Auto-approve threshold</div>
                <div className="text-xs text-[#94a3b8] mt-1">
                  Credits below this amount are automatically approved. Set to 0 to require manual approval for all.
                </div>
              </div>
            </div>
            <input
              type="number"
              value={autoApproveLimit}
              onChange={(e) => setAutoApproveLimit(e.target.value)}
              className="admin-search-box"
              placeholder="₦0.00"
              style={{ minWidth: 'unset' }}
              id="auto-approve-limit"
            />
          </div>

          {/* Daily credit limit */}
          <div className="admin-metric-card" style={{ gap: '16px' }}>
            <div className="flex items-center gap-3">
              <div className="admin-metric-icon">
                <Clock className="w-[18px] h-[18px]" />
              </div>
              <div>
                <div className="text-sm font-medium text-white">Daily credit limit per staff</div>
                <div className="text-xs text-[#94a3b8] mt-1">
                  Maximum total amount a staff member can submit in credits per day.
                </div>
              </div>
            </div>
            <input
              type="number"
              value={dailyLimit}
              onChange={(e) => setDailyLimit(e.target.value)}
              className="admin-search-box"
              placeholder="₦50,000.00"
              style={{ minWidth: 'unset' }}
              id="daily-limit"
            />
          </div>

          {/* Dual approval */}
          <div className="admin-metric-card" style={{ gap: '16px' }}>
            <div className="flex items-center gap-3">
              <div className="admin-metric-icon admin-metric-icon-red">
                <ShieldCheck className="w-[18px] h-[18px]" />
              </div>
              <div>
                <div className="text-sm font-medium text-white">Require dual approval</div>
                <div className="text-xs text-[#94a3b8] mt-1">
                  When enabled, credits above the threshold require approval from two separate managers.
                </div>
              </div>
            </div>
            <label className="flex items-center gap-3 cursor-pointer" htmlFor="dual-approval-toggle">
              <div
                className="relative w-11 h-6 rounded-full transition-colors"
                style={{ background: requireDualApproval ? 'rgba(20,83,45,0.5)' : 'rgba(255,255,255,0.1)' }}
              >
                <div
                  className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full transition-transform bg-white"
                  style={{ transform: requireDualApproval ? 'translateX(20px)' : 'translateX(0)' }}
                />
              </div>
              <input
                type="checkbox"
                id="dual-approval-toggle"
                checked={requireDualApproval}
                onChange={(e) => setRequireDualApproval(e.target.checked)}
                className="sr-only"
              />
              <span className="text-sm text-[#94a3b8]">
                {requireDualApproval ? 'Enabled' : 'Disabled'}
              </span>
            </label>
          </div>

          {/* Notifications */}
          <div className="admin-metric-card" style={{ gap: '16px' }}>
            <div className="flex items-center gap-3">
              <div className="admin-metric-icon">
                <Bell className="w-[18px] h-[18px]" />
              </div>
              <div>
                <div className="text-sm font-medium text-white">Pending notifications</div>
                <div className="text-xs text-[#94a3b8] mt-1">
                  Receive alerts when new credit requests are submitted for approval.
                </div>
              </div>
            </div>
            <label className="flex items-center gap-3 cursor-pointer" htmlFor="notify-pending-toggle">
              <div
                className="relative w-11 h-6 rounded-full transition-colors"
                style={{ background: notifyOnPending ? 'rgba(20,83,45,0.5)' : 'rgba(255,255,255,0.1)' }}
              >
                <div
                  className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full transition-transform bg-white"
                  style={{ transform: notifyOnPending ? 'translateX(20px)' : 'translateX(0)' }}
                />
              </div>
              <input
                type="checkbox"
                id="notify-pending-toggle"
                checked={notifyOnPending}
                onChange={(e) => setNotifyOnPending(e.target.checked)}
                className="sr-only"
              />
              <span className="text-sm text-[#94a3b8]">
                {notifyOnPending ? 'Enabled' : 'Disabled'}
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="glass-panel admin-queue-card" style={{ borderColor: 'rgba(127,29,29,0.3)' }}>
        <div className="admin-section-title">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-[#fee2e2]" />
            <h2 style={{ color: '#fee2e2' }}>Danger Zone</h2>
          </div>
        </div>
        <div className="admin-metric-card" style={{ borderColor: 'rgba(127,29,29,0.3)' }}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-white">Reject all pending transactions</div>
              <div className="text-xs text-[#94a3b8] mt-1">
                This will reject all currently pending credit requests. This action cannot be undone.
              </div>
            </div>
            <button className="admin-btn admin-btn-danger flex-shrink-0">
              Reject All Pending
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
