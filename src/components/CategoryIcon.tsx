"use client";

import {
  Briefcase,
  Laptop,
  TrendingUp,
  Home,
  ShoppingCart,
  Zap,
  Car,
  Coffee,
  Repeat,
  Gamepad2,
  Shirt,
  HeartPulse,
  GraduationCap,
  MoreHorizontal,
  CircleDollarSign,
  Tag,
} from "lucide-react";

const ICONS = {
  Briefcase,
  Laptop,
  TrendingUp,
  Home,
  ShoppingCart,
  Zap,
  Car,
  Coffee,
  Repeat,
  Gamepad2,
  Shirt,
  HeartPulse,
  GraduationCap,
  MoreHorizontal,
  CircleDollarSign,
  Tag,
};

export function CategoryIcon({
  name,
  className = "w-4 h-4",
}: {
  name?: string | null;
  className?: string;
}) {
  const Icon = (name && ICONS[name as keyof typeof ICONS]) || CircleDollarSign;
  return <Icon className={className} />;
}
