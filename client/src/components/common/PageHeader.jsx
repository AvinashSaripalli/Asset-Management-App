export default function PageHeader({ title, subtitle, actions, icon: Icon, eyebrow }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 animate-fade-in-up">
      <div className="flex items-start gap-3.5 min-w-0">
        {Icon && (
          <div className="icon-tile bg-gradient-to-br from-indigo-50 to-violet-100 border border-indigo-100 text-indigo-600 shadow-sm">
            <Icon className="text-xl" />
          </div>
        )}
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight truncate">{title}</h1>
          {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2.5">{actions}</div>}
    </div>
  );
}