import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { useLanguage } from '@/contexts/LanguageContext';
import { useEnhancedNotifications } from '@/hooks/useEnhancedNotifications';
import { Task } from '@/types/task';
import { Bell, BellOff, Settings, RefreshCw, AlertTriangle, Info } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface MobileNotificationPanelProps {
  tasks: Task[];
  isTimerRunning?: boolean;
  isMusicPlaying?: boolean;
  onTimerControl?: (action: 'stop' | 'pause' | 'resume') => void;
  onMusicControl?: (action: 'stop' | 'pause' | 'play' | 'next' | 'restart') => void;
  currentTimerTitle?: string;
  currentMusicTitle?: string;
}

export const MobileNotificationPanel: React.FC<MobileNotificationPanelProps> = ({
  tasks,
  isTimerRunning = false,
  isMusicPlaying = false,
  onTimerControl,
  onMusicControl,
  currentTimerTitle = '',
  currentMusicTitle = ''
}) => {
  const { language, t } = useLanguage();
  const isArabic = language === 'ar';
  
  const {
    requestPermissions,
    sendPeriodicNotification,
    showMediaControlNotification,
    hideMediaControlNotification,
    startPeriodicNotifications,
    stopPeriodicNotifications,
    generateNotificationContent,
    getPermissionStatus
  } = useEnhancedNotifications();

  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [periodicEnabled, setPeriodicEnabled] = useState(false);
  const [mediaControlsEnabled, setMediaControlsEnabled] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<string>('default');

  React.useEffect(() => {
    checkPermissionStatus();
  }, []);

  const checkPermissionStatus = async () => {
    const status = await getPermissionStatus();
    setPermissionStatus(status);
    setNotificationsEnabled(status === 'granted');
  };

  const handleRequestPermissions = async () => {
    try {
      const granted = await requestPermissions();
      if (granted) {
        setPermissionStatus('granted');
        setNotificationsEnabled(true);
        toast.success(isArabic ? 'تم تفعيل الإشعارات بنجاح' : 'Notifications enabled successfully');
      } else {
        toast.error(isArabic ? 'فشل في تفعيل الإشعارات' : 'Failed to enable notifications');
      }
    } catch (error) {
      console.error('Error requesting permissions:', error);
      toast.error(isArabic ? 'خطأ في طلب الأذونات' : 'Error requesting permissions');
    }
  };

  const handleToggleNotifications = async (enabled: boolean) => {
    if (enabled && permissionStatus !== 'granted') {
      await handleRequestPermissions();
      return;
    }
    
    setNotificationsEnabled(enabled);
    if (!enabled) {
      setPeriodicEnabled(false);
      setMediaControlsEnabled(false);
      stopPeriodicNotifications();
      hideMediaControlNotification();
    }
  };

  const handleTogglePeriodic = (enabled: boolean) => {
    setPeriodicEnabled(enabled);
    if (enabled) {
      startPeriodicNotifications();
      toast.success(isArabic ? 'تم تفعيل الإشعارات الدورية' : 'Periodic notifications enabled');
    } else {
      stopPeriodicNotifications();
      toast.info(isArabic ? 'تم إيقاف الإشعارات الدورية' : 'Periodic notifications disabled');
    }
  };

  const handleToggleMediaControls = (enabled: boolean) => {
    setMediaControlsEnabled(enabled);
    if (enabled && (isTimerRunning || isMusicPlaying)) {
      const title = isTimerRunning ? currentTimerTitle : currentMusicTitle;
      showMediaControlNotification({
        type: isTimerRunning ? 'timer' : 'music',
        title,
        actions: []
      });
      toast.success(isArabic ? 'تم تفعيل عناصر التحكم الإعلامية' : 'Media controls enabled');
    } else {
      hideMediaControlNotification();
      toast.info(isArabic ? 'تم إيقاف عناصر التحكم الإعلامية' : 'Media controls disabled');
    }
  };

  const handleTestNotification = () => {
    if (permissionStatus !== 'granted') {
      toast.error(isArabic ? 'يرجى تفعيل الإشعارات أولاً' : 'Please enable notifications first');
      return;
    }

    sendPeriodicNotification(tasks);
    toast.success(isArabic ? 'تم إرسال إشعار تجريبي' : 'Test notification sent');
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button 
          variant="outline" 
          size="sm"
          className="flex items-center gap-2 px-3 py-2 h-9 bg-background/50 backdrop-blur-sm border-primary/20 hover:bg-primary/5"
        >
          <Bell className="h-4 w-4" />
          <span className="text-xs font-medium">
            {isArabic ? 'الإشعارات' : 'Notifications'}
          </span>
        </Button>
      </SheetTrigger>
      
      <SheetContent 
        side={isArabic ? "left" : "right"} 
        className="w-full sm:w-[400px] overflow-y-auto"
      >
        <SheetHeader className="pb-4">
          <SheetTitle className={cn("flex items-center gap-2", isArabic && "flex-row-reverse")}>
            <Bell className="h-5 w-5 text-primary" />
            {isArabic ? 'إعدادات الإشعارات' : 'Notification Settings'}
          </SheetTitle>
          <SheetDescription>
            {isArabic 
              ? 'قم بتخصيص إعدادات الإشعارات والتحكم في التنبيهات'
              : 'Customize your notification preferences and control alerts'
            }
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-6">
          {/* Permission Status */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                {permissionStatus === 'granted' ? (
                  <Bell className="h-4 w-4 text-green-500" />
                ) : (
                  <BellOff className="h-4 w-4 text-muted-foreground" />
                )}
                {isArabic ? 'حالة الأذونات' : 'Permission Status'}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="notifications-toggle">
                  {isArabic ? 'تفعيل الإشعارات' : 'Enable Notifications'}
                </Label>
                <Switch
                  id="notifications-toggle"
                  checked={notificationsEnabled}
                  onCheckedChange={handleToggleNotifications}
                />
              </div>
              
              {permissionStatus === 'denied' && (
                <div className="p-3 bg-destructive/10 rounded-lg border border-destructive/20">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-destructive mt-0.5" />
                    <div className="text-sm text-destructive">
                      {isArabic 
                        ? 'تم رفض أذونات الإشعارات. يرجى تفعيلها من إعدادات المتصفح.'
                        : 'Notification permissions were denied. Please enable them in browser settings.'
                      }
                    </div>
                  </div>
                </div>
              )}
              
              {permissionStatus === 'unsupported' && (
                <div className="p-3 bg-muted rounded-lg">
                  <div className="flex items-start gap-2">
                    <Info className="h-4 w-4 text-muted-foreground mt-0.5" />
                    <div className="text-sm text-muted-foreground">
                      {isArabic 
                        ? 'الإشعارات غير مدعومة في هذا المتصفح'
                        : 'Notifications are not supported in this browser'
                      }
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Notification Types */}
          {notificationsEnabled && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  {isArabic ? 'أنواع الإشعارات' : 'Notification Types'}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="periodic-toggle" className="font-medium">
                      {isArabic ? 'الإشعارات الدورية' : 'Periodic Notifications'}
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      {isArabic ? 'إشعارات تذكير منتظمة' : 'Regular reminder notifications'}
                    </p>
                  </div>
                  <Switch
                    id="periodic-toggle"
                    checked={periodicEnabled}
                    onCheckedChange={handleTogglePeriodic}
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="media-toggle" className="font-medium">
                      {isArabic ? 'عناصر التحكم الإعلامية' : 'Media Controls'}
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      {isArabic ? 'تحكم في المؤقت والموسيقى' : 'Control timer and music playback'}
                    </p>
                  </div>
                  <Switch
                    id="media-toggle"
                    checked={mediaControlsEnabled}
                    onCheckedChange={handleToggleMediaControls}
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {/* Actions */}
          {notificationsEnabled && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  {isArabic ? 'الإجراءات' : 'Actions'}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button 
                  onClick={handleTestNotification}
                  variant="outline" 
                  className="w-full"
                >
                  <Bell className="h-4 w-4 mr-2" />
                  {isArabic ? 'إرسال إشعار تجريبي' : 'Send Test Notification'}
                </Button>
                
                <Button 
                  onClick={checkPermissionStatus}
                  variant="ghost" 
                  className="w-full"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  {isArabic ? 'تحديث حالة الأذونات' : 'Refresh Permission Status'}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};