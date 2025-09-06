import React from 'react';
import { LayoutDashboard, Calendar, BookOpen, Timer, Music, Gift, ListTodo, Award, Settings, User, LogOut } from 'lucide-react';
import { useNavigation, TabValue } from './NavigationContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { MobileNotificationPanel } from '@/components/ui/mobile-notification-panel';
import { UserStats } from '@/types/task';
import { User as SupabaseUser } from '@supabase/supabase-js';
import { Task } from '@/types/task';

interface NavigationItem {
  id: TabValue;
  icon: React.ComponentType<{ className?: string }>;
  label: { ar: string; en: string };
}

const navigationItems: NavigationItem[] = [
  {
    id: 'dashboard',
    icon: LayoutDashboard,
    label: { ar: 'الرئيسية', en: 'Home' }
  },
  {
    id: 'tasks',
    icon: ListTodo,
    label: { ar: 'المهام', en: 'Tasks' }
  },
  {
    id: 'calendar',
    icon: Calendar,
    label: { ar: 'التقويم', en: 'Calendar' }
  },
  {
    id: 'study',
    icon: BookOpen,
    label: { ar: 'المواد', en: 'Study' }
  },
  {
    id: 'pomodoro',
    icon: Timer,
    label: { ar: 'المؤقت', en: 'Timer' }
  }
];

const secondaryItems: NavigationItem[] = [
  {
    id: 'rewards',
    icon: Gift,
    label: { ar: 'المكافآت', en: 'Rewards' }
  },
  {
    id: 'music',
    icon: Music,
    label: { ar: 'الموسيقى', en: 'Music' }
  }
];

interface MobileNavigationProps {
  stats?: UserStats;
  tasks?: Task[];
  onOpenTaskDrawer?: () => void;
  onOpenAchievementsDrawer?: () => void;
  onOpenSettings?: () => void;
  user?: SupabaseUser | null;
  onSignOut?: () => void;
}

