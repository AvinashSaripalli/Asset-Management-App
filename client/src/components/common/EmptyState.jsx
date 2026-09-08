export default function EmptyState({ icon: Icon, title, message, action, hint }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center px-6">
      {Icon && (
        <div className="relative mb-6">
          <div className="absolute -inset-3 bg-gradient-to-br from-indigo-100/70 to-violet-100/70 blur-xl rounded-full" />
          <div className="relative w-20 h-20 bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 rounded-3xl flex items-center justify-center shadow-soft">
            <Icon className="text-4xl text-slate-300" />
          </div>
        </div>
      )}
      <h3 className="text-xl font-semibold text-slate-800 mb-1.5">{title}</h3>
      {message && <p className="text-sm text-slate-500 max-w-sm mb-6 leading-relaxed">{message}</p>}
      {!message && hint && <p className="text-sm text-slate-400 max-w-sm mb-6 leading-relaxed">{hint}</p>}
      {action}
    </div>
  );
}