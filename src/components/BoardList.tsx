import React, { useState, useEffect } from "react";
import {
  FiMoreVertical,
  FiUsers,
  FiCalendar,
  FiEdit,
  FiTrash2,
  FiX,
  FiPlus,
  FiCheckCircle,
  FiClock,
  FiAlertCircle,
  FiCheckSquare,
  FiUser,
} from "react-icons/fi";
import { boardService } from "../services/boardService";
import { taskService } from "../services/taskService";
import { activityService } from "../services/activityService";
import { organizationService } from "../services/organizationService";
import { useAuth } from "./AuthProvider";
import type { Board, Task, Activity, UserProfile } from "../types";

// Color mapping for boards
const colorClasses = {
  blue: "bg-blue-100 border-blue-200 text-blue-700",
  green: "bg-green-100 border-green-200 text-green-700",
  purple: "bg-purple-100 border-purple-200 text-purple-700",
  amber: "bg-amber-100 border-amber-200 text-amber-700",
  red: "bg-red-100 border-red-200 text-red-700",
  gray: "bg-gray-100 border-gray-200 text-gray-700",
};

// Helper function to get user's display name
const getUserDisplayName = (user: any): string => {
  if (!user) return "User";
  if (user.displayName) return user.displayName;
  if (user.email) {
    const emailName = user.email.split("@")[0];
    return emailName
      .split(".")
      .map((part: string) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }
  return "User";
};

// Status configuration
const statusConfig = {
  todo: {
    icon: FiClock,
    color: "bg-gray-100 text-gray-800",
    label: "To Do",
    bgColor: "bg-gray-50",
  },
  "in-progress": {
    icon: FiAlertCircle,
    color: "bg-blue-100 text-blue-800",
    label: "In Progress",
    bgColor: "bg-blue-50",
  },
  review: {
    icon: FiCheckCircle,
    color: "bg-amber-100 text-amber-800",
    label: "Review",
    bgColor: "bg-amber-50",
  },
  done: {
    icon: FiCheckSquare,
    color: "bg-green-100 text-green-800",
    label: "Done",
    bgColor: "bg-green-50",
  },
};

const BoardList: React.FC = () => {
  console.log("📋 BoardList rendering");
  const { user } = useAuth();
  console.log("👤 Current user:", user?.uid);

  const [boards, setBoards] = useState<Board[]>([]);
  const [boardTasks, setBoardTasks] = useState<Record<string, Task[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingBoardId, setEditingBoardId] = useState<string | null>(null);
  const [editingBoardName, setEditingBoardName] = useState("");
  const [deletingBoardId, setDeletingBoardId] = useState<string | null>(null);
  const [showDropdownId, setShowDropdownId] = useState<string | null>(null);

  // Modal states
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [selectedBoard, setSelectedBoard] = useState<Board | null>(null);
  const [selectedBoardTasks, setSelectedBoardTasks] = useState<Task[]>([]);

  // New task form states
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDescription, setNewTaskDescription] = useState("");
  const [newTaskStatus, setNewTaskStatus] = useState<Task["status"]>("todo");
  const [newTaskAssignee, setNewTaskAssignee] = useState("");
  const [newTaskPriority, setNewTaskPriority] =
    useState<Task["priority"]>("medium");
  const [newTaskDueDate, setNewTaskDueDate] = useState("");

  // Edit task states
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskTitle, setEditingTaskTitle] = useState("");
  const [editingTaskDescription, setEditingTaskDescription] = useState("");
  const [editingTaskAssignee, setEditingTaskAssignee] = useState("");
  const [editingTaskPriority, setEditingTaskPriority] =
    useState<Task["priority"]>("medium");
  const [editingTaskDueDate, setEditingTaskDueDate] = useState("");

  // Drag and drop states
  const [draggedTask, setDraggedTask] = useState<Task | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);

  // Team members
  const [teamMembers, setTeamMembers] = useState<UserProfile[]>([]);
  const [currentOrgId, setCurrentOrgId] = useState<string>("");

  // Get current organization ID
  useEffect(() => {
    const getCurrentOrg = async () => {
      if (!user) return;

      try {
        // First check localStorage
        const savedOrgId = localStorage.getItem(`currentOrg_${user.uid}`);

        if (savedOrgId) {
          // Verify the user is actually a member of this org
          const orgs = await organizationService.getUserOrganizations(user.uid);
          if (orgs.some((org) => org.id === savedOrgId)) {
            setCurrentOrgId(savedOrgId);
            console.log("🏢 Using saved organization:", savedOrgId);
            return;
          }
        }

        // If no saved org or saved org not valid, get from Firestore
        const orgs = await organizationService.getUserOrganizations(user.uid);
        if (orgs.length > 0) {
          setCurrentOrgId(orgs[0].id);
          localStorage.setItem(`currentOrg_${user.uid}`, orgs[0].id);
          console.log("🏢 Using first organization:", orgs[0].id);
        }
      } catch (error) {
        console.error("Error getting current organization:", error);
      }
    };

    getCurrentOrg();
  }, [user]);

  // Fetch organization members when currentOrgId changes
  useEffect(() => {
    const fetchMembers = async () => {
      if (!currentOrgId) return;

      try {
        console.log("👥 Fetching members for organization:", currentOrgId);
        const members =
          await organizationService.getOrganizationMembers(currentOrgId);
        console.log("✅ Found members:", members.length);
        setTeamMembers(members);
      } catch (error) {
        console.error("Error fetching organization members:", error);
      }
    };

    fetchMembers();
  }, [currentOrgId]);

  // Subscribe to boards and tasks
  useEffect(() => {
    console.log("🔄 BoardList useEffect running, user:", user?.uid);

    if (!user) {
      console.log("👤 No user, clearing boards");
      setBoards([]);
      setBoardTasks({});
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const unsubscribers: (() => void)[] = [];

    try {
      // Subscribe to user's boards
      const unsubscribeBoards = boardService.subscribeToUserBoards(
        user.uid,
        (userBoards) => {
          console.log("📦 Received boards:", userBoards.length);
          setBoards(userBoards);
          setLoading(false);

          // Clear previous task subscriptions
          unsubscribers.forEach((unsub) => {
            if (unsub !== unsubscribeBoards) {
              unsub();
            }
          });

          // Clear the array but keep the board subscription
          unsubscribers.length = 1; // Keep the board subscription

          // Fetch tasks for each board
          userBoards.forEach((board) => {
            console.log("📋 Subscribing to tasks for board:", board.id);
            const unsubscribeTasks = taskService.subscribeToBoardTasks(
              board.id,
              (tasks) => {
                console.log(
                  `✅ Received ${tasks.length} tasks for board ${board.id}`,
                );
                setBoardTasks((prev) => {
                  // Only update if tasks have changed
                  const currentTasks = prev[board.id] || [];
                  if (JSON.stringify(currentTasks) !== JSON.stringify(tasks)) {
                    return {
                      ...prev,
                      [board.id]: tasks,
                    };
                  }
                  return prev;
                });
              },
            );
            unsubscribers.push(unsubscribeTasks);
          });
        },
      );

      unsubscribers.push(unsubscribeBoards);
    } catch (err) {
      console.error("❌ Error in BoardList useEffect:", err);
      setError(err instanceof Error ? err.message : "An error occurred");
      setLoading(false);
    }

    return () => {
      console.log("🧹 BoardList cleanup");
      unsubscribers.forEach((unsub) => {
        try {
          unsub();
        } catch (e) {
          console.error("Error unsubscribing:", e);
        }
      });
    };
  }, [user, currentOrgId]); // Add currentOrgId as dependency

  // Update selected board tasks when boardTasks changes
  useEffect(() => {
    if (selectedBoard) {
      console.log("📊 Updating selected board tasks for:", selectedBoard.id);
      setSelectedBoardTasks(boardTasks[selectedBoard.id] || []);
    }
  }, [boardTasks, selectedBoard]);

  const handleBoardClick = (board: Board) => {
    console.log("📌 Board clicked:", board.id, board.name);
    console.log("Board data:", board);
    setSelectedBoard(board);
    setSelectedBoardTasks(boardTasks[board.id] || []);
    setShowTaskModal(true);
    resetNewTaskForm();
  };

  const resetNewTaskForm = () => {
    setNewTaskTitle("");
    setNewTaskDescription("");
    setNewTaskStatus("todo");
    setNewTaskAssignee("");
    setNewTaskPriority("medium");
    setNewTaskDueDate("");
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || !user || !selectedBoard) return;

    try {
      console.log("➕ Creating task:", newTaskTitle);
      await taskService.createTask({
        title: newTaskTitle,
        description: newTaskDescription,
        status: newTaskStatus,
        boardId: selectedBoard.id,
        creatorId: user.uid,
        organizationId: selectedBoard.organizationId || "",
        assigneeId: newTaskAssignee || undefined,
        priority: newTaskPriority,
        dueDate: newTaskDueDate || undefined,
      });

      // Log activity
      const activityData: Omit<Activity, "id" | "createdAt"> = {
        type: "task_created",
        userId: user.uid,
        userName: getUserDisplayName(user),
        message: `Added task "${newTaskTitle}" to board "${selectedBoard.name}"`,
        metadata: {
          boardId: selectedBoard.id,
          boardName: selectedBoard.name,
          taskTitle: newTaskTitle,
        },
      };

      await activityService.createActivity(activityData);
      resetNewTaskForm();
    } catch (error) {
      console.error("Error creating task:", error);
    }
  };

  const handleUpdateTaskStatus = async (
    taskId: string,
    newStatus: Task["status"],
  ) => {
    if (!user) return;

    try {
      await taskService.updateTask(taskId, { status: newStatus });

      const task = selectedBoardTasks.find((t) => t.id === taskId);
      if (task && selectedBoard) {
        const activityData: Omit<Activity, "id" | "createdAt"> = {
          type: "task_updated",
          userId: user.uid,
          userName: getUserDisplayName(user),
          message: `Updated task "${task.title}" to ${newStatus}`,
          metadata: {
            boardId: selectedBoard.id,
            taskId: taskId,
            oldStatus: task.status,
            newStatus: newStatus,
          },
        };
        await activityService.createActivity(activityData);
      }
    } catch (error) {
      console.error("Error updating task:", error);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!user) return;

    try {
      const task = selectedBoardTasks.find((t) => t.id === taskId);
      if (!task || !selectedBoard) return;

      await taskService.deleteTask(taskId);

      const activityData: Omit<Activity, "id" | "createdAt"> = {
        type: "task_deleted",
        userId: user.uid,
        userName: getUserDisplayName(user),
        message: `Deleted task "${task.title}"`,
        metadata: {
          boardId: selectedBoard.id,
          taskTitle: task.title,
        },
      };
      await activityService.createActivity(activityData);
    } catch (error) {
      console.error("Error deleting task:", error);
    }
  };

  // Drag and Drop Handlers
  const handleDragStart = (e: React.DragEvent, task: Task) => {
    setDraggedTask(task);
    e.dataTransfer.setData("text/plain", task.id);
    e.currentTarget.classList.add("opacity-50");
  };

  const handleDragEnd = (e: React.DragEvent) => {
    e.currentTarget.classList.remove("opacity-50");
    setDraggedTask(null);
    setDragOverColumn(null);
  };

  const handleDragOver = (e: React.DragEvent, status: string) => {
    e.preventDefault();
    setDragOverColumn(status);
    e.currentTarget.classList.add("bg-gray-100");
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.currentTarget.classList.remove("bg-gray-100");
    setDragOverColumn(null);
  };

  const handleDrop = async (e: React.DragEvent, newStatus: Task["status"]) => {
    e.preventDefault();
    e.currentTarget.classList.remove("bg-gray-100");

    const taskId = e.dataTransfer.getData("text/plain");
    if (!taskId || !draggedTask || draggedTask.status === newStatus) return;

    try {
      await handleUpdateTaskStatus(taskId, newStatus);
    } catch (error) {
      console.error("Error moving task:", error);
    }

    setDraggedTask(null);
    setDragOverColumn(null);
  };

  const handleDropdownClick = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  const handleEditBoard = async (boardId: string) => {
    if (!editingBoardName.trim() || !user) return;

    try {
      const originalBoard = boards.find((b) => b.id === boardId);
      if (!originalBoard) return;

      setBoards((prevBoards) =>
        prevBoards.map((board) =>
          board.id === boardId ? { ...board, name: editingBoardName } : board,
        ),
      );

      await boardService.updateBoard(boardId, { name: editingBoardName });

      const activityData: Omit<Activity, "id" | "createdAt"> = {
        type: "board_updated",
        userId: user.uid,
        userName: getUserDisplayName(user),
        message: `Updated board to "${editingBoardName}"`,
        metadata: {
          boardId,
          oldName: originalBoard.name,
          newName: editingBoardName,
        },
      };
      await activityService.createActivity(activityData);

      setEditingBoardId(null);
      setEditingBoardName("");
      setShowDropdownId(null);
    } catch (error) {
      console.error("Error editing board:", error);
    }
  };

  const handleDeleteBoard = async (boardId: string) => {
    if (!user) return;

    try {
      const boardToDelete = boards.find((b) => b.id === boardId);
      if (!boardToDelete) return;

      setBoards((prevBoards) =>
        prevBoards.filter((board) => board.id !== boardId),
      );
      setBoardTasks((prev) => {
        const newBoardTasks = { ...prev };
        delete newBoardTasks[boardId];
        return newBoardTasks;
      });

      const tasks = boardTasks[boardId] || [];
      const deletePromises = tasks.map((task) =>
        taskService.deleteTask(task.id),
      );
      await Promise.all(deletePromises);
      await boardService.deleteBoard(boardId);

      const activityData: Omit<Activity, "id" | "createdAt"> = {
        type: "board_deleted",
        userId: user.uid,
        userName: getUserDisplayName(user),
        message: `Deleted board "${boardToDelete.name}"`,
        metadata: { boardId, boardName: boardToDelete.name },
      };
      await activityService.createActivity(activityData);

      setDeletingBoardId(null);
      setShowDropdownId(null);
    } catch (error) {
      console.error("Error deleting board:", error);
    }
  };

  const startEdit = (board: Board, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingBoardId(board.id);
    setEditingBoardName(board.name);
    setShowDropdownId(null);
  };

  const confirmDelete = (boardId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingBoardId(boardId);
    setShowDropdownId(null);
  };

  const cancelDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingBoardId(null);
  };

  const getTaskCount = (boardId: string) => boardTasks[boardId]?.length || 0;

  const getTasksByStatus = (status: Task["status"]) => {
    return selectedBoardTasks.filter((task) => task.status === status);
  };

  const getAssigneeName = (assigneeId?: string) => {
    if (!assigneeId) return "Unassigned";
    const member = teamMembers.find((m) => m.uid === assigneeId);
    return member ? member.displayName : "Unknown";
  };

  const getDashboardStats = () => {
    const total = selectedBoardTasks.length;
    const completed = selectedBoardTasks.filter(
      (t) => t.status === "done",
    ).length;
    const inProgress = selectedBoardTasks.filter(
      (t) => t.status === "in-progress",
    ).length;
    const review = selectedBoardTasks.filter(
      (t) => t.status === "review",
    ).length;
    const pending = selectedBoardTasks.filter(
      (t) => t.status === "todo",
    ).length;
    const completionRate =
      total > 0 ? Math.round((completed / total) * 100) : 0;

    return { total, completed, inProgress, review, pending, completionRate };
  };

  // Debug logging for boards
  useEffect(() => {
    if (boards.length > 0) {
      console.log(
        "📊 Current boards:",
        boards.map((b) => ({
          id: b.id,
          name: b.name,
          orgId: b.organizationId,
          visibility: b.visibility,
        })),
      );
    }
  }, [boards]);

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg">
        Error: {error}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (boards.length === 0) {
    return (
      <div className="text-center py-12 px-4 bg-white rounded-lg border border-gray-200">
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          You currently have no boards
        </h3>
        <p className="text-gray-600 max-w-md mx-auto">
          Boards you create will appear here.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {boards.map((board) => (
            <div
              key={board.id}
              onClick={() => handleBoardClick(board)}
              className="bg-white rounded-lg border border-gray-200 hover:border-gray-300 hover:shadow-sm transition-all cursor-pointer group relative"
            >
              <div className="p-5">
                {/* Delete Confirmation Modal */}
                {deletingBoardId === board.id && (
                  <div
                    className="absolute inset-0 bg-white bg-opacity-95 rounded-lg flex flex-col items-center justify-center z-10 p-4"
                    onClick={handleDropdownClick}
                  >
                    <div className="text-center">
                      <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <FiTrash2 className="w-6 h-6 text-red-600" />
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">
                        Delete Board?
                      </h3>
                      <p className="text-gray-600 mb-6">
                        Are you sure you want to delete "{board.name}"?
                        {boardTasks[board.id]?.length > 0 && (
                          <span className="block text-sm text-red-600 mt-1">
                            This will also delete {boardTasks[board.id]?.length}{" "}
                            tasks.
                          </span>
                        )}
                      </p>
                      <div className="flex gap-3">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteBoard(board.id);
                          }}
                          className="flex-1 bg-red-600 text-white py-2.5 rounded-lg hover:bg-red-700 font-medium"
                        >
                          Delete
                        </button>
                        <button
                          onClick={cancelDelete}
                          className="flex-1 bg-gray-100 text-gray-700 py-2.5 rounded-lg hover:bg-gray-200 font-medium"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <div
                      className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                        colorClasses[
                          board.color as keyof typeof colorClasses
                        ] || colorClasses.blue
                      } border mb-3`}
                    >
                      {board.name.split(" ")[0]}
                    </div>

                    {editingBoardId === board.id ? (
                      <div className="mb-3" onClick={handleDropdownClick}>
                        <input
                          type="text"
                          value={editingBoardName}
                          onChange={(e) => setEditingBoardName(e.target.value)}
                          className="w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 mb-2"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.stopPropagation();
                              handleEditBoard(board.id);
                            }
                            if (e.key === "Escape") {
                              e.stopPropagation();
                              setEditingBoardId(null);
                              setEditingBoardName("");
                            }
                          }}
                          onClick={handleDropdownClick}
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditBoard(board.id);
                            }}
                            className="flex-1 bg-blue-600 text-white py-1.5 text-sm rounded-lg hover:bg-blue-700"
                          >
                            Save
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingBoardId(null);
                              setEditingBoardName("");
                            }}
                            className="flex-1 bg-gray-100 text-gray-700 py-1.5 text-sm rounded-lg hover:bg-gray-200"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">
                          {board.name}
                        </h3>
                        <p className="text-gray-600 text-sm">
                          {getTaskCount(board.id)} tasks
                        </p>
                      </>
                    )}
                  </div>

                  {/* Three-dot menu button */}
                  <div className="relative">
                    <button
                      className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowDropdownId(
                          showDropdownId === board.id ? null : board.id,
                        );
                      }}
                    >
                      <FiMoreVertical />
                    </button>

                    {/* Dropdown menu */}
                    {showDropdownId === board.id && (
                      <div
                        className="absolute right-0 mt-1 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-20"
                        onClick={handleDropdownClick}
                      >
                        <div className="py-1">
                          <button
                            onClick={(e) => startEdit(board, e)}
                            className="w-full flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-50 text-left"
                          >
                            <FiEdit className="text-gray-500" />
                            Edit Board
                          </button>
                          <button
                            onClick={(e) => confirmDelete(board.id, e)}
                            className="w-full flex items-center gap-3 px-4 py-3 text-red-600 hover:bg-red-50 text-left"
                          >
                            <FiTrash2 />
                            Delete Board
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <FiUsers />
                    <span>{board.memberIds.length}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <FiCalendar />
                    <span>Updated recently</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Task Management Modal */}
      {showTaskModal && selectedBoard && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg w-full max-w-6xl max-h-[90vh] overflow-hidden">
            {/* Modal Header */}
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">
                  {selectedBoard.name}
                </h2>
                <p className="text-gray-600 mt-1">
                  {selectedBoard.description || "No description"}
                </p>
              </div>
              <button
                onClick={() => setShowTaskModal(false)}
                className="text-gray-500 hover:text-gray-700 p-2"
              >
                <FiX size={24} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
              {/* Dashboard Summary */}
              {selectedBoardTasks.length > 0 && (
                <div className="mb-8 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Board Progress
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
                    <div className="col-span-2">
                      <div className="bg-white rounded-lg p-4 shadow-sm">
                        <div className="text-sm text-gray-500">Total Tasks</div>
                        <div className="text-3xl font-bold text-gray-900">
                          {getDashboardStats().total}
                        </div>
                        <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-green-500 rounded-full"
                            style={{
                              width: `${getDashboardStats().completionRate}%`,
                            }}
                          />
                        </div>
                        <div className="mt-2 text-sm text-gray-600">
                          {getDashboardStats().completionRate}% complete
                        </div>
                      </div>
                    </div>

                    <div className="col-span-4">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div className="bg-white rounded-lg p-3 shadow-sm">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-500">To Do</span>
                            <FiClock className="text-gray-400 w-4 h-4" />
                          </div>
                          <div className="text-2xl font-bold text-gray-900">
                            {getDashboardStats().pending}
                          </div>
                        </div>

                        <div className="bg-white rounded-lg p-3 shadow-sm">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-500">
                              In Progress
                            </span>
                            <FiAlertCircle className="text-blue-400 w-4 h-4" />
                          </div>
                          <div className="text-2xl font-bold text-gray-900">
                            {getDashboardStats().inProgress}
                          </div>
                        </div>

                        <div className="bg-white rounded-lg p-3 shadow-sm">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-500">
                              Review
                            </span>
                            <FiCheckCircle className="text-amber-400 w-4 h-4" />
                          </div>
                          <div className="text-2xl font-bold text-gray-900">
                            {getDashboardStats().review}
                          </div>
                        </div>

                        <div className="bg-white rounded-lg p-3 shadow-sm">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-500">Done</span>
                            <FiCheckSquare className="text-green-400 w-4 h-4" />
                          </div>
                          <div className="text-2xl font-bold text-gray-900">
                            {getDashboardStats().completed}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Add New Task Form */}
              <div className="bg-gray-50 rounded-lg p-6 mb-8">
                <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <FiPlus className="text-blue-600" />
                  Add New Task
                </h3>
                <form onSubmit={handleCreateTask} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <input
                      type="text"
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      placeholder="Task title *"
                      className="p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      required
                    />

                    <select
                      value={newTaskStatus}
                      onChange={(e) =>
                        setNewTaskStatus(e.target.value as Task["status"])
                      }
                      className="p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="todo">To Do</option>
                      <option value="in-progress">In Progress</option>
                      <option value="review">Review</option>
                      <option value="done">Done</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <select
                      value={newTaskAssignee}
                      onChange={(e) => setNewTaskAssignee(e.target.value)}
                      className="p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="">Assign to...</option>
                      {teamMembers.map((member) => (
                        <option key={member.uid} value={member.uid}>
                          {member.displayName} ({member.email})
                        </option>
                      ))}
                    </select>

                    <select
                      value={newTaskPriority}
                      onChange={(e) =>
                        setNewTaskPriority(e.target.value as Task["priority"])
                      }
                      className="p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="low">Low Priority</option>
                      <option value="medium">Medium Priority</option>
                      <option value="high">High Priority</option>
                    </select>

                    <input
                      type="date"
                      value={newTaskDueDate}
                      onChange={(e) => setNewTaskDueDate(e.target.value)}
                      className="p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>

                  <textarea
                    value={newTaskDescription}
                    onChange={(e) => setNewTaskDescription(e.target.value)}
                    placeholder="Task description (optional)"
                    className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    rows={2}
                  />

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 font-medium flex items-center gap-2"
                    >
                      <FiPlus />
                      Add Task
                    </button>
                  </div>
                </form>
              </div>

              {/* Kanban Board */}
              <div className="mb-8">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Kanban Board
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  {Object.entries(statusConfig).map(([status, config]) => {
                    const Icon = config.icon;
                    const tasks = getTasksByStatus(status as Task["status"]);

                    return (
                      <div
                        key={status}
                        className={`${config.bgColor} rounded-lg p-4 min-h-[400px] ${
                          dragOverColumn === status
                            ? "ring-2 ring-blue-400 ring-opacity-50"
                            : ""
                        }`}
                        onDragOver={(e) => handleDragOver(e, status)}
                        onDragLeave={handleDragLeave}
                        onDrop={(e) => handleDrop(e, status as Task["status"])}
                      >
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-2">
                            <Icon
                              className={`w-5 h-5 ${config.color.split(" ")[1]}`}
                            />
                            <h4 className="font-medium text-gray-900">
                              {config.label}
                            </h4>
                          </div>
                          <span className="bg-white px-2 py-1 rounded-full text-xs font-medium text-gray-600">
                            {tasks.length}
                          </span>
                        </div>

                        <div className="space-y-3">
                          {tasks.map((task) => {
                            const TaskIcon = statusConfig[task.status].icon;
                            const assignee = getAssigneeName(task.assigneeId);

                            return (
                              <div
                                key={task.id}
                                className="bg-white rounded-lg p-4 shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-move"
                                draggable
                                onDragStart={(e) => handleDragStart(e, task)}
                                onDragEnd={handleDragEnd}
                              >
                                <div className="flex items-start justify-between mb-2">
                                  <div className="flex items-center gap-2">
                                    <TaskIcon
                                      className={`w-4 h-4 ${statusConfig[task.status].color.split(" ")[1]}`}
                                    />
                                    <span className="text-xs font-medium text-gray-500">
                                      {task.priority.toUpperCase()}
                                    </span>
                                  </div>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteTask(task.id);
                                    }}
                                    className="p-1 text-gray-400 hover:text-red-600 rounded"
                                  >
                                    <FiTrash2 className="w-4 h-4" />
                                  </button>
                                </div>

                                <h5 className="font-medium text-gray-900 mb-2">
                                  {task.title}
                                </h5>

                                {task.description && (
                                  <p className="text-sm text-gray-600 mb-3 line-clamp-2">
                                    {task.description}
                                  </p>
                                )}

                                <div className="flex items-center justify-between text-sm">
                                  <div className="flex items-center gap-1 text-gray-500">
                                    <FiUser className="w-3 h-3" />
                                    <span className="text-xs">{assignee}</span>
                                  </div>

                                  {task.dueDate && (
                                    <div className="flex items-center gap-1 text-gray-500">
                                      <FiCalendar className="w-3 h-3" />
                                      <span className="text-xs">
                                        {new Date(
                                          task.dueDate,
                                        ).toLocaleDateString()}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}

                          {tasks.length === 0 && (
                            <div className="text-center py-8 text-gray-400 border-2 border-dashed border-gray-200 rounded-lg">
                              <p className="text-sm">Drop tasks here</p>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Task List View */}
              <div className="mb-4">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  All Tasks
                </h3>
                <div className="bg-white rounded-lg border border-gray-200 divide-y">
                  {selectedBoardTasks.length === 0 ? (
                    <div className="text-center py-12 text-gray-500">
                      <FiClock className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                      <p>No tasks yet. Add your first task above!</p>
                    </div>
                  ) : (
                    selectedBoardTasks.map((task) => {
                      const status = statusConfig[task.status];
                      const Icon = status.icon;
                      const assignee = getAssigneeName(task.assigneeId);

                      return (
                        <div
                          key={task.id}
                          className="p-4 hover:bg-gray-50 transition-colors"
                        >
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-2">
                                <div
                                  className={`${status.color} px-3 py-1 rounded-full text-sm font-medium flex items-center gap-2`}
                                >
                                  <Icon className="w-4 h-4" />
                                  {status.label}
                                </div>
                                <span
                                  className={`text-xs font-medium px-2 py-1 rounded-full ${
                                    task.priority === "high"
                                      ? "bg-red-100 text-red-800"
                                      : task.priority === "medium"
                                        ? "bg-yellow-100 text-yellow-800"
                                        : "bg-green-100 text-green-800"
                                  }`}
                                >
                                  {task.priority}
                                </span>
                              </div>

                              <h4 className="font-medium text-gray-900 text-lg">
                                {task.title}
                              </h4>

                              {task.description && (
                                <p className="text-gray-600 mt-2">
                                  {task.description}
                                </p>
                              )}

                              <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                                <div className="flex items-center gap-1">
                                  <FiUser className="w-4 h-4" />
                                  <span>Assigned to: {assignee}</span>
                                </div>

                                {task.dueDate && (
                                  <div className="flex items-center gap-1">
                                    <FiCalendar className="w-4 h-4" />
                                    <span>
                                      Due:{" "}
                                      {new Date(
                                        task.dueDate,
                                      ).toLocaleDateString()}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <select
                                value={task.status}
                                onChange={(e) =>
                                  handleUpdateTaskStatus(
                                    task.id,
                                    e.target.value as Task["status"],
                                  )
                                }
                                className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="todo">To Do</option>
                                <option value="in-progress">In Progress</option>
                                <option value="review">Review</option>
                                <option value="done">Done</option>
                              </select>

                              <button
                                onClick={() => handleDeleteTask(task.id)}
                                className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                                title="Delete task"
                              >
                                <FiTrash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-6 border-t border-gray-200 bg-gray-50">
              <div className="flex justify-between items-center">
                <div className="text-sm text-gray-600">
                  {selectedBoardTasks.length} total tasks
                </div>
                <button
                  onClick={() => setShowTaskModal(false)}
                  className="px-6 py-2.5 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 font-medium"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default BoardList;
