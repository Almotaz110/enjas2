import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useSyncManager } from '@/hooks/useSyncManager'
import { Task, Achievement, CustomReward, UserStats, Subject, StudyMaterial } from '@/types/task'
import { supabase } from '@/integrations/supabase/client'
import { toast } from 'sonner'

interface SyncDataContextType {
  // Data
  tasks: Task[]
  achievements: Achievement[]
  customRewards: CustomReward[]
  userStats: UserStats | null
  subjects: Subject[]
  studyMaterials: StudyMaterial[]
  
  // Loading states
  isLoading: boolean
  isInitialized: boolean
  
  // Data manipulation functions
  addTask: (task: Omit<Task, 'id' | 'createdAt' | 'completedAt'>) => Promise<void>
  updateTask: (id: string, updates: Partial<Task>) => Promise<void>
  deleteTask: (id: string) => Promise<void>
  completeTask: (id: string) => Promise<void>
  
  addAchievement: (achievement: Omit<Achievement, 'id'>) => Promise<void>
  updateAchievement: (id: string, updates: Partial<Achievement>) => Promise<void>
  
  addCustomReward: (reward: Omit<CustomReward, 'id' | 'createdAt'>) => Promise<void>
  updateCustomReward: (id: string, updates: Partial<CustomReward>) => Promise<void>
  deleteCustomReward: (id: string) => Promise<void>
  claimReward: (id: string) => Promise<void>
  
  addSubject: (subject: Omit<Subject, 'id' | 'materials' | 'createdAt'>) => Promise<void>
  updateSubject: (id: string, updates: Partial<Subject>) => Promise<void>
  deleteSubject: (id: string) => Promise<void>
  
  addStudyMaterial: (material: Omit<StudyMaterial, 'id' | 'createdAt'>, subjectId: string) => Promise<void>
  updateStudyMaterial: (id: string, updates: Partial<StudyMaterial>) => Promise<void>
  deleteStudyMaterial: (id: string) => Promise<void>
  
  updateUserStats: (updates: Partial<UserStats>) => Promise<void>
  
  // Sync functions
  forceSyncAll: () => Promise<void>
}

const SyncDataContext = createContext<SyncDataContextType | undefined>(undefined)

interface SyncDataProviderProps {
  children: ReactNode
}

