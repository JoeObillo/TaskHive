import {
  tasksCollection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc, // Added
  onSnapshot,
} from "../firebase";
import type { Task } from "../types";

// Helper to convert Firebase data to Task
const convertToTask = (doc: any): Task => {
  const data = doc.data();
  return {
    id: doc.id,
    title: data.title || "",
    description: data.description || "",
    status: data.status || "todo",
    boardId: data.boardId || "",
    assigneeId: data.assigneeId || "",
    creatorId: data.creatorId || "",
    dueDate: data.dueDate || "",
    priority: data.priority || "medium",
    createdAt: data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt || new Date().toISOString(),
  };
};

export const taskService = {
  async createTask(
    taskData: Omit<Task, "id" | "createdAt" | "updatedAt">
  ): Promise<string> {
    try {
      const now = new Date().toISOString();
      const docRef = await addDoc(tasksCollection, {
        ...taskData,
        createdAt: now,
        updatedAt: now,
      });
      return docRef.id;
    } catch (error) {
      console.error("Error creating task:", error);
      throw error;
    }
  },

  async getBoardTasks(boardId: string): Promise<Task[]> {
    try {
      // Get ALL tasks and filter client-side
      const querySnapshot = await getDocs(tasksCollection);
      const allTasks = querySnapshot.docs.map((doc) => convertToTask(doc));

      return allTasks.filter((task) => task.boardId === boardId);
    } catch (error) {
      console.error("Error getting board tasks:", error);
      throw error;
    }
  },

  async getUserTasks(userId: string): Promise<Task[]> {
    try {
      // Get ALL tasks and filter client-side
      const querySnapshot = await getDocs(tasksCollection);
      const allTasks = querySnapshot.docs.map((doc) => convertToTask(doc));

      return allTasks.filter((task) => task.assigneeId === userId);
    } catch (error) {
      console.error("Error getting user tasks:", error);
      throw error;
    }
  },

  async updateTask(taskId: string, updates: Partial<Task>): Promise<void> {
    try {
      const taskRef = doc(tasksCollection, taskId);
      await updateDoc(taskRef, {
        ...updates,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error updating task:", error);
      throw error;
    }
  },

  // NEW: Delete task method
  async deleteTask(taskId: string): Promise<void> {
    try {
      const taskRef = doc(tasksCollection, taskId);
      await deleteDoc(taskRef);
      console.log("✅ Task deleted successfully:", taskId);
    } catch (error) {
      console.error("Error deleting task:", error);
      throw error;
    }
  },

  subscribeToUserTasks(userId: string, callback: (tasks: Task[]) => void) {
    // Get ALL tasks and filter client-side (no index needed)
    return onSnapshot(tasksCollection, (snapshot) => {
      const allTasks = snapshot.docs.map((doc) => convertToTask(doc));

      // Filter client-side
      const userTasks = allTasks.filter((task) => task.assigneeId === userId);
      callback(userTasks);
    });
  },

  subscribeToBoardTasks(boardId: string, callback: (tasks: Task[]) => void) {
    // Get ALL tasks and filter client-side (no index needed)
    return onSnapshot(tasksCollection, (snapshot) => {
      const allTasks = snapshot.docs.map((doc) => convertToTask(doc));

      // Filter client-side
      const boardTasks = allTasks.filter((task) => task.boardId === boardId);
      callback(boardTasks);
    });
  },
};
