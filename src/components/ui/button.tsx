import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "accent";
  size?: "sm" | "md" | "lg" | "icon";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary:
        "bg-action text-action-fg hover:opacity-90 border border-transparent shadow-xs",
      secondary:
        "bg-elevated text-fg hover:bg-line border border-transparent",
      outline:
        "bg-surface text-fg border border-line-strong hover:bg-subtle",
      ghost:
        "bg-transparent text-fg-secondary hover:text-fg hover:bg-subtle border border-transparent",
      danger:
        "bg-danger text-white hover:opacity-90 border border-transparent",
      accent:
        "bg-accent text-accent-fg hover:bg-accent-hover border border-transparent shadow-xs",
    };

    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "h-8 px-3.5 text-xs rounded-full gap-1.5",
      md: "h-10 px-4.5 text-sm rounded-full gap-2",
      lg: "h-12 px-7 text-[15px] rounded-full gap-2 font-medium tracking-[-0.01em]",
      icon: "h-9 w-9 rounded-full justify-center p-0",
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-all duration-200 active:scale-[0.98] cursor-pointer disabled:pointer-events-none disabled:opacity-45 whitespace-nowrap select-none",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
