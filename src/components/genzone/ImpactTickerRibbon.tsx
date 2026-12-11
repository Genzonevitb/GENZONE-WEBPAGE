import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Users, Calendar, Sparkles } from "lucide-react";

interface DbStat {
  id: string;
  value: string;
  label: string;
  accent: string;
  sort_order: number;
}

export function ImpactTickerRibbon() {
  const [stats, setStats] = useState<DbStat[]>([]);

  useEffect(() => {
    supabase
      .from("about_stats")
      .select("id, value, label, accent, sort_order")
      .order("sort_order", { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) setStats(data as DbStat[]);
      });
  }, []);

  const defaultStats = [
    { id: "1", value: "100+", label: "Active Members", accent: "cyan", icon: Users },
    { id: "2", value: "25+", label: "Tech Events", accent: "pink", icon: Calendar },
    { id: "3", value: "10+", label: "Annual Projects", accent: "yellow", icon: Sparkles },
  ];

  const items = stats.length > 0 ? stats.map((s, idx) => ({
    id: s.id,
    value: s.value,
    label: s.label,
    accent: s.accent || (idx === 0 ? "cyan" : idx === 1 ? "pink" : "yellow"),
    icon: idx === 0 ? Users : idx === 1 ? Calendar : Sparkles
  })) : defaultStats;

  const accentColorMap: Record<string, string> = {
    cyan: "text-cyan border-cyan/30 bg-cyan/5 shadow-[0_0_25px_rgba(0,217,255,0.15)]",
    pink: "text-pink border-pink/30 bg-pink/5 shadow-[0_0_25px_rgba(255,0,127,0.15)]",
    yellow: "text-yellow border-yellow/30 bg-yellow/5 shadow-[0_0_25px_rgba(255,230,0,0.15)]",
    green: "text-green-400 border-green-400/30 bg-green-400/5 shadow-[0_0_25px_rgba(74,222,128,0.15)]",
  };

  const textAccentMap: Record<string, string> = {
    cyan: "text-cyan",
    pink: "text-pink",
    yellow: "text-yellow",
    green: "text-green-400",
  };

  return (
    <section className="relative overflow-hidden border-y border-white/10 bg-gradient-to-r from-black/80 via-charcoal to-black/80 py-10 md:py-14">
      {/* Background ambient lighting */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-cyan/10 via-transparent to-pink/10 pointer-events-none" />

      <div className="relative mx-auto max-w-7xl px-5 md:px-16">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 md:gap-8">
          {items.map((stat, idx) => {
            const Icon = stat.icon;
            const accentClass = accentColorMap[stat.accent] || accentColorMap.cyan;
            const textClass = textAccentMap[stat.accent] || "text-cyan";

            return (
              <div
                key={stat.id || idx}
                className={`group relative flex items-center gap-4 rounded-2xl border p-5 backdrop-blur-md transition-all duration-300 hover:scale-[1.03] ${accentClass}`}
              >
                <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-black/60 shadow-inner ${textClass}`}>
                  <Icon className="h-7 w-7 transition-transform duration-300 group-hover:scale-110" />
                </div>
                <div className="min-w-0">
                  <div className={`font-display text-3xl font-black uppercase tracking-tight sm:text-4xl ${textClass}`}>
                    {stat.value}
                  </div>
                  <div className="truncate font-mono text-xs uppercase tracking-widest text-muted-foreground sm:text-sm">
                    {stat.label}
                  </div>
                </div>

                {/* Top specular reflection */}
                <div className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
