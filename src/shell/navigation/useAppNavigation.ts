import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from './types';

/** `useNavigation` amb les rutes de l'app i amb `popTo`, que evita apilar dues vegades la mateixa pantalla. */
export const useAppNavigation = () => useNavigation<NativeStackNavigationProp<RootStackParamList>>();
