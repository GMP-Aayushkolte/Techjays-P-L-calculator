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

/** What each area means to a CXO, in one line. */
export const OUTCOME: Record<string, string> = {
  B1: "Quotes out the door faster, with fewer estimator hours",
  B3: "Proposals and documents drafted in minutes, not hours",
  B4: "Less chasing across projects and teams",
  B5: "Invoices, payables and receivables handled automatically",
  B6: "Management reports that build themselves",
  B7: "Customer emails answered and routed automatically",
  B8: "New-hire paperwork and HR admin handled automatically",
  B9: "Crews dispatched and scheduled with less back-and-forth",
  B10: "One view across every site, without manual roll-ups",
  B11: "Specs, change requests and technical documents drafted for engineers",
  B12: "IT helpdesk tickets answered and routed automatically",
  B13: "Marketing copy and content drafted in minutes",
  B14: "Contracts and compliance documents checked automatically",
  B15: "Executive reports and briefings that build themselves",
};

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