export const MobileNavigation: React.FC<MobileNavigationProps> = ({
  stats,
  tasks = [],
  onOpenTaskDrawer,
  onOpenAchievementsDrawer,
  onOpenSettings,
  user,
  onSignOut
}) => {
  const { activeTab, setActiveTab } = useNavigation();
  const { language, t } = useLanguage();

  const NavButton = ({ item }: { item: NavigationItem }) => {
    const IconComponent = item.icon;
    const isActive = activeTab === item.id;

    return (
      <button
        onClick={() => setActiveTab(item.id)}
        className={cn(
          "flex flex-col items-center justify-center py-2 px-1 rounded-lg transition-all duration-200 min-w-0",
          isActive
            ? "text-primary bg-primary/10"
            : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
        )}
      >
        <IconComponent className={cn("h-5 w-5 mb-1", isActive && "scale-110")} />
        <span className="text-xs font-medium truncate max-w-full">
          {language === 'ar' ? item.label.ar : item.label.en}
        </span>
      </button>
    );
  };

  return (
    <>
      {/* Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-sm border-t border-border z-50">
        <div className="grid grid-cols-5 gap-1 px-2 py-2 pb-6 sm:pb-2">
          {navigationItems.map((item) => (
            <NavButton key={item.id} item={item} />
          ))}
        </div>
        
        {/* Settings Button - Always Visible */}
        {onOpenSettings && (
          <div className="absolute -top-14 right-2">
            <Button 
              variant="default" 
              size="sm" 
              onClick={onOpenSettings}
              className="flex items-center gap-2 px-4 py-2 h-10 bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg rounded-full border-2 border-background/50 backdrop-blur-sm"
              title={t('settings') as string}
            >
              <Settings className="h-4 w-4" />
              <span className="text-sm font-medium">
                {language === 'ar' ? 'الإعدادات' : 'Settings'}
              </span>
            </Button>
          </div>
        )}
      </div>

      {/* Top Header with User Info and Action Buttons */}
      <div className="fixed top-0 left-0 right-0 bg-background/95 backdrop-blur-sm border-b border-border z-40">
        {/* Primary Row - User Info and Important Actions */}
        <div className="flex justify-between items-center px-3 py-2 pt-6 sm:pt-3">
          {/* User Info - Compact */}
          <div className="flex items-center gap-1 min-w-0 flex-shrink-0">
            {user && (
              <div className="flex items-center gap-1 bg-muted/50 px-2 py-1 rounded-md">
                <User className="h-3 w-3 text-primary flex-shrink-0" />
                <span className="text-xs text-muted-foreground max-w-16 truncate">
                  {user.email?.split('@')[0]}
                </span>
              </div>
            )}
            {stats && (
              <div className="flex items-center gap-1 bg-muted/50 px-2 py-1 rounded-md">
                <span className="text-xs text-muted-foreground">L{stats.level}</span>
              </div>
            )}
          </div>

          {/* Center - Essential Action Buttons */}
          <div className="flex items-center gap-1 flex-1 justify-center max-w-xs">
            {onOpenAchievementsDrawer && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={onOpenAchievementsDrawer}
                className="flex items-center gap-1 px-3 py-2 h-9 bg-gradient-to-r from-emerald-50/90 to-teal-50/90 border-2 border-emerald-200/70 text-emerald-700 hover:from-emerald-100/90 hover:to-teal-100/90 hover:border-emerald-300/80 shadow-sm font-semibold min-w-0 flex-shrink"
                title={t('achievements') as string}
              >
                <Award className="h-4 w-4 flex-shrink-0" />
                <span className="text-sm font-bold truncate">
                  {language === 'ar' ? 'إنجازات' : 'Awards'}
                </span>
              </Button>
            )}
            
            <MobileNotificationPanel tasks={tasks} />
          </div>

          {/* Right - Sign Out */}
          <div className="flex items-center gap-1 flex-shrink-0">
            {user && onSignOut && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={onSignOut}
                className="flex items-center gap-1 px-2 py-2 h-9 bg-red-50/90 border-2 border-red-200/70 text-red-700 hover:bg-red-100/90 hover:border-red-300/80 shadow-sm font-semibold"
                title={t('signOut') as string}
              >
                <LogOut className="h-4 w-4" />
                <span className="text-sm font-bold hidden xs:inline">
                  {language === 'ar' ? 'خروج' : 'Exit'}
                </span>
              </Button>
            )}
          </div>
        </div>

        {/* Secondary Row - Navigation & Rewards */}
        <div className="flex justify-center items-center px-3 pb-2 gap-2">
          {secondaryItems.map((item) => {
            const IconComponent = item.icon;
            const isActive = activeTab === item.id;
            const isRewards = item.id === 'rewards';
            
            return (
              <Button
                key={item.id}
                variant={isActive ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveTab(item.id)}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 h-10 transition-all duration-200 font-bold shadow-lg flex-1 max-w-40",
                  isRewards 
                    ? "bg-gradient-to-r from-amber-100/90 to-orange-100/90 border-2 border-amber-300/70 text-amber-800 hover:from-amber-200/90 hover:to-orange-200/90 hover:border-amber-400/80" 
                    : "bg-blue-50/90 border-2 border-blue-200/70 text-blue-800 hover:bg-blue-100/90 hover:border-blue-300/80",
                  isActive && "scale-105 shadow-xl ring-2 ring-primary/20"
                )}
              >
                <IconComponent className={cn("h-5 w-5 flex-shrink-0", isActive && "scale-110")} />
                <span className="text-sm font-bold truncate">
                  {language === 'ar' ? item.label.ar : item.label.en}
                </span>
              </Button>
            );
          })}
        </div>

        {/* XP Progress Bar */}
        {stats && (
          <div className="px-4 pb-2">
            <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-secondary via-secondary to-secondary bg-[length:200%_100%] animate-shimmer transition-all duration-500"
                style={{
                  width: `${(stats.experience / stats.experienceToNextLevel) * 100}%`
                }} 
              />
            </div>
            <div className="flex justify-between items-center mt-1">
              <span className="text-xs text-muted-foreground">
                {stats.experience}/{stats.experienceToNextLevel} {t('experience') as string}
              </span>
              <span className="text-xs text-muted-foreground">
                {t('dailyStreak') as string}: {stats.streak} 🔥
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Content spacer */}
      <div className="h-28 w-full" /> {/* Top spacer - adjusted for new header layout */}
      <div className="h-20 w-full" /> {/* Bottom spacer - will be placed at the end of content */}
    </>
  );
};