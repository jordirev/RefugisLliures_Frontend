import { useRef, useState } from 'react';
import { usePreventRemove } from '@react-navigation/native';
import { useAppNavigation } from '../../shell/navigation/useAppNavigation';
import { useGoBack } from '../../design-system';

export function useFormSteps(initial = 0) {
  const navigation = useAppNavigation();
  const goBack = useGoBack();
  const [step, setStep] = useState(initial);
  const [previous, setPrevious] = useState<number>();
  const leaving = useRef(false);
  const sending = useRef(false);
  const goTo = (next: number) => {
    setPrevious(step);
    setStep(next);
  };
  usePreventRemove(step > 0, ({ data }) => {
    if (leaving.current) navigation.dispatch(data.action);
    else if (!sending.current) goTo(step - 1);
  });
  const leave = () => {
    leaving.current = true;
    goBack();
  };
  return { step, previous, goTo, leave, leaving, sending };
}
