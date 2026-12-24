import { Pressable } from "react-native";

interface ButtonProps {
  onPress?: () => void;
  className?: string;
  disabled?: boolean;
  children: React.ReactNode;
}

const Button = ({ onPress, className, disabled, children }: ButtonProps) => {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ disabled }}
      className={`h-[52px] w-full flex-row items-center justify-center gap-[10px] rounded-xl border px-5 active:opacity-80 active:scale-[0.99] dark:border-slate-700 dark:bg-slate-900 ${disabled ? "opacity-50" : ""} ${className ?? "border-slate-200 bg-white"}`}
    >
      {children}
    </Pressable>
  );
};

export default Button;
