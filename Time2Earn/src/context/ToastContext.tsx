import React, { useCallback } from 'react';
import { ToastContext, type ToastItem } from './toastContextDef';

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const removeToast = useCallback((_id: string) => {
    void _id;
  }, []);

  const showToast = useCallback(
    (_message: string, _type: ToastItem['type'] = 'info', _duration: number = 3500) => {
      void _message;
      void _type;
      void _duration;
    },
    []
  );

  return (
    <ToastContext.Provider value={{ showToast, removeToast }}>
      {children}
    </ToastContext.Provider>
  );
};
