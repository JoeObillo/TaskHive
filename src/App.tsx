import React, { useState, useEffect, useCallback } from "react";
import { AuthProvider } from "./components/AuthProvider";
import BoardList from "./components/BoardList";
import AuthModal from "./components/AuthModal";
import NewBoardModal from "./components/NewBoardModal";
import OrganizationSelector from "./components/OrganizationSelector";
import OrganizationSetup from "./components/OrganizationSetup";
import InviteMemberModal from "./components/InviteMemberModal";
import { useAuth } from "./components/AuthProvider";
import { auth } from "./firebase";
import { boardService } from "./services/boardService";
import { taskService } from "./services/taskService";
import { activityService } from "./services/activityService";
import { organizationService } from "./services/organizationService";
import {
  FiSearch,
  FiPlus,
  FiGrid,
  FiCalendar,
  FiChevronRight,
  FiLogOut,
  FiCheckCircle,
  FiClock,
  FiRefreshCw,
  FiUserPlus,
} from "react-icons/fi";
import type { Activity, Board, Task } from "./types";
import "./App.css";

function AppContent() {
  const { user, loading } = useAuth();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isNewBoardModalOpen, setIsNewBoardModalOpen] = useState(false);
  const [showOrgSetup, setShowOrgSetup] = useState(false);
  const [hasOrganization, setHasOrganization] = useState(false);
  const [forceUpdate, setForceUpdate] = useState(0);
  const [userBoards, setUserBoards] = useState<Board[]>([]);
  const [userTasks, setUserTasks] = useState<Task[]>([]);
  const [recentActivities, setRecentActivities] = useState<Activity[]>([]);
  const [stats, setStats] = useState({
    activeBoards: 0,
    tasksDue: 0,
    teamMembers: 0,
    completedTasks: 0,
  });

  // Invite modal states
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [currentOrgId, setCurrentOrgId] = useState<string>("");
  const [currentOrgName, setCurrentOrgName] = useState<string>("");

  const triggerRefresh = useCallback(() => {
    console.log("🔄 Triggering forced refresh");
    setForceUpdate((prev) => prev + 1);
  }, []);

  // Check if user has organizations
  useEffect(() => {
    if (user) {
      checkUserOrganizations();
    } else {
      setShowOrgSetup(false);
      setHasOrganization(false);
      setCurrentOrgId("");
      setCurrentOrgName("");
    }
  }, [user]);

  // Load current organization
  useEffect(() => {
    if (user && hasOrganization) {
      loadCurrentOrganization();
    }
  }, [user, hasOrganization]);

  const loadCurrentOrganization = async () => {
    if (!user) return;

    try {
      const orgs = await organizationService.getUserOrganizations(user.uid);
      console.log("📋 User organizations:", orgs);

      if (orgs.length === 0) {
        setHasOrganization(false);
        setShowOrgSetup(true);
        return;
      }

      // Try to get from localStorage first
      const savedOrgId = localStorage.getItem(`currentOrg_${user.uid}`);

      let selectedOrg = null;

      if (savedOrgId) {
        selectedOrg = orgs.find((org) => org.id === savedOrgId);
      }

      // If no saved org or saved org not found, use first one
      if (!selectedOrg && orgs.length > 0) {
        selectedOrg = orgs[0];
        localStorage.setItem(`currentOrg_${user.uid}`, selectedOrg.id);
      }

      if (selectedOrg) {
        // Only update if changed to avoid unnecessary re-renders
        if (selectedOrg.id !== currentOrgId) {
          setCurrentOrgId(selectedOrg.id);
          setCurrentOrgName(selectedOrg.name);

          // Update user's current organization in Firestore
          await organizationService.switchOrganization(
            user.uid,
            selectedOrg.id,
          );

          console.log(
            "✅ Current organization set to:",
            selectedOrg.name,
            selectedOrg.id,
          );
        }
      }
    } catch (error) {
      console.error("Error loading current organization:", error);
    }
  };

  const checkUserOrganizations = async () => {
    if (!user) return;

    try {
      const orgs = await organizationService.getUserOrganizations(user.uid);
      console.log("🏢 User has organizations:", orgs.length);

      if (orgs.length === 0) {
        setShowOrgSetup(true);
        setHasOrganization(false);
      } else {
        setShowOrgSetup(false);
        setHasOrganization(true);
      }
    } catch (error) {
      console.error("Error checking organizations:", error);
    }
  };

  const handleOrganizationChange = (orgId: string) => {
    setCurrentOrgId(orgId);
    // No need to trigger refresh here as the subscription will update automatically
  };

  // Set up subscriptions when user, hasOrganization, or currentOrgId changes
  useEffect(() => {
    if (!user || !hasOrganization || !currentOrgId) {
      setUserBoards([]);
      setUserTasks([]);
      setRecentActivities([]);
      setStats({
        activeBoards: 0,
        tasksDue: 0,
        teamMembers: 0,
        completedTasks: 0,
      });
      return;
    }

    console.log(
      "👤 App: Setting up subscriptions for org:",
      currentOrgId,
      "(forceUpdate:",
      forceUpdate,
      ")",
    );

    // Track unsubscribers
    const unsubscribers: (() => void)[] = [];

    // Subscribe to boards
    const unsubscribeBoards = boardService.subscribeToUserBoards(
      user.uid,
      (boards) => {
        console.log("🏠 App: Received boards:", boards.length);
        setUserBoards(boards);
        setStats((prev) => ({ ...prev, activeBoards: boards.length }));

        const allMembers = boards.flatMap((board) => board.memberIds);
        const uniqueMembers = new Set(allMembers);
        setStats((prev) => ({ ...prev, teamMembers: uniqueMembers.size }));
      },
    );
    unsubscribers.push(unsubscribeBoards);

    // Subscribe to tasks
    const unsubscribeTasks = taskService.subscribeToUserTasks(
      user.uid,
      (tasks) => {
        console.log("📋 App: Received tasks:", tasks.length);
        setUserTasks(tasks);

        const today = new Date();
        const dueTasks = tasks.filter((task) => {
          if (!task.dueDate) return false;
          const dueDate = new Date(task.dueDate);
          const timeDiff = dueDate.getTime() - today.getTime();
          const daysDiff = timeDiff / (1000 * 3600 * 24);
          return daysDiff <= 7 && daysDiff >= 0 && task.status !== "done";
        });

        const completedTasks = tasks.filter(
          (task) => task.status === "done",
        ).length;

        setStats((prev) => ({
          ...prev,
          tasksDue: dueTasks.length,
          completedTasks,
        }));
      },
    );
    unsubscribers.push(unsubscribeTasks);

    // Subscribe to activities
    const unsubscribeActivities = activityService.subscribeToActivities(
      (activities) => {
        console.log("📊 App: Received activities:", activities.length);
        setRecentActivities(activities);
      },
    );
    unsubscribers.push(unsubscribeActivities);

    // Cleanup function
    return () => {
      console.log("🧹 Cleaning up subscriptions");
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, [user, hasOrganization, currentOrgId]); // Remove forceUpdate dependency

  const handleLogout = async () => {
    try {
      await auth.signOut();
      localStorage.removeItem(`currentOrg_${user?.uid}`);
      window.location.reload();
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return "";
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
    } catch (e) {
      return "";
    }
  };

  const getPriorityColor = (priority: Task["priority"]) => {
    switch (priority) {
      case "high":
        return "bg-red-100 text-red-800";
      case "medium":
        return "bg-yellow-100 text-yellow-800";
      case "low":
        return "bg-green-100 text-green-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusIcon = (status: Task["status"]) => {
    switch (status) {
      case "done":
        return <FiCheckCircle className="text-green-500" />;
      case "in-progress":
        return <FiClock className="text-blue-500" />;
      case "review":
        return <FiClock className="text-purple-500" />;
      default:
        return <FiClock className="text-gray-500" />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-3 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        </div>
      </div>
    );
  }

  // Show organization setup for new users
  if (user && showOrgSetup) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-lg max-w-md w-full">
          <OrganizationSetup
            onComplete={() => {
              setShowOrgSetup(false);
              setHasOrganization(true);
              // Load the newly created org
              setTimeout(() => {
                loadCurrentOrganization();
              }, 500);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="min-h-screen bg-gray-50">
        <nav className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between h-16 items-center">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                  <FiGrid className="text-white" />
                </div>
                <span className="text-xl font-semibold text-gray-900">
                  TaskHive
                </span>
                {currentOrgName && (
                  <>
                    <FiChevronRight className="text-gray-400" />
                    <span className="text-lg text-gray-600">
                      {currentOrgName}
                    </span>
                  </>
                )}
              </div>

              {user && hasOrganization && (
                <div className="flex-1 max-w-xl mx-8">
                  <div className="relative">
                    <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search tasks, boards..."
                      className="w-full pl-10 pr-4 py-2 bg-gray-100 border-0 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center space-x-4">
                {user && hasOrganization && (
                  <OrganizationSelector
                    onOrganizationChange={handleOrganizationChange}
                  />
                )}

                {user ? (
                  <div className="flex items-center space-x-3">
                    <div className="hidden md:block text-right">
                      <p className="text-sm font-medium text-gray-900">
                        {user.displayName || user.email?.split("@")[0]}
                      </p>
                      <p className="text-xs text-gray-500">
                        {userTasks.length} tasks
                      </p>
                    </div>
                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-medium">
                      {user.email?.charAt(0).toUpperCase()}
                    </div>
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Logout"
                    >
                      <FiLogOut />
                      <span className="hidden md:inline text-sm">Logout</span>
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setIsAuthModalOpen(true)}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium"
                  >
                    Sign In
                  </button>
                )}
              </div>
            </div>
          </div>
        </nav>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {user && hasOrganization ? (
            <>
              <div className="mb-10">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h1 className="text-2xl font-bold text-gray-900">
                      Welcome back
                      {user
                        ? `, ${user.displayName || user.email?.split("@")[0]}`
                        : ""}
                      !
                    </h1>
                    <p className="text-gray-600 mt-1">
                      You have {userTasks.length} assigned tasks in{" "}
                      {currentOrgName}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {/* INVITE MEMBERS BUTTON */}
                    <button
                      onClick={() => setShowInviteModal(true)}
                      className="flex items-center gap-2 bg-green-600 text-white px-4 py-2.5 rounded-lg hover:bg-green-700 transition-colors"
                    >
                      <FiUserPlus />
                      Invite Members
                    </button>
                    <button
                      onClick={() => setIsNewBoardModalOpen(true)}
                      className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2.5 rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      <FiPlus />
                      New Board
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                  <div className="bg-white p-4 rounded-lg border border-gray-200">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-500">Active Boards</p>
                        <p className="text-2xl font-semibold text-gray-900 mt-1">
                          {stats.activeBoards}
                        </p>
                      </div>
                      <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center">
                        <FiGrid className="text-blue-600" />
                      </div>
                    </div>
                  </div>

                  <div className="bg-white p-4 rounded-lg border border-gray-200">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-500">Tasks Due</p>
                        <p className="text-2xl font-semibold text-gray-900 mt-1">
                          {stats.tasksDue}
                        </p>
                      </div>
                      <div className="w-10 h-10 bg-red-50 rounded-lg flex items-center justify-center">
                        <FiCalendar className="text-red-600" />
                      </div>
                    </div>
                  </div>

                  <div className="bg-white p-4 rounded-lg border border-gray-200">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-500">My Tasks</p>
                        <p className="text-2xl font-semibold text-gray-900 mt-1">
                          {userTasks.length}
                        </p>
                      </div>
                      <div className="w-10 h-10 bg-green-50 rounded-lg flex items-center justify-center">
                        <FiChevronRight className="text-green-600" />
                      </div>
                    </div>
                  </div>

                  <div className="bg-white p-4 rounded-lg border border-gray-200">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-500">Completed</p>
                        <p className="text-2xl font-semibold text-gray-900 mt-1">
                          {stats.completedTasks}
                        </p>
                      </div>
                      <div className="w-10 h-10 bg-purple-50 rounded-lg flex items-center justify-center">
                        <FiCheckCircle className="text-purple-600" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-gray-900">
                    Your Workspaces
                  </h2>
                  <p className="text-sm text-gray-500">
                    {userBoards.length} board
                    {userBoards.length !== 1 ? "s" : ""}
                  </p>
                </div>
                <BoardList />
              </div>

              {userTasks.length > 0 && (
                <div className="mt-12">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold text-gray-900">
                      My Tasks ({userTasks.length})
                    </h2>
                    <p className="text-sm text-gray-500">
                      {stats.tasksDue} due soon
                    </p>
                  </div>
                  <div className="bg-white rounded-lg border border-gray-200 divide-y">
                    {userTasks.slice(0, 5).map((task) => (
                      <div
                        key={task.id}
                        className="p-4 hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            {getStatusIcon(task.status)}
                            <div>
                              <p className="font-medium text-gray-900">
                                {task.title}
                              </p>
                              <p className="text-sm text-gray-500 mt-1">
                                {task.description}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span
                              className={`px-2 py-1 text-xs font-medium rounded-full ${getPriorityColor(
                                task.priority,
                              )}`}
                            >
                              {task.priority}
                            </span>
                            {task.dueDate && (
                              <div className="flex items-center gap-1 text-sm text-gray-500">
                                <FiCalendar className="w-4 h-4" />
                                <span>{formatDate(task.dueDate)}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                    {userTasks.length > 5 && (
                      <div className="p-4 text-center">
                        <button className="text-blue-600 hover:text-blue-800 text-sm font-medium">
                          View all {userTasks.length} tasks →
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="mt-12">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">
                  Recent Activity
                </h2>
                <div className="bg-white rounded-lg border border-gray-200 divide-y">
                  {recentActivities.length === 0 ? (
                    <div className="p-4 text-center text-gray-500">
                      No recent activity
                    </div>
                  ) : (
                    recentActivities.slice(0, 5).map((activity) => (
                      <div
                        key={activity.id}
                        className="p-4 hover:bg-gray-50 transition-colors"
                      >
                        <p className="text-gray-900">{activity.message}</p>
                        <p className="text-sm text-gray-500 mt-1">
                          {formatDate(activity.createdAt)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-12">
              <div className="w-24 h-24 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6">
                <FiGrid className="text-blue-600 text-4xl" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-3">
                Welcome to TaskHive
              </h2>
              <p className="text-gray-600 mb-8 max-w-md mx-auto">
                A simple, powerful task management tool for teams. Sign in to
                create boards, assign tasks, and track progress.
              </p>
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors font-medium text-lg"
              >
                Get Started
              </button>
            </div>
          )}
        </main>
      </div>

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />

      <NewBoardModal
        isOpen={isNewBoardModalOpen}
        onClose={() => setIsNewBoardModalOpen(false)}
        onBoardCreated={triggerRefresh}
      />

      {/* Invite Member Modal */}
      {currentOrgId && (
        <InviteMemberModal
          isOpen={showInviteModal}
          onClose={() => setShowInviteModal(false)}
          organizationId={currentOrgId}
        />
      )}
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
