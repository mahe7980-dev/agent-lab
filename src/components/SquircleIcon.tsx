import React from 'react';
import {
  BookOpen,
  CheckSquare,
  Code2,
  Cpu,
  Database,
  FileSpreadsheet,
  FileUser,
  GitBranch,
  LayoutList,
  ListChecks,
  MessageSquarePlus,
  MessageSquareText,
  Presentation,
  Search,
  ShieldCheck,
  Table2,
  Terminal,
  TrendingUp,
  UserCheck,
  Wrench,
  Zap,
} from 'lucide-react';
import { IconGlyph } from '../types';

interface SquircleIconProps {
  glyph: IconGlyph;
  gradient: [string, string];
  size?: 'xs' | 'sm' | 'md' | 'lg';
  avatarInitials?: string;
  className?: string;
}

const SIZE_CONFIG = {
  xs: { box: 'w-[18px] h-[18px] rounded-[5px]', icon: 11, text: 'text-[10px]' },
  sm: { box: 'w-8 h-8 rounded-[9px]', icon: 16, text: 'text-xs' },
  md: { box: 'w-12 h-12 rounded-[13px]', icon: 22, text: 'text-sm' },
  lg: { box: 'w-14 h-14 rounded-[15px]', icon: 26, text: 'text-base' },
};

function renderGlyph(glyph: IconGlyph, size: number) {
  const props = { size, strokeWidth: 2, className: 'text-white' };
  switch (glyph) {
    case 'github':
      return <GitBranch {...props} />;
    case 'database':
      return <Database {...props} />;
    case 'terminal':
      return <Terminal {...props} />;
    case 'feishu':
      return <MessageSquareText {...props} />;
    case 'book':
      return <BookOpen {...props} />;
    case 'search':
      return <Search {...props} />;
    case 'excel':
      return <FileSpreadsheet {...props} />;
    case 'presentation':
      return <Presentation {...props} />;
    case 'code':
      return <Code2 {...props} />;
    case 'table':
      return <Table2 {...props} />;
    case 'check-card':
      return <CheckSquare {...props} />;
    case 'form':
      return <LayoutList {...props} />;
    case 'cpu':
      return <Cpu {...props} />;
    case 'zap':
      return <Zap {...props} />;
    case 'shield':
      return <ShieldCheck {...props} />;
    case 'user-research':
      return <UserCheck {...props} />;
    case 'trending':
      return <TrendingUp {...props} />;
    case 'file-user':
      return <FileUser {...props} />;
    case 'ask-user':
      return <ListChecks {...props} />;
    case 'suggestions':
      return <MessageSquarePlus {...props} />;
    case 'wrench':
    default:
      return <Wrench {...props} />;
  }
}

export const SquircleIcon: React.FC<SquircleIconProps> = ({
  glyph,
  gradient,
  size = 'md',
  avatarInitials,
  className = '',
}) => {
  const cfg = SIZE_CONFIG[size];
  const isAvatar = Boolean(avatarInitials) && size === 'xs';

  return (
    <div
      className={`shrink-0 inline-flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.06] ${
        isAvatar ? 'w-[18px] h-[18px] rounded-full' : cfg.box
      } ${className}`}
      style={{
        backgroundImage: `linear-gradient(145deg, ${gradient[0]} 0%, ${gradient[1]} 100%)`,
      }}
      aria-hidden="true"
    >
      {avatarInitials ? (
        <span className={`font-semibold text-white leading-none ${cfg.text}`}>
          {avatarInitials}
        </span>
      ) : (
        renderGlyph(glyph, cfg.icon)
      )}
    </div>
  );
};
