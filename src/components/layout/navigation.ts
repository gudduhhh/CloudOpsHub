import {
  BarChart3,
  House,
  Radio,
  Settings,
  TriangleAlert,
  Truck,
  type LucideIcon,
} from "lucide-react";

import type { NavPath } from "@/lib/permissions";

export interface NavItem {
  label: string;
  to: NavPath;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Overview", to: "/dashboard", icon: House },
  { label: "Shipments", to: "/shipments", icon: Truck },
  { label: "Alerts", to: "/alerts", icon: TriangleAlert },
  { label: "Sensors", to: "/sensors", icon: Radio },
  { label: "Reports", to: "/reports", icon: BarChart3 },
  { label: "Settings", to: "/settings", icon: Settings },
];
