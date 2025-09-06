import { useState, useEffect, useCallback } from 'react'
import { useAuth } from './useAuth'
import { useDeviceManager } from './useDeviceManager'
import { toast } from 'sonner'
import { Task, Achievement, CustomReward, UserStats } from '@/types/task'
import { supabase } from '@/integrations/supabase/client'

export interface SyncStatus {
  isOnline: boolean
  isSyncing: boolean
  lastSyncTime: Date | null
  syncProgress: number
  hasChanges: boolean
  conflictCount: number
}

export interface ConflictResolution {
  strategy: 'local_wins' | 'remote_wins' | 'manual' | 'merged'
  manualData?: any
  mergeData?: any
}

export const useSyncManager = () => {
  const { user } = useAuth()
  const { getCurrentDevice } = useDeviceManager()
  
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    isOnline: navigator.onLine,
    isSyncing: false,
    lastSyncTime: null,
    syncProgress: 0,
    hasChanges: false,
    conflictCount: 0
  })

  // Sync all data with Supabase
  const syncAllData = async () => {
    if (!user) {
      console.log('No user authenticated for sync')
      return
    }

    setSyncStatus(prev => ({ ...prev, isSyncing: true, syncProgress: 0 }))
    
    try {
      // Load data from localStorage for migration
      const localTasks = JSON.parse(localStorage.getItem('tasks') || '[]')
      const localStats = JSON.parse(localStorage.getItem('userStats') || JSON.stringify({
        level: 1,
        experience: 0,
        experienceToNextLevel: 100,
        totalTasksCompleted: 0,
        streak: 0
      }))
      const localAchievements = JSON.parse(localStorage.getItem('achievements') || '[]')
      const localRewards = JSON.parse(localStorage.getItem('customRewards') || '[]')

      setSyncStatus(prev => ({ ...prev, syncProgress: 25 }))

      // Sync tasks
      if (localTasks.length > 0) {
        const tasksToSync = localTasks.map((task: Task) => ({
          id: task.id,
          user_id: user.id,
          title: task.title,
          description: task.description,
          difficulty: task.difficulty,
          priority: task.priority,
          completed: task.completed,
          deadline: task.deadline ? new Date(task.deadline).toISOString() : null,
          points: task.points,
          category: task.category,
          estimated_time: task.estimatedTime,
          is_recurring: task.isRecurring,
          recurring_type: task.recurringType,
          created_at: new Date(task.createdAt).toISOString(),
          completed_at: task.completedAt ? new Date(task.completedAt).toISOString() : null,
          pomodoro_sessions: task.pomodoroSessions || 0
        }))

        await supabase.from('tasks').upsert(tasksToSync, { onConflict: 'id' })
      }

      setSyncStatus(prev => ({ ...prev, syncProgress: 50 }))

      // Sync user stats
      if (localStats) {
        const statsToSync = {
          user_id: user.id,
          level: localStats.level,
          experience: localStats.experience,
          experience_to_next_level: localStats.experienceToNextLevel,
          total_tasks_completed: localStats.totalTasksCompleted,
          streak: localStats.streak
        }

        await supabase.from('user_stats').upsert(statsToSync, { onConflict: 'user_id' })
      }

      setSyncStatus(prev => ({ ...prev, syncProgress: 75 }))

      // Sync achievements
      if (localAchievements.length > 0) {
        const achievementsToSync = localAchievements.map((achievement: Achievement) => ({
          id: achievement.id,
          user_id: user.id,
          title: achievement.title,
          description: achievement.description,
          icon: achievement.icon,
          requirement: achievement.requirement,
          current_progress: achievement.currentProgress,
          unlocked: achievement.unlocked
        }))

        await supabase.from('achievements').upsert(achievementsToSync, { onConflict: 'id' })
      }

      // Sync custom rewards
      if (localRewards.length > 0) {
        const rewardsToSync = localRewards.map((reward: CustomReward) => ({
          id: reward.id,
          user_id: user.id,
          title: reward.title,
          description: reward.description,
          icon: reward.icon,
          points_required: reward.pointsRequired,
          is_claimable: reward.isClaimable,
          is_claimed: reward.isClaimed,
          created_at: new Date(reward.createdAt).toISOString(),
          claimed_at: reward.claimedAt ? new Date(reward.claimedAt).toISOString() : null
        }))

        await supabase.from('custom_rewards').upsert(rewardsToSync, { onConflict: 'id' })
      }

      setSyncStatus(prev => ({ 
        ...prev, 
        syncProgress: 100, 
        lastSyncTime: new Date(),
        isSyncing: false 
      }))

      toast.success('تم مزامنة البيانات بنجاح!')
    } catch (error) {
      console.error('Sync error:', error)
      setSyncStatus(prev => ({ ...prev, isSyncing: false }))
      toast.error('فشلت المزامنة - ' + (error as Error).message)
    }
  }

  const syncTasks = async () => {
    if (!user) return

    try {
      const { data: remoteTasks } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', user.id)

      if (remoteTasks) {
        const transformedTasks = remoteTasks.map(task => ({
          id: task.id,
          title: task.title,
          description: task.description,
          difficulty: task.difficulty as 'easy' | 'medium' | 'hard',
          priority: task.priority as 'urgent' | 'normal' | 'low',
          completed: task.completed,
          deadline: task.deadline ? new Date(task.deadline) : undefined,
          points: task.points,
          category: task.category as 'daily' | 'weekly' | 'monthly' | 'personal' | 'study' | 'custom',
          estimatedTime: task.estimated_time,
          isRecurring: task.is_recurring,
          recurringType: task.recurring_type as 'daily' | 'weekly' | 'monthly',
          createdAt: new Date(task.created_at),
          completedAt: task.completed_at ? new Date(task.completed_at) : undefined,
          pomodoroSessions: task.pomodoro_sessions
        }))

        localStorage.setItem('tasks', JSON.stringify(transformedTasks))
        
        // Trigger update event
        window.dispatchEvent(new CustomEvent('tasksUpdated'))
      }
    } catch (error) {
      console.error('Task sync error:', error)
    }
  }

  const forceSyncAll = async () => {
    await syncAllData()
    await syncTasks()
    
    // Sync other data types
    if (user) {
      try {
        // Sync user stats
        const { data: remoteStats } = await supabase
          .from('user_stats')
          .select('*')
          .eq('user_id', user.id)
          .single()

        if (remoteStats) {
          const transformedStats = {
            level: remoteStats.level,
            experience: remoteStats.experience,
            experienceToNextLevel: remoteStats.experience_to_next_level,
            totalTasksCompleted: remoteStats.total_tasks_completed,
            streak: remoteStats.streak
          }
          localStorage.setItem('userStats', JSON.stringify(transformedStats))
        }

        // Sync achievements
        const { data: remoteAchievements } = await supabase
          .from('achievements')
          .select('*')
          .eq('user_id', user.id)

        if (remoteAchievements) {
          const transformedAchievements = remoteAchievements.map(achievement => ({
            id: achievement.id,
            title: achievement.title,
            description: achievement.description,
            icon: achievement.icon,
            requirement: achievement.requirement,
            currentProgress: achievement.current_progress,
            unlocked: achievement.unlocked
          }))
          localStorage.setItem('achievements', JSON.stringify(transformedAchievements))
        }

        // Sync custom rewards
        const { data: remoteRewards } = await supabase
          .from('custom_rewards')
          .select('*')
          .eq('user_id', user.id)

        if (remoteRewards) {
          const transformedRewards = remoteRewards.map(reward => ({
            id: reward.id,
            title: reward.title,
            description: reward.description,
            icon: reward.icon,
            pointsRequired: reward.points_required,
            isClaimable: reward.is_claimable,
            isClaimed: reward.is_claimed,
            createdAt: new Date(reward.created_at),
            claimedAt: reward.claimed_at ? new Date(reward.claimed_at) : undefined
          }))
          localStorage.setItem('customRewards', JSON.stringify(transformedRewards))
        }

        // Trigger update events
        window.dispatchEvent(new CustomEvent('userStatsUpdated'))
        window.dispatchEvent(new CustomEvent('achievementsUpdated'))
        window.dispatchEvent(new CustomEvent('customRewardsUpdated'))

        toast.success('تم تحديث جميع البيانات من الخادم!')
      } catch (error) {
        console.error('Force sync error:', error)
        toast.error('فشل في تحديث البيانات')
      }
    }
  }

  const handleConflict = async (conflictId: string, resolution: ConflictResolution) => {
    console.log('Conflict handling disabled')
  }

  const getConflicts = async () => {
    return []
  }

  // Only keep online status tracking
  useEffect(() => {
    const handleOnline = () => setSyncStatus(prev => ({ ...prev, isOnline: true }))
    const handleOffline = () => setSyncStatus(prev => ({ ...prev, isOnline: false }))

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return {
    syncStatus,
    syncAllData,
    syncTasks,
    forceSyncAll,
    handleConflict,
    getConflicts
  }
}
