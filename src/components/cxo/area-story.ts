import {
  BarChart3,
  Briefcase,
  Calculator,
  Cog,
  DollarSign,
  FileText,
  Headphones,
  Map as MapIcon,
  Megaphone,
  Monitor,
  Scale,
  Truck,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";

// How each area of the calculator is shown to a CXO, by area id.

export const AREA_ICON: Record<string, LucideIcon> = {
  B1: Calculator,
  B3: FileText,
  B4: Users,
  B5: DollarSign,
  B6: BarChart3,
  B7: Headphones,
  B8: UserPlus,
  B9: Truck,
  B10: MapIcon,
  B11: Cog,
  B12: Monitor,
  B13: Megaphone,
  B14: Scale,
  B15: Briefcase,
};
