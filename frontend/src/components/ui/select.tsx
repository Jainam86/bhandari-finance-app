import React from "react";

type SelectProps = {
  value?: string;
  onValueChange?: (value: string) => void;
  children?: React.ReactNode;
};

export const Select: React.FC<SelectProps> = ({ children }) => <select>{children}</select>;
export const SelectTrigger: React.FC<React.HTMLAttributes<HTMLDivElement>> = (props) => <div {...props} />;
export const SelectValue: React.FC<{ placeholder?: string }> = () => null;
export const SelectContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = (props) => <div {...props} />;
export const SelectItem: React.FC<{ value: string; children?: React.ReactNode }> = ({ children }) => <>{children}</>;
