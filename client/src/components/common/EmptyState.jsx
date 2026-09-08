export default function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center px-6">
      {Icon && (
        <div className="w-20 h-20 bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 rounded-3xl flex items-center justify-center mb-5 shadow-sm">
          <Icon className="text-4xl text-slate-300" />
        </div>
      )}
      <h3 className="text-xl font-semibold text-slate-800 mb-1.5">{title}</h3>
      {message && <p className="text-sm text-slate-500 max-w-sm mb-6 leading-relaxed">{message}</p>}
      {action}
    </div>
  );
}
