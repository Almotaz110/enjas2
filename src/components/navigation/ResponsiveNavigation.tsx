import React from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { MobileNavigation } from './MobileNavigation';
import { DesktopNavigation } from './DesktopNavigation';
import { UserStats, Task } from '@/types/task';
import { User as SupabaseUser } from '@supabase/supabase-js';

interface ResponsiveNavigationProps {
  stats?: UserStats;
  tasks?: Task[];
  onOpenTaskDrawer?: () => void;
  onOpenAchievementsDrawer?: () => void;
  onOpenSettings?: () => void;
  user?: SupabaseUser | null;
  onSignOut?: () => void;
}

export const ResponsiveNavigation: React.FC<ResponsiveNavigationProps> = (props) => {
  const isMobile = useIsMobile();

  return (
    <>
      {isMobile ? <MobileNavigation {...props} /> : <DesktopNavigation />}
    </>
  );
};