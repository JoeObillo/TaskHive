import React, { useState, useEffect } from "react";
import { FiX } from "react-icons/fi";
import { boardService } from "../services/boardService";
import { activityService } from "../services/activityService";
import { organizationService } from "../services/organizationService";
import { useAuth } from "./AuthProvider";

interface NewBoardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBoardCreated?: () => void;
}

const NewBoardModal: React.FC<NewBoardModalProps> = ({
  isOpen,
  onClose,
  onBoardCreated,
}) => {
  const { user } = useAuth();
  const [boardName, setBoardName] = useState("");
  const [boardColor, setBoardColor] = useState("blue");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [currentOrgId, setCurrentOrgId] = useState<string>("");

  // Get current organization
  useEffect(() => {
    const getCurrentOrg = async () => {
      if (!user) return;
      const orgs = await organizationService.getUserOrganizations(user.uid);

      // First check localStorage
      const savedOrgId = localStorage.getItem(`currentOrg_${user.uid}`);

      if (savedOrgId && orgs.some((org) => org.id === savedOrgId)) {
        setCurrentOrgId(savedOrgId);
        console.log("🏢 Using saved organization:", savedOrgId);
      } else if (orgs.length > 0) {
        // If no saved org or saved org not valid, use first one
        setCurrentOrgId(orgs[0].id);
        localStorage.setItem(`currentOrg_${user.uid}`, orgs[0].id);
        console.log("🏢 Using first organization:", orgs[0].id);
      }
    };
    getCurrentOrg();
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!boardName.trim() || !user || !currentOrgId) {
      setError("Please select an organization first");
      return;
    }

    setLoading(true);
    setError("");

    try {
      console.log("🚀 Creating board from modal:", boardName);
      console.log("🏢 Using organization:", currentOrgId);

      // Create board in Firebase with organizationId
      const boardId = await boardService.createBoard({
        name: boardName,
        color: boardColor,
        ownerId: user.uid,
        organizationId: currentOrgId, // This is critical
        memberIds: [user.uid],
        visibility: "org", // Set to "org" so all org members can see it
      });

      console.log("✅ Board created with ID:", boardId);

      // Log activity
      await activityService.createActivity({
        type: "board_created",
        userId: user.uid,
        userName: user.displayName || user.email || "User",
        message: `Created board "${boardName}"`,
        metadata: {
          boardId,
          organizationId: currentOrgId,
        },
      });

      console.log("📝 Activity logged");

      // Reset and close
      setBoardName("");

      // Notify parent
      if (onBoardCreated) {
        console.log("🔔 Notifying parent of new board");
        onBoardCreated();
      }

      // Close modal
      onClose();
    } catch (err: any) {
      console.error("❌ Error creating board:", err);
      setError(err.message || "Error creating board");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const colors = [
    { value: "blue", label: "Blue", class: "bg-blue-500" },
    { value: "green", label: "Green", class: "bg-green-500" },
    { value: "purple", label: "Purple", class: "bg-purple-500" },
    { value: "amber", label: "Amber", class: "bg-amber-500" },
    { value: "red", label: "Red", class: "bg-red-500" },
    { value: "gray", label: "Gray", class: "bg-gray-500" },
  ];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg w-full max-w-md">
        <div className="flex justify-between items-center p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">
            Create New Board
          </h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 p-1"
          >
            <FiX size={20} />
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4 text-sm">
              {error}
            </div>
          )}

          {!currentOrgId && (
            <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 px-4 py-3 rounded-lg mb-4 text-sm">
              Please select or create an organization first.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Board Name
              </label>
              <input
                type="text"
                value={boardName}
                onChange={(e) => setBoardName(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="e.g., Marketing Campaign"
                required
                autoFocus
                disabled={!currentOrgId}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Color Theme
              </label>
              <div className="grid grid-cols-3 gap-3">
                {colors.map((color) => (
                  <button
                    key={color.value}
                    type="button"
                    onClick={() => setBoardColor(color.value)}
                    disabled={!currentOrgId}
                    className={`flex flex-col items-center p-3 border-2 rounded-lg transition-all ${
                      boardColor === color.value
                        ? "border-blue-500 bg-blue-50"
                        : "border-gray-200 hover:border-gray-300"
                    } ${!currentOrgId ? "opacity-50 cursor-not-allowed" : ""}`}
                  >
                    <div
                      className={`w-8 h-8 rounded-full ${color.class} mb-2`}
                    />
                    <span className="text-sm text-gray-700">{color.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Add a note about visibility */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm text-blue-800">
                <span className="font-medium">Note:</span> This board will be
                visible to all members of your current organization.
              </p>
            </div>

            <div className="flex gap-3 pt-4">
              <button
                type="submit"
                disabled={loading || !boardName.trim() || !currentOrgId}
                className="flex-1 bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 font-medium"
              >
                {loading ? "Creating..." : "Create Board"}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 bg-gray-100 text-gray-700 py-3 px-4 rounded-lg hover:bg-gray-200 font-medium"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default NewBoardModal;
