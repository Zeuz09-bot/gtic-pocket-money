import * as React from "react"
import { cn } from "@/lib/utils"

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'active' | 'graduated' | 'archived' | 'out_of_stock' | 'low_stock' | 'completed' | 'processed' | 'default';
}

const badgeVariants = {
  active: 'bg-[#38A169]/10 text-[#38A169] border border-[#38A169]/20',
  completed: 'bg-[#38A169]/10 text-[#38A169] border border-[#38A169]/20',
  graduated: 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
  archived: 'bg-[#2D3748] text-[#A0AEC0] border border-[#4A5568]',
  out_of_stock: 'bg-red-500/10 text-red-400 border border-red-500/20',
  low_stock: 'bg-yellow-500/10 text-yellow-500 border border-yellow-500/20',
  processed: 'bg-yellow-500/10 text-yellow-500 border border-yellow-500/20',
  default: 'bg-[#1F2937] text-white border border-[#2D3748]',
};

export function Badge({ className, variant = 'default', children, ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#C0392B] focus:ring-offset-2",
        badgeVariants[variant],
        className
      )}
      {...props}
    >
      {/* Optional dot indicator for some statuses based on mockups */}
      {['active', 'completed'].includes(variant) && (
        <span className="w-1.5 h-1.5 rounded-full bg-[#38A169] mr-1.5" />
      )}
      {['out_of_stock'].includes(variant) && (
        <span className="w-1.5 h-1.5 rounded-full bg-red-500 mr-1.5" />
      )}
      {['low_stock', 'processed'].includes(variant) && (
        <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 mr-1.5" />
      )}
      {children}
    </div>
  )
}