export const SyncDataProvider: React.FC<SyncDataProviderProps> = ({ children }) => {
  const { user } = useAuth()
  const { syncAllData } = useSyncManager()
  
  const [tasks, setTasks] = useState<Task[]>([])
  const [achievements, setAchievements] = useState<Achievement[]>([])
  const [customRewards, setCustomRewards] = useState<CustomReward[]>([])
  const [userStats, setUserStats] = useState<UserStats | null>(null)
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [studyMaterials, setStudyMaterials] = useState<StudyMaterial[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isInitialized, setIsInitialized] = useState(false)

  // Initialize data when user is authenticated
  useEffect(() => {
    if (user) {
      initializeData()
    } else {
      // Clear data when user logs out
      setTasks([])
      setAchievements([])
      setCustomRewards([])
      setUserStats(null)
      setSubjects([])
      setStudyMaterials([])
      setIsInitialized(false)
      setIsLoading(false)
    }
  }, [user])

  // Listen for sync events
  useEffect(() => {
    const handleTasksSynced = (event: CustomEvent) => {
      const syncedTasks = event.detail.map(transformSupabaseTask)
      setTasks(syncedTasks)
    }

    const handleAchievementsSynced = (event: CustomEvent) => {
      const syncedAchievements = event.detail
      setAchievements(syncedAchievements)
    }

    const handleCustomRewardsSynced = (event: CustomEvent) => {
      const syncedRewards = event.detail
      setCustomRewards(syncedRewards)
    }

    const handleUserStatsSynced = (event: CustomEvent) => {
      if (event.detail) {
        setUserStats(event.detail)
      }
    }

    const handleTaskSyncUpdate = (event: CustomEvent) => {
      const { task, eventType } = event.detail
      const transformedTask = transformSupabaseTask(task)
      
      setTasks(prev => {
        switch (eventType) {
          case 'INSERT':
            return [...prev, transformedTask]
          case 'UPDATE':
            return prev.map(t => t.id === transformedTask.id ? transformedTask : t)
          case 'DELETE':
            return prev.filter(t => t.id !== transformedTask.id)
          default:
            return prev
        }
      })
    }

    window.addEventListener('tasksSynced', handleTasksSynced as EventListener)
    window.addEventListener('achievementsSynced', handleAchievementsSynced as EventListener)
    window.addEventListener('customRewardsSynced', handleCustomRewardsSynced as EventListener)
    window.addEventListener('userStatsSynced', handleUserStatsSynced as EventListener)
    window.addEventListener('taskSyncUpdate', handleTaskSyncUpdate as EventListener)

    return () => {
      window.removeEventListener('tasksSynced', handleTasksSynced as EventListener)
      window.removeEventListener('achievementsSynced', handleAchievementsSynced as EventListener)
      window.removeEventListener('customRewardsSynced', handleCustomRewardsSynced as EventListener)
      window.removeEventListener('userStatsSynced', handleUserStatsSynced as EventListener)
      window.removeEventListener('taskSyncUpdate', handleTaskSyncUpdate as EventListener)
    }
  }, [])

  const initializeData = async () => {
    if (!user) return

    setIsLoading(true)
    try {
      // Load data from Supabase or fallback to localStorage
      await loadOrCreateInitialData()
      setIsInitialized(true)
    } catch (error) {
      console.error('Error initializing data:', error)
      toast.error('خطأ في تحميل البيانات')
    } finally {
      setIsLoading(false)
    }
  }

  const loadOrCreateInitialData = async () => {
    if (!user) return

    try {
      // First, try to load data from Supabase
      const [tasksResult, statsResult, achievementsResult, rewardsResult, subjectsResult, materialsResult] = await Promise.all([
        supabase.from('tasks').select('*').eq('user_id', user.id),
        supabase.from('user_stats').select('*').eq('user_id', user.id).maybeSingle(),
        supabase.from('achievements').select('*').eq('user_id', user.id),
        supabase.from('custom_rewards').select('*').eq('user_id', user.id),
        supabase.from('subjects').select('*').eq('user_id', user.id),
        supabase.from('study_materials').select('*').eq('user_id', user.id)
      ])

      // Load tasks
      if (tasksResult.data && tasksResult.data.length > 0) {
        const transformedTasks = tasksResult.data.map(transformSupabaseTask)
        setTasks(transformedTasks)
        localStorage.setItem('tasks', JSON.stringify(transformedTasks))
      } else {
        // Fallback to localStorage and sync to Supabase
        const localTasks = localStorage.getItem('tasks')
        if (localTasks) {
          const parsedTasks = JSON.parse(localTasks)
          setTasks(parsedTasks)
          // Sync local tasks to Supabase
          await syncLocalTasksToSupabase(parsedTasks)
        }
      }

      // Load user stats
      if (statsResult.data) {
        const transformedStats = {
          level: statsResult.data.level,
          experience: statsResult.data.experience,
          experienceToNextLevel: statsResult.data.experience_to_next_level,
          totalTasksCompleted: statsResult.data.total_tasks_completed,
          streak: statsResult.data.streak
        }
        setUserStats(transformedStats)
        localStorage.setItem('userStats', JSON.stringify(transformedStats))
      } else {
        // Create default stats if none exist
        const defaultStats: UserStats = {
          level: 1,
          experience: 0,
          experienceToNextLevel: 100,
          totalTasksCompleted: 0,
          streak: 0
        }
        
        // Try to use local stats if available
        const localStats = localStorage.getItem('userStats')
        const statsToUse = localStats ? JSON.parse(localStats) : defaultStats
        
        setUserStats(statsToUse)
        
        // Sync to Supabase
        await supabase.from('user_stats').upsert({
          user_id: user.id,
          level: statsToUse.level,
          experience: statsToUse.experience,
          experience_to_next_level: statsToUse.experienceToNextLevel,
          total_tasks_completed: statsToUse.totalTasksCompleted,
          streak: statsToUse.streak
        })
      }

      // Load achievements
      if (achievementsResult.data && achievementsResult.data.length > 0) {
        const transformedAchievements = achievementsResult.data.map(ach => ({
          id: ach.id,
          title: ach.title,
          description: ach.description,
          icon: ach.icon,
          requirement: ach.requirement,
          currentProgress: ach.current_progress,
          unlocked: ach.unlocked
        }))
        setAchievements(transformedAchievements)
        localStorage.setItem('achievements', JSON.stringify(transformedAchievements))
      } else {
        // Fallback to localStorage
        const localAchievements = localStorage.getItem('achievements')
        if (localAchievements) {
          const parsedAchievements = JSON.parse(localAchievements)
          setAchievements(parsedAchievements)
        }
      }

      // Load custom rewards
      if (rewardsResult.data && rewardsResult.data.length > 0) {
        const transformedRewards = rewardsResult.data.map(reward => ({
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
        setCustomRewards(transformedRewards)
        localStorage.setItem('customRewards', JSON.stringify(transformedRewards))
      } else {
        // Fallback to localStorage
        const localRewards = localStorage.getItem('customRewards')
        if (localRewards) {
          const parsedRewards = JSON.parse(localRewards)
          setCustomRewards(parsedRewards)
        }
      }

      // Load subjects
      if (subjectsResult.data && subjectsResult.data.length > 0) {
        const transformedSubjects = subjectsResult.data.map(subject => ({
          id: subject.id,
          name: subject.name,
          color: subject.color,
          materials: [], // Will be populated with materials
          createdAt: new Date(subject.created_at)
        }))
        setSubjects(transformedSubjects)
        localStorage.setItem('subjects', JSON.stringify(transformedSubjects))
      } else {
        // Fallback to localStorage
        const localSubjects = localStorage.getItem('subjects')
        if (localSubjects) {
          const parsedSubjects = JSON.parse(localSubjects)
          setSubjects(parsedSubjects)
        }
      }

      // Load study materials
      if (materialsResult.data && materialsResult.data.length > 0) {
        const transformedMaterials = materialsResult.data.map(material => ({
          id: material.id,
          title: material.title,
          subject: material.subject_id,
          type: material.type as 'pdf' | 'video' | 'document' | 'link' | 'image',
          url: material.url,
          category: material.category as 'notes' | 'summary' | 'assignment',
          createdAt: new Date(material.created_at),
          size: material.size_bytes
        }))
        setStudyMaterials(transformedMaterials)
        localStorage.setItem('studyMaterials', JSON.stringify(transformedMaterials))

        // Update subjects with their materials
        setSubjects(prevSubjects => 
          prevSubjects.map(subject => ({
            ...subject,
            materials: transformedMaterials.filter(material => material.subject === subject.id)
          }))
        )
      } else {
        // Fallback to localStorage
        const localMaterials = localStorage.getItem('studyMaterials')
        if (localMaterials) {
          const parsedMaterials = JSON.parse(localMaterials)
          setStudyMaterials(parsedMaterials)
        }
      }

    } catch (error) {
      console.error('Error loading data from Supabase, falling back to localStorage:', error)
      loadFromLocalStorage()
    }
  }

  const syncLocalTasksToSupabase = async (localTasks: Task[]) => {
    if (!user || !localTasks.length) return

    try {
      const tasksToSync = localTasks.map(task => ({
        id: task.id,
        user_id: user.id,
        title: task.title,
        description: task.description,
        difficulty: task.difficulty,
        priority: task.priority,
        completed: task.completed,
        deadline: task.deadline ? task.deadline.toISOString() : null,
        points: task.points,
        category: task.category,
        estimated_time: task.estimatedTime,
        is_recurring: task.isRecurring,
        recurring_type: task.recurringType,
        created_at: task.createdAt.toISOString(),
        completed_at: task.completedAt ? task.completedAt.toISOString() : null,
        pomodoro_sessions: task.pomodoroSessions || 0
      }))

      await supabase.from('tasks').upsert(tasksToSync, { onConflict: 'id' })
    } catch (error) {
      console.error('Error syncing local tasks to Supabase:', error)
    }
  }

  const loadFromLocalStorage = () => {
    const localTasks = localStorage.getItem('tasks')
    const localAchievements = localStorage.getItem('achievements')
    const localRewards = localStorage.getItem('customRewards')
    const localStats = localStorage.getItem('userStats')
    const localSubjects = localStorage.getItem('subjects')
    const localMaterials = localStorage.getItem('studyMaterials')

    if (localTasks) {
      setTasks(JSON.parse(localTasks))
    }
    if (localAchievements) {
      setAchievements(JSON.parse(localAchievements))
    }
    if (localRewards) {
      setCustomRewards(JSON.parse(localRewards))
    }
    if (localStats) {
      setUserStats(JSON.parse(localStats))
    }
    if (localSubjects) {
      setSubjects(JSON.parse(localSubjects))
    }
    if (localMaterials) {
      setStudyMaterials(JSON.parse(localMaterials))
    }
  }

  // Transform Supabase task to our Task type
  const transformSupabaseTask = (dbTask: any): Task => ({
    id: dbTask.id,
    title: dbTask.title,
    description: dbTask.description,
    difficulty: dbTask.difficulty,
    priority: dbTask.priority,
    completed: dbTask.completed,
    deadline: dbTask.deadline ? new Date(dbTask.deadline) : undefined,
    points: dbTask.points,
    category: dbTask.category,
    estimatedTime: dbTask.estimated_time,
    isRecurring: dbTask.is_recurring,
    recurringType: dbTask.recurring_type,
    createdAt: new Date(dbTask.created_at),
    completedAt: dbTask.completed_at ? new Date(dbTask.completed_at) : undefined,
    pomodoroSessions: dbTask.pomodoro_sessions
  })

  // Task functions - using Supabase with localStorage backup
  const addTask = async (taskData: Omit<Task, 'id' | 'createdAt' | 'completedAt'>) => {
    if (!user) {
      toast.error('يجب تسجيل الدخول أولاً')
      return
    }

    const newTask: Task = {
      ...taskData,
      id: crypto.randomUUID(),
      createdAt: new Date(),
      completedAt: undefined
    }

    try {
      // Save to Supabase
      const { error } = await supabase.from('tasks').insert({
        id: newTask.id,
        user_id: user.id,
        title: newTask.title,
        description: newTask.description,
        difficulty: newTask.difficulty,
        priority: newTask.priority,
        completed: newTask.completed,
        deadline: newTask.deadline ? newTask.deadline.toISOString() : null,
        points: newTask.points,
        category: newTask.category,
        estimated_time: newTask.estimatedTime,
        is_recurring: newTask.isRecurring,
        recurring_type: newTask.recurringType,
        created_at: newTask.createdAt.toISOString(),
        pomodoro_sessions: newTask.pomodoroSessions || 0
      })

      if (error) throw error

      // Update local state and storage
      const updatedTasks = [...tasks, newTask]
      setTasks(updatedTasks)
      localStorage.setItem('tasks', JSON.stringify(updatedTasks))
      
      toast.success('تم إضافة المهمة بنجاح!')
    } catch (error) {
      console.error('Error adding task:', error)
      toast.error('فشل في إضافة المهمة')
    }
  }

  const updateTask = async (id: string, updates: Partial<Task>) => {
    if (!user) return

    try {
      // Prepare updates for Supabase
      const supabaseUpdates: any = {}
      if (updates.title !== undefined) supabaseUpdates.title = updates.title
      if (updates.description !== undefined) supabaseUpdates.description = updates.description
      if (updates.difficulty !== undefined) supabaseUpdates.difficulty = updates.difficulty
      if (updates.priority !== undefined) supabaseUpdates.priority = updates.priority
      if (updates.completed !== undefined) supabaseUpdates.completed = updates.completed
      if (updates.deadline !== undefined) supabaseUpdates.deadline = updates.deadline ? updates.deadline.toISOString() : null
      if (updates.points !== undefined) supabaseUpdates.points = updates.points
      if (updates.category !== undefined) supabaseUpdates.category = updates.category
      if (updates.estimatedTime !== undefined) supabaseUpdates.estimated_time = updates.estimatedTime
      if (updates.isRecurring !== undefined) supabaseUpdates.is_recurring = updates.isRecurring
      if (updates.recurringType !== undefined) supabaseUpdates.recurring_type = updates.recurringType
      if (updates.completedAt !== undefined) supabaseUpdates.completed_at = updates.completedAt ? updates.completedAt.toISOString() : null
      if (updates.pomodoroSessions !== undefined) supabaseUpdates.pomodoro_sessions = updates.pomodoroSessions

      // Update in Supabase
      const { error } = await supabase
        .from('tasks')
        .update(supabaseUpdates)
        .eq('id', id)
        .eq('user_id', user.id)

      if (error) throw error

      // Update local state
      const updatedTasks = tasks.map(task => 
        task.id === id ? { ...task, ...updates } : task
      )
      setTasks(updatedTasks)
      localStorage.setItem('tasks', JSON.stringify(updatedTasks))
    } catch (error) {
      console.error('Error updating task:', error)
      toast.error('فشل في تحديث المهمة')
    }
  }

  const deleteTask = async (id: string) => {
    if (!user) return

    try {
      // Delete from Supabase
      const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id)

      if (error) throw error

      // Update local state
      const filteredTasks = tasks.filter(task => task.id !== id)
      setTasks(filteredTasks)
      localStorage.setItem('tasks', JSON.stringify(filteredTasks))
      
      toast.success('تم حذف المهمة بنجاح!')
    } catch (error) {
      console.error('Error deleting task:', error)
      toast.error('فشل في حذف المهمة')
    }
  }

  const completeTask = async (id: string) => {
    const task = tasks.find(t => t.id === id)
    if (!task) return

    await updateTask(id, {
      completed: !task.completed,
      completedAt: !task.completed ? new Date() : undefined
    })

    // Update user stats if completing a task
    if (!task.completed && userStats) {
      await updateUserStats({
        totalTasksCompleted: userStats.totalTasksCompleted + 1,
        experience: userStats.experience + task.points
      })
    }
  }

  // Other CRUD functions would be implemented similarly...
  const addAchievement = async (achievementData: Omit<Achievement, 'id'>) => {
    // Implementation similar to addTask
  }

  const updateAchievement = async (id: string, updates: Partial<Achievement>) => {
    // Implementation similar to updateTask
  }

  const addCustomReward = async (rewardData: Omit<CustomReward, 'id' | 'createdAt'>) => {
    // Implementation similar to addTask
  }

  const updateCustomReward = async (id: string, updates: Partial<CustomReward>) => {
    // Implementation similar to updateTask
  }

  const deleteCustomReward = async (id: string) => {
    // Implementation similar to deleteTask
  }

  const claimReward = async (id: string) => {
    await updateCustomReward(id, {
      isClaimed: true,
      claimedAt: new Date()
    })
  }

  const updateUserStats = async (updates: Partial<UserStats>) => {
    if (!user) return

    try {
      const newStats = userStats ? { ...userStats, ...updates } : updates as UserStats
      
      // Update in Supabase
      const { error } = await supabase
        .from('user_stats')
        .upsert({
          user_id: user.id,
          level: newStats.level,
          experience: newStats.experience,
          experience_to_next_level: newStats.experienceToNextLevel,
          total_tasks_completed: newStats.totalTasksCompleted,
          streak: newStats.streak
        })

      if (error) throw error

      // Update local state
      setUserStats(newStats)
      localStorage.setItem('userStats', JSON.stringify(newStats))
    } catch (error) {
      console.error('Error updating user stats:', error)
      toast.error('فشل في تحديث الإحصائيات')
    }
  }

  const forceSyncAll = async () => {
    if (!user) {
      toast.error('يجب تسجيل الدخول أولاً')
      return
    }

    try {
      toast.info('جاري المزامنة...')
      
      // Reload all data from Supabase
      await loadOrCreateInitialData()
      
      toast.success('تمت المزامنة بنجاح!')
    } catch (error) {
      console.error('Error syncing data:', error)
      toast.error('فشلت المزامنة')
    }
  }

  // Subject functions
  const addSubject = async (subjectData: Omit<Subject, 'id' | 'materials' | 'createdAt'>) => {
    if (!user) {
      toast.error('يجب تسجيل الدخول أولاً')
      return
    }

    const newSubject: Subject = {
      ...subjectData,
      id: crypto.randomUUID(),
      materials: [],
      createdAt: new Date()
    }

    try {
      const { error } = await supabase.from('subjects').insert({
        id: newSubject.id,
        user_id: user.id,
        name: newSubject.name,
        color: newSubject.color,
        created_at: newSubject.createdAt.toISOString()
      })

      if (error) throw error

      const updatedSubjects = [...subjects, newSubject]
      setSubjects(updatedSubjects)
      localStorage.setItem('subjects', JSON.stringify(updatedSubjects))
      
      toast.success('تم إضافة المادة بنجاح!')
    } catch (error) {
      console.error('Error adding subject:', error)
      toast.error('فشل في إضافة المادة')
    }
  }

  const updateSubject = async (id: string, updates: Partial<Subject>) => {
    if (!user) return

    try {
      const supabaseUpdates: any = {}
      if (updates.name !== undefined) supabaseUpdates.name = updates.name
      if (updates.color !== undefined) supabaseUpdates.color = updates.color

      const { error } = await supabase
        .from('subjects')
        .update(supabaseUpdates)
        .eq('id', id)
        .eq('user_id', user.id)

      if (error) throw error

      const updatedSubjects = subjects.map(subject => 
        subject.id === id ? { ...subject, ...updates } : subject
      )
      setSubjects(updatedSubjects)
      localStorage.setItem('subjects', JSON.stringify(updatedSubjects))
    } catch (error) {
      console.error('Error updating subject:', error)
      toast.error('فشل في تحديث المادة')
    }
  }

  const deleteSubject = async (id: string) => {
    if (!user) return

    try {
      const { error } = await supabase
        .from('subjects')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id)

      if (error) throw error

      const filteredSubjects = subjects.filter(subject => subject.id !== id)
      const filteredMaterials = studyMaterials.filter(material => material.subject !== id)
      
      setSubjects(filteredSubjects)
      setStudyMaterials(filteredMaterials)
      localStorage.setItem('subjects', JSON.stringify(filteredSubjects))
      localStorage.setItem('studyMaterials', JSON.stringify(filteredMaterials))
      
      toast.success('تم حذف المادة بنجاح!')
    } catch (error) {
      console.error('Error deleting subject:', error)
      toast.error('فشل في حذف المادة')
    }
  }

  // Study material functions
  const addStudyMaterial = async (materialData: Omit<StudyMaterial, 'id' | 'createdAt'>, subjectId: string) => {
    if (!user) {
      toast.error('يجب تسجيل الدخول أولاً')
      return
    }

    const newMaterial: StudyMaterial = {
      ...materialData,
      id: crypto.randomUUID(),
      subject: subjectId,
      createdAt: new Date()
    }

    try {
      const { error } = await supabase.from('study_materials').insert({
        id: newMaterial.id,
        user_id: user.id,
        subject_id: subjectId,
        title: newMaterial.title,
        type: newMaterial.type,
        url: newMaterial.url,
        category: newMaterial.category,
        size_bytes: newMaterial.size,
        created_at: newMaterial.createdAt.toISOString()
      })

      if (error) throw error

      const updatedMaterials = [...studyMaterials, newMaterial]
      setStudyMaterials(updatedMaterials)
      localStorage.setItem('studyMaterials', JSON.stringify(updatedMaterials))
      
      toast.success('تم إضافة المادة التعليمية بنجاح!')
    } catch (error) {
      console.error('Error adding study material:', error)
      toast.error('فشل في إضافة المادة التعليمية')
    }
  }

  const updateStudyMaterial = async (id: string, updates: Partial<StudyMaterial>) => {
    if (!user) return

    try {
      const supabaseUpdates: any = {}
      if (updates.title !== undefined) supabaseUpdates.title = updates.title
      if (updates.type !== undefined) supabaseUpdates.type = updates.type
      if (updates.url !== undefined) supabaseUpdates.url = updates.url
      if (updates.category !== undefined) supabaseUpdates.category = updates.category
      if (updates.size !== undefined) supabaseUpdates.size_bytes = updates.size

      const { error } = await supabase
        .from('study_materials')
        .update(supabaseUpdates)
        .eq('id', id)
        .eq('user_id', user.id)

      if (error) throw error

      const updatedMaterials = studyMaterials.map(material => 
        material.id === id ? { ...material, ...updates } : material
      )
      setStudyMaterials(updatedMaterials)
      localStorage.setItem('studyMaterials', JSON.stringify(updatedMaterials))
    } catch (error) {
      console.error('Error updating study material:', error)
      toast.error('فشل في تحديث المادة التعليمية')
    }
  }

  const deleteStudyMaterial = async (id: string) => {
    if (!user) return

    try {
      const { error } = await supabase
        .from('study_materials')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id)

      if (error) throw error

      const filteredMaterials = studyMaterials.filter(material => material.id !== id)
      setStudyMaterials(filteredMaterials)
      localStorage.setItem('studyMaterials', JSON.stringify(filteredMaterials))
      
      toast.success('تم حذف المادة التعليمية بنجاح!')
    } catch (error) {
      console.error('Error deleting study material:', error)
      toast.error('فشل في حذف المادة التعليمية')
    }
  }

  const contextValue: SyncDataContextType = {
    tasks,
    achievements,
    customRewards,
    userStats,
    subjects,
    studyMaterials,
    isLoading,
    isInitialized,
    addTask,
    updateTask,
    deleteTask,
    completeTask,
    addAchievement,
    updateAchievement,
    addCustomReward,
    updateCustomReward,
    deleteCustomReward,
    claimReward,
    addSubject,
    updateSubject,
    deleteSubject,
    addStudyMaterial,
    updateStudyMaterial,
    deleteStudyMaterial,
    updateUserStats,
    forceSyncAll
  }

  return (
    <SyncDataContext.Provider value={contextValue}>
      {children}
    </SyncDataContext.Provider>
  )
}

export const useSyncData = () => {
  const context = useContext(SyncDataContext)
  if (context === undefined) {
    throw new Error('useSyncData must be used within a SyncDataProvider')
  }
  return context
}
