import { createContext, useContext, useEffect, useState } from 'react';

/** Lets pages contribute a dynamic breadcrumb label (e.g. the goal title). */
const LayoutContext = createContext({ crumb: null, setCrumb: () => {} });

export function LayoutProvider({ children }) {
  const [crumb, setCrumb] = useState(null);
  return <LayoutContext.Provider value={{ crumb, setCrumb }}>{children}</LayoutContext.Provider>;
}

export function useLayout() {
  return useContext(LayoutContext);
}

export function usePageCrumb(label) {
  const { setCrumb } = useLayout();
  useEffect(() => {
    setCrumb(label ?? null);
    return () => setCrumb(null);
  }, [label, setCrumb]);
}
