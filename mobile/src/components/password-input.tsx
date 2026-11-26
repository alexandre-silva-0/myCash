import { useState, type ComponentProps } from 'react';
import { TextInput } from 'react-native-paper';

type Props = Omit<ComponentProps<typeof TextInput>, 'secureTextEntry' | 'right'>;

export function PasswordInput(props: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <TextInput
      mode="outlined"
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      secureTextEntry={!visible}
      right={
        <TextInput.Icon
          icon={visible ? 'eye-off-outline' : 'eye-outline'}
          onPress={() => setVisible((v) => !v)}
          accessibilityLabel={visible ? 'Ocultar senha' : 'Mostrar senha'}
        />
      }
    />
  );
}
