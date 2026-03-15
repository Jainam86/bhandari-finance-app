import React from "react";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "outline" | "destructive";
  size?: "sm" | "md";
  asChild?: boolean;
};

export const Button: React.FC<ButtonProps> = ({ children, asChild, ...props }) => {
  return (
    <button {...props}>
      {children}
    </button>
  );
};
