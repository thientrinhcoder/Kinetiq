"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { IconButton } from "@/components/ui/icon-button";
import { TextField, type TextFieldProps } from "@/components/ui/text-field";

export type PasswordFieldProps = Omit<TextFieldProps, "type" | "suffix"> & {
  /** Điều khiển hiện/ẩn từ ngoài (ví dụ hiện ngay mật khẩu vừa sinh). Bỏ trống thì ô tự giữ trạng thái. */
  visible?: boolean;
  onVisibleChange?: (visible: boolean) => void;
};

/**
 * Ô mật khẩu có nút hiện/ẩn 44×44 ở cuối ô. Nút là `IconButton` có `aria-pressed`, tên đọc đổi
 * giữa "Hiện mật khẩu" và "Ẩn mật khẩu". Tắt sửa chính tả và viết hoa đầu câu của iOS.
 */
export function PasswordField({ disabled, visible: visibleProp, onVisibleChange, ...props }: PasswordFieldProps) {
  const [visibleState, setVisibleState] = useState(false);
  const visible = visibleProp ?? visibleState;
  return (
    <TextField
      type={visible ? "text" : "password"}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      disabled={disabled}
      suffix={
        <IconButton
          label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          aria-pressed={visible}
          icon={visible ? <EyeOff /> : <Eye />}
          disabled={disabled}
          // Chạm nút không lấy focus khỏi ô, để bàn phím iOS không đóng giữa lúc gõ.
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => {
            setVisibleState(!visible);
            onVisibleChange?.(!visible);
          }}
          className="-mr-2.5"
        />
      }
      {...props}
    />
  );
}
