import React, { useState, useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, RefreshCw, X } from 'lucide-react';
import { NotificationService, type SystemNotification } from '../../modules/notifications';

export const NotificationBanner: React.FC = () => {
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);

  useEffect(() => {
    const unsub = NotificationService.subscribe((list) => {
      setNotifications([...list]);
    });
    return () => {
      unsub();
    };
  }, []);

  if (notifications.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 max-w-md w-full px-4 pointer-events-none font-mono text-xs">
      {notifications.map((n) => {
        const isError = n.type === 'error';
        const isWarning = n.type === 'warning';
        const isSuccess = n.type === 'success';

        return (
          <div
            key={n.id}
            className={`pointer-events-auto p-4 rounded-2xl border backdrop-blur-xl shadow-2xl transition-all flex items-start justify-between gap-3 ${
              isError
                ? 'bg-[#150a0f]/95 border-red-500/40 text-red-200'
                : isWarning
                ? 'bg-[#161208]/95 border-amber-500/40 text-amber-200'
                : isSuccess
                ? 'bg-[#081510]/95 border-emerald-500/40 text-emerald-200'
                : 'bg-[#0a0f16]/95 border-sky-500/40 text-sky-200'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 shrink-0">
                {isError && <AlertCircle className="w-5 h-5 text-red-400" />}
                {isWarning && <AlertCircle className="w-5 h-5 text-amber-400" />}
                {isSuccess && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
                {!isError && !isWarning && !isSuccess && <Info className="w-5 h-5 text-sky-400" />}
              </div>
              <div className="space-y-1">
                <div className="font-bold tracking-wider uppercase text-white font-serif">{n.title}</div>
                <p className="text-[11px] font-sans font-light leading-relaxed opacity-90">{n.message}</p>
                {n.onRetry && (
                  <div className="pt-2">
                    <button
                      onClick={() => {
                        NotificationService.dismiss(n.id);
                        if (n.onRetry) n.onRetry();
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-mono text-[10px] font-bold uppercase transition-all flex items-center gap-1.5 shadow-sm"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Retry Action</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={() => NotificationService.dismiss(n.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
