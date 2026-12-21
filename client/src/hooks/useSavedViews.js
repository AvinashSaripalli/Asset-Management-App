import { useCallback, useEffect, useState } from 'react';

const read = (key) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export default function useSavedViews(storageKey) {
  const [views, setViews] = useState(() => read(storageKey));

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(views));
  }, [storageKey, views]);

  const saveView = useCallback(
    (name, filters) => {
      const existing = views.find((v) => v.name.toLowerCase() === name.toLowerCase());
      if (existing) {
        setViews((prev) => prev.map((v) => (v.id === existing.id ? { ...v, name, filters } : v)));
        return existing.id;
      }
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setViews((prev) => [...prev, { id, name, filters }]);
      return id;
    },
    [views]
  );

  const removeView = useCallback((id) => {
    setViews((prev) => prev.filter((v) => v.id !== id));
  }, []);

  return { views, saveView, removeView };
}
