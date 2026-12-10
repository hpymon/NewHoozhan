import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/utils";
interface ButtonProps extends ComponentProps<"button"> { variant?: "primary" | "secondary" | "ghost"; size?: "default" | "sm" }
export function Button({ className, variant = "secondary", size = "default", type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn("btn", variant, size === "sm" && "sm", className)} {...props} />;
}
