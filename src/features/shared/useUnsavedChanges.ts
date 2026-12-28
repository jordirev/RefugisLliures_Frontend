import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { usePreventRemove, type NavigationAction } from '@react-navigation/native';
import { useAppNavigation } from '../../shell/navigation/useAppNavigation';

export function useUnsavedChanges(changed: boolean, warning: string) {
  const navigation = useAppNavigation();
  const [exit, setExit] = useState<NavigationAction | null>(null);
  const saving = useRef(false);
  const saved = useRef(false);
  const asking = changed && exit !== null;
  usePreventRemove(changed, ({ data }) => {
    if (saved.current) navigation.dispatch(data.action);
    else if (!saving.current) setExit(data.action);
  });
  useEffect(() => {
    if (asking) AccessibilityInfo.announceForAccessibility?.(warning);
  }, [asking, warning]);
  const leave = () => {
    saved.current = true;
    if (exit) navigation.dispatch(exit);
  };
  const save = async (action: () => Promise<unknown>) => {
    saving.current = true;
    try {
      await action();
      saved.current = true;
    } finally {
      saving.current = false;
    }
  };
  return { asking, stay: () => setExit(null), leave, save };
}
