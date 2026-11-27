// Task types
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export const TASK_STATUSES: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'DONE'];

export interface Task {
  id: number;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: Priority;
  startDate?: string;
  dueDate?: string;
  notes?: string;
  tags: string[];
  projectId?: number;
  projectName?: string;
  displayOrder: number;
  completedAt?: string;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskPage {
  content: Task[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface TaskQuery {
  q?: string;
  status?: TaskStatus;
  priority?: Priority;
  projectId?: number;
  tag?: string;
  dueBefore?: string;
  dueAfter?: string;
  overdue?: boolean;
  includeTrash?: boolean;
  page?: number;
  size?: number;
  sort?: string;
}

export interface CreateTaskRequest {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: Priority;
  startDate?: string;
  dueDate?: string;
  notes?: string;
  tags?: string[];
  projectId?: number;
  displayOrder?: number;
}

export interface UpdateTaskRequest {
  title?: string;
  description?: string;
  notes?: string;
  priority?: Priority;
  startDate?: string;
  dueDate?: string;
  displayOrder?: number;
  tags?: string[];
  projectId?: number;
  status?: TaskStatus;
}

// Project types
export interface Project {
  id: number;
  name: string;
  color: string;
  createdAt: string;
  taskCount?: number;
}

export interface CreateProjectRequest {
  name: string;
  color?: string;
}

export interface UpdateProjectRequest {
  name?: string;
  color?: string;
}

// Stats types
export interface Stats {
  active: number;
  overdue: number;
  doneThisWeek: number;
  total: number;
  trashed: number;
}

export interface StatsSeries {
  date: string;
  completed: number;
}

// Auth types
export interface User {
  id: number;
  email: string;
  displayName: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresInSeconds: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}